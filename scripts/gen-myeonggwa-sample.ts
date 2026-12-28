// =====================================================
// 명과학 견본 뽑기 — DB 없이, 결제 뒤 풀이와 **같은 길**로 한 권씩 쓴다(12/28)
// =====================================================
// 길: buildMgVolumeFacts → keyFacts(공통 + 이 권 바탕) → buildChapterPrompts(monthPlan·chapterFacts)
//     → generateByChapters → normalizeResultVoice → stripJari → insertCalendar  (generate-result buildAndSaveOne 의 명과학 갈래와 같다)
// DB 는 건드리지 않는다: 만세력 응답은 미리 받아 둔 JSON 을 읽고, 저장은 md 파일로만 한다.
// 키는 다른 폴더 .env.local 에서 **LLM 키만** 읽어 쓴다(출력하지 않는다). DB·결제 키는 읽지 않는다.
//
// 쓰는 법:
//   node --import tsx scripts/gen-myeonggwa-sample.ts --raw <만세력.json> --gender female --birth 1971-05-18 --time - \
//        --name 견본여성 --slugs mg-life,mg-guard --out D:/saju_mg_1228/견본 --facts D:/saju_mg_1228/_A작업/facts --env D:/saju_w24/all_saju/.env.local
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const arg = (k: string, d = "") => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] ?? d : d;
};
const envPath = arg("env");
if (envPath) {
  const ALLOW = /^(LLM_PROVIDER|LLM_MODEL|OPENAI_API_KEY|ANTHROPIC_API_KEY|GOOGLE_GENERATIVE_AI_API_KEY|DEEPSEEK_API_KEY|NEXT_PUBLIC_SITE_URL)$/;
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && ALLOW.test(m[1]) && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
// env.ts 검사를 넘기기 위한 자리값 — 이 스크립트는 DB·결제를 부르지 않는다
for (const [k, v] of Object.entries({
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000", NEXT_PUBLIC_SUPABASE_URL: "http://localhost", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "unused",
  NEXT_PUBLIC_TOSS_CLIENT_KEY: "unused", SUPABASE_SECRET_KEY: "unused", TOSS_SECRET_KEY: "unused",
})) if (!process.env[k]) process.env[k] = v;

async function main() {
  const { buildKeyFactsBlock, formatSajuCompact, ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  const { buildChapterPrompts } = await import("../src/lib/saju/prompt");
  const { generateByChapters } = await import("../src/lib/saju/llm");
  const { normalizeResultVoice } = await import("../src/lib/saju/normalize-voice");
  const { buildMgVolumeFacts, insertCalendar, stripJari, mgReviser, ensureBasisLines, polishMgText } = await import("../src/lib/saju/myeonggwa-facts");
  const { mgVolumeOf } = await import("../src/lib/saju/myeonggwa");
  const { countPendingChapters } = await import("../src/lib/saju/chapters");
  const { llmCostKrw } = await import("../src/config/pnl");

  const analysis = JSON.parse(readFileSync(arg("raw"), "utf8"));
  const gender = arg("gender", "female") as "male" | "female";
  const birth = arg("birth");
  const time = arg("time", "-");
  const timeUnknown = time === "-";
  const name = arg("name") || null;
  const label = arg("label", name ?? "견본");
  const out = arg("out");
  const factsDir = arg("facts");
  mkdirSync(out, { recursive: true });
  if (factsDir) mkdirSync(factsDir, { recursive: true });

  const [y, mo, d] = birth.split("-");
  const birthInfo = {
    birthYear: y, birthMonth: String(+mo), birthDay: String(+d),
    ...(timeUnknown ? {} : { birthHour: String(+time.split(":")[0]), birthMinute: String(+time.split(":")[1]) }),
    calendarType: "양력" as const, gender,
  };
  const myeongsik = ganjiToMyeongsik(analysis);
  if (!myeongsik) throw new Error("ganji missing");
  const manseryeokText = formatSajuCompact(analysis, birthInfo as never);
  const baseKeyFacts = buildKeyFactsBlock(analysis, birthInfo as never);

  const summary: Record<string, unknown>[] = [];
  for (const slug of arg("slugs").split(",").filter(Boolean)) {
    const vol = mgVolumeOf(slug);
    const mg = buildMgVolumeFacts(slug, analysis, { gender }, { bought: arg("slugs").split(",").filter(Boolean) }); // 한 번에 뽑는 권 = 한 주문에서 산 권
    if (!vol || !mg) throw new Error(`not a volume: ${slug}`);
    const keyFacts = [baseKeyFacts, mg.keyFacts].filter(Boolean).join("\n\n");
    const { title, chapters } = buildChapterPrompts({
      productSlug: slug, productName: `명운록 명과학 ${vol.key}`, name, myeongsik: myeongsik as never, manseryeokText,
      birthDate: birth, birthTime: timeUnknown ? null : time, timeUnknown, gender, concerns: [`[권] ${vol.key}`],
      keyFacts, monthPlan: mg.monthPlan, chapterFacts: mg.chapterFacts,
    });
    if (process.argv.includes("--dump-prompts")) {
      writeFileSync(join(factsDir || out, `${label}_${slug}_prompts.txt`), chapters.map((c, i) => `===== ${i + 1}\n[SYSTEM]\n${c.system}\n\n[USER]\n${c.user}`).join("\n\n"), "utf8");
    }
    if (process.argv.includes("--dry")) continue;
    const t0 = Date.now();
    const llm = await generateByChapters(title, chapters, { revise: mgReviser(slug, mg, name), maxRevise: Number(process.env.MG_MAX_REVISE ?? 3), familyTopic: slug === "mg-child" }); // generate-result 와 같은 옵션
    const ms = Date.now() - t0;
    let text = normalizeResultVoice(llm.text, { banmal: false, dialect: false, name }).text;
    const jari = stripJari(text);
    text = ensureBasisLines(insertCalendar(polishMgText(jari.text, name).text, slug, mg.calendarMd), slug, mg); // generate-result 와 같은 순서
    const usage = llm.usage ?? { prompt: 0, cached: 0, completion: 0 };
    const cost = Math.round(llmCostKrw(llm.model ?? "", usage) * 10) / 10;
    const chars = text.replace(/\s/g, "").length;
    const meta = {
      label, slug, key: vol.key, model: `${llm.provider}/${llm.model}`, seconds: Math.round(ms / 100) / 10,
      chars, charsWithSpaces: text.length, chapters: chapters.length, ok: llm.successCount, pending: countPendingChapters(text),
      tokens: usage, costKrw: cost, jariFixed: jari.fixed,
    };
    summary.push(meta);
    const head = [
      `<!-- 명과학 견본 · ${label} · ${vol.key}(${slug}) · ${meta.model} · ${meta.seconds}초 · 공백 뺀 ${chars}자 · 약 ${cost}원 · 장 ${meta.ok}/${meta.chapters} -->`,
      `<!-- 생일 ${birth} ${timeUnknown ? "시간 모름" : time} · ${gender === "female" ? "여성" : "남성"} · 지어낸 견본 생일(실제 손님 아님) · DB 저장 안 함 -->`,
      "",
    ].join("\n");
    writeFileSync(join(out, `${label}_${vol.key}.md`), `${head}${text}\n`, "utf8");
    if (factsDir) {
      writeFileSync(join(factsDir, `${label}_${slug}.json`), JSON.stringify({ meta, past: mg.past, plan: mg.plan, years: mg.years,
        months: mg.months.map(({ raw: _raw, ...m }) => m), monthPlan: mg.monthPlan, chapterFacts: mg.chapterFacts }, null, 1), "utf8");
    }
    console.log(JSON.stringify(meta));
  }
  if (factsDir) writeFileSync(join(factsDir, `${label}_summary_${Date.now()}.json`), JSON.stringify(summary, null, 1), "utf8");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
