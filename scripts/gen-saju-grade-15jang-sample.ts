// 사주 등급 15장 — 실제 만세력·AI로 시험 생성(형님 허락 범위: 3명분, 사람당 AI 호출 12회 이하).
//
//  npx tsx scripts/gen-saju-grade-15jang-sample.ts --out <폴더> [--fetch-only] [--only A,B] [--mock]
//  장만 다시(W15 — 남은 호출로 4·9장만): ... --only A --chapters 4,9 --max-calls 4  → <폴더>/<사람>/chapters.json
//
// 안전장치
//  - DB 클라이언트를 만들지 않는다: Supabase 주소를 자리표시로 덮어써 isSupabaseConfigured()=false 로 만든다
//    (만세력 캐시·호출 기록·주문 쓰기 전부 건너뜀). 그래도 새면 아래 fetch 가드가 끊는다.
//  - 네트워크는 만세력 API 와 AI(OpenAI 호환) 호스트만 허용한다.
//  - 키·토큰 값을 출력하지 않는다.
import fs from "node:fs";
import path from "node:path";

// --env <경로>: 이 사본에 .env.local 이 없을 때 다른 사본의 파일을 이 프로세스 안에서만 읽는다(값은 출력·저장하지 않는다).
const envArg = (() => { const i = process.argv.indexOf("--env"); return i >= 0 ? process.argv[i + 1] : undefined; })();
for (const file of [...(envArg ? [envArg] : []), ".env.local", ".env"]) {
  try { process.loadEnvFile(file); } catch { /* 다음 파일 */ }
}
// 공개 env 검사(zod)가 모듈을 읽을 때 굳는다 — 비어 있으면 자리표시(결제·사이트 주소는 이 스크립트가 쓰지 않는다)
process.env.NEXT_PUBLIC_SITE_URL ??= "http://localhost:3000";
process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ??= "placeholder";
// ⚠ DB 차단 — 운영 DB 주소가 .env.local 에 있어도 쓰지 않는다.
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://YOUR_PROJECT.supabase.co";
process.env.SUPABASE_SECRET_KEY = "placeholder";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "placeholder";

const args = process.argv.slice(2);
const arg = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const OUT = arg("--out") ?? "D:/saju_w10/시험생성";
const FETCH_ONLY = args.includes("--fetch-only");
const MOCK = args.includes("--mock");
const ONLY = (arg("--only") ?? "").split(",").filter(Boolean);
const MAX_CALLS = Number(arg("--max-calls") ?? 12);
const CHAPTERS = (arg("--chapters") ?? "").split(",").map(Number).filter(Boolean);
const SHORT = args.includes("--short"); // 폴더 이름을 A·B·C 로(W15 대장 지시 「말투개선\A\」)

export const PEOPLE = [
  { key: "A_여성1993", name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false, gender: "female" as const, calendar: "solar" as const },
  { key: "B_남성1986", name: "검수", birthDate: "1986-09-03", birthTime: "07:40", timeUnknown: false, gender: "male" as const, calendar: "solar" as const },
  { key: "C_시간모름1978", name: "검수", birthDate: "1978-08-14", birthTime: "", timeUnknown: true, gender: "female" as const, calendar: "solar" as const },
];

function guardNetwork() {
  const allowed = new Set<string>();
  for (const v of [process.env.SAJU_API_URL]) { try { if (v) allowed.add(new URL(v).host); } catch { /* */ } }
  allowed.add("api.openai.com"); allowed.add("api.deepseek.com");
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const host = new URL(url).host;
    if (!allowed.has(host)) throw new Error(`차단된 네트워크 호출: ${host}`);
    return original(input, init);
  }) as typeof fetch;
}

async function main() {
  guardNetwork();
  const { isSupabaseConfigured } = await import("../src/lib/env");
  if (isSupabaseConfigured()) throw new Error("DB 차단 실패 — 중단");
  const { fetchSajuAnalysis, ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  const { buildResultView } = await import("../src/lib/saju/result-view");
  const { buildSajuGrade } = await import("../src/lib/saju/grade");
  const paid = FETCH_ONLY ? null : {
    ...(await import("../src/lib/saju-grade/paid/facts")),
    ...(await import("../src/lib/saju-grade/paid/generate")),
    ...(await import("../src/lib/saju-grade/paid/markdown")),
    ...(await import("../src/lib/saju-grade/paid/mock")),
  };

  fs.mkdirSync(OUT, { recursive: true });
  for (const p of PEOPLE) {
    if (ONLY.length && !ONLY.includes(p.key.split("_")[0])) continue;
    const dir = path.join(OUT, SHORT ? p.key.split("_")[0] : p.key);
    fs.mkdirSync(dir, { recursive: true });
    const analysisFile = path.join(dir, "analysis.json");
    let analysis;
    if (fs.existsSync(analysisFile)) {
      analysis = JSON.parse(fs.readFileSync(analysisFile, "utf8"));
      console.log(`[${p.key}] 만세력 캐시 사용`);
    } else {
      const [y, m, d] = p.birthDate.split("-");
      const [hh, mm] = p.timeUnknown ? [] : p.birthTime.split(":");
      analysis = await fetchSajuAnalysis({
        birthYear: y, birthMonth: String(+m), birthDay: String(+d),
        ...(p.timeUnknown ? {} : { birthHour: String(+hh), birthMinute: String(+mm) }),
        calendarType: (p.calendar as string) === "lunar" ? "음력" : "양력", gender: p.gender,
      }, [], { source: "manual" });
      fs.writeFileSync(analysisFile, JSON.stringify(analysis, null, 1));
      console.log(`[${p.key}] 만세력 1회 호출 → analysis.json`);
    }
    if (FETCH_ONLY || !paid) continue;
    const { buildGradeFacts, generateGradePaidResult, renderGradeResultMarkdown, mockGradeLlm } = paid;
    const myeongsik = ganjiToMyeongsik(analysis);
    if (!myeongsik) throw new Error("ganji missing");
    const view = buildResultView({ myeongsik, rawAnalysis: analysis, name: p.name, birthDate: p.birthDate,
      birthTime: p.timeUnknown ? null : p.birthTime, timeUnknown: p.timeUnknown, gender: p.gender, calendar: p.calendar,
      concerns: [], showScores: true, showDaeun: false });
    const grade = buildSajuGrade({ analysis, view, name: p.name, gender: p.gender, birthDate: p.birthDate,
      birthTime: p.timeUnknown ? null : p.birthTime, calendar: p.calendar });
    const facts = buildGradeFacts({ analysis, grade, input: p, now: new Date() });
    fs.writeFileSync(path.join(dir, "facts.json"), JSON.stringify(facts, null, 1));
    const t0 = Date.now();
    if (CHAPTERS.length) {
      const part = await paid.generateGradeChapters({ facts, nos: CHAPTERS, maxCalls: MAX_CALLS, llm: MOCK ? mockGradeLlm() : undefined,
        log: (m) => console.log(`[${p.key}] ${m}`) });
      const ms = Date.now() - t0;
      fs.writeFileSync(path.join(dir, "chapters.json"), JSON.stringify(part.chapters.map((c) => c && { ...c.ch, check: c.check }), null, 1));
      fs.writeFileSync(path.join(dir, "run.json"), JSON.stringify({ chapters: CHAPTERS, calls: part.calls, usage: part.usage, units: part.units, ms, mock: MOCK }, null, 1));
      console.log(`[${p.key}] 장만 끝 · ${(ms / 1000).toFixed(1)}초 · 호출 ${part.calls}회 · hard ${part.chapters.map((c) => c?.check.hard.length ?? "없음").join("/")}`);
      continue;
    }
    const out = await generateGradePaidResult({ facts, maxCalls: MAX_CALLS, llm: MOCK ? mockGradeLlm() : undefined,
      log: (m) => console.log(`[${p.key}] ${m}`) });
    const ms = Date.now() - t0;
    fs.writeFileSync(path.join(dir, "result.json"), JSON.stringify(out.result, null, 1));
    fs.writeFileSync(path.join(dir, "result.md"), renderGradeResultMarkdown(out.result));
    fs.writeFileSync(path.join(dir, "run.json"), JSON.stringify({ ...out.stats, ms, mock: MOCK }, null, 1));
    console.log(`[${p.key}] 끝 · ${(ms / 1000).toFixed(1)}초 · 호출 ${out.stats.calls}회 · 다시 쓴 장 ${out.stats.rewrites} · pending ${out.stats.pending}`);
  }
}
main().catch((e) => { console.error(e instanceof Error ? (e.stack ?? e.message) : e); process.exitCode = 1; });
