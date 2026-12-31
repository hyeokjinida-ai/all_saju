// =====================================================
// LLM 프로바이더 스위치
// =====================================================
// LLM_PROVIDER 환경변수로 openai | anthropic | gemini | deepseek 선택.
// 각 SDK는 lazy import 하여 미사용 패키지의 init 비용을 줄임.

import { serverEnv } from "@/lib/env";
import { findFamilyAssertions, stripFamilyAssertions, findFamilyExistAssertions, stripFamilyExistAssertions } from "@/lib/saju/quality-gate";
import { looksLikeDataRequest, PENDING_CHAPTER_NOTE } from "@/lib/saju/chapters";

export type LlmRequest = {
  system: string;
  user: string;
};

export type LlmResponse = {
  text: string;
  provider: string;
  model: string;
  successCount?: number; // 성공한 챕터 수 (generateByChapters 에서만 채움)
  totalCount?: number; // 전체 챕터 수
  /** 끝내 못 채워 자리표시가 들어간 챕터 번호(0-based). 출고 게이트와 복구 크론이 이걸 본다. */
  pendingIdx?: number[];
  /** 실제로 쓴 토큰 — 결과지 1장의 **원가**다(/admin/pnl 이 이걸로 LLM 비용을 잡는다).
   *  단가 상수로 추정하면 프롬프트가 바뀔 때마다 값이 틀어져서 사실을 남긴다. */
  usage?: LlmUsage;
};

/** 한 번의 생성에 들어간 토큰. cached 는 prompt 에 **포함된** 수다(따로 더하지 말 것). */
export type LlmUsage = { prompt: number; cached: number; completion: number };

/** 누적기 — 실패해서 다시 던진 것도 돈은 나갔으므로 전부 더한다. */
function addUsage(acc: LlmUsage, u?: LlmUsage) {
  if (!u) return;
  acc.prompt += u.prompt;
  acc.cached += u.cached;
  acc.completion += u.completion;
}

export type LlmProvider = "openai" | "deepseek" | "anthropic" | "gemini";

/** 프로바이더·모델을 직접 지정해 부른다. 설계도 패스는 챕터와 다른(더 강한) 모델을 쓸 수 있어야 해서
 *  env 를 읽는 부분과 실제 호출을 갈라 둔다. */
export async function generateWithProvider(
  req: LlmRequest,
  provider: LlmProvider,
  model: string,
): Promise<LlmResponse> {
  const env = serverEnv();
  switch (provider) {
    case "openai":
      return callOpenAICompatible(req, model, env.OPENAI_API_KEY, "openai");
    case "deepseek":
      return callOpenAICompatible(req, model, env.DEEPSEEK_API_KEY, "deepseek");
    case "anthropic":
      return callAnthropic(req, model, env.ANTHROPIC_API_KEY);
    case "gemini":
      return callGemini(req, model, env.GOOGLE_GENERATIVE_AI_API_KEY);
  }
}

export async function generateInterpretation(req: LlmRequest): Promise<LlmResponse> {
  const env = serverEnv();
  return generateWithProvider(req, env.LLM_PROVIDER as LlmProvider, env.LLM_MODEL);
}

// 가족 단정 재생성 지시 — 검출 시 1회만 다시 시도.
const FAMILY_RETRY_NOTE = `

⚠️ 다시 씁니다: 자녀·배우자·결혼·가족의 유무나 상태를 단정하는 문장을 쓰지 마세요. 가족 이야기를 꼭 해야 하면 '자녀가 있으시다면', '배우자가 계시다면'처럼 조건형으로만 쓰세요. 가장 안전한 방법은 가족 대신 본인의 행동·성향으로 풀어 쓰는 것입니다.`;

// 챕터별 병렬 생성 — 각 챕터를 따로 호출(집중도↑)한 뒤 제목 + 본문들을 합쳐 하나의 마크다운으로.
// 한 챕터가 실패해도 나머지로 결과지는 완성되도록 개별 실패를 흡수한다.
// 결정론적 품질 게이트(quality-gate.ts): 가족 단정 문장 검출 → 1회 재생성, 그래도 남으면 문장 제거.
// (나이 정확도는 프롬프트의 [확정 사실] 주입으로 처리 — 출력 후 "NN세" 자동치환은
//  '현재 나이 오기'와 '대운 N세 시점 언급'을 구분 못 해 정당한 값을 망가뜨려서 제거함)
/**
 * 챕터 안의 소제목이 `###` 로 새어나오는 걸 코드로 막는다.
 *
 * 장 제목만 `###` 여야 한다 — 린터·결과지 목차·스크롤 UI 가 전부 `###` 를 '장'으로 센다.
 * 소제목까지 `###` 로 나오면 10장짜리가 14장으로 잡혀 장 수·달 배정·목차가 통째로 어긋난다.
 * 프롬프트에는 이미 "소제목은 ### 대신 굵은 글씨"라고 적혀 있지만 모델이 어긴다(실측:
 * gpt-5.6-luna, 인연 10장 → 14장). 기계적으로 정답이 하나인 건 부탁하지 않고 못 박는다.
 *
 * 각 챕터 응답의 **첫 헤딩만** 장 제목으로 남기고 그 뒤 헤딩은 굵은 글씨로 강등한다.
 */
function demoteInnerHeadings(text: string): string {
  let seenFirst = false;
  return text.replace(/^[ \t]{0,3}#{2,6}[ \t]+(.+?)[ \t]*$/gm, (_m, t: string) => {
    if (!seenFirst) {
      seenFirst = true;
      return `### ${t}`;
    }
    return `**${t}**`;
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 한 챕터를 **쉬었다 다시** 던진다. 대기 간격은 동시 호출이 풀릴 시간을 주는 값이다.
 *  전부 실패하면 null — 호출부가 그 장을 낙오로 표시하고 순차 단계에서 한 번 더 집는다.
 *
 *  대기에 흔들림(jitter)을 섞는 이유: 같은 라운드에서 함께 429 를 맞은 장들이 **같은 시각에**
 *  깨어나면 그 순간 또 몰려 같은 벽을 다시 친다. 흔들림이 재시도를 흩어 준다. */
async function genWithBackoff(
  c: { system: string; user: string },
  waits: number[] = [0, 1500, 4000],
  spent?: LlmUsage,
): Promise<LlmResponse | null> {
  for (const w of waits) {
    if (w) await sleep(w + Math.floor(Math.random() * 600));
    try {
      const r = await generateInterpretation(c);
      // 버린 응답도 토큰은 나갔다 — 원가에 넣어야 손익이 맞는다.
      if (spent) addUsage(spent, r.usage);
      // 되물음("자료를 보내주세요")은 200 으로 떨어지지만 본문이 아니다 — 여기서 실패로 보고
      // 다시 던진다. 출고 직전에 걷어내는 것보다, 다시 뽑아 장을 채우는 쪽이 손님에게 낫다.
      if (r.text.trim() && !looksLikeDataRequest(r.text)) return r;
    } catch {
      /* 다음 간격에서 다시 */
    }
  }
  return null;
}

/** 챕터를 한꺼번에 몇 개까지 던질지.
 *
 *  11장을 동시에 쏘면 결과지 1건이 입력 ~20만 토큰을 **한 순간에** 밀어 넣는다. 결제가 겹치면
 *  두 번째 손님부터 전 챕터가 429(분당 토큰 한도)로 즉시 거절된다(배치 검증 15명 중 14명).
 *  나눠 던지면 순간 최대 토큰이 그만큼 준다.
 *  대가는 시간이다 — 11장을 6씩 두 라운드면 평균 26초가 ~50초가 된다. 대기 화면이 그 시간을
 *  받아 주고(confirm maxDuration 300s), 게이트·크론이 뒤를 받친다.
 *  되돌리려면 LLM_CHAPTER_CONCURRENCY=99. */
const CHAPTER_CONCURRENCY = Math.max(1, Number(process.env.LLM_CHAPTER_CONCURRENCY) || 6);

/** 동시 실행 수를 제한한 map. 순서는 입력 순서 그대로 보존한다. */
async function mapWithLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    for (;;) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** 장 하나를 검사해 다시 쓸지 정한다 — null 이면 통과. score 는 문제 개수(작을수록 좋다). */
export type ChapterReviser = (text: string, i: number) => { note: string; score: number } | null;

export async function generateByChapters(
  title: string,
  chapters: { system: string; user: string; heading?: string }[],
  opts?: {
    /** 다 쓴 장을 검사해 문제가 있으면 지시(note)를 붙여 **한 번만** 다시 쓴다. 나아진 쪽을 남긴다. */
    revise?: ChapterReviser;
    /** 다시 쓰는 장의 최대 수(원가 상한). 기본 3. */
    maxRevise?: number;
    /** 첫 장을 먼저 혼자 보내 프롬프트 캐시를 깐 뒤 나머지를 던진다.
     *  장마다 앞머리(시스템 + 사실 묶음 + 명식)가 같아서, 캐시가 깔리면 나머지 장의 입력 단가가 1/10이 된다.
     *  대가는 첫 장 한 번만큼의 시간(20~30초). */
    warmFirst?: boolean;
    /** 자녀가 주제인 글(명과학 자녀운) — 가족 게이트를 「있다·없다·몇 명」 단정만 보는 좁은 판정으로 바꾼다 */
    familyTopic?: boolean;
  },
): Promise<LlmResponse> {
  const findFamily = opts?.familyTopic ? findFamilyExistAssertions : findFamilyAssertions;
  const stripFamily = opts?.familyTopic ? stripFamilyExistAssertions : stripFamilyAssertions;
  // 이 결과지 한 장에 들어간 토큰 전부(실패분·재시도분 포함) — 저장돼 손익 표의 원가가 된다.
  const spent: LlmUsage = { prompt: 0, cached: 0, completion: 0 };

  const genOne = async (c: { system: string; user: string }) => {
    try {
      // 챕터 하나가 죽으면 그 장이 결과지에서 조용히 사라진다 — 티저 목차가 약속한 장이라
      // 빠지면 들통이다(실측: deepseek-v4-pro 9챕터 중 1장이 통째로 실패).
      // ⚠ 즉시 재시도는 무력하다 — 죽는 이유가 '동시 호출이 몰려서'이면 다시 던져도 같은 벽이다
      //   (2026-08-24 실측: 4장 연속 생성에서 10장 중 6장만 나왔고, 같은 장을 나중에 혼자
      //    부르니 4/4 성공했다). 그래서 **쉬었다가** 던진다.
      const r = await genWithBackoff(c, undefined, spent);
      if (!r) return { text: "", provider: "", model: "" };
      let out = r;
      if (findFamily(out.text).length > 0) {
        try {
          const retry = await generateInterpretation({ system: c.system, user: c.user + FAMILY_RETRY_NOTE });
          addUsage(spent, retry.usage);
          if (retry.text.trim()) out = retry;
        } catch {
          /* 재시도 실패 시 원본 유지 → 아래에서 문장 제거 */
        }
        if (findFamily(out.text).length > 0) {
          out = { ...out, text: stripFamily(out.text) };
        }
      }
      return { text: demoteInnerHeadings(out.text), provider: out.provider, model: out.model };
    } catch {
      return { text: "", provider: "", model: "" };
    }
  };

  const parts = opts?.warmFirst && chapters.length > 1
    ? [await genOne(chapters[0]), ...(await mapWithLimit(chapters.slice(1), CHAPTER_CONCURRENCY, genOne))]
    : await mapWithLimit(chapters, CHAPTER_CONCURRENCY, genOne);

  // 낙오분 마무리 — 병렬 라운드가 끝난 뒤라 호출이 몰리지 않는다. 여기서 한 장씩 순서대로 집는다.
  // 티저가 약속한 목차를 지키는 마지막 관문이라, 느려지더라도 장 수를 채우는 쪽이 맞다.
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].text.trim()) continue;
    const again = await genOne(chapters[i]);
    if (again.text.trim()) parts[i] = again;
  }

  // 검사 후 다시 쓰기(귀신사주 W18) — 문제가 큰 장부터, 상한 안에서 한 장씩 순서대로.
  // 다시 쓴 판이 더 나쁘면 버린다(돈은 나갔어도 손님 글은 나빠지지 않게).
  if (opts?.revise) {
    const revise = opts.revise;
    const todo = parts
      .map((p, i) => ({ i, r: p.text.trim() ? revise(p.text, i) : null }))
      .filter((x): x is { i: number; r: { note: string; score: number } } => !!x.r)
      .sort((a, b) => b.r.score - a.r.score)
      .slice(0, Math.max(0, opts.maxRevise ?? 3));
    for (const { i, r } of todo) {
      const again = await genOne({ system: chapters[i].system, user: chapters[i].user + r.note });
      if (!again.text.trim()) continue;
      const after = revise(again.text, i);
      if (!after || after.score < r.score) parts[i] = again;
    }
  }

  // 끝내 못 채운 장은 **빈칸으로 흘리지 않는다.** 그냥 빼면 결과지가 목차보다 소리 없이
  // 짧아지고, 손님에겐 "돈 낸 만큼 안 왔다"만 남는다(티저가 약속한 목차라 들통이다).
  // 자리표시를 박아 ①손님에게 "아직 쓰는 중"이라 말하고 ②복구 크론이 이어서 채우게 한다.
  const pendingIdx: number[] = [];
  const body = parts
    .map((p, i) => {
      const t = p.text.trim();
      if (t) return t;
      const heading = chapters[i].heading;
      if (!heading) return ""; // 제목을 모르면 자리표시도 못 만든다(옛 호출부)
      pendingIdx.push(i);
      return `${heading}\n\n${PENDING_CHAPTER_NOTE}`;
    })
    .filter(Boolean)
    .join("\n\n");

  if (pendingIdx.length) {
    console.warn(
      `[generateByChapters] ${chapters.length}장 중 ${pendingIdx.length}장 미완(${pendingIdx.map((i) => i + 1).join(",")}) — 자리표시로 저장하고 크론이 이어 채운다`,
    );
  }

  const succeeded = parts.filter((p) => p.provider);
  const ok = succeeded[0];

  return {
    text: `## ${title}\n\n${body}`,
    provider: ok?.provider ?? "",
    model: ok?.model ?? "",
    successCount: succeeded.length,
    totalCount: chapters.length,
    pendingIdx,
    usage: spent,
  };
}

// OpenAI · 딥시크 공용 — 딥시크는 OpenAI 호환 API라 baseURL 만 갈아끼우면 같은 SDK 로 돈다.
// 딥시크는 컨텍스트 캐시가 자동이라, 챕터마다 반복되는 [확정 사실]+[사주 풀 명식] 블록이
// 공통 prefix 로 걸리면 입력 단가가 120배 싸진다($0.435 → $0.003625/1M).
// 단, generateByChapters 가 전 챕터를 동시에 쏘면 전부 캐시 미스다 — 캐시를 태우려면
// 첫 챕터를 먼저 보내 캐시를 깐 뒤 나머지를 병렬로 던져야 한다(채택 시 적용).
const OPENAI_COMPAT: Record<string, { baseURL?: string; envKey: string }> = {
  openai: { envKey: "OPENAI_API_KEY" },
  deepseek: { baseURL: "https://api.deepseek.com", envKey: "DEEPSEEK_API_KEY" },
};

async function callOpenAICompatible(
  req: LlmRequest,
  model: string,
  key: string | undefined,
  provider: "openai" | "deepseek",
): Promise<LlmResponse> {
  const cfg = OPENAI_COMPAT[provider];
  if (!key) throw new Error(`${cfg.envKey} is required when LLM_PROVIDER=${provider}`);
  const { default: OpenAI } = await import("openai");
  // 재시도·타임아웃은 프로바이더마다 **정반대 이유**로 갈린다.
  //
  //  deepseek: 꼬리 지연이 문제였다 — 챕터당 30~90초인데 SDK 기본 재시도와 겹쳐 한 번
  //    생성에 633초까지 찍혔다(2026-08-09 실측). 그래서 재시도를 끄고 150초에서 끊는다.
  //  openai(루나): 꼬리가 없다(20~30초). 대신 **429(분당 토큰 한도)** 가 실제 위험이다 —
  //    결과지 1건이 입력 ~20만 토큰이라, 결제가 몰리면 두 번째 손님부터 전 챕터가
  //    즉시 거절된다(배치 검증에서 15명 중 14명이 이걸로 죽었다). 429 는 잠깐 기다리면
  //    풀리는 것이므로 SDK 백오프(retry-after 헤더 존중)에 맡긴다.
  //    최악 시간: 120초 × (1+2회) = 360초지만, 실제로는 첫 시도 20~30초에 끝나고
  //    429 일 때만 대기가 붙는다. 그마저 실패하면 80% 게이트가 부분 저장을 막고
  //    폴링·크론이 이어받는다(generate-result 참고).
  const isDeepseek = provider === "deepseek";
  const client = new OpenAI({
    apiKey: key,
    timeout: isDeepseek ? 150_000 : 120_000,
    maxRetries: isDeepseek ? 0 : 2,
    ...(cfg.baseURL ? { baseURL: cfg.baseURL } : {}),
  });
  const completion = await client.chat.completions.create({
    model,
    messages: [
      { role: "system", content: req.system },
      { role: "user", content: req.user },
    ],
    // GPT-5.6 계열은 temperature 지정을 400 으로 거부한다(기본 1만 허용) — A/B 실측.
    // 이 분기 없이 LLM_MODEL 만 gpt-5.6-luna 로 바꾸면 결과지 생성이 전부 터진다.
    ...(model.startsWith("gpt-5.6") ? {} : { temperature: 0.7 }),
  });
  const text = completion.choices[0]?.message?.content ?? "";
  // 토큰 — 손익 표(/admin/pnl)가 LLM 원가를 사실로 잡는 자리.
  // 캐시 히트 필드명이 갈린다: 딥시크 prompt_cache_hit_tokens / OpenAI prompt_tokens_details.cached_tokens.
  const u = (completion.usage ?? {}) as unknown as Record<string, unknown>;
  const details = (u.prompt_tokens_details ?? {}) as Record<string, number>;
  const usage: LlmUsage = {
    prompt: Number(u.prompt_tokens ?? 0),
    cached: Number(u.prompt_cache_hit_tokens ?? 0) || Number(details.cached_tokens ?? 0),
    completion: Number(u.completion_tokens ?? 0),
  };
  return { text, provider, model, usage };
}

async function callAnthropic(req: LlmRequest, model: string, key: string | undefined): Promise<LlmResponse> {
  if (!key) throw new Error("ANTHROPIC_API_KEY is required when LLM_PROVIDER=anthropic");
  const Anthropic = (await import("@anthropic-ai/sdk")).default;
  const client = new Anthropic({ apiKey: key });
  const message = await client.messages.create({
    model,
    max_tokens: 2048,
    system: req.system,
    messages: [{ role: "user", content: req.user }],
  });
  const text = message.content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("\n");
  return { text, provider: "anthropic", model };
}

async function callGemini(req: LlmRequest, model: string, key: string | undefined): Promise<LlmResponse> {
  if (!key) throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is required when LLM_PROVIDER=gemini");
  const { GoogleGenerativeAI } = await import("@google/generative-ai");
  const client = new GoogleGenerativeAI(key);
  const m = client.getGenerativeModel({ model, systemInstruction: req.system });
  const result = await m.generateContent(req.user);
  const text = result.response.text();
  return { text, provider: "gemini", model };
}
