// 귀신 열두 종 사전 검사 — 말투(W18 검사기 그대로) · 사주 용어 · 굳은 말 · 원조/천기문/나무위키 글과 6글자 겹침 · 칸마다 같은 틀 (AI 호출 없음)
//   node node_modules/tsx/dist/cli.mjs scripts/guisin-ghost-check.ts
// W32(12/22): 겹침 자를 8글자 → 6글자로 줄이고 나무위키 100문서(해시)를 더했다. use·정체·언제부터 칸이 한 틀로 찍히면 hard.
// W36: 무료에 새로 나가는 「장면 앞부분」(free.scene·lead)과 할매 받는 말(guisin-reveal-talk.ts)도 같은 검사 + 이름·한자 새는지 · 장면이 언제부터 칸에서 왔는지.
// W55: 원조 순서 무료 화면의 새 말 — 귀신마다 찌르는 말(sting)·막고 선 자리 셋(돈·사람 문장 전체·때), 추켜세움 줄, 다리 넉 줄·할매 한마디·차례 설명도 같은 검사.
//      귀신끼리 찌르는 말·자리 문장이 한 틀(이름만 바꾼 꼴)이면 hard.
import { GUISIN_GHOST_LIST } from "../src/lib/saju/guisin-ghosts";
import { GUISIN_BRIDGE_LINES, GUISIN_FREE_TALK, GUISIN_REVEAL_TALK, GUISIN_STORY_TALK, GUISIN_TOC_SHORT } from "../src/lib/saju/guisin-reveal-talk";
import { GUISIN_GHOST_COPY, GUISIN_PRAISE_LINES } from "../src/lib/saju/guisin-free-copy";
import { isStandardEnding, isWrittenDa, isSeoulBanmal, isSpokenEnding, jargonHits, stiffHits, sentencesOf, GUISIN_SENTENCE_MAX } from "../src/lib/saju/guisin-check";
import { loadOverlapIndex, overlapHits, OVERLAP_N } from "./guisin-overlap";

const idx = loadOverlapIndex();

/** 12/24 귀신마다 다른 무료 이야기 — 칸마다 한 줄로 이어서 본다({n}은 「세」로 채운다) */
const storyOf = (id: (typeof GUISIN_GHOST_LIST)[number]["id"]): [string, string][] => {
  const { sting2, bridge, why } = GUISIN_GHOST_COPY[id];
  return [["찌른 뒤", sting2], ...Object.entries(bridge), ...Object.entries(why)].map(([k, t]) => [`이야기 ${k}`, t!.replace(/\n/g, " ").replaceAll("{n}", "세")]);
};

let hard = 0;
const rows: string[] = [];
for (const g of GUISIN_GHOST_LIST) {
  const fields: [string, string][] = [
    ["한 줄", g.line], ["버릇", g.habit], ["부리는 법 한 줄", g.use],
    ["정체", g.paid.identity], ["언제부터", g.paid.since], ["부리는 법", g.paid.howTo],
    ["무료 장면", g.free.scene],
    ["찌르는 말", g.sting.replace(/\n/g, " ")],
    ["돈 자리", `${g.seats.money.pre} ${g.seats.money.ans} ${g.seats.money.post}`],
    ["사람 자리", `${g.seats.people.pre} ${g.seats.people.ans} ${g.seats.people.post}`],
    ["때 자리", g.seats.time],
    ...storyOf(g.id),
  ];
  for (const [label, text] of fields) {
    const issues: string[] = [];
    const sents = label === "버릇" ? [] : sentencesOf(text);
    for (const s of sents) {
      if (isStandardEnding(s)) issues.push(`표준어 끝맺음: ${s}`);
      if (isSeoulBanmal(s) && !isSpokenEnding(s)) issues.push(`서울 반말: ${s}`);
      // 무료 이야기는 화면에서 세 줄로 끊어 보인다 — 문장 길이 대신 아래에서 줄 길이를 본다
      if (s.length > GUISIN_SENTENCE_MAX && !label.startsWith("이야기")) issues.push(`${s.length}자 문장: ${s}`);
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
  const freeText = [g.line, g.free.scene, g.free.lead, g.sting, g.seats.money.pre, g.seats.money.post, g.seats.people.pre, g.seats.people.post, g.seats.time, ...storyOf(g.id).map(([, t]) => t)].join(" ");
  const leak = [g.name, g.hanja, ...[...g.hanja]].filter((w) => w && freeText.includes(w));
  if (leak.length) { hard++; rows.push(`HARD ${g.name} 무료 글에 이름 샘: ${leak.join("·")}`); }
  const plain = (t: string) => t.replace(/[^가-힣]/g, "");
  if (!plain(g.paid.since).includes(plain(g.free.scene).slice(0, 8))) { hard++; rows.push(`HARD ${g.name} 무료 장면이 언제부터 칸과 다름`); }
  const leadHits = overlapHits(g.free.lead, idx);
  if (leadHits.length) { hard++; rows.push(`HARD ${g.name} 무료 이어짐 ${OVERLAP_N}글자 겹침`); }
  for (const [k, t] of Object.entries({ sting2: GUISIN_GHOST_COPY[g.id].sting2, ...GUISIN_GHOST_COPY[g.id].bridge, ...GUISIN_GHOST_COPY[g.id].why }))
    for (const ln of t!.split("\n")) if (ln.replace(/\s/g, "").replace("{n}", "세").length > 14) { hard++; rows.push(`HARD ${g.name} ${k} 화면 줄이 14자 넘음: ${ln}`); }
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
// W55 귀신끼리 같은 틀 — 찌르는 말은 「근데 …제?」로 같이 시작하고 끝나니, 가운데 말(첫 6글자·끝 6글자)이 겹치면 hard. 자리 문장 앞말도 같다.
const sameKey = (label: string, pick: (g: (typeof GUISIN_GHOST_LIST)[number]) => string) => {
  const seen = new Map<string, string[]>();
  for (const g of GUISIN_GHOST_LIST) { const k = pick(g); if (k) seen.set(k, [...(seen.get(k) ?? []), g.name]); }
  for (const [k, names] of seen) if (names.length > 1) { hard++; rows.push(`HARD 같은 틀 ${label} 「${k}」 ${names.join("·")}`); }
};
const core = (t: string) => t.replace(/^근데\s*/, "").replace(/[^가-힣]/g, "");
sameKey("찌르는 말 앞", (g) => core(g.sting).slice(0, 6));
sameKey("찌르는 말 끝", (g) => core(g.sting).slice(-6));
sameKey("돈 앞말", (g) => g.seats.money.pre.replace(/[^가-힣]/g, "").slice(0, 6));
sameKey("사람 앞말", (g) => g.seats.people.pre.replace(/[^가-힣]/g, "").slice(0, 6));
sameKey("때", (g) => g.seats.time.replace(/[^가-힣]/g, "").slice(0, 6));
// W36 할매 받는 말 — 열두 종 공통 · W55 무료 화면 공통 말(다리 넉 줄 · 할매 한마디 · 차례 설명 · 추켜세움 줄)
const COMMON: [string, string][] = [
  ...Object.entries(GUISIN_REVEAL_TALK),
  ["이야기 금빛", GUISIN_STORY_TALK.gold.replace(/\n/g, " ")], ["이야기 왜", GUISIN_STORY_TALK.whyHead], ["몇 편", GUISIN_STORY_TALK.inChapter(3)],
  ...GUISIN_BRIDGE_LINES.map((t, i) => [`다리 ${i + 1}`, t.replace(/\n/g, " ")] as [string, string]),
  ...Object.entries(GUISIN_FREE_TALK).map(([k, t]) => [`무료 ${k}`, t.replace(/\n/g, " ")] as [string, string]),
  ...Object.entries(GUISIN_TOC_SHORT).map(([k, t]) => [`차례 ${k}`, t] as [string, string]),
  ...GUISIN_PRAISE_LINES.map((t, i) => [`추켜세움 ${i + 1}`, t.replace(/\n/g, " ").replaceAll("{chars}", "여덟").replaceAll("{n}", "세")] as [string, string]),
];
/** 지시서(W55 1~6번)·확정 시안에 글자 그대로 있는 말 */
const SPEC_TEXT = new Set<string>([
  ...GUISIN_BRIDGE_LINES.map((t) => t.replace(/\n/g, " ")),
  GUISIN_FREE_TALK.hero, GUISIN_FREE_TALK.seatsHead, GUISIN_FREE_TALK.seatsHeadRed, GUISIN_REVEAL_TALK.heard, GUISIN_REVEAL_TALK.name,
]);
for (const [label, text] of COMMON) {
  const issues: string[] = [];
  // 차례 설명·칭찬 줄은 12/24 확정 글이다 — 이름씨로 끝난 「~해」·「몬 본다」 하나는 말투 걸림을 참고로만 적는다(겹침은 그대로 hard)
  const tone = /^(차례|추켜세움)/.test(label);
  for (const sent of sentencesOf(text.replace("███", "칸"))) {
    if (isStandardEnding(sent)) issues.push(`표준어 끝맺음: ${sent}`);
    if (isSeoulBanmal(sent) && !isSpokenEnding(sent)) issues.push(`서울 반말: ${sent}`);
  }
  if (sentencesOf(text).filter(isWrittenDa).length) issues.push("글말 「~다」");
  if (tone && issues.length) rows.push(`참고 말투 ${label}: ${issues.splice(0).join(" / ")}`);
  if (/카는 놈|불렀다/.test(text)) issues.push("천기문 「카는 놈 / 불렀다」 꼴");
  const hits = overlapHits(text, idx);
  // W55 지시서·확정 시안(s2.html)에 글자 그대로 적힌 말은 겹침을 참고로만 적는다(뜻은 눈으로 대조 — 보고서에 남김). 말투 걸림은 그대로 hard.
  if (hits.length && SPEC_TEXT.has(text)) rows.push(`참고 지시 문구 ${label}: ${OVERLAP_N}글자 겹침 ${hits.map((h) => `${h.src}「${h.gram}」`).join(", ")}`);
  else if (hits.length) issues.push(`${OVERLAP_N}글자 겹침: ${hits.map((h) => `${h.src}「${h.gram}」`).join(", ")}`);
  if (issues.length) { hard += issues.length; rows.push(`HARD 할매 받는 말 ${label}: ${issues.join(" / ")}`); }
}
console.log(`참고 글 ${idx.originFiles}개 · 원조 ${OVERLAP_N}글자 조각 ${idx.origin.size.toLocaleString()}개 · 나무위키 조각 ${idx.namu.size.toLocaleString()}개`);
for (const r of rows) console.log(r);
console.log(`귀신 ${GUISIN_GHOST_LIST.length}종 · hard ${hard}`);
process.exitCode = hard ? 1 : 0;
