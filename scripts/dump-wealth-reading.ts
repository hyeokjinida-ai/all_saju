// 재물운 사주 8부 — 만세력 견본(analysis.json)으로 결과 글을 뽑아 본다(DB 0 · AI 0).
//  node node_modules/tsx/dist/cli.mjs scripts/dump-wealth-reading.ts <analysis.json> <생일> <시각 HH:MM|-> <female|male> <out.json>
import fs from "node:fs";

async function main() {
  const [file, birthDate, time, gender, out] = process.argv.slice(2);
  const { ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  const { composeWealthResult, parseWealthMarkdown, wealthViewFor } = await import("../src/lib/saju/wealth-result");
  const analysis = JSON.parse(fs.readFileSync(file, "utf8"));
  const input = { birthDate, birthTime: time === "-" ? null : time, timeUnknown: time === "-", gender: gender as "female" | "male", calendar: "solar" as const };
  const myeongsik = ganjiToMyeongsik(analysis);
  if (!myeongsik) throw new Error("ganji missing");
  const { markdown, facts } = composeWealthResult(input, analysis, wealthViewFor(input, analysis, myeongsik));
  const parsed = parseWealthMarkdown(markdown);
  fs.writeFileSync(out, JSON.stringify({ input, facts, markdown }, null, 1));
  console.log(out, parsed.length, "부", parsed.flatMap((c) => c.paragraphs).join("").length, "자");
  if (process.argv[7] === "print") console.log(markdown);
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
