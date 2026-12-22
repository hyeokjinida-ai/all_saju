// 귀신사주 유료 결과지 검사기를 저장된 마크다운 파일에 돌린다(AI 호출 없음).
//   tsx scripts/check-guisin-result.ts <결과.md> [--json 저장경로]
import fs from "node:fs";
import { checkGuisinMarkdown } from "../src/lib/saju/guisin-check";

const file = process.argv[2];
if (!file) {
  console.error("사용법: tsx scripts/check-guisin-result.ts <결과.md> [--json out.json]");
  process.exit(2);
}
const md = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const r = checkGuisinMarkdown(md);
const s = r.stats;
console.log(`편 ${s.chapters} · 머리 줄 있는 편 ${s.heads} · 글자(공백 빼고) ${s.charsNoSpace}`);
console.log(`문장 ${s.sentences} · 40자 넘는 문장 ${s.longSentences} (${(s.longRatio * 100).toFixed(1)}%)`);
console.log(`사주 용어 본문 ${s.jargonBody} · 머리 줄 ${s.jargonHead} — ${s.jargonTerms.map((t) => `${t.term}${t.n}`).join(" ")}`);
console.log(`끝맺음: 사투리 표지 ${s.dialect} · 반말 ~다·~라 ${s.plainBanmal} · 표준어 ${s.standard} · 서울 반말 ${s.seoul} · 「~기라」 최대 연속 ${s.giraMax}`);
console.log(
  `본문 말투: 문장 ${s.bodySentences} · 할매 입말 끝맺음 ${s.bodySpoken} (${(s.spokenRatio * 100).toFixed(1)}%) · 글말 「~다」 ${s.bodyWrittenDa} (${(s.writtenDaRatio * 100).toFixed(1)}%)`,
);
if (s.standardSamples.length) console.log(`  표준어 예: ${s.standardSamples.join(" / ")}`);
console.log(`금지어: ${s.stiff.map((t) => `${t.term}${t.n}`).join(" ") || "없음"}`);
console.log(`hard ${r.hard.length}`);
for (const h of r.hard) console.log(`  HARD ${h}`);
console.log(`warn ${r.warn.length}`);
for (const w of r.warn) console.log(`  warn ${w}`);
const j = process.argv.indexOf("--json");
if (j > 0 && process.argv[j + 1]) fs.writeFileSync(process.argv[j + 1], JSON.stringify(r, null, 2));
process.exitCode = r.hard.length ? 1 : 0;
