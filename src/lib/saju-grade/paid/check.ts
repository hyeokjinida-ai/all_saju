// 사주 등급 유료 결과지 v3 — 검사기.
// AI가 쓴 글을 저장하기 전에 기계로 확인한다. 「hard」가 하나라도 있으면 그 장(또는 앞부분)을 다시 쓴다(generate.ts).
//  ① 모양(스키마)  ② 말풍선 40자 이하·칸별 분량  ③ 금지어(지어낸 후기·통계·단정)  ④ 사실 묶음 밖 숫자·연도
//  ⑤ 값 대조(「재성 3개」가 사실과 같은가)  ⑥ 가족 단정  ⑦ 말투(도사 반말 / 본문 존댓말 / 손님 해요체)
//  ⑧ 굵게 낱말이 본문에 글자 그대로 있는가  ⑨ 전체 분량 7,000~9,000자(결과지 단위 — 경고)
// 금지어·말투·숫자 대조 항목은 W5의 check_content_v2.py 를 옮겨 온 것이다.
import { findFamilyAssertions } from "@/lib/saju/quality-gate";
import type { GradeFacts } from "./facts";
import type { Bubble, GradeChapter, GradePaidResult } from "./types";

/** 「아들」이 글자로 들어 있지만 가족이 아닌 동사 — 받아들이다·알아듣다·찾아들다·날아들다·몰아들다·모아들이다·잡아들이다·빨아들이다 */
export const VERB_ADEUL = /(받|알|찾|날|몰|모|잡|빨)아들/g;

export type CheckResult = { hard: string[]; warn: string[] };

/** 분량 기준. 「하한·상한」은 hard(다시 쓴다), 「목표」는 warn. */
export const LIMITS = {
  bubble: { max: 40 },
  bubbles: [3, 4] as const,
  oneLine: { max: 40, target: [14, 32] as const },
  jikeon: { min: 12, max: 60 },
  detail: { min: 220, target: [250, 350] as const, max: 380 },
  next: { max: 40 },
  skim: { max: 48 },
  secret: { min: 130, target: [150, 200] as const, max: 240 },
  letter: { min: 180, target: [200, 300] as const, max: 340 },
  total: [7000, 9000] as const,
};

export const BANNED = ["반드시", "100%", "무조건", "틀림없", "명이 봤", "명이 선택", "판매량", "후기", "만 명", "천 명", "보장합", "확실히 됩"];

const sum = (xs: string[]) => xs.reduce((n, x) => n + x.length, 0);

/** 장 하나의 글자 수 — 말풍선 + 한 줄 + 직언 + 자세히 보기 + 예고(카드·제목은 코드 글이라 빼고 센다) */
export const chapterChars = (c: Pick<GradeChapter, "bubbles" | "one_line" | "jikeon" | "detail" | "next">) =>
  sum(c.bubbles.map((b) => b.text)) + c.one_line.length + c.jikeon.length + sum(c.detail) + c.next.length;

/** 결과지 전체 글자 수(AI가 쓴 글만). 요약표·검사가 같은 셈을 쓴다. */
export function totalChars(r: Pick<GradePaidResult, "skim" | "intro" | "secrets" | "parts" | "letter">): number {
  return sum(r.skim.map((s) => s.text)) + sum(r.intro.bubbles.map((b) => b.text))
    + r.secrets.reduce((n, s) => n + s.dosa.length + s.body.length, 0)
    + r.parts.reduce((n, p) => n + p.chapters.reduce((m, c) => m + chapterChars(c), 0), 0)
    + r.letter.body.length;
}

// ── 숫자 ──────────────────────────────────────────────
type NumberBook = { tokens: Set<string>; years: Set<string>; byUnit: Map<string, Set<string>>; ageDecades: Set<number> };

/** 사실 묶음 글에서 허용 숫자를 뽑는다(단위별). */
export function numberBook(factsText: string): NumberBook {
  const tokens = new Set<string>();
  const years = new Set<string>();
  const byUnit = new Map<string, Set<string>>();
  const add = (u: string, n: string) => { if (!byUnit.has(u)) byUnit.set(u, new Set()); byUnit.get(u)!.add(n); };
  for (const m of factsText.matchAll(/\d+(?:\.\d+)?/g)) {
    tokens.add(m[0]);
    if (/^(19|20)\d\d$/.test(m[0])) years.add(m[0]);
  }
  for (const m of factsText.matchAll(/(\d+(?:\.\d+)?)\s?(점|%|세|개|단계|글자|년)/g)) add(m[2], m[1]);
  for (const m of factsText.matchAll(/(\d+)\s?~\s?(\d+)\s?(세|년)/g)) { add(m[3], m[1]); add(m[3], m[2]); }
  const ages = [...(byUnit.get("세") ?? [])].map(Number);
  const ageDecades = new Set(ages.map((a) => Math.floor(a / 10) * 10));
  return { tokens, years, byUnit, ageDecades };
}

const LIFE_UNITS = /^(분|시간|일|주|주일|달|개월|번|가지|줄|장|회|잔|번째|층|쪽|권|걸음|칸|문장|글자|명이서)/;

/** 사실 묶음 밖 숫자 — 문장 조각마다 검사한다. */
export function strayNumbers(text: string, book: NumberBook): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/(\d+(?:\.\d+)?)(\s?)([가-힣%~]{0,3})/g)) {
    const n = m[1];
    const rest = m[3] ?? "";
    const at = text.slice(Math.max(0, (m.index ?? 0) - 6), (m.index ?? 0) + n.length + 4);
    const v = Number(n);
    const unitOk = (u: string) => book.byUnit.get(u)?.has(n) ?? false;
    let ok: boolean;
    if (/^(19|20)\d\d$/.test(n)) ok = book.years.has(n);
    else if (rest.startsWith("%")) ok = unitOk("%");
    else if (rest.startsWith("점")) ok = unitOk("점");
    else if (rest.startsWith("세")) ok = unitOk("세");
    else if (rest.startsWith("단계")) ok = unitOk("단계");
    else if (rest.startsWith("개월")) ok = v <= 12;
    else if (rest.startsWith("개")) ok = unitOk("개") || v <= 3;
    else if (rest.startsWith("글자")) ok = unitOk("글자") || unitOk("개");
    else if (rest.startsWith("대") && !rest.startsWith("대운")) ok = v % 10 === 0 && book.ageDecades.has(v);
    else if (rest.startsWith("년")) ok = v <= 12 || unitOk("년");
    else if (rest.startsWith("월")) ok = v >= 1 && v <= 12;
    else if (/^(명|배|만|천|억|원|위|등)/.test(rest)) ok = false;
    else if (LIFE_UNITS.test(rest)) ok = v <= 30;
    else if (rest.startsWith("~")) ok = v <= 12 || book.tokens.has(n);
    else ok = v <= 12 || book.tokens.has(n);
    if (!ok) out.push(`${n}${rest.slice(0, 2)} (…${at}…)`);
  }
  return out;
}

const OH = ["목", "화", "토", "금", "수"];
const SIP_DETAIL = ["비견", "겁재", "식신", "상관", "편재", "정재", "편관", "정관", "편인", "정인"];

/** 이름 붙은 값 대조 — 숫자는 사실 묶음에 있어도 엉뚱한 이름에 붙으면 틀린다(「재성 3개」인데 실제 0개). */
export function labeledMismatches(text: string, f: GradeFacts): string[] {
  const out: string[] = [];
  const expect = (label: string, got: string, want: number | string) => {
    if (String(want) !== got) out.push(`${label} ${got} → 사실은 ${want}`);
  };
  for (const o of OH) {
    const want = f.ohaeng.find((x) => x.ko === o)?.count ?? 0;
    const re = new RegExp(`(?<![가-힣])${o}(?:\\([木火土金水]\\))?(?:\\s?기운)?(?:이|가|은|는)?\\s?(\\d+)\\s?(?:개|글자)`, "g");
    for (const m of text.matchAll(re)) expect(`${o}`, m[1], want);
  }
  for (const g of f.sipseong.groups) {
    const re = new RegExp(`${g.label}(?:이|가|은|는)?\\s?(\\d+)\\s?개`, "g");
    for (const m of text.matchAll(re)) expect(g.label, m[1], g.count);
  }
  for (const d of SIP_DETAIL) {
    const want = f.sipseong.detail.find((x) => x.label === d)?.count ?? 0;
    const re = new RegExp(`${d}(?:이|가|은|는)?\\s?(\\d+)\\s?개`, "g");
    for (const m of text.matchAll(re)) expect(d, m[1], want);
  }
  for (const p of f.potential) {
    const re = new RegExp(`${p.label}[^0-9.\\n]{0,8}?(\\d+)\\s?점`, "g");
    for (const m of text.matchAll(re)) expect(p.label, m[1], p.score);
  }
  for (const m of text.matchAll(/(?:총점|원국 지표)[^0-9\n]{0,8}?(\d+)\s?점/g)) expect("총점", m[1], f.grade.score);
  const pcts = new Set([String(f.grade.rankPercent), ...f.potential.filter((p) => p.percent).map((p) => String(p.percent))]);
  for (const m of text.matchAll(/상위\s?(\d+(?:\.\d+)?)\s?%/g)) if (!pcts.has(m[1])) out.push(`상위 ${m[1]}% → 사실 묶음에 없는 퍼센트`);
  for (const s of f.sinsal) {
    const re = new RegExp(`${s.name}(?:이|가|은|는)?\\s?(\\d+)\\s?개`, "g");
    for (const m of text.matchAll(re)) expect(s.name, m[1], s.count);
  }
  if (f.yongsin) {
    for (const m of text.matchAll(/용신(?:은|이|인)?\s?(목|화|토|금|수)(?![가-힣])/g)) expect("용신", m[1], f.yongsin.ko);
  }
  return out;
}

// ── 말투 ──────────────────────────────────────────────
const POLITE_END = /(세요|어요|아요|해요|에요|예요|입니다|습니다|십시오)[.?!…]*["”']?$/;
const BODY_END = /(요|다|죠|까)[.?!…]*["”')]?$/;
const GUEST_END = /(요|죠|구나|네요|데요|까요)[.?!…~]*$/;

/** 말풍선 말투 — 도사 존댓말은 2개부터 hard, 손님 반말은 warn */
export function bubbleTone(bubbles: Bubble[], where: string): CheckResult {
  const hard: string[] = [];
  const warn: string[] = [];
  const dosaPolite = bubbles.filter((b) => b.speaker === "dosa" && POLITE_END.test(b.text.trim()));
  if (dosaPolite.length) (dosaPolite.length >= 2 ? hard : warn).push(`${where} 도사 존댓말 ${dosaPolite.length}개: …${dosaPolite[0].text.slice(-14)}`);
  for (const b of bubbles.filter((x) => x.speaker === "guest")) {
    if (!GUEST_END.test(b.text.trim().replace(/…+$/, ""))) warn.push(`${where} 손님 끝맺음: …${b.text.slice(-12)}`);
  }
  return { hard, warn };
}

/** 존댓말 본문(자세히 보기·잠긴 풀이 본문) — 반말 2인칭이 두 문단 이상이면 hard */
export function bodyTone(paras: string[], where: string): CheckResult {
  const hard: string[] = [];
  const warn: string[] = [];
  let banmal = 0;
  paras.forEach((b, i) => {
    for (const sentence of b.split(/(?<=[.?!])\s+/)) {
      const t = sentence.trim();
      if (t && !BODY_END.test(t)) warn.push(`${where} 본문${i + 1} 끝맺음: …${t.slice(-14)}`);
    }
    if (/(^|\s)(네|너|넌|너는|너한테|니가)\s/.test(b)) banmal++;
  });
  if (banmal) (banmal >= 2 ? hard : warn).push(`${where} 본문에 반말 2인칭(네·너) ${banmal}문단`);
  return { hard, warn };
}

// ── 공통 글 검사 ──────────────────────────────────────
export function textIssues(texts: string[], f: GradeFacts, book: NumberBook, where: string): CheckResult {
  const hard: string[] = [];
  const warn: string[] = [];
  const all = texts.join("\n");
  for (const w of BANNED) if (all.includes(w)) hard.push(`${where} 금지어 「${w}」`);
  if (/\d+\s?명\s?중|\d+\s?%의\s?(사람|분|손님)/.test(all)) hard.push(`${where} 통계처럼 보이는 문장`);
  if (/당신/.test(all)) hard.push(`${where} 「당신」 호칭`);
  const stray = texts.flatMap((t) => strayNumbers(t, book));
  if (stray.length) hard.push(`${where} 사실 묶음 밖 숫자: ${stray.slice(0, 4).join(" / ")}`);
  const mism = labeledMismatches(all, f);
  if (mism.length) hard.push(`${where} 값 불일치: ${mism.slice(0, 4).join(" / ")}`);
  // 공용 가족 단정 검사(quality-gate)는 「아들」을 낱말 경계 없이 찾아서 「받아들여·알아들을」 같은 동사에도 걸린다
  // (W10 재생성 실측: 도사의 편지가 「…새로운 흐름을 받아들여」로 pending). v3 검사에서만 그 동사를 가린 뒤 넘긴다.
  // 「큰아들이」처럼 진짜 가족 낱말은 그대로 걸린다.
  const fam = findFamilyAssertions(all.replace(VERB_ADEUL, "$1아드"));
  if (fam.length) hard.push(`${where} 가족 단정: ${fam[0].slice(0, 30)}`);
  if (f.person.timeUnknown && /시주|태어난 시[간각]이? ?(이|가|은|는)? ?[가-힣]*(말해|보여)/.test(all)) warn.push(`${where} 시간 모름인데 시주 언급`);
  return { hard, warn };
}

function bubbleShape(bubbles: Bubble[], where: string, range: readonly [number, number]): CheckResult {
  const hard: string[] = [];
  const warn: string[] = [];
  if (bubbles.length < range[0] || bubbles.length > range[1]) hard.push(`${where} 말풍선 ${bubbles.length}개(${range[0]}~${range[1]})`);
  for (const b of bubbles) if (b.text.length > LIMITS.bubble.max) hard.push(`${where} 말풍선 ${b.text.length}자 > ${LIMITS.bubble.max}: ${b.text.slice(0, 16)}…`);
  const guests = bubbles.filter((b) => b.speaker === "guest").length;
  if (!bubbles.some((b) => b.speaker === "dosa")) hard.push(`${where} 도사 말풍선 없음`);
  if (guests === 0) warn.push(`${where} 손님 반응 없음`);
  if (guests > 1) warn.push(`${where} 손님 반응 ${guests}개(1개 권장)`);
  return { hard, warn };
}

export function checkChapter(c: GradeChapter, f: GradeFacts, book: NumberBook): CheckResult {
  const where = `${c.no}장`;
  const shape = bubbleShape(c.bubbles, where, LIMITS.bubbles);
  const hard = [...shape.hard];
  const warn = [...shape.warn];
  const detail = sum(c.detail);
  if (c.detail.length !== 2) (c.detail.length < 1 || c.detail.length > 3 ? hard : warn).push(`${where} 자세히 보기 ${c.detail.length}문단(2)`);
  if (detail < LIMITS.detail.min) hard.push(`${where} 자세히 보기 ${detail}자 < 하한 ${LIMITS.detail.min}`);
  else if (detail > LIMITS.detail.max) hard.push(`${where} 자세히 보기 ${detail}자 > 상한 ${LIMITS.detail.max}`);
  else if (detail < LIMITS.detail.target[0] || detail > LIMITS.detail.target[1]) warn.push(`${where} 자세히 보기 ${detail}자(목표 250~350)`);
  if (!c.one_line) hard.push(`${where} 한 줄 결론 없음`);
  else if (c.one_line.length > LIMITS.oneLine.max) hard.push(`${where} 한 줄 결론 ${c.one_line.length}자 > ${LIMITS.oneLine.max}`);
  if (!c.jikeon || c.jikeon.length < LIMITS.jikeon.min) hard.push(`${where} 직언 없음·짧음`);
  else if (c.jikeon.length > LIMITS.jikeon.max) hard.push(`${where} 직언 ${c.jikeon.length}자 > ${LIMITS.jikeon.max}`);
  if (!c.next) hard.push(`${where} 다음 장 예고 없음`);
  else if (c.next.length > LIMITS.next.max) warn.push(`${where} 예고 ${c.next.length}자`);
  const joined = c.detail.join("\n");
  const missingBold = c.bold.filter((b) => !joined.includes(b));
  if (missingBold.length) hard.push(`${where} 굵게 낱말이 본문에 없음: ${missingBold.slice(0, 2).join(", ")}`);
  if (c.bold.length < 1 || c.bold.length > 5) warn.push(`${where} 굵게 ${c.bold.length}개(2~3)`);
  if (!c.card) hard.push(`${where} 데이터 카드 없음`);
  if (POLITE_END.test(c.jikeon.trim())) warn.push(`${where} 직언이 존댓말: …${c.jikeon.slice(-12)}`);
  const t = textIssues([...c.bubbles.map((b) => b.text), c.one_line, c.jikeon, ...c.detail, c.next], f, book, where);
  const bt = bubbleTone(c.bubbles, where);
  const dt = bodyTone(c.detail, where);
  return { hard: [...hard, ...t.hard, ...bt.hard, ...dt.hard], warn: [...warn, ...t.warn, ...bt.warn, ...dt.warn] };
}

/** 앞부분(바쁘면 여기만·들어가며·잠긴 풀이)과 편지 */
export function checkFront(
  r: Pick<GradePaidResult, "skim" | "intro" | "secrets" | "letter">,
  f: GradeFacts,
  book: NumberBook,
): CheckResult {
  const hard: string[] = [];
  const warn: string[] = [];
  if (r.skim.length !== 3 || r.skim.some((s) => !s.text)) hard.push(`바쁘면 여기만 ${r.skim.filter((s) => s.text).length}줄(3)`);
  for (const s of r.skim) if (s.text.length > LIMITS.skim.max) hard.push(`바쁘면 여기만 「${s.label}」 ${s.text.length}자 > ${LIMITS.skim.max}`);
  const ib = bubbleShape(r.intro.bubbles, "들어가며", [2, 4]);
  hard.push(...ib.hard); warn.push(...ib.warn);
  for (const s of r.secrets) {
    if (s.pending) { hard.push(`${s.label} 비어 있음`); continue; }
    const n = s.body.length;
    if (n < LIMITS.secret.min) hard.push(`${s.label} ${n}자 < 하한 ${LIMITS.secret.min}`);
    else if (n > LIMITS.secret.max) hard.push(`${s.label} ${n}자 > 상한 ${LIMITS.secret.max}`);
    else if (n < LIMITS.secret.target[0] || n > LIMITS.secret.target[1]) warn.push(`${s.label} ${n}자(목표 150~200)`);
    if (!s.dosa || s.dosa.length > 45) hard.push(`${s.label} 도사 한마디 ${s.dosa.length}자`);
    if (POLITE_END.test(s.dosa.trim())) warn.push(`${s.label} 도사 한마디가 존댓말`);
    const bt = bodyTone([s.body], s.label);
    hard.push(...bt.hard); warn.push(...bt.warn);
  }
  if (r.secrets.length !== 4) hard.push(`잠긴 풀이 ${r.secrets.length}종(4)`);
  const L = r.letter.body.length;
  if (L < LIMITS.letter.min) hard.push(`도사의 편지 ${L}자 < 하한 ${LIMITS.letter.min}`);
  else if (L > LIMITS.letter.max) hard.push(`도사의 편지 ${L}자 > 상한 ${LIMITS.letter.max}`);
  if (f.person.name !== "고객" && !r.letter.body.includes(f.person.name)) warn.push("도사의 편지에 손님 이름이 없음");
  if (POLITE_END.test(r.letter.body.trim())) warn.push("도사의 편지 끝이 존댓말");
  const bt = bubbleTone(r.intro.bubbles, "들어가며");
  hard.push(...bt.hard); warn.push(...bt.warn);
  const t = textIssues([...r.skim.map((s) => s.text), ...r.intro.bubbles.map((b) => b.text), ...r.secrets.flatMap((s) => [s.dosa, s.body]), r.letter.body], f, book, "앞부분");
  return { hard: [...hard, ...t.hard], warn: [...warn, ...t.warn] };
}

/** 결과지 전체에서 같은 6글자 구절이 5번 넘게 나오면 warn(말버릇 반복). */
export function repeatedPhrases(texts: string[]): string[] {
  const grams = new Map<string, number>();
  for (const t of texts) {
    const seen = new Set<string>();
    for (let i = 0; i + 6 <= t.length; i++) {
      const g = t.slice(i, i + 6);
      if (g.trim() !== g || g.includes("  ") || !/[가-힣]/.test(g)) continue;
      seen.add(g);
    }
    for (const g of seen) grams.set(g, (grams.get(g) ?? 0) + 1);
  }
  return [...grams].filter(([, k]) => k >= 5).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([g, k]) => `「${g}」×${k}`);
}
