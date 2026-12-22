// =====================================================
// 귀신사주 유료 결과지 검사기 (W18, 2026-12-22)
// =====================================================
// 형님 「말투도 검수해. 문장도 간결하게 직관적으로」 — 기계로 세는 것:
//  ① 사주 용어 — 본문(찬찬히 더 들어 볼래)과 머리 줄(말풍선·결론·한마디·할 일·하지 마라). 표(명식표)는 검사 밖.
//  ② 40자 넘는 문장 비율 — 공백 포함, 굵게·형광펜 표시를 걷어 낸 문장 길이. 소제목 줄은 문장으로 안 센다.
//  ③ 표준어 끝맺음(~니다·~요·~시오) 섞임 — 할매는 사투리 반말 한 사람이다. 고정 문구(버튼·딱지·제목)에도 건다.
//  ④ 금지어 — AI가 잘 쓰는 굳은 말(흐름·에너지·균형·성장·여정·「~것이 중요하다」 …)
//  ⑤ 편 틀 — 머리 줄이 다 있는가(말풍선 1~2 · 결론 · 한마디 · 할 일 2 · 하지 마라 1), 한마디에 해·달 숫자
//  ⑥ 분량 — 공백 빼고 1만 자 아래면 hard(형님: 줄이지 않는다, 지금 1만 5천 자 안팎)
//  ⑦ 할매 입말 — 본문 문장 끝맺음 중 사투리 입말(~데이·~제·~기라·~거래이·~아이가·~해라·~나? …)이 40% 아래거나
//     글말 「~한다/~이다」가 50%를 넘으면 hard(조정 12/22: 첫 견본 709문장 중 사투리 27 — 「할매가 아니라 해설자」).
//  ⑧ 끝맺음 돌려 쓰기(v2c 손질 12/22) — 같은 끝맺음 세 문장 연달아(단락 넘어도 이어 셈) hard,
//     한 단락에 같은 끝맺음 세 번 · 「아이데이」 겹침 · 존대 「~니더」 · 남 일에 붙은 「~꾸마」(가벼워지꾸마)는 warn.
//  ⑨ 「~가 아니라 ~다」 뒤집기(W32 12/22, 나무위키 100문서 1만 자당 5.4 · 고치기 전 결과지 6.8~9.7) —
//     한 권 한글 1만 자당 6번 넘으면 hard, 한 편에 두 번 넘게 쓰면 그 편을 다시 쓴다.
// hard 가 하나라도 있으면 그 편을 한 번 다시 쓴다(generate-result.ts). 그래도 남으면 그대로 보고한다.

import { splitChapters, isPendingChapter } from "./chapters";
import { GUISIN_CHAPTERS } from "./guisin";
import { GUISIN_COPY, GUISIN_NEXT, GUISIN_WAIT, parseGuisinChapter, type GuisinHead } from "./guisin-paid";

export type GuisinCheck = { hard: string[]; warn: string[] };

/** 문장 하나 길이 상한(공백 포함). 넘으면 「긴 문장」 */
export const GUISIN_SENTENCE_MAX = 40;
/** 긴 문장 비율 상한 — 넘으면 hard. 고치기 전 견본은 70%대였다(scripts/check-guisin-result.ts 로 실측). */
export const GUISIN_LONG_RATIO_MAX = 0.3;
/** 분량 하한(공백 빼고) — 아래면 hard */
export const GUISIN_MIN_CHARS = 10000;
/** 본문 문장 중 할매 입말 끝맺음 비율 하한 — 아래면 hard */
export const GUISIN_SPOKEN_MIN = 0.4;
/** 본문 문장 중 글말 「~다.」 끝맺음 비율 상한 — 넘으면 hard */
export const GUISIN_WRITTEN_DA_MAX = 0.5;
/** 「~가 아니라/아이라/아니고/게 아니」 뒤집기 — W31 노트와 같은 자 */
export const GUISIN_ANIRA_RE = /아니라|아이라|아니고|게 아니/g;
/** 한 권 한글 1만 자당 뒤집기 상한 — 넘으면 hard */
export const GUISIN_ANIRA_PER10K_MAX = 6;
/** 한 편 뒤집기 상한 — 넘으면 그 편을 다시 쓴다 */
export const GUISIN_ANIRA_CHAPTER_MAX = 1;
export const aniraCount = (text: string) => (text.match(GUISIN_ANIRA_RE) ?? []).length;
const hangulLen = (text: string) => text.replace(/[^가-힣]/g, "").length;

// ── ① 사주 용어 ─────────────────────────────────────────
// 보통 말과 겹치는 것은 뺐다: 상관(직장 상관)·지지(지지하다)·일주일·연주·시주·정화.
// 「세운」은 「계획을 세운」과 겹쳐 뒤 조사로만 잡는다(W15 check.ts 와 같은 자).
const GAN = "갑을병정무기경신임계";
const JI = "자축인묘진사오미신유술해";
const JARGON_RES: [string, RegExp][] = [
  ["일간", /일간/g], ["비겁", /비겁/g], ["비견", /비견/g], ["겁재", /겁재/g], ["식상", /식상(?![하한해했])/g], ["식신", /식신/g],
  ["재성", /재성/g], ["편재", /편재/g], ["정재", /정재/g], ["관성", /관성(?!적)/g], ["편관", /편관/g], ["정관", /정관/g],
  ["인성", /인성/g], ["편인", /(?<!(?:네|니|내|제|우리|누구|자기|남의|한|같은)\s?)편인(?!지|가|데|걸|줄)/g], ["정인", /정인/g], ["십성", /십성/g], ["십신", /십신/g],
  ["신강", /신강/g], ["신약", /신약/g], ["태왕", /태왕/g], ["용신", /용신/g], ["희신", /희신/g], ["기신", /기신/g],
  ["대운", /대운/g], ["세운", /(?<![을를]\s?)세운(?=[이은에의과와을도]|으로|\s?[0-9])/g], ["월운", /월운/g],
  ["원국", /원국/g], ["일주", /일주(?!일)/g], ["월주", /월주/g], ["년주", /년주/g], ["격국", /격국/g], ["오행", /오행/g],
  ["12운성", /12운성|십이운성/g], ["천간", /천간/g], ["지장간", /지장간/g],
  ["일간 이름(무토 등)", /(?:갑|을)목|병화|(?:무|기)토|(?:경|신)금(?!리|고|액|요일)|(?:임|계)수(?![가-힣]*(?:하|해))/g],
  ["간지 이름(병오년 등)", new RegExp(`(?:\\d{4}년\\s?[${GAN}][${JI}])|(?:[${GAN}][${JI}]\\s?(?:대운|세운|년|월|운|일주|해))`, "g")],
];

export function jargonHits(text: string): { term: string; n: number }[] {
  const out: { term: string; n: number }[] = [];
  for (const [term, re] of JARGON_RES) {
    const n = (text.match(re) ?? []).length;
    if (n) out.push({ term, n });
  }
  return out;
}
const total = (hits: { n: number }[]) => hits.reduce((s, h) => s + h.n, 0);

// ── ④ 금지어(굳은 말) ───────────────────────────────────
export const GUISIN_STIFF: [string, RegExp][] = [
  ["~것이 중요", /것이\s?(?:중요|핵심)/g], ["중요합니다", /중요합니다/g], ["흐름", /흐름/g], ["에너지", /에너지/g], ["균형", /균형/g],
  ["성장", /성장/g], ["여정", /여정/g], ["구조", /구조/g], ["기반", /기반/g], ["짜임", /짜임/g], ["장치", /장치/g],
  ["장면", /장면/g], ["선명하게", /선명하게/g], ["방향성", /방향성/g], ["의식적", /의식적/g], ["체계", /체계/g],
  ["잠재력", /잠재력/g], ["내면", /내면(?=[이의을에은도과])/g], ["진정한", /진정한/g], ["시사", /시사(?:하|합|해)/g], ["포트폴리오", /포트폴리오/g],
];
export function stiffHits(text: string): { term: string; n: number }[] {
  const out: { term: string; n: number }[] = [];
  for (const [term, re] of GUISIN_STIFF) {
    const n = (text.match(re) ?? []).length;
    if (n) out.push({ term, n });
  }
  return out;
}

// ── ②③ 문장 ─────────────────────────────────────────────
/** 굵게·형광펜·목록 표시를 걷어 낸 맨글 */
export function plainText(md: string): string {
  return md
    .replace(/==/g, "")
    .replace(/\*\*/g, "")
    .replace(/^\s*[-*>]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "");
}

/** 소제목 줄(굵게만으로 된 한 줄)을 뺀 문장들. 문장 끝은 . ! ? … 또는 줄바꿈. */
export function sentencesOf(md: string): string[] {
  const lines = md.split("\n").filter((l) => {
    const t = l.trim();
    if (!t) return false;
    if (/^\*\*[^*]+\*\*$/.test(t)) return false; // 소제목
    if (/^#{1,6}\s/.test(t)) return false;
    return true;
  });
  const out: string[] = [];
  for (const line of lines) {
    for (const s of plainText(line).split(/(?<=[.!?…])\s+/)) {
      const t = s.trim();
      if (t.replace(/[\s.!?…,"'“”‘’「」]/g, "").length >= 2) out.push(t);
    }
  }
  return out;
}

const tail = (s: string) => s.replace(/[\s.!?…,~"'“”‘’「」『』)\]]+$/g, "");
/** 받침이 ㅂ인 글자인가(습·입·합·됩·갑·봅 …) — 「아니다」는 습니다체가 아니다. */
const hasBieupFinal = (ch: string) => {
  const c = ch.charCodeAt(0) - 0xac00;
  return c >= 0 && c < 11172 && c % 28 === 17;
};
/** 표준어 끝맺음 — 해요체(~요)·습니다체(~ㅂ니다)·~시오. 할매 사투리 「~니더」·「아니다」는 걸리지 않는다. */
export const isStandardEnding = (s: string) => {
  const t = tail(s);
  if (/(?:요|시오)$/.test(t)) return true;
  return t.endsWith("니다") && t.length >= 3 && hasBieupFinal(t[t.length - 3]);
};
/** 서울 반말 끝맺음(경고만) — 할매는 「~제·~다·~기라」로 말한다 */
export const isSeoulBanmal = (s: string) => /(?:거야|겠어|구나|잖아|했어|있어|없어|이야|거든|해|야|지)$/.test(tail(s));
/** 사투리 표지가 있는 끝맺음(~제·~기라·~카데·~니더·~데이·~거래이·~아이가·~노·~주꾸마 …) */
const DIALECT_TAIL = /(제|기라|카데|카더라|니더|데이|거래이|래이|아이가|아이다|카이|이가|노|나|꼬|께|끼다|기다|구마|꾸마|라카이)$/;
export const isDialectEnding = (s: string) => DIALECT_TAIL.test(tail(s)) && !isStandardEnding(s);
/** 반말 평서·명령(~다·~라) — 할매 말로 맞지만 사투리 표지는 아니다 */
export const isPlainBanmal = (s: string) => /(?:다|라)$/.test(tail(s)) && !isDialectEnding(s) && !isStandardEnding(s);
/** 할매 입말 끝맺음 — 사투리 표지(~데이·~제·~기라·~아이가 …) + 시킴(~해라·~봐라·~마라·~더라) + 물음(~나? ~노?) */
export const isSpokenEnding = (s: string) =>
  !isStandardEnding(s) &&
  (isDialectEnding(s) || /라$/.test(tail(s)) || /[보하가두놓세]자$/.test(tail(s)) || /\?[\s"'”’」)]*$/.test(s.trim()));
/** 글말 「~다.」 끝맺음(~한다·~이다·~있다·~었다) — 사투리 「~끼다·~기다·~아이다」는 입말이라 빠진다 */
export const isWrittenDa = (s: string) => /다$/.test(tail(s)) && !isSpokenEnding(s);
/** 끝맺음 갈래 — 같은 끝맺음이 세 번 잇따르는지 볼 때 쓴다 */
export function endingKind(s: string): string {
  const t = tail(s);
  if (isStandardEnding(s)) return "표준어";
  const d = t.match(DIALECT_TAIL);
  if (d) return d[1];
  if (/\?[\s"'”’」)]*$/.test(s.trim())) return "물음";
  if (/더라$/.test(t)) return "더라";
  if (/[보하가두놓세]자$/.test(t)) return "~자";
  if (/라$/.test(t)) return "~라";
  if (/다$/.test(t)) return "~다";
  return "기타";
}
/** 본문 문장들의 입말·글말 비율과 같은 끝맺음 최장 연속 */
export function voiceOf(sents: string[]): { n: number; spoken: number; writtenDa: number; spokenRatio: number; writtenRatio: number; sameRun: number; sameKind: string } {
  const spoken = sents.filter(isSpokenEnding).length;
  const writtenDa = sents.filter(isWrittenDa).length;
  let run = 0;
  let prev = "";
  let sameRun = 0;
  let sameKind = "";
  for (const s of sents) {
    const k = endingKind(s);
    run = k === prev && k !== "기타" ? run + 1 : 1;
    prev = k;
    if (run > sameRun) {
      sameRun = run;
      sameKind = k;
    }
  }
  const n = sents.length;
  return { n, spoken, writtenDa, spokenRatio: n ? spoken / n : 0, writtenRatio: n ? writtenDa / n : 0, sameRun, sameKind };
}
const pct = (x: number) => `${Math.round(x * 100)}%`;
/** 같은 끝맺음이 처음 세 번 넘게 이어진 문장들(다시 쓰기 지시에 그대로 짚어 준다) */
export function sameRunSentences(sents: string[]): string[] {
  for (let i = 0; i + 2 < sents.length; i++) {
    const k = endingKind(sents[i]);
    if (k === "기타") continue;
    let j = i + 1;
    while (j < sents.length && endingKind(sents[j]) === k) j++;
    if (j - i >= 3) return sents.slice(i, j);
  }
  return [];
}
/** 같은 끝맺음 세 문장 연달아를 결정론으로 끊을 때 가운데 문장에 쓰는 바꿔 끼우기 — 뜻은 그대로, 사투리 갈래만 바꾼다.
 *  ~라(시킴: 잡아라·마라·해 봐라·가거라) → ~래이 · ~데이 → ~다 카이 · ~었제·~있제 → ~었다 아이가.
 *  「이라·니라·더라·기라」(시킴 아님)와 「알제?」 같은 물음 꼬리는 건드리지 않는다. */
const RUN_SWAPS: { kind: string; re: RegExp; to: (m: RegExpMatchArray) => string }[] = [
  { kind: "~라", re: /([아어해봐둬마줘놔가와켜펴써려쳐져워춰꿔거])라$/, to: (m) => `${m[1]}래이` },
  { kind: "데이", re: /데이$/, to: () => "다 카이" },
  { kind: "제", re: /([었았했였있없겠])제$/, to: (m) => `${m[1]}다 아이가` },
];
function swapEnding(s: string): string | null {
  const k = endingKind(s);
  const t = tail(s);
  for (const sw of RUN_SWAPS) {
    if (sw.kind !== k) continue;
    const m = t.match(sw.re);
    if (!m || m.index === undefined) continue;
    return t.slice(0, m.index) + sw.to(m) + s.slice(t.length);
  }
  return null;
}
/** 편 본문에서 같은 끝맺음 세 문장 연달아를 찾아 가운데(안 되면 셋째) 문장 끝맺음만 바꾼다.
 *  다시 쓰기(편당 한 번·한 권 세 편)로 못 고친 나머지를 메운다 — 비용 0. 마크다운 꾸밈(**·==)은 그대로 둔다.
 *  `### n.` 줄이 있는 한 권이든 편 하나든 받는다. 바꾼 문장 수를 함께 돌려준다. */
export function breakEndingRuns(md: string): { text: string; fixed: number } {
  const lines = md.split("\n");
  const starts: number[] = [];
  lines.forEach((l, i) => {
    if (/^###\s/.test(l.replace(/\r$/, ""))) starts.push(i);
  });
  if (!starts.length) starts.push(-1); // ### 줄 없는 편 본문
  let fixed = 0;
  starts.forEach((st, si) => {
    const end = si + 1 < starts.length ? starts[si + 1] : lines.length;
    // 머리 줄(말풍선·결론 …)·꼬리표 뒤부터가 본문이다
    let from = st + 1;
    for (let i = st + 1; i < end; i++) if (/^\s*(?:[-*>]\s*)?(?:\*\*)?\s*\[(?:말풍선|결론|한마디|할\s?일|하지\s?마라)\]/.test(lines[i])) from = i + 1;
    const raw = lines.slice(from, end).join("\n");
    // ** 와 == 를 걷은 글과 원문 위치 짝
    const map: number[] = [];
    let plain = "";
    for (let i = 0; i < raw.length; ) {
      if (raw.startsWith("**", i) || raw.startsWith("==", i)) {
        i += 2;
        continue;
      }
      map.push(i);
      plain += raw[i];
      i++;
    }
    const sents = sentencesOf(raw);
    const swaps = new Map<number, string>();
    const kindAt = (i: number) => endingKind(swaps.get(i) ?? sents[i]);
    for (let guard = 0; guard < 20; guard++) {
      const kinds = sents.map((_, i) => kindAt(i));
      let hit = -1;
      for (let i = 2; i < kinds.length; i++) if (kinds[i] !== "기타" && kinds[i] === kinds[i - 1] && kinds[i] === kinds[i - 2]) { hit = i; break; }
      if (hit < 0) break;
      const tryAt = [hit - 1, hit, hit - 2].find((i) => !swaps.has(i) && swapEnding(sents[i]) !== null);
      if (tryAt === undefined) break;
      swaps.set(tryAt, swapEnding(sents[tryAt])!);
    }
    if (!swaps.size) return;
    // 원문에 되돌려 쓴다 — 문장 끝 12자를 앞에서부터 차례로 찾는다
    let cursor = 0;
    const edits: { at: number; len: number; to: string }[] = [];
    sents.forEach((s, i) => {
      const key = s.slice(-Math.min(12, s.length));
      const pos = plain.indexOf(key, cursor);
      if (pos < 0) return;
      cursor = pos + key.length;
      const to = swaps.get(i);
      if (!to) return;
      const t = tail(s);
      // 바뀐 끝 글자들: 원문 문장 꼬리 t 와 새 꼬리의 공통 앞부분 뒤
      let p = 0;
      while (p < t.length && t[p] === to[p]) p++;
      const plainStart = pos + key.length - (s.length - p);
      const plainEnd = pos + key.length - (s.length - t.length);
      if (plainStart < pos - s.length || plainEnd <= plainStart) return;
      const rawStart = map[plainStart];
      const rawEnd = map[plainEnd - 1] + 1;
      if (rawEnd - rawStart !== plainEnd - plainStart) return; // 꾸밈이 끝맺음 한가운데 끼었으면 건너뛴다
      edits.push({ at: rawStart, len: rawEnd - rawStart, to: to.slice(p, to.length - (s.length - t.length)) });
    });
    if (!edits.length) return;
    let out = raw;
    for (const e of edits.sort((a, b) => b.at - a.at)) out = out.slice(0, e.at) + e.to + out.slice(e.at + e.len);
    fixed += edits.length;
    lines.splice(from, end - from, ...out.split("\n"));
  });
  return { text: lines.join("\n"), fixed };
}

/** 「~카이·~카더라·~카데」를 어간에 바로 붙인 틀린 꼴을 바로잡는다(W32 실측: 「있카이」「잡았카이」「되카이」).
 *  받침 ㅆ·ㅄ(있·없·았·었·했·렸·겠) 뒤엔 「다 」를 넣고(있다 카이), 받침 없는 동사 어간엔 ㄴ을 붙인다(된다 카이).
 *  띄어 쓴 「다 카이」와 「그라카이」 같은 꼴은 건드리지 않는다. */
export function fixStemKai(md: string): { text: string; fixed: number } {
  let fixed = 0;
  const text = md.replace(/([가-힣])(카이|카더라|카데)(?=[\s.?!,"'”’」』)~]|$)/gm, (all, ch: string, end: string) => {
    const c = ch.charCodeAt(0) - 0xac00;
    const jong = c % 28;
    if ("다라고이나가".includes(ch)) return all;
    if (jong === 20 || jong === 18) {
      fixed++;
      return `${ch}다 ${end}`; // ㅆ·ㅄ
    }
    if (jong === 0 && "되하가오주두보서".includes(ch)) {
      fixed++;
      return `${String.fromCharCode(0xac00 + c + 4)}다 ${end}`; // ㄴ 받침
    }
    return all;
  });
  return { text, fixed };
}

/** 단락 하나의 끝맺음 겹침 — 같은 끝맺음 세 번, 「아이데이」 두 번 */
export function paragraphVoiceIssues(detail: string): string[] {
  const out: string[] = [];
  const paras = detail.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  paras.forEach((para) => {
    const sents = sentencesOf(para);
    const cnt = new Map<string, number>();
    for (const x of sents) {
      const k = endingKind(x);
      if (k !== "기타") cnt.set(k, (cnt.get(k) ?? 0) + 1);
    }
    for (const [k, n] of cnt) if (n >= 3) out.push(`한 단락에 「${k}」 ${n}번: …${sents.find((x) => endingKind(x) === k)?.slice(-14) ?? ""}`);
    const aide = (para.match(/아이데이/g) ?? []).length;
    if (aide >= 2) out.push(`한 단락에 「아이데이」 ${aide}번`);
  });
  return out;
}
/** 할매 반말에 안 맞는 꼴 — 존대 「~니더」, 남 일에 붙은 「~꾸마」(가벼워지꾸마·좋아지꾸마) */
export function oddDialect(sents: string[]): string[] {
  const out: string[] = [];
  for (const x of sents) {
    const t = tail(x);
    if (/니더$/.test(t)) out.push(`존대 「~니더」: …${t.slice(-12)}`);
    if (/(?:지|되|있|없)꾸마$/.test(t)) out.push(`「~꾸마」 어색: …${t.slice(-12)}`);
  }
  return out;
}

export type GuisinStats = {
  chapters: number;
  charsNoSpace: number;
  sentences: number;
  longSentences: number;
  longRatio: number;
  jargonBody: number;
  jargonHead: number;
  jargonTerms: { term: string; n: number }[];
  standard: number;
  standardSamples: string[];
  seoul: number;
  dialect: number;
  plainBanmal: number;
  giraMax: number;
  /** 「~가 아니라」 뒤집기 횟수 · 한글 1만 자당 */
  anira: number;
  aniraPer10k: number;
  /** 본문(찬찬히 더 들어 볼래) 문장 수 · 입말 끝맺음 · 글말 「~다」 */
  bodySentences: number;
  bodySpoken: number;
  bodyWrittenDa: number;
  spokenRatio: number;
  writtenDaRatio: number;
  stiff: { term: string; n: number }[];
  heads: number;
  perChapter: {
    no: number; chars: number; sentences: number; long: number; jargon: number; standard: number; stiff: number; head: boolean;
    spoken: number; writtenDa: number; sameRun: number; anira: number;
  }[];
};

function headTexts(h: GuisinHead | null): string[] {
  if (!h) return [];
  return [...h.bubbles, h.conclusion, h.word, ...h.dos, ...h.donts].filter(Boolean);
}

/** 고정 문구(버튼·딱지·제목·다음 편 예고) 말투 — 표준어 끝맺음(수정 1)과 글말 「~다.」(조정 12/22) */
export function fixedCopyIssues(): string[] {
  const texts = [
    ...Object.values(GUISIN_COPY),
    ...Object.values(GUISIN_NEXT),
    ...Object.values(GUISIN_WAIT),
    ...GUISIN_CHAPTERS.map((c) => c.title),
  ];
  const bad: string[] = [];
  for (const t of texts) {
    for (const s of t.split(/(?<=[.!?…])\s+/)) if (s.trim() && (isStandardEnding(s) || isWrittenDa(s))) bad.push(s.trim());
  }
  return bad;
}

/** 결과지 한 권(마크다운) 검사 */
export function checkGuisinMarkdown(md: string): GuisinCheck & { stats: GuisinStats } {
  const hard: string[] = [];
  const warn: string[] = [];
  const { chapters } = splitChapters(md);
  const per: GuisinStats["perChapter"] = [];
  let sentences = 0;
  let longSentences = 0;
  let standard = 0;
  let seoul = 0;
  let dialect = 0;
  let plainBanmal = 0;
  let giraMax = 0;
  let heads = 0;
  let bodySentences = 0;
  let bodySpoken = 0;
  let bodyWrittenDa = 0;
  const standardSamples: string[] = [];
  const jargonAll = new Map<string, number>();
  let jargonBody = 0;
  let jargonHead = 0;
  const stiffAll = new Map<string, number>();
  const sentSeen = new Map<string, number>(); // 같은 문장 되풀이(W32: 「촛불이 자꾸 한쪽으로 눕는다」가 한 권에 넷)

  chapters.forEach((chapter, i) => {
    const no = i + 1;
    if (isPendingChapter(chapter.body)) {
      hard.push(`${no}편 아직 안 써짐`);
      return;
    }
    const parts = parseGuisinChapter(chapter.body);
    const h = parts.head;
    const headLines = headTexts(h);
    const bodySents = sentencesOf(parts.detail);
    const sents = [...headLines.flatMap((t) => sentencesOf(t)), ...bodySents];
    const long = sents.filter((s) => s.length > GUISIN_SENTENCE_MAX);
    const std = sents.filter(isStandardEnding);
    const vo = voiceOf(bodySents);
    for (const x of bodySents) {
      const k = x.replace(/[\s.!?…,"'“”‘’「」]/g, "");
      if (k.length >= 10) sentSeen.set(k, (sentSeen.get(k) ?? 0) + 1);
    }
    bodySentences += vo.n;
    bodySpoken += vo.spoken;
    bodyWrittenDa += vo.writtenDa;
    if (vo.n && vo.spokenRatio < GUISIN_SPOKEN_MIN) hard.push(`${no}편 본문 사투리 끝맺음 ${pct(vo.spokenRatio)}(${vo.spoken}/${vo.n}, 40% 아래)`);
    if (vo.n && vo.writtenRatio > GUISIN_WRITTEN_DA_MAX) hard.push(`${no}편 본문 글말 「~다」 ${pct(vo.writtenRatio)}(${vo.writtenDa}/${vo.n}, 50% 넘음)`);
    if (vo.sameRun >= 3) hard.push(`${no}편 같은 끝맺음(${vo.sameKind}) ${vo.sameRun}문장 연달아`);
    const an = aniraCount(chapter.body);
    if (an > GUISIN_ANIRA_CHAPTER_MAX) warn.push(`${no}편 「~가 아니라」 뒤집기 ${an}번`);
    for (const x of paragraphVoiceIssues(parts.detail)) warn.push(`${no}편 ${x}`);
    for (const x of oddDialect(sents)) warn.push(`${no}편 ${x}`);
    const se = sents.filter((s) => !isStandardEnding(s) && isSeoulBanmal(s));
    const di = sents.filter(isDialectEnding);
    sentences += sents.length;
    longSentences += long.length;
    standard += std.length;
    seoul += se.length;
    dialect += di.length;
    plainBanmal += sents.filter(isPlainBanmal).length;
    standardSamples.push(...std.slice(0, 2).map((s) => `${no}편 …${s.slice(-16)}`));

    const jb = jargonHits(plainText(parts.detail));
    const jh = jargonHits(headLines.join("\n"));
    for (const x of [...jb, ...jh]) jargonAll.set(x.term, (jargonAll.get(x.term) ?? 0) + x.n);
    jargonBody += total(jb);
    jargonHead += total(jh);
    if (total(jh)) hard.push(`${no}편 머리 줄 사주 용어: ${jh.map((x) => x.term).join("·")}`);
    if (total(jb)) hard.push(`${no}편 본문 사주 용어 ${total(jb)}번: ${jb.map((x) => `${x.term}${x.n}`).join("·")}`);

    const st = stiffHits(plainText([...headLines, parts.detail].join("\n")));
    for (const x of st) stiffAll.set(x.term, (stiffAll.get(x.term) ?? 0) + x.n);
    if (total(st) >= 2) hard.push(`${no}편 금지어 ${total(st)}번: ${st.map((x) => x.term).join("·")}`);
    else if (total(st) === 1) warn.push(`${no}편 금지어: ${st[0].term}`);

    if (std.length) hard.push(`${no}편 표준어 끝맺음 ${std.length}문장: …${std[0].slice(-16)}`);
    if (se.length) warn.push(`${no}편 서울 반말 끝맺음 ${se.length}문장: …${se[0].slice(-12)}`);

    // 「~하는 기라」 꾸밈이 세 번 넘게 이어지는가
    let run = 0;
    let maxRun = 0;
    for (const s of sents) {
      run = /기라$/.test(tail(s)) ? run + 1 : 0;
      maxRun = Math.max(maxRun, run);
    }
    giraMax = Math.max(giraMax, maxRun);
    const gira = sents.filter((s) => /기라$/.test(tail(s))).length;
    if (gira > 5) warn.push(`${no}편 「~기라」 ${gira}번`);

    const ratio = sents.length ? long.length / sents.length : 0;
    if (ratio > GUISIN_LONG_RATIO_MAX + 0.15) warn.push(`${no}편 긴 문장 ${Math.round(ratio * 100)}%`);

    // ⑤ 편 틀
    if (!h) hard.push(`${no}편 머리 줄 없음`);
    else {
      heads++;
      if (!h.bubbles.length) hard.push(`${no}편 말풍선 없음`);
      if (!h.conclusion) hard.push(`${no}편 결론 없음`);
      if (!h.word) hard.push(`${no}편 할매 한마디 없음`);
      if (h.dos.length < 2) hard.push(`${no}편 할 일 ${h.dos.length}줄`);
      if (h.donts.length < 1) hard.push(`${no}편 하지 마라 없음`);
      if (h.word && !/\d/.test(h.word) && !/오늘|이번 달|당장|지금/.test(h.word)) warn.push(`${no}편 한마디에 해·달 숫자 없음`);
      for (const b of h.bubbles) if (b.length > 45) warn.push(`${no}편 말풍선 ${b.length}자`);
      if (h.conclusion.length > 50) warn.push(`${no}편 결론 ${h.conclusion.length}자`);
    }
    per.push({
      no,
      chars: chapter.body.replace(/\s/g, "").length,
      sentences: sents.length,
      long: long.length,
      jargon: total(jb) + total(jh),
      standard: std.length,
      stiff: total(st),
      head: !!h,
      spoken: vo.spoken,
      writtenDa: vo.writtenDa,
      sameRun: vo.sameRun,
      anira: an,
    });
  });

  if (chapters.length !== 10) hard.push(`편 수 ${chapters.length}(10이어야 함)`);
  const charsNoSpace = md.replace(/\s/g, "").length;
  if (charsNoSpace < GUISIN_MIN_CHARS) hard.push(`분량 ${charsNoSpace}자(공백 빼고) — 1만 자 아래`);
  const longRatio = sentences ? longSentences / sentences : 0;
  if (longRatio > GUISIN_LONG_RATIO_MAX) hard.push(`40자 넘는 문장 ${Math.round(longRatio * 100)}%(${GUISIN_LONG_RATIO_MAX * 100}% 넘음)`);
  const spokenRatio = bodySentences ? bodySpoken / bodySentences : 0;
  const writtenDaRatio = bodySentences ? bodyWrittenDa / bodySentences : 0;
  if (bodySentences && spokenRatio < GUISIN_SPOKEN_MIN) hard.push(`전체 본문 사투리 끝맺음 ${pct(spokenRatio)}(${bodySpoken}/${bodySentences}, 40% 아래)`);
  if (bodySentences && writtenDaRatio > GUISIN_WRITTEN_DA_MAX) hard.push(`전체 본문 글말 「~다」 ${pct(writtenDaRatio)}(${bodyWrittenDa}/${bodySentences}, 50% 넘음)`);
  const anira = aniraCount(md);
  const aniraPer10k = hangulLen(md) ? (anira / hangulLen(md)) * 10000 : 0;
  if (aniraPer10k > GUISIN_ANIRA_PER10K_MAX)
    hard.push(`「~가 아니라」 뒤집기 ${anira}번(한글 1만 자당 ${aniraPer10k.toFixed(1)}, ${GUISIN_ANIRA_PER10K_MAX} 넘음)`);
  const repeats = [...sentSeen].filter(([, n]) => n >= 2);
  if (repeats.length) warn.push(`같은 문장 되풀이 ${repeats.length}개: ${repeats.slice(0, 2).map(([k, n]) => `「${k.slice(0, 16)}…」 ${n}번`).join(" ")}`);
  const fixed = fixedCopyIssues();
  if (fixed.length) hard.push(`고정 문구 말투 ${fixed.length}곳: ${fixed[0]}`);

  return {
    hard,
    warn,
    stats: {
      chapters: chapters.length,
      charsNoSpace,
      sentences,
      longSentences,
      longRatio,
      jargonBody,
      jargonHead,
      jargonTerms: [...jargonAll].map(([term, n]) => ({ term, n })).sort((a, b) => b.n - a.n),
      standard,
      standardSamples: standardSamples.slice(0, 6),
      seoul,
      dialect,
      plainBanmal,
      giraMax,
      anira,
      aniraPer10k,
      bodySentences,
      bodySpoken,
      bodyWrittenDa,
      spokenRatio,
      writtenDaRatio,
      stiff: [...stiffAll].map(([term, n]) => ({ term, n })).sort((a, b) => b.n - a.n),
      heads,
      perChapter: per,
    },
  };
}

/** 편 하나(### 줄 포함 생성 글) 다시 쓰기 지시 — 걸린 게 있을 때만 지시문과 문제 개수(score)를 돌려준다. */
export function guisinChapterRetryNote(chapterMd: string, no: number): { note: string; score: number } | null {
  const body = chapterMd.replace(/^###[^\n]*\n?/, "");
  const parts = parseGuisinChapter(body);
  const h = parts.head;
  const headLines = headTexts(h);
  const issues: string[] = [];
  let score = 0;
  const jargon = jargonHits(plainText([...headLines, parts.detail].join("\n")));
  score += total(jargon);
  if (jargon.length) issues.push(`사주 용어를 썼다(${jargon.map((x) => x.term).join("·")}). 이 말들을 하나도 쓰지 말고 [할매 말 표]의 생활 말로 바꿔라.`);
  const sents = [...headLines.flatMap((t) => sentencesOf(t)), ...sentencesOf(parts.detail)];
  const std = sents.filter(isStandardEnding);
  score += std.length;
  if (std.length) issues.push(`표준어 끝맺음(~요·~니다)이 ${std.length}문장 있다(예: 「…${std[0].slice(-12)}」). 전부 할매 입말(~데이·~제·~기라·~해라)로 끝내라.`);
  const bodySents = sentencesOf(parts.detail);
  const vo = voiceOf(bodySents);
  const runAt = sameRunSentences(bodySents);
  const voiceBad = vo.n > 0 && (vo.spokenRatio < GUISIN_SPOKEN_MIN || vo.writtenRatio > GUISIN_WRITTEN_DA_MAX);
  if (voiceBad) score += 3;
  if (vo.sameRun >= 3) score += 2;
  if (vo.sameRun >= 3)
    issues.push(
      vo.sameKind === "~라"
        ? `시키는 말(~해라·~봐라·~마라)이 ${vo.sameRun}문장 연달아 나온다. 시키는 말은 두 문장 잇지 마라. 시킨 다음 문장은 까닭이나 남의 말로 받아라(~카이·~데이·~아이가·~카더라). 예: 「통장은 하나로 모아라. 흩어 두믄 새는 줄도 모른다 카이.」`
        : `같은 끝맺음(${vo.sameKind})이 ${vo.sameRun}문장 연달아 나온다. 세 번째는 ${["~카이", "~아이가", "~카더라", "~거래이", "~나?", "~끼다", "~제"].filter((x) => x.replace(/[~?]/g, "") !== vo.sameKind).slice(0, 5).join("·")} 가운데 다른 것으로 바꿔라.`,
    );
  if (vo.sameRun >= 3 && runAt.length) issues.push(`걸린 곳: ${runAt.map((x) => `「${x.length > 30 ? `…${x.slice(-30)}` : x}」`).join(" ")} — 이 문장들 끝맺음부터 고쳐라.`);
  const an = aniraCount(body);
  if (an > GUISIN_ANIRA_CHAPTER_MAX) {
    // 한 권 hard 는 1만 자당으로 따로 센다 — 편 하나 넘친 건 hard 문제(끝맺음 연달아 등)보다 뒤에 고친다
    score += (an - GUISIN_ANIRA_CHAPTER_MAX) * 0.5;
    issues.push(
      `「~가 아니라 ~다」(아이라·아니고·게 아니 포함)로 뒤집는 말을 ${an}번 썼다. 한 번만 남겨라. 나머지는 뒤집지 말고 바로 말한 뒤 증거(해·나이·시각·물건·남이 한 말)를 대라. 예: 「약해서가 아니라 정이 깊어서다」→「지난봄 그 사람 번호, 아직 몬 지웠제? 할매는 다 안데이.」`,
    );
  }
  if (voiceBad)
    issues.push(
      `본문이 해설자 글말이다(사투리 끝맺음 ${pct(vo.spokenRatio)}, 「~한다/~이다」 ${pct(vo.writtenRatio)}). 끝맺음을 ~데이·~제·~기라·~거래이·~아이가·~카더라·~해라·~나?로 돌려 쓰고, 「~한다/~이다」는 한 단락에 하나까지만 둬라. 같은 끝맺음을 세 번 잇지 마라. 예: 「끝난 일도 서류처럼 접어 두고 계속 품는다.」→「끝난 일도 서류맨치로 접어 놓고 자꾸 품고 있데이.」`,
    );
  const st = stiffHits(plainText([...headLines, parts.detail].join("\n")));
  if (total(st) >= 2) score += total(st);
  if (total(st) >= 2) issues.push(`쓰지 말라는 굳은 말을 썼다(${st.map((x) => x.term).join("·")}). 생활 말로 바꿔라.`);
  const long = sents.filter((s) => s.length > GUISIN_SENTENCE_MAX).length;
  const longOver = sents.length > 0 && long / sents.length > GUISIN_LONG_RATIO_MAX + 0.1;
  if (longOver) score += 2;
  if (longOver) issues.push(`40자 넘는 문장이 ${long}개다. 한 문장에 생각 하나만, 40자 안쪽으로 끊어라.`);
  const headBad = !h || !h.conclusion || !h.word || h.dos.length < 2 || !h.donts.length || !h.bubbles.length;
  if (headBad) score += 5;
  if (headBad)
    issues.push("머리 줄을 빠뜨렸다. [말풍선] 1~2줄, [결론] 1줄, [한마디] 1줄, [할 일] 2줄, [하지 마라] 1줄을 반드시 맨 위에 적어라.");
  if (!issues.length) return null;
  return { note: `\n\n⚠️ 다시 쓴다(${no}편): ${issues.join(" ")} 머리 줄 7줄, 분량(장마다 320~420자), 굵은 소제목 수는 그대로 지켜라.`, score };
}
