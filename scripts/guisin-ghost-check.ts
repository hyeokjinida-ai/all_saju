// 귀신 열두 종 사전 검사 — 말투(W18 검사기 그대로) · 사주 용어 · 굳은 말 · 원조/천기문 글과 8글자 겹침 (AI 호출 없음)
//   npx tsx scripts/guisin-ghost-check.ts
import fs from "node:fs";
import path from "node:path";
import { GUISIN_GHOST_LIST } from "../src/lib/saju/guisin-ghosts";
import { isStandardEnding, isWrittenDa, isSeoulBanmal, isSpokenEnding, jargonHits, stiffHits, sentencesOf, GUISIN_SENTENCE_MAX } from "../src/lib/saju/guisin-check";

const REF_ROOT = "D:/saju_funnel_1222/귀신종류_레퍼런스_1222";
const N = 8;

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!e.name.startsWith("_")) walk(p, out); }
    else if (/\.(txt|json|js|md)$/i.test(e.name)) out.push(p);
  }
  return out;
}

// 원조(토속사주) 사전 원문·무료 결과 글 + 천기문 v280 글 전부
const files = walk(REF_ROOT).filter((f) => !f.endsWith("정리.md"));
const norm = (s: string) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/[^가-힣一-鿿]/g, "");
const grams = new Set<string>();
for (const f of files) {
  const t = norm(fs.readFileSync(f, "utf8"));
  for (let i = 0; i + N <= t.length; i++) grams.add(t.slice(i, i + N));
}

let hard = 0;
const rows: string[] = [];
for (const g of GUISIN_GHOST_LIST) {
  const fields: [string, string][] = [
    ["한 줄", g.line], ["버릇", g.habit], ["부리는 법 한 줄", g.use],
    ["정체", g.paid.identity], ["언제부터", g.paid.since], ["부리는 법", g.paid.howTo],
  ];
  for (const [label, text] of fields) {
    const issues: string[] = [];
    const sents = label === "버릇" ? [] : sentencesOf(text);
    for (const s of sents) {
      if (isStandardEnding(s)) issues.push(`표준어 끝맺음: ${s}`);
      if (isSeoulBanmal(s) && !isSpokenEnding(s)) issues.push(`서울 반말: ${s}`);
      if (s.length > GUISIN_SENTENCE_MAX) issues.push(`${s.length}자 문장: ${s}`);
    }
    const written = sents.filter(isWrittenDa).length;
    if (written > 1) issues.push(`글말 「~다」 ${written}번`);
    if (label === "한 줄" && written) issues.push("한 줄이 글말 「~다」로 끝남");
    const jg = jargonHits(text);
    if (jg.length) issues.push(`사주 용어: ${jg.map((x) => x.term).join("·")}`);
    const st = stiffHits(text);
    if (st.length) issues.push(`굳은 말: ${st.map((x) => x.term).join("·")}`);
    const t = norm(text);
    const hits = new Set<string>();
    for (let i = 0; i + N <= t.length; i++) if (grams.has(t.slice(i, i + N))) hits.add(t.slice(i, i + N));
    if (hits.size) issues.push(`8글자 겹침: ${[...hits].join(", ")}`);
    if (issues.length) { hard += issues.length; rows.push(`HARD ${g.name} ${label}: ${issues.join(" / ")}`); }
  }
  // 이름 조사
  const c = g.name.charCodeAt(g.name.length - 1);
  const bat = (c - 0xac00) % 28 > 0;
  if ((bat ? "이라" : "라") !== g.particle) { hard++; rows.push(`HARD ${g.name} 조사 ${g.particle}`); }
}
console.log(`참고 글 ${files.length}개 · 8글자 조각 ${grams.size.toLocaleString()}개`);
for (const r of rows) console.log(r);
console.log(`귀신 ${GUISIN_GHOST_LIST.length}종 · hard ${hard}`);
process.exitCode = hard ? 1 : 0;
