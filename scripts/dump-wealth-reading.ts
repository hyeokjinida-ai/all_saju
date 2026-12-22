// 재물운 사주 8부 — 만세력 캐시(analysis.json)로 결과 글을 뽑아 본다(AI·DB·네트워크 0).
//  node node_modules/tsx/dist/cli.mjs scripts/dump-wealth-reading.ts <analysis.json> <생일 YYYY-MM-DD> <시각 HH:MM|-> <female|male> <out.json>
// W33 — 전/후 문구 비교용. 저장 글과 같은 조립 함수(composeWealthResult)를 쓴다.
import fs from "node:fs";

process.env.NEXT_PUBLIC_SITE_URL ??= "http://localhost:3000";
process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ??= "placeholder";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://YOUR_PROJECT.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "placeholder";
process.env.SUPABASE_SECRET_KEY = "placeholder";

async function main() {
  const [file, birthDate, time, gender, out] = process.argv.slice(2);
  const { ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  const { composeWealthResult, parseWealthMarkdown, wealthViewFor } = await import("../src/lib/saju/wealth-result");
  const analysis = JSON.parse(fs.readFileSync(file, "utf8"));
  const input = { birthDate, birthTime: time === "-" ? null : time, timeUnknown: time === "-", gender: gender as "female" | "male", calendar: "solar" as const };
  const myeongsik = ganjiToMyeongsik(analysis);
  if (!myeongsik) throw new Error("ganji missing");
  const view = wealthViewFor(input, analysis, myeongsik);
  const { markdown, facts } = composeWealthResult(input, analysis, view);
  const parsed = parseWealthMarkdown(markdown);
  fs.writeFileSync(out, JSON.stringify({ input, oneLiners: parsed.map((c) => c.oneLine), chapters: parsed.map((c) => ({ no: c.no, title: c.title, paragraphs: c.paragraphs })), facts, markdown }, null, 1));
  console.log(out, parsed.length, "부");
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
