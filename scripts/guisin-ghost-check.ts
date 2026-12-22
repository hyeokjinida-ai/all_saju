// 귀신 열두 종 사전 검사 — 말투(W18 검사기 그대로) · 사주 용어 · 굳은 말 · 원조/천기문/나무위키 글과 6글자 겹침 · 칸마다 같은 틀 (AI 호출 없음)
//   node node_modules/tsx/dist/cli.mjs scripts/guisin-ghost-check.ts
// W32(12/22): 겹침 자를 8글자 → 6글자로 줄이고 나무위키 100문서(해시)를 더했다. use·정체·언제부터 칸이 한 틀로 찍히면 hard.
// W36: 무료에 새로 나가는 「장면 앞부분」(free.scene·lead)과 할매 받는 말(guisin-reveal-talk.ts)도 같은 검사 + 이름·한자 새는지 · 장면이 언제부터 칸에서 왔는지.
import { GUISIN_GHOST_LIST } from "../src/lib/saju/guisin-ghosts";
import { GUISIN_REVEAL_TALK } from "../src/lib/saju/guisin-reveal-talk";
import { isStandardEnding, isWrittenDa, isSeoulBanmal, isSpokenEnding, jargonHits, stiffHits, sentencesOf, GUISIN_SENTENCE_MAX } from "../src/lib/saju/guisin-check";
import { loadOverlapIndex, overlapHits, OVERLAP_N } from "./guisin-overlap";

const idx = loadOverlapIndex();

let hard = 0;
const rows: string[] = [];
for (const g of GUISIN_GHOST_LIST) {
  const fields: [string, string][] = [
    ["한 줄", g.line], ["버릇", g.habit], ["부리는 법 한 줄", g.use],
    ["정체", g.paid.identity], ["언제부터", g.paid.since], ["부리는 법", g.paid.howTo],
    ["무료 장면", g.free.scene],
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
    const hits = overlapHits(text, idx);
    if (hits.length) issues.push(`${OVERLAP_N}글자 겹침: ${hits.map((h) => `${h.src}「${h.gram}」`).join(", ")}`);
    if (issues.length) { hard += issues.length; rows.push(`HARD ${g.name} ${label}: ${issues.join(" / ")}`); }
  }
  // W36 무료에 나가는 말(한 줄·장면·이어짐)에 이름·한자가 새면 hard · 장면은 언제부터 칸에서 가져온 것이어야 한다
  const freeText = [g.line, g.free.scene, g.free.lead].join(" ");
  const leak = [g.name, g.hanja, ...[...g.hanja]].filter((w) => w && freeText.includes(w));
  if (leak.length) { hard++; rows.push(`HARD ${g.name} 무료 글에 이름 샘: ${leak.join("·")}`); }
  const plain = (t: string) => t.replace(/[^가-힣]/g, "");
  if (!plain(g.paid.since).includes(plain(g.free.scene).slice(0, 8))) { hard++; rows.push(`HARD ${g.name} 무료 장면이 언제부터 칸과 다름`); }
  const leadHits = overlapHits(g.free.lead, idx);
  if (leadHits.length) { hard++; rows.push(`HARD ${g.name} 무료 이어짐 ${OVERLAP_N}글자 겹침`); }
  // 이름 조사
  const c = g.name.charCodeAt(g.name.length - 1);
  const bat = (c - 0xac00) % 28 > 0;
  if ((bat ? "이라" : "라") !== g.particle) { hard++; rows.push(`HARD ${g.name} 조사 ${g.particle}`); }
}
// 같은 틀 — W31 에서 잡은 세 틀이 두 종 넘게 나오면 hard
const FRAMES: [string, RegExp, (g: (typeof GUISIN_GHOST_LIST)[number]) => string][] = [
  ["use 「그 ○○을 ○○에 쓰믄」", /^그 .+[을를] .+에 쓰믄/, (g) => g.use],
  ["정체 「니가 ~는 기 이놈 탓인 기라」", /니가 .+(?:기|게) 이놈 (?:탓|짓|버릇|때문)인 기라/, (g) => g.paid.identity],
  ["언제부터 「니가 처음 ~부터 붙었데이」", /^니가 처음 .+부터 (?:붙었|따라왔)데이/, (g) => g.paid.since],
];
for (const [label, re, pick] of FRAMES) {
  const same = GUISIN_GHOST_LIST.filter((g) => re.test(pick(g)));
  if (same.length > 1) { hard++; rows.push(`HARD 같은 틀 ${label} ${same.length}종: ${same.map((g) => g.name).join("·")}`); }
}
const useEnds = new Map<string, string[]>();
for (const g of GUISIN_GHOST_LIST) {
  const k = g.use.replace(/[\s.!?…"“”]+$/g, "").slice(-4);
  useEnds.set(k, [...(useEnds.get(k) ?? []), g.name]);
}
for (const [k, names] of useEnds) if (names.length > 2) { hard++; rows.push(`HARD use 끝 「…${k}」 ${names.length}종: ${names.join("·")}`); }
// W36 할매 받는 말 — 열두 종 공통
for (const [label, text] of Object.entries(GUISIN_REVEAL_TALK)) {
  const issues: string[] = [];
  for (const sent of sentencesOf(text.replace("███", "칸"))) {
    if (isStandardEnding(sent)) issues.push(`표준어 끝맺음: ${sent}`);
    if (isSeoulBanmal(sent) && !isSpokenEnding(sent)) issues.push(`서울 반말: ${sent}`);
  }
  if (sentencesOf(text).filter(isWrittenDa).length) issues.push("글말 「~다」");
  if (/카는 놈|불렀다/.test(text)) issues.push("천기문 「카는 놈 / 불렀다」 꼴");
  const hits = overlapHits(text, idx);
  if (hits.length) issues.push(`${OVERLAP_N}글자 겹침: ${hits.map((h) => `${h.src}「${h.gram}」`).join(", ")}`);
  if (issues.length) { hard += issues.length; rows.push(`HARD 할매 받는 말 ${label}: ${issues.join(" / ")}`); }
}
console.log(`참고 글 ${idx.originFiles}개 · 원조 ${OVERLAP_N}글자 조각 ${idx.origin.size.toLocaleString()}개 · 나무위키 조각 ${idx.namu.size.toLocaleString()}개`);
for (const r of rows) console.log(r);
console.log(`귀신 ${GUISIN_GHOST_LIST.length}종 · hard ${hard}`);
process.exitCode = hard ? 1 : 0;
