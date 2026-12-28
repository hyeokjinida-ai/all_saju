// =====================================================
// 명운록 명과학 — 권마다 떠먹일 **계산값** (LLM 0회 · 같은 명식이면 늘 같은 값)
// =====================================================
// 상세 페이지가 판 약속 두 가지를 모델이 지어내지 않게, 여기서 계산해 장마다 따로 준다.
//   ① 녹명: 지나온 해 2~3개와 그 까닭          → pastYears
//   ② 추택: 2027년 열두 달 좋음/보통/조심 + 권마다 움직일 달·멈출 달 → months2027 · pickMonths
//
// 열 권이 같은 달을 **까닭 없이** 서로 다르게 말하지 않게 하는 규칙 두 개:
//   - 열두 달의 바탕 판정(좋음/보통/조심)은 한 계산(만세력 월운 종합판정)에서만 나온다. 열 권이 같은 표를 본다.
//   - 권이 바탕과 반대로 고르려면(조심 달을 움직일 달로, 좋음 달을 멈출 달로) 그 권의 눈으로 본 까닭 태그가 있어야 한다.
//     태그 없이는 그 달을 고르지 못한다(pickMonths 의 pool).
//
// 이미 있는 계산을 먼저 쓴다: 재물운 = computeWealthFacts·computeWealthYears, 연애·결혼운 = computeInyeonFacts,
// 평생운 = computeDaeunTimeline. 나머지 권(액운·진로·학업·관계·건강·자녀)은 인연 rowOf 와 같은 방식
// (월운 종합점수 ÷ 8 + 그 권의 신호 가점)으로 더했다.
//
// ⚠ 만세력 월운은 「이번 달 + 앞으로 11달」만 준다(실측 12/28: 2026년 12월 ~ 2027년 11월). 2027년 12월은 비어 있다.
//   빈 달은 같은 판정법(용신·희신·기신·구신에 비춘 천간·지지 판정)으로 **근사**해 채운다(approx: true).
//   종합점수는 공급사 공식이 판정 두 개만으로 정해지지 않아 똑같이는 못 낸다 — 판정 등급만 맞추는 근사다.
//   해가 바뀌어 공급사 창이 2027년 12월까지 오면 근사 없이 공급사 값을 그대로 쓴다.
import type { SajuAnalysisResponse, InyeonRow, WealthMonth } from "./saju-api";
import { computeWealthFacts, computeWealthYears, computeInyeonFacts, computeDaeunTimeline } from "./saju-api";
import type { MonthAssignment } from "./blueprint";
import { PENDING_MARK as PENDING_MARK_MG } from "./chapters";
import { MG_TARGET_YEAR, MG_VOLUME_SLUGS, mgChapterKinds, mgMoveStopLabels, mgVolumeOf, isMgVolumeSlug, type MgChapterKind, type MgVolumeSlug } from "./myeonggwa";

// ── 간지 기초(만세력 값 대조용 · 빈 달 근사용) ───────────────
const STEMS = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"] as const;
const BRANCHES = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"] as const;
const STEM_EL: Record<string, string> = { 갑: "목", 을: "목", 병: "화", 정: "화", 무: "토", 기: "토", 경: "금", 신: "금", 임: "수", 계: "수" };
const BRANCH_EL: Record<string, string> = { 자: "수", 축: "토", 인: "목", 묘: "목", 진: "토", 사: "화", 오: "화", 미: "토", 신: "금", 유: "금", 술: "토", 해: "수" };
/** 지지의 본기(가장 센 천간) — 월운 지지 십성은 이 글자로 센다(공급사 값과 대조해 맞춤, 테스트 참고) */
const BRANCH_MAIN: Record<string, string> = { 자: "계", 축: "기", 인: "갑", 묘: "을", 진: "무", 사: "병", 오: "정", 미: "기", 신: "경", 유: "신", 술: "무", 해: "임" };
const GEN: Record<string, string> = { 목: "화", 화: "토", 토: "금", 금: "수", 수: "목" };
const CTRL: Record<string, string> = { 목: "토", 토: "수", 수: "화", 화: "금", 금: "목" };
const isYang = (stem: string) => STEMS.indexOf(stem as (typeof STEMS)[number]) % 2 === 0;

/** 일간에서 본 다른 천간의 십성 */
export function sipseongOf(dayStem: string, other: string): string {
  const a = STEM_EL[dayStem], b = STEM_EL[other];
  if (!a || !b) return "";
  const same = isYang(dayStem) === isYang(other);
  if (a === b) return same ? "비견" : "겁재";
  if (GEN[a] === b) return same ? "식신" : "상관";
  if (CTRL[a] === b) return same ? "편재" : "정재";
  if (CTRL[b] === a) return same ? "편관" : "정관";
  if (GEN[b] === a) return same ? "편인" : "정인";
  return "";
}

/** 양력 달 이름(「2027년 12월」)의 월건 — 공급사도 절기 달을 양력 달 이름으로 부른다(2026년 12월 = 경자, 실측). */
export function monthGanji(year: number, month: number): string {
  // 1월은 앞 해의 축월이다(소한~입춘). 2월 인월부터 그해 천간으로 센다.
  const y = month === 1 ? year - 1 : year;
  const k = month === 1 ? 11 : month - 2; // 인월=0 … 자월=10 · 축월=11
  const yearStem = (((y - 4) % 10) + 10) % 10;
  const inStem = ((yearStem % 5) * 2 + 2) % 10; // 갑기→병인, 을경→무인, 병신→경인, 정임→임인, 무계→갑인
  return STEMS[(inStem + k) % 10] + BRANCHES[(2 + k) % 12];
}

/** 해의 지지 — 삼재 셈에 쓴다(입춘 경계는 해 단위 운이라 따지지 않는다) */
const yearBranch = (year: number) => BRANCHES[(((year - 4) % 12) + 12) % 12];

// 지지 관계 — 원국의 년·월·일·시 지지와 그 달 지지가 어떻게 맞물리는지(saju-api jijiRel 과 같은 표)
const CHUNG: Record<string, string> = { 자: "오", 오: "자", 축: "미", 미: "축", 인: "신", 신: "인", 묘: "유", 유: "묘", 진: "술", 술: "진", 사: "해", 해: "사" };
const WONJIN: Record<string, string> = { 자: "미", 미: "자", 축: "오", 오: "축", 인: "유", 유: "인", 묘: "신", 신: "묘", 진: "해", 해: "진", 사: "술", 술: "사" };
const YUKHAP: Record<string, string> = { 자: "축", 축: "자", 인: "해", 해: "인", 묘: "술", 술: "묘", 진: "유", 유: "진", 사: "신", 신: "사", 오: "미", 미: "오" };
const SAMHAP = [["신", "자", "진"], ["해", "묘", "미"], ["인", "오", "술"], ["사", "유", "축"]];
const HYEONG: [string, string][] = [["인", "사"], ["사", "신"], ["인", "신"], ["축", "술"], ["술", "미"], ["축", "미"], ["자", "묘"]];
type BranchRel = "충" | "원진" | "형" | "합";
function branchRel(a: string, b: string): BranchRel | null {
  if (!a || !b || a === b) return null;
  if (CHUNG[a] === b) return "충";
  if (YUKHAP[a] === b || SAMHAP.some((g) => g.includes(a) && g.includes(b))) return "합";
  if (WONJIN[a] === b) return "원진";
  if (HYEONG.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) return "형";
  return null;
}

// ── 쉬운 말 ──────────────────────────────────────────
const ROLE_WORD: Record<string, string> = { 용신: "나를 살리는 기운", 희신: "나를 돕는 기운", 한신: "보통 기운", 구신: "나를 무겁게 하는 기운", 기신: "나를 누르는 기운" };
const PILLAR_WORD: Record<string, string> = { 년: "집안·뿌리를 뜻하는 기둥", 월: "일터·바깥살림을 뜻하는 기둥", 일: "나와 배우자를 뜻하는 기둥", 시: "자녀·말년을 뜻하는 기둥" };
const REL_WORD: Record<string, string> = { 충: "정면으로 부딪힘", 형: "서로 긁힘", 원진: "서로 어긋남", 파: "금이 감", 해: "서로 해침", 합: "단단히 맞물림" };
/** 공급사 관계 이름(지지충·천간충(확장)·반합·육합·원진·형·파·해…)을 쉬운 말로 */
const relWordOf = (type: string) =>
  /합/.test(type) ? REL_WORD.합 : /충/.test(type) ? REL_WORD.충 : /원진/.test(type) ? REL_WORD.원진 : /형/.test(type) ? REL_WORD.형 : /파/.test(type) ? REL_WORD.파 : type === "해" ? REL_WORD.해 : "";
type SipCat = "비겁" | "식상" | "재성" | "관성" | "인성";
const SIP_CAT: Record<string, SipCat> = { 비견: "비겁", 겁재: "비겁", 식신: "식상", 상관: "식상", 정재: "재성", 편재: "재성", 정관: "관성", 편관: "관성", 정인: "인성", 편인: "인성" };
const CAT_WORD: Record<SipCat, string> = { 비겁: "사람·경쟁의 기운", 식상: "재주·말·새 일의 기운", 재성: "돈·현실의 기운", 관성: "직책·책임의 기운", 인성: "배움·문서·도움의 기운" };
/** 기존 계산(인연 rowOf)이 붙인 태그에는 「자리」가 들어 있다 — 이 상품 새 문구엔 그 낱말을 안 쓴다(형님 규칙) */
const plain = (s: string) =>
  s.replace(/자리·책임/g, "직책·책임").replace(/배우자 자리와/g, "배우자 칸과").replace(/배우자 자리/g, "배우자 칸").replace(/자리가/g, "기운이").replace(/자리/g, "기운");
/** 받침에 맞는 조사 — 「소흉으로 / 평으로 / 병신으로 / 대길로」 */
const hasJong = (w: string) => {
  const c = w.charCodeAt(w.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : 0;
};
const ro = (w: string) => { const j = hasJong(w); return `${w}${j && j !== 8 ? "으로" : "로"}`; };
const ieotda = (w: string) => `${w}${hasJong(w) ? "이었다" : "였다"}`;
/** 만세력 종합판정을 손님 말로 — 「소흉」 같은 낱말을 확정값에 그대로 두면 본문에 그대로 옮겨 적는다 */
const VERDICT_PLAIN: Record<string, string> = { 대길: "아주 좋은 쪽", 소길: "좋은 쪽", 평: "보통", 소흉: "조금 무거운 쪽", 대흉: "크게 무거운 쪽" };
const vw = (v: string) => VERDICT_PLAIN[v] ?? v;
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
const str = (v: unknown) => (v == null ? "" : String(v));
const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);

// ── 원국 앵커 ────────────────────────────────────────
type Chart = {
  dayStem: string;
  branches: { 년: string; 월: string; 일: string; 시: string };
  roles: { 용신: string; 희신: string; 기신: string; 구신: string };
  sum: Record<SipCat, number>;
  elements: Record<string, number>;
  birthYear: number;
  baseYear: number; // 공급사의 「올해」(currentSeun.year)
  hasHour: boolean;
};
function chartOf(a: SajuAnalysisResponse): Chart {
  const g = rec(a.ganji);
  const ji = (p: string) => str(rec(g[p]).ji);
  const gg = rec(a.gyeokguk);
  const s = rec(rec(a.sipseong).summary);
  const oc = rec(rec(rec(rec(a.sipseong).cheonganHap).ohaengImpact).originalCount);
  return {
    dayStem: str(rec(g.day).gan),
    branches: { 년: ji("year"), 월: ji("month"), 일: ji("day"), 시: ji("hour") },
    roles: { 용신: str(rec(gg.yongsin).오행), 희신: str(gg.희신오행), 기신: str(gg.기신오행), 구신: str(gg.구신오행) },
    sum: { 비겁: num(s.bigyeop), 식상: num(s.siksang), 재성: num(s.jaeseong), 관성: num(s.gwanseong), 인성: num(s.inseong) },
    elements: Object.fromEntries(["목", "화", "토", "금", "수"].map((k) => [k, num(oc[k])])),
    birthYear: num(rec(rec(a.daeun).birth_info).year),
    baseYear: num(rec(rec(a.seun).currentSeun).year),
    hasHour: !!ji("hour"),
  };
}
function roleOf(c: Chart, el: string): "용신" | "희신" | "기신" | "구신" | "한신" {
  if (el && el === c.roles.용신) return "용신";
  if (el && el === c.roles.희신) return "희신";
  if (el && el === c.roles.기신) return "기신";
  if (el && el === c.roles.구신) return "구신";
  return "한신";
}

// ── ② 2027년 열두 달 ─────────────────────────────────
export type MgBase = "좋음" | "보통" | "조심";
export type MgMark = "◎" | "○" | "·" | "△" | "×";
export type MgMonth = {
  year: number;
  month: number;
  label: string; // "2027년 3월"
  ganji: string;
  gan: string;
  ji: string;
  sip: { gan: string; ji: string };
  verdict: string; // 대길 · 소길 · 평 · 소흉 · 대흉
  score: number;
  roles: { gan: string; ji: string }; // 용신운 · 기신운 …
  base: MgBase;
  mark: MgMark;
  /** 원국 지지와의 맞물림 — 「일:충」처럼 기둥과 관계 */
  rels: { pillar: "년" | "월" | "일" | "시"; rel: BranchRel }[];
  /** 공급사 창 밖이라 같은 판정법으로 근사한 달 */
  approx: boolean;
  /** 근사 달을 공급사 월운 모양으로 — computeWealthFacts·computeInyeonFacts 에 그대로 넣는다 */
  raw: Record<string, unknown>;
};

const BASE_OF: Record<string, { base: MgBase; mark: MgMark }> = {
  대길: { base: "좋음", mark: "◎" },
  소길: { base: "좋음", mark: "○" },
  평: { base: "보통", mark: "·" },
  소흉: { base: "조심", mark: "△" },
  대흉: { base: "조심", mark: "×" },
};

// 근사 — 공급사 표본(4명 × 월운·세운 약 120칸)에서 판정 두 개의 평균 점수를 맞춘 가중치.
// 지지 판정이 천간보다 무겁다(예: 천간 한신·지지 용신 평균 +51, 천간 용신·지지 한신 평균 +31).
const ROLE_V: Record<string, number> = { 용신: 2, 희신: 1, 한신: 0, 구신: -1, 기신: -2 };
export function approxJudgment(ganRole: string, jiRole: string): { score: number; verdict: string } {
  const score = Math.round(13 * (ROLE_V[ganRole] ?? 0) + 25.5 * (ROLE_V[jiRole] ?? 0));
  const verdict = score >= 40 ? "대길" : score >= 1 ? "소길" : score > -10 ? "평" : score > -40 ? "소흉" : "대흉";
  return { score, verdict };
}

function synthMonth(c: Chart, year: number, month: number): Record<string, unknown> {
  const ganji = monthGanji(year, month);
  const [gan, ji] = [ganji[0], ganji[1]];
  const ganRole = roleOf(c, STEM_EL[gan]), jiRole = roleOf(c, BRANCH_EL[ji]);
  const { score, verdict } = approxJudgment(ganRole, jiRole);
  return {
    year, month, monthLabel: `${year}년 ${month}월`, ganji, gan, ji,
    ganElement: STEM_EL[gan], jiElement: BRANCH_EL[ji],
    sipseongRelation: { gan: sipseongOf(c.dayStem, gan), ji: sipseongOf(c.dayStem, BRANCH_MAIN[ji]) },
    yongsinJudgment: { 종합판정: verdict, 종합점수: score, 천간판정: `${ganRole}운`, 지지판정: `${jiRole}운` },
    approx: true,
  };
}

/** 2027년 1~12월 — 공급사 월운(최근·이번·다음·앞으로)에서 그해 달을 모으고 빈 달만 근사로 채운다 */
export function months2027(a: SajuAnalysisResponse, year = MG_TARGET_YEAR): MgMonth[] {
  const c = chartOf(a);
  const w = rec(a.weolun);
  const byMonth = new Map<number, Record<string, unknown>>();
  for (const m of [...arr(w.recentWeoluns), w.currentWeolun, w.nextWeolun, ...arr(w.upcomingWeoluns)].map(rec)) {
    if (num(m.year) === year && num(m.month) >= 1 && num(m.month) <= 12 && !byMonth.has(num(m.month))) byMonth.set(num(m.month), m);
  }
  const out: MgMonth[] = [];
  for (let mo = 1; mo <= 12; mo++) {
    const raw = byMonth.get(mo) ?? synthMonth(c, year, mo);
    const j = rec(raw.yongsinJudgment);
    const ganji = str(raw.ganji) || monthGanji(year, mo);
    const gan = str(raw.gan) || ganji[0], ji = str(raw.ji) || ganji[1];
    const verdict = str(j.종합판정) || "평";
    const rels = (["년", "월", "일", "시"] as const)
      .map((p) => ({ pillar: p, rel: branchRel(ji, c.branches[p]) }))
      .filter((x): x is { pillar: "년" | "월" | "일" | "시"; rel: BranchRel } => !!x.rel);
    out.push({
      year, month: mo, label: `${year}년 ${mo}월`, ganji, gan, ji,
      sip: { gan: str(rec(raw.sipseongRelation).gan), ji: str(rec(raw.sipseongRelation).ji) },
      verdict, score: num(j.종합점수),
      roles: { gan: str(j.천간판정), ji: str(j.지지판정) },
      ...(BASE_OF[verdict] ?? BASE_OF.평),
      rels, approx: !!raw.approx, raw: { ...raw, monthLabel: `${year}년 ${mo}월`, year, month: mo },
    });
  }
  return out;
}

/** 기존 계산(재물·인연)에 그대로 넣을 명식 — 월운은 2027년 열두 달만, 세운은 2027년을 「올해」로 */
export function analysisFor2027(a: SajuAnalysisResponse, months = months2027(a)): SajuAnalysisResponse {
  const se = rec(a.seun);
  const ys = [se.currentSeun, ...arr(se.upcomingSeuns)].map(rec).filter((y) => num(y.year) >= MG_TARGET_YEAR).sort((x, y) => num(x.year) - num(y.year));
  const raws = months.map((m) => m.raw);
  return {
    ...a,
    weolun: { currentWeolun: raws[0], nextWeolun: raws[1], upcomingWeoluns: raws.slice(2), recentWeoluns: [] },
    seun: ys.length ? { ...se, currentSeun: ys[0], upcomingSeuns: ys.slice(1) } : a.seun,
  };
}

const baseWhy = (m: MgMonth) => {
  const g = ROLE_WORD[m.roles.gan.replace(/운$/, "")], j = ROLE_WORD[m.roles.ji.replace(/운$/, "")];
  return g && j ? (g === j ? `겉과 속에 ${g}` : `겉은 ${g}, 속은 ${j}`) : `전체 흐름 ${vw(m.verdict)}`;
};

// ── 권마다 그 권의 눈으로 본 달 ─────────────────────────
type LensRow = { m: MgMonth; score: number; pos: string[]; neg: string[] };
type Lens = (m: MgMonth, c: Chart) => { add: number; pos: string[]; neg: string[] };

const catG = (m: MgMonth) => SIP_CAT[m.sip.gan];
const catJ = (m: MgMonth) => SIP_CAT[m.sip.ji];
const relAt = (m: MgMonth, p: "년" | "월" | "일" | "시") => m.rels.find((r) => r.pillar === p)?.rel ?? null;
/** 같은 기운이 겉(천간)에 들면 크게, 속(지지)에 들면 반만 */
function catHit(m: MgMonth, cat: SipCat, big: number, small: number): number {
  return (catG(m) === cat ? big : 0) + (catJ(m) === cat ? small : 0);
}
const guiinJi = (a: SajuAnalysisResponse, key: string) => new Set(arr(rec(a.guiin)[key]).map((d) => str(d.ji)).filter(Boolean));

function lensFor(slug: MgVolumeSlug, a: SajuAnalysisResponse, gender: "male" | "female"): Lens {
  const cheoneul = guiinJi(a, "cheoneul");
  const study = new Set([...guiinJi(a, "munchang"), ...guiinJi(a, "hakdang")]);
  const childCat: SipCat = gender === "female" ? "식상" : "관성";
  switch (slug) {
    case "mg-guard":
      return (m) => {
        const neg: string[] = [];
        for (const p of ["일", "년", "월"] as const) {
          const r = relAt(m, p);
          if (r && r !== "합") neg.push(`${PILLAR_WORD[p]}과 ${REL_WORD[r]}`);
        }
        if (m.roles.ji === "기신운" || m.roles.gan === "기신운") neg.push("나를 누르는 기운이 드는 달");
        // 액운은 바탕 판정(크게 조심 ×)이 먼저다 — 부딪힘 태그는 같은 판정끼리 순서를 가르는 정도로만 친다
        return { add: -neg.length * 3, pos: neg.length ? [] : ["원국과 부딪히는 글자가 없는 달"], neg };
      };
    case "mg-career":
      return (m) => {
        const pos: string[] = [], neg: string[] = [];
        if (catHit(m, "관성", 1, 1)) pos.push("직책·책임의 기운이 드는 달(승진·자리 이동의 갈래)".replace("자리 이동", "직책 이동"));
        if (catHit(m, "식상", 1, 1)) pos.push("재주·새 일의 기운이 드는 달(창업·새 일의 갈래)");
        if (catHit(m, "재성", 1, 1)) pos.push("일이 성과로 돌아오는 달(계약·성과의 갈래)");
        const r = relAt(m, "월");
        if (r === "합") pos.push("일터를 뜻하는 기둥과 맞물리는 달");
        if (r === "충") neg.push("일터를 뜻하는 기둥과 정면으로 부딪히는 달(이직 마음이 드는 갈래)");
        if (r === "원진" || r === "형") neg.push("윗사람·동료와 말이 엇갈리기 쉬운 달");
        return { add: catHit(m, "관성", 16, 8) + catHit(m, "식상", 10, 5) + catHit(m, "재성", 6, 3) + (r === "합" ? 8 : 0) - (r === "충" ? 12 : 0) - (r === "원진" || r === "형" ? 8 : 0), pos, neg };
      };
    case "mg-study":
      return (m) => {
        const pos: string[] = [], neg: string[] = [];
        if (catHit(m, "인성", 1, 1)) pos.push("배움·문서의 기운이 드는 달(머리에 잘 들어온다)");
        if (catG(m) === "관성") pos.push("시험·평가의 기운이 겉으로 드는 달");
        if (study.has(m.ji)) pos.push("글과 시험을 돕는 귀인(문창·학당)이 드는 달");
        if (catHit(m, "재성", 1, 1)) neg.push("돈·현실의 기운이 배움을 누르는 달(공부가 생활에 밀린다)");
        if (relAt(m, "일") === "충") neg.push("나를 뜻하는 기둥과 부딪혀 마음이 들뜨는 달");
        return { add: catHit(m, "인성", 16, 8) + (catG(m) === "관성" ? 6 : 0) + (study.has(m.ji) ? 8 : 0) - catHit(m, "재성", 8, 4) - (relAt(m, "일") === "충" ? 6 : 0), pos, neg };
      };
    case "mg-people":
      return (m) => {
        const pos: string[] = [], neg: string[] = [];
        if (cheoneul.has(m.ji)) pos.push("귀인(천을귀인)이 다리를 놓는 달");
        if (catHit(m, "인성", 1, 1)) pos.push("윗사람·도움의 기운이 드는 달");
        if (m.sip.gan === "비견") pos.push("같은 편이 붙는 달");
        if (m.sip.gan === "겁재" || m.sip.ji === "겁재") neg.push("사람 때문에 돈·마음이 새기 쉬운 달(겁재)");
        for (const p of ["일", "월"] as const) if (relAt(m, p) === "원진") neg.push(`${PILLAR_WORD[p]}과 서로 어긋나는 달(말이 엇갈린다)`);
        if (relAt(m, "년") === "충") neg.push("오래된 사이를 뜻하는 기둥과 부딪히는 달");
        return { add: (cheoneul.has(m.ji) ? 12 : 0) + catHit(m, "인성", 6, 3) + (m.sip.gan === "비견" ? 4 : 0) - (neg.length * 8), pos, neg };
      };
    case "mg-health":
      return (m, c) => {
        const pos: string[] = [], neg: string[] = [];
        const most = Object.entries(c.elements).sort((x, y) => y[1] - x[1])[0]?.[0];
        const missing = Object.entries(c.elements).filter(([, n]) => !n).map(([k]) => k);
        const els = [STEM_EL[m.gan], BRANCH_EL[m.ji]];
        if (relAt(m, "일") === "충") neg.push("나를 뜻하는 기둥과 정면으로 부딪히는 달(몸의 중심이 흔들린다)");
        if (relAt(m, "일") === "형") neg.push("나를 뜻하는 기둥과 긁히는 달(무리하면 탈이 나기 쉽다)");
        if (most && els.filter((e) => e === most).length === 2 && c.elements[most] >= 3) neg.push(`이미 넘치는 ${most} 기운이 더 들어오는 달`);
        if (missing.some((e) => els.includes(e))) pos.push(`모자란 ${missing.filter((e) => els.includes(e)).join("·")} 기운이 채워지는 달`);
        if (m.roles.gan === "용신운" && m.roles.ji !== "기신운") pos.push("나를 살리는 기운이 겉으로 드는 달(몸이 가볍다)");
        return { add: pos.length * 6 - neg.length * 8, pos, neg };
      };
    case "mg-child":
      return (m, c) => {
        const pos: string[] = [], neg: string[] = [];
        if (catHit(m, childCat, 1, 1)) pos.push("자녀를 뜻하는 기운이 드는 달(말이 잘 통한다)");
        if (c.hasHour) {
          const r = relAt(m, "시");
          if (r === "합") pos.push("자녀를 뜻하는 기둥과 맞물리는 달");
          if (r === "충" || r === "원진") neg.push(`자녀를 뜻하는 기둥과 ${REL_WORD[r]}이 생기는 달`);
        }
        if (gender === "female" && catG(m) === "인성") neg.push("걱정이 잔소리로 나오기 쉬운 달(배움의 기운이 자녀의 기운을 누른다)");
        if (gender === "male" && catG(m) === "식상") neg.push("말이 앞서 자녀와 부딪히기 쉬운 달");
        return { add: catHit(m, childCat, 14, 7) + pos.filter((t) => t.includes("기둥")).length * 8 - neg.length * 10, pos, neg };
      };
    case "mg-money":
      return (m) => {
        const pos: string[] = [], neg: string[] = [];
        if (catHit(m, "재성", 1, 1)) pos.push("돈·현실의 기운(재성)이 드는 달");
        if (catG(m) === "식상") pos.push("돈을 만드는 일(식상)이 커지는 달");
        if (m.sip.gan === "겁재" || m.sip.ji === "겁재") neg.push("돈이 사람 따라 나가기 쉬운 달(겁재)");
        if (m.roles.ji === "기신운") neg.push("나를 누르는 기운이 속에 깔린 달");
        return { add: 0, pos, neg };
      };
    default:
      return (m) => ({ add: 0, pos: m.base === "좋음" ? [baseWhy(m)] : [], neg: m.base === "조심" ? [baseWhy(m)] : [] });
  }
}

export type MgPick = { label: string; month: number; mark: MgMark; base: MgBase; why: string[] };
export type MgMonthPlan = { move: MgPick[]; stop: MgPick[] };

/**
 * 움직일 달·멈출 달 고르기. **바탕과 반대로 고를 때는 그 권의 까닭 태그가 있어야 한다** — 이게 열 권이 서로 안 어긋나는 장치다.
 * ranked 를 주면(재물·인연처럼 이미 있는 계산이 순서를 정한 권) 그 순서를 쓰고, 없으면 바탕 점수÷8 + 렌즈 가점으로 센다.
 */
function pickMonths(
  months: MgMonth[],
  lens: Lens,
  c: Chart,
  opts: { nMove: number; nStop: number; rankedMove?: string[]; rankedStop?: string[]; extraTags?: Map<string, string[]> },
): MgMonthPlan {
  const rows: LensRow[] = months.map((m) => {
    const l = lens(m, c);
    const extra = opts.extraTags?.get(m.label) ?? [];
    return { m, score: Math.trunc(Math.max(-120, Math.min(120, m.score)) / 8) + l.add, pos: [...l.pos, ...extra.filter((t) => !/흔들|어긋|긁히/.test(t))], neg: [...l.neg, ...extra.filter((t) => /흔들|어긋|긁히/.test(t))] };
  });
  const byLabel = new Map(rows.map((r) => [r.m.label, r]));
  const canMove = (r: LensRow) => r.m.base !== "조심" || r.pos.length > 0;
  const canStop = (r: LensRow) => r.m.base !== "좋음" || r.neg.length > 0;
  const order = (labels: string[] | undefined, fallback: LensRow[]) =>
    labels ? labels.map((l) => byLabel.get(l)).filter((r): r is LensRow => !!r) : fallback;

  const moveRank = order(opts.rankedMove, [...rows].sort((x, y) => y.score - x.score || x.m.month - y.m.month));
  let move = moveRank.filter(canMove).slice(0, opts.nMove);
  if (move.length < Math.min(2, opts.nMove)) move = [...rows].filter(canMove).sort((x, y) => y.score - x.score).slice(0, opts.nMove);
  const moveSet = new Set(move.map((r) => r.m.label));
  const stopRank = order(opts.rankedStop, [...rows].sort((x, y) => x.score - y.score || x.m.month - y.m.month)).filter((r) => !moveSet.has(r.m.label));
  let stop = stopRank.filter(canStop).slice(0, opts.nStop);
  if (!stop.length) stop = [...rows].filter((r) => !moveSet.has(r.m.label) && canStop(r)).sort((x, y) => x.score - y.score).slice(0, opts.nStop);

  const toPick = (r: LensRow, kind: "move" | "stop"): MgPick => {
    const own = kind === "move" ? r.pos : r.neg;
    const why = [...own];
    // 바탕과 같은 쪽이면 바탕 까닭을 붙이고, 반대쪽이면 「전체 흐름은 ○○이지만」을 앞에 단다(모델이 그대로 설명하게)
    if (kind === "move" && r.m.base === "조심") why.unshift(`전체 흐름은 조심(${baseWhy(r.m)})이지만 이 운에서는 열린다`);
    else if (kind === "stop" && r.m.base === "좋음") why.unshift(`전체 흐름은 좋음(${baseWhy(r.m)})이지만 이 운에서는 멈춘다`);
    else why.push(baseWhy(r.m));
    return { label: r.m.label, month: r.m.month, mark: r.m.mark, base: r.m.base, why: [...new Set(why.map(plain))].slice(0, 3) };
  };
  const byMonth = (x: MgPick, y: MgPick) => x.month - y.month;
  return { move: move.map((r) => toPick(r, "move")).sort(byMonth), stop: stop.map((r) => toPick(r, "stop")).sort(byMonth) };
}

// ── ① 지나온 해 ───────────────────────────────────────
/** side = 계산값이 가리키는 쪽 하나(12/28 대장 「양쪽 다 맞는 말을 줄이고 한쪽을 먼저」) — 좋은·무거운·바뀌는 */
export type MgPastSide = "좋은" | "무거운" | "바뀌는";
/** scene = 그해를 열 생활 장면(12/29 대장 「해마다 일터·집·돈·식구 중 하나를 앞에」) — 계산값 낱말로만 정한다 */
export type MgScene = "일터" | "집" | "돈" | "식구";
/**
 * 한 해의 바탕(12/29 대장 고침3) — 어느 기둥·어떤 일·좋은/무거운/바뀌는 쪽을 **권과 상관없이 한 번만** 정한다.
 * 평생운과 액운이 같은 해를 다르게 말하면(여성 1971 2022년: 일터 ↔ 돈) 두 권을 나란히 읽는 손님은 틀렸다고 느낀다.
 * 권마다 다른 것은 eye(그 권의 눈으로 보는 한마디)뿐이다.
 */
export type MgPastYear = { year: number; age: number; side: MgPastSide; scene: MgScene; why: string[]; eye: string };
/** 장면마다 첫 문장에 들어갈 낱말 — 검사가 「장면이 앞에 왔나」를 볼 때 쓴다 */
export const MG_SCENE_WORDS: Record<MgScene, RegExp> = {
  일터: /일터|직장|회사|사무실|가게|사업|업무|직책|맡은 일|하던 일|일을|일이|일의|일에서|거래|동료|승진|이직/,
  집: /집|살림|이사|문서|계약|서류|명의|생활/,
  돈: /돈|수입|지출|통장|벌이|재산|저축|빚|대출|월급|가계|살림/,
  식구: /식구|가족|배우자|남편|아내|자녀|아이|아들|딸|부모|집안|곁의 사람|짝|만남|인연/,
};
const sideOfVerdict = (v: string): MgPastSide => (/길/.test(v) ? "좋은" : /흉/.test(v) ? "무거운" : "바뀌는");
const sideOfFavor = (f: string): MgPastSide => (f === "유리" ? "좋은" : f === "조심" || f === "무거움" ? "무거운" : "바뀌는");

type SeunRow = { year: number; age: number; sip: { gan: string; ji: string }; score: number; verdict: string; hits: { pillar: string; type: string }[]; ji: string };
function recentSeuns(a: SajuAnalysisResponse): SeunRow[] {
  return arr(rec(a.seun).recentSeuns).map((y) => ({
    year: num(y.year), age: num(y.age),
    sip: { gan: str(rec(y.sipseongRelation).gan), ji: str(rec(y.sipseongRelation).ji) },
    score: num(rec(y.yongsinJudgment).종합점수), verdict: str(rec(y.yongsinJudgment).종합판정),
    hits: arr(y.hapChungRelations).map((h) => ({ pillar: str(h.targetPosition).slice(0, 1), type: str(h.type) })).filter((h) => h.pillar && h.type),
    ji: str(y.ji),
  })).filter((y) => y.year);
}
function upcomingSeuns(a: SajuAnalysisResponse, from: number, n: number): SeunRow[] {
  const se = rec(a.seun);
  return [se.currentSeun, ...arr(se.upcomingSeuns)].map(rec).map((y) => ({
    year: num(y.year), age: num(y.age),
    sip: { gan: str(rec(y.sipseongRelation).gan), ji: str(rec(y.sipseongRelation).ji) },
    score: num(rec(y.yongsinJudgment).종합점수), verdict: str(rec(y.yongsinJudgment).종합판정),
    hits: arr(y.hapChungRelations).map((h) => ({ pillar: str(h.targetPosition).slice(0, 1), type: str(h.type) })).filter((h) => h.pillar && h.type),
    ji: str(y.ji),
  })).filter((y) => y.year >= from && y.year < from + n).sort((x, y) => x.year - y.year);
}
const hitAt = (y: SeunRow, pillars: string[], types: RegExp) => y.hits.filter((h) => pillars.includes(h.pillar) && types.test(h.type));
const hitWords = (hs: { pillar: string; type: string }[]) => [...new Set(hs.map((h) => `${PILLAR_WORD[h.pillar] ?? h.pillar}과 ${relWordOf(h.type)}`))];

/** 기둥 → 장면. 년=집안·뿌리, 월=일터·바깥살림, 일=나와 배우자, 시=자녀·말년 */
const PILLAR_SCENE: Record<string, MgScene> = { 년: "집", 월: "일터", 일: "식구", 시: "식구" };
const CAT_SCENE: Record<SipCat, MgScene> = { 재성: "돈", 관성: "일터", 식상: "일터", 인성: "집", 비겁: "돈" };
const PILLAR_RANK: Record<string, number> = { 일: 0, 월: 1, 년: 2, 시: 3 };
const sceneOfLine = (t: string): MgScene =>
  /돈|현실/.test(t) ? "돈" : /배움|문서|귀인/.test(t) ? "집" : /배우자|짝|자녀/.test(t) ? "식구" : "일터";

type DaeunTurn = { year: number; age: number; ganji: string; prev: string; favor: string; prevFavor: string; line: string };
function daeunTurns(a: SajuAnalysisResponse): DaeunTurn[] {
  const timeline = computeDaeunTimeline(a);
  const all = arr(rec(a.daeun).all_daeun);
  return all
    .map((d, i) => ({ year: num(d.year_start), age: num(d.age_start), ganji: str(d.ganji), prev: str(all[i - 1]?.ganji), favor: timeline[i]?.favor ?? "", prevFavor: timeline[i - 1]?.favor ?? "", line: timeline[i]?.line ?? "" }))
    .filter((t) => t.year && t.prev);
}
const turnWhy = (t: DaeunTurn) =>
  `10년마다 바뀌는 큰 운(대운)이 ${t.prev}에서 ${ro(t.ganji)} 넘어간 해${t.line ? ` — 새 10년은 「${t.line.split(" — ")[0]}」` : ""}${t.favor && t.prevFavor && t.favor !== t.prevFavor ? `, 흐름이 「${t.prevFavor}」에서 「${t.favor}」로 바뀌었다` : ""}`;
const flowWhy = (y: SeunRow) => `그해 전체 흐름이 ${ieotda(vw(y.verdict))}`;

/**
 * 지난해마다 바탕 하나 — 권과 상관없이 한 번만 정한다(모든 권이 같이 쓴다).
 * 주된 일: 큰 운이 바뀐 해 > 기둥과 부딪힘(충·형·원진, 일>월>년>시) > 기둥과 맞물림(합) > 그해 전체 흐름.
 * 장면·쪽·까닭은 주된 일에서만 나온다.
 */
export function mgYearBases(a: SajuAnalysisResponse): Map<number, MgPastYear> {
  const c = chartOf(a);
  const seuns = new Map(recentSeuns(a).filter((y) => y.year < c.baseYear).map((y) => [y.year, y]));
  const turns = new Map(daeunTurns(a).filter((t) => t.year < c.baseYear).map((t) => [t.year, t]));
  const out = new Map<number, MgPastYear>();
  for (const year of [...new Set([...seuns.keys(), ...turns.keys()])].sort((x, y) => x - y)) {
    const y = seuns.get(year), t = turns.get(year);
    const byPillar = (hs: { pillar: string; type: string }[]) => [...hs].sort((p, q) => (PILLAR_RANK[p.pillar] ?? 9) - (PILLAR_RANK[q.pillar] ?? 9));
    const clash = y ? byPillar(y.hits.filter((h) => /충|형|원진/.test(h.type))) : [];
    const hap = y ? byPillar(y.hits.filter((h) => /합/.test(h.type))) : [];
    let scene: MgScene, side: MgPastSide;
    const why: string[] = [];
    if (t) {
      why.push(turnWhy(t));
      scene = sceneOfLine(t.line);
      side = sideOfFavor(t.favor);
      if (clash.length) why.push(...hitWords(clash.slice(0, 1)));
    } else if (y && clash.length) {
      why.push(...hitWords(clash.slice(0, 2)));
      scene = PILLAR_SCENE[clash[0].pillar] ?? "일터";
      side = sideOfVerdict(y.verdict) === "무거운" ? "무거운" : "바뀌는";
      if (why.length < 2 && y.verdict) why.push(flowWhy(y));
    } else if (y && hap.length) {
      why.push(...hitWords(hap.slice(0, 1)));
      scene = PILLAR_SCENE[hap[0].pillar] ?? "일터";
      side = sideOfVerdict(y.verdict);
      if (y.verdict) why.push(flowWhy(y));
    } else if (y) {
      why.push(flowWhy(y));
      const cat = SIP_CAT[y.sip.gan] ?? SIP_CAT[y.sip.ji];
      scene = cat ? CAT_SCENE[cat] : y.score < 0 ? "돈" : "일터";
      side = sideOfVerdict(y.verdict);
    } else continue;
    out.set(year, { year, age: y?.age || t?.age || 0, side, scene, why: [...new Set(why.map(plain))].slice(0, 2), eye: "" });
  }
  return out;
}

/** 그 권의 눈으로 보는 한마디 — 같은 바탕을 권마다 어느 쪽에서 보나(12/29 대장 「평생운은 일터에서 내려놓은 역할, 액운은 같은 일터 일 때문에 무거웠던 것」) */
const EYE: Record<MgVolumeSlug, (scene: MgScene) => string> = {
  "mg-life": (s) => `그 ${s} 쪽 일로 삶의 판이 어떻게 달라졌나`,
  "mg-guard": (s) => `그 ${s} 쪽 일 때문에 무엇이 무거웠나`,
  "mg-money": (s) => `그 ${s} 쪽 일이 돈에 어떻게 닿았나`,
  "mg-love": (s) => `그 ${s} 쪽 일 속에서 마음과 인연이 어땠나`,
  "mg-marriage": (s) => `그 ${s} 쪽 일이 짝과의 사이에 어떻게 닿았나`,
  "mg-career": (s) => `그 ${s} 쪽 일이 일과 직책에 어떻게 닿았나`,
  "mg-study": (s) => `그 ${s} 쪽 일 속에서 배움과 시험이 어땠나`,
  "mg-people": (s) => `그 ${s} 쪽 일 속에서 사람 사이가 어땠나`,
  "mg-health": (s) => `그 ${s} 쪽 일로 몸이 얼마나 지쳤나`,
  "mg-child": (s) => `그 ${s} 쪽 일 속에서 자녀와의 사이가 어땠나`,
};

/** 권마다 지나온 해를 고르는 무게 — 고르는 데만 쓴다. 까닭(권의 눈)은 바탕에 없는 것만 eye 로 간다 */
function pastWeights(slug: MgVolumeSlug, a: SajuAnalysisResponse, gender: "male" | "female", bases: Map<number, MgPastYear>): { year: number; w: number; own: string[] }[] {
  const c = chartOf(a);
  const seuns = recentSeuns(a).filter((y) => y.year < c.baseYear);
  const spouseCat: SipCat = gender === "female" ? "관성" : "재성";
  const childCat: SipCat = gender === "female" ? "식상" : "관성";
  const dohwa = new Set(arr(rec(a.dohwa).dohwa).map((d) => str(d.ji)).filter(Boolean));
  const out: { year: number; w: number; own: string[] }[] = [];

  // 대운 교체 — 10년마다 바뀌는 큰 운이 넘어간 해(평생운은 최근 30년 중 둘, 나머지는 10년 중 하나)
  const turns = daeunTurns(a).filter((t) => t.year < c.baseYear && t.year >= c.baseYear - (slug === "mg-life" ? 30 : 10)).slice(slug === "mg-life" ? -2 : -1);
  const turnW: Partial<Record<MgVolumeSlug, number>> = { "mg-life": 10, "mg-career": 4, "mg-guard": 1 };
  for (const t of turns) out.push({ year: t.year, w: (turnW[slug] ?? 0.5) + (t.favor !== t.prevFavor ? 1 : 0), own: [] });

  for (const y of seuns) {
    const cg = SIP_CAT[y.sip.gan], cj = SIP_CAT[y.sip.ji];
    const cat = (k: SipCat, big: number, small: number) => (cg === k ? big : 0) + (cj === k ? small : 0);
    const catWhy = (k: SipCat) => (cg === k || cj === k ? [`그해 ${CAT_WORD[k]}이 ${cg === k ? "겉으로" : "속으로"} 들었다`] : []);
    const clashDay = hitAt(y, ["일"], /충|형|원진/);
    const harmonyDay = hitAt(y, ["일"], /합/);
    let w = 0;
    let own: string[] = [];
    switch (slug) {
      case "mg-life": {
        const h = hitAt(y, ["일", "월"], /충|형/);
        w = h.length ? 4 + h.length : Math.abs(y.score) / 30;
        break;
      }
      case "mg-guard": {
        const h = hitAt(y, ["일", "년"], /충|형|원진/);
        w = Math.max(0, -y.score) / 10 + h.length * 3;
        break;
      }
      case "mg-money": {
        w = cat("재성", 6, 4) + (y.sip.gan === "겁재" || y.sip.ji === "겁재" ? 4 : 0) + Math.abs(y.score) / 20;
        own = [...catWhy("재성"), ...(y.sip.gan === "겁재" || y.sip.ji === "겁재" ? ["돈이 사람 따라 나가는 기운(겁재)이 들었다"] : [])];
        break;
      }
      case "mg-love": {
        w = cat(spouseCat, 6, 4) + (clashDay.length + harmonyDay.length) * 3 + (dohwa.has(y.ji) ? 4 : 0);
        own = [...(cg === spouseCat || cj === spouseCat ? ["그해 짝을 뜻하는 기운이 들었다"] : []), ...(dohwa.has(y.ji) ? ["눈에 띄는 신호(도화)가 켜졌다"] : [])];
        break;
      }
      case "mg-marriage": {
        w = (clashDay.length + harmonyDay.length) * 4 + (y.sip.gan === (gender === "female" ? "정관" : "정재") ? 5 : 0) + cat(spouseCat, 2, 1);
        own = cg === spouseCat || cj === spouseCat ? ["그해 짝을 뜻하는 기운이 들었다"] : [];
        break;
      }
      case "mg-career": {
        const h = hitAt(y, ["월"], /충|형|합/);
        w = cat("관성", 6, 4) + h.length * 3 + (cg === "식상" ? 3 : 0);
        own = [...catWhy("관성"), ...(cg === "식상" ? ["재주·새 일의 기운이 겉으로 들었다"] : [])];
        break;
      }
      case "mg-study": {
        w = cat("인성", 6, 4) + (cg === "관성" ? 3 : 0);
        own = [...catWhy("인성"), ...(cg === "관성" ? ["시험·평가의 기운이 겉으로 들었다"] : [])];
        break;
      }
      case "mg-people": {
        const h = hitAt(y, ["년", "월"], /충|원진/);
        w = cat("비겁", 5, 3) + h.length * 3;
        own = catWhy("비겁");
        break;
      }
      case "mg-health": {
        w = clashDay.length * 5 + (y.score <= -20 ? 4 : 0);
        break;
      }
      case "mg-child": {
        const h = c.hasHour ? hitAt(y, ["시"], /충|합|원진/) : [];
        w = cat(childCat, 6, 4) + h.length * 4;
        own = cg === childCat || cj === childCat ? ["그해 자녀를 뜻하는 기운이 들었다"] : [];
        break;
      }
    }
    out.push({ year: y.year, w, own });
  }
  // 같은 해가 대운 교체와 세운 양쪽에서 나오면 무게를 더한다
  const merged = new Map<number, { year: number; w: number; own: string[] }>();
  for (const x of out) {
    if (!bases.has(x.year)) continue;
    const m = merged.get(x.year);
    if (m) { m.w += x.w; m.own.push(...x.own); } else merged.set(x.year, { ...x, own: [...x.own] });
  }
  return [...merged.values()];
}

/** 앞 권이 이미 고른 해는 이만큼만 친다 — 근거 있는 다른 해가 있으면 그쪽으로(12/29 대장 「할 수 있으면 권마다 고르는 해를 다르게」) */
const PAST_REUSE = 0.4;

/** 열 권의 지나온 해를 권 순서(평생운 → 액운 → …)대로 한 번에 고른다 — 바탕은 같고, 겹침은 줄인다 */
export function mgPastByVolume(a: SajuAnalysisResponse, gender: "male" | "female"): Map<MgVolumeSlug, MgPastYear[]> {
  const bases = mgYearBases(a);
  const c = chartOf(a);
  const used = new Set<number>();
  const res = new Map<MgVolumeSlug, MgPastYear[]>();
  for (const slug of MG_VOLUME_SLUGS as MgVolumeSlug[]) {
    const ranked = pastWeights(slug, a, gender, bases)
      .filter((x) => x.w > 0)
      .map((x) => ({ ...x, s: x.w * (used.has(x.year) ? PAST_REUSE : 1) }))
      .sort((x, y) => y.s - x.s || y.year - x.year);
    const picked = ranked.slice(0, 3);
    // 둘이 안 되면 가장 눌렸던 해·가장 가벼웠던 해로 채운다(모든 권에 통하는 일반 사건)
    if (picked.length < 2) {
      const fill = recentSeuns(a).filter((y) => y.year < c.baseYear && bases.has(y.year)).sort((x, y) => x.score - y.score);
      for (const y of [fill[0], fill[fill.length - 1]]) if (y && picked.length < 2 && !picked.some((p) => p.year === y.year)) picked.push({ year: y.year, w: 0, own: [], s: 0 });
    }
    const list = picked.sort((x, y) => x.year - y.year).map((p) => {
      const b = bases.get(p.year)!;
      const own = [...new Set(p.own.map(plain))].find((o) => !b.why.includes(o));
      return { ...b, why: [...b.why], eye: [own, EYE[slug](b.scene)].filter(Boolean).join(" — ") };
    });
    list.forEach((p) => used.add(p.year));
    res.set(slug, list);
  }
  return res;
}
function pastYears(slug: MgVolumeSlug, a: SajuAnalysisResponse, gender: "male" | "female"): MgPastYear[] {
  return mgPastByVolume(a, gender).get(slug) ?? [];
}

// ── 권마다 장에 붙일 확정값 ─────────────────────────────
export type MgVolumeFacts = {
  /** 모든 장에 붙는 이 권의 바탕(달·해 없음) — keyFacts 뒤에 얹는다 */
  keyFacts: string;
  /** outline 과 같은 순서 — 장마다 따로 붙는 확정값 */
  chapterFacts: (string | null)[];
  /** outline 과 같은 순서 — 이 장이 말해도 되는 달(prompt.ts monthPlanLine) */
  monthPlan: MonthAssignment[];
  /** 2027년 열두 달 표(마크다운) — 생성 뒤 첫 추택 장 머리에 코드로 끼워 넣는다 */
  calendarMd: string;
  months: MgMonth[];
  plan: MgMonthPlan;
  past: MgPastYear[];
  /** 앞으로 몇 해(years 장) — 검증 스크립트가 대조한다 */
  years: { year: number; age: number; why: string[] }[];
};

const fmtPick = (p: MgPick) => `- ${p.label} (바탕 ${p.mark} ${p.base}) — 까닭: ${p.why.join(" · ")}`;
const sipCount = (c: Chart) => `재주의 기운(식상) ${c.sum.식상} · 돈의 기운(재성) ${c.sum.재성} · 직책의 기운(관성) ${c.sum.관성} · 배움의 기운(인성) ${c.sum.인성} · 같은 편의 기운(비겁) ${c.sum.비겁}`;

/** 건강운 — 명리에서 오행이 맡는다고 보는 곳(병명이 아니다) */
const BODY_OF: Record<string, string> = { 목: "간·눈·근육과 힘줄", 화: "심장·혈압·잠", 토: "위·소화", 금: "폐·기관지·피부·대장", 수: "콩팥·방광·허리·귀" };
const SAMJAE: Record<string, string[]> = { 신: ["인", "묘", "진"], 자: ["인", "묘", "진"], 진: ["인", "묘", "진"], 해: ["사", "오", "미"], 묘: ["사", "오", "미"], 미: ["사", "오", "미"], 인: ["신", "유", "술"], 오: ["신", "유", "술"], 술: ["신", "유", "술"], 사: ["해", "자", "축"], 유: ["해", "자", "축"], 축: ["해", "자", "축"] };
const SAMJAE_NAME = ["들삼재(들어오는 해)", "눌삼재(머무는 해)", "날삼재(나가는 해)"];

export function buildMgVolumeFacts(
  slug: string,
  analysis: SajuAnalysisResponse,
  input: { gender: "male" | "female"; partnerSex?: "male" | "female" },
  /** bought = 이 주문에서 손님이 산 권(slug) — 「다른 권과 다른 달」은 산 권끼리만 견준다. 없으면 이 권 하나만 산 것으로 본다(줄 없음) */
  opts: { solo?: boolean; bought?: readonly string[] } = {},
): MgVolumeFacts | null {
  if (!isMgVolumeSlug(slug)) return null;
  const kinds = mgChapterKinds(slug);
  const c = chartOf(analysis);
  const months = months2027(analysis);
  const a27 = analysisFor2027(analysis, months);
  const lens = lensFor(slug, analysis, input.gender);
  const labels = mgMoveStopLabels(slug);
  const key: string[] = [];
  const luck: string[][] = [];
  let yearsBlock = "";
  let years: { year: number; age: number; why: string[] }[] = [];
  let plan: MgMonthPlan;

  switch (slug) {
    case "mg-money": {
      // 이미 있는 계산 — 재물그릇 점수·들어오는 달·새는 달·크게 벌리는 해(2027년 창으로)
      const w = computeWealthFacts(a27);
      const wy = computeWealthYears(a27);
      plan = pickMonths(months, lens, c, { nMove: 3, nStop: 2, rankedMove: w.top.map((m) => m.label), rankedStop: w.bad.map((m) => m.label) });
      key.push(`- 재물그릇 점수: ${w.score}점(100점 만점) — 이 권 전체에서 이 점수 하나만 쓴다`);
      const type = c.sum.재성 >= 2 && c.sum.식상 >= 1 ? "사업형(내 일을 벌여 돈을 만든다)" : c.sum.재성 + c.sum.식상 <= 1 ? "월급형(꾸준히 받는 돈을 지키며 불린다)" : c.sum.식상 >= 2 ? "사업형(재주와 말로 돈을 만든다)" : "투자형(모아 둔 돈을 제때 굴린다)";
      const hole = c.sum.비겁 >= 2 ? "사람(같은 편 기운이 많아 돈이 사람 따라 나간다)" : c.sum.식상 >= 2 ? "충동(벌인 만큼 쓰는 결)" : "체면(남 보기에 맞추느라 새는 결)";
      luck.push([`- 돈 붙는 방식 판정: ${type}`, `- 근거: ${sipCount(c)} · 나를 살리는 기운 ${c.roles.용신}`, ...(wy.length ? [`- 크게 벌리는 해(앞으로 5년): ${wy.map((y: WealthMonth) => y.label).join(" · ")}`] : [])]);
      luck.push([`- 새는 구멍 판정: ${hole}`, `- 근거: ${sipCount(c)}`]);
      years = wy.map((y) => ({ year: Number(y.label.slice(0, 4)), age: Number(y.label.match(/\((\d+)세\)/)?.[1] ?? 0), why: [`그해 전체 흐름 ${vw(y.verdict)}`] }));
      break;
    }
    case "mg-love":
    case "mg-marriage": {
      // 이미 있는 계산 — 인연 그릇 점수·짝의 결·놓치는 버릇·인연 달·흔들리는 달·크게 바뀌는 해
      const f = computeInyeonFacts(a27, input.gender, input.partnerSex);
      const tagMap = new Map(f.months.map((r: InyeonRow) => [r.label, r.tags.map(plain)]));
      if (slug === "mg-love") {
        plan = pickMonths(months, lens, c, { nMove: 3, nStop: 2, rankedMove: f.top3.map((r) => r.label), rankedStop: f.shaky.map((r) => r.label), extraTags: tagMap });
      } else {
        // 결혼은 같은 열두 달을 「맞물림·짝의 기운」 쪽으로 다시 줄 세운다(끌림만 있는 달은 덜 친다). 흔들리는 달은 연애운과 같다.
        const marry = [...f.months].filter((r) => r.verdict !== "대흉").map((r) => ({ r, s: r.score + (r.tags.some((t) => /합|같은 결/.test(t)) ? 6 : 0) + (r.tags.some((t) => /짝을 뜻하는/.test(t)) ? 4 : 0) - (r.tags.some((t) => /흔들|어긋|긁히/.test(t)) ? 8 : 0) }))
          .sort((x, y) => y.s - x.s || x.r.month - y.r.month).map((x) => x.r.label);
        plan = pickMonths(months, lens, c, { nMove: 3, nStop: 2, rankedMove: marry, rankedStop: f.shaky.map((r) => r.label), extraTags: tagMap });
      }
      key.push(`- ${slug === "mg-love" ? "인연 그릇 점수" : "결혼 그릇 점수"}: ${f.score}점(100점 만점) — 이 권 전체에서 이 점수 하나만 쓴다`);
      key.push(`- 점수 근거: 짝을 뜻하는 기운 ${f.spouseCount}개 · 끌림 신호 ${[f.dohwaCount ? `도화 ${f.dohwaCount}` : "", f.hongyeomCount ? `홍염 ${f.hongyeomCount}` : "", f.hasCheoneul ? "천을귀인" : ""].filter(Boolean).join("·") || "은은한 편"} · 배우자 칸(일지) ${f.ilji}${f.iljiFortune ? ` · 활력 ${f.iljiFortune}` : ""}${f.iljiHurt ? " · 원국에서 흔들림 있음" : ""}`);
      luck.push([
        `- 짝의 결(오행): ${f.spouseOh || "미상"} · ${f.spouseType === "편" ? "강렬하게 끌리는 인연" : "바르게 오래 가는 인연"}`,
        `- 나이대: ${f.ageDir} — 이 한쪽으로만 쓴다`,
        `- 알아보는 신호: ${f.signals.map((x) => `「${x}」`).join(" / ")}`,
      ]);
      luck.push([`- 놓치는 버릇: ${f.pattern.verdict} — 까닭은 성격이 아니라 구조: ${plain(f.pattern.cause)}`]);
      years = f.topYears.map((r) => ({ year: r.year, age: r.age, why: r.tags.slice(0, 2).map(plain) }));
      if (slug === "mg-marriage") yearsBlock = years.length ? `- 관계가 가장 크게 바뀌는 해: ${years.map((y) => `${y.year}년(${y.age}세) — ${y.why.join(" · ") || "흐름이 크게 바뀜"}`).join(" / 그다음 ")}` : "- 앞으로 5년 안에 크게 바뀌는 해가 뚜렷하지 않다 — 해를 지어내지 말고 2027년 달로 답한다";
      break;
    }
    case "mg-life": {
      const tl = computeDaeunTimeline(analysis);
      plan = pickMonths(months, lens, c, { nMove: 3, nStop: 2 });
      const rank: Record<string, number> = { 유리: 3, 보통: 2, 무거움: 1, 조심: 0 };
      const ahead = tl.filter((r) => r.when !== "past" && (Number(r.range.split("~")[0]) || 0) <= 85);
      // 같은 흐름이면 2027년이 든 10년 → 앞으로 올 10년 순(지금 10년이 곧 끝나는데 「지금이 가장 크게 열린다」고 하지 않게)
      const has27 = (r: (typeof tl)[number]) => { const [a, b] = r.years.split("~").map(Number); return a <= MG_TARGET_YEAR && MG_TARGET_YEAR <= b ? 1 : 0; };
      const best = [...ahead].sort((x, y) => rank[y.favor] - rank[x.favor] || has27(y) - has27(x) || (x.when === "future" ? -1 : 1) - (y.when === "future" ? -1 : 1))[0];
      const heavy = ahead.filter((r) => r.favor === "조심" || r.favor === "무거움")[0];
      // 지난 셋 · 지금 · 다음 둘(85세 안쪽)만 — 백 살 넘는 대운까지 늘어놓지 않는다
      const nowIdx = tl.findIndex((x) => x.when === "now");
      const show = tl.filter((r, i) => (nowIdx < 0 ? true : i >= nowIdx - 3 && i <= nowIdx + 2) && (Number(r.range.split("~")[0]) || 0) <= 85);
      yearsBlock = show.map((r) => `- ${r.when === "past" ? "지난" : r.when === "now" ? "지금" : "다음"} 10년 ${r.range}${r.years ? `(${r.years})` : ""} ${r.ganji}: ${plain(r.line).replace(/ — /, ", ")} · 흐름 ${r.favor}`).join("\n");
      luck.push([best ? `- 가장 크게 열리는 10년: ${best.range}${best.years ? `(${best.years})` : ""} — ${plain(best.line)} · 흐름 ${best.favor}${best.when === "now" ? " (지금 이 10년이다)" : ""}` : "- 앞으로 남은 10년들 가운데 뚜렷하게 열리는 구간이 없다 — 지금 10년을 가장 나은 때로 쓴다"]);
      luck.push([heavy ? `- 무겁게 지나갈 10년: ${heavy.range}${heavy.years ? `(${heavy.years})` : ""} — ${plain(heavy.line)} · 흐름 ${heavy.favor}` : "- 앞으로 무겁게 지나갈 10년이 없다 — 평지 걸음 구간을 어떻게 쓸지로 쓴다"]);
      years = ahead.map((r) => ({ year: Number(r.years.slice(0, 4)) || 0, age: Number(r.range.split("~")[0]) || 0, why: [r.favor] }));
      break;
    }
    case "mg-guard": {
      // 액운은 「피해야 할 달」이 몸통이다 — 바탕 판정이 가장 무거운 달(×)부터, 같은 판정끼리는 부딪힘이 많은 달부터.
      // (부딪힘 태그로만 줄 세우면 × 달을 두고 △ 달을 「피해야 할 달」로 고르게 된다 — 12/28 견본에서 실측)
      const MR: Record<MgMark, number> = { "×": 0, "△": 1, "·": 2, "○": 3, "◎": 4 };
      const lr = months.map((m) => ({ m, l: lens(m, c) }));
      plan = pickMonths(months, lens, c, {
        nMove: 2,
        nStop: 3,
        rankedStop: [...lr].sort((x, y) => MR[x.m.mark] - MR[y.m.mark] || y.l.neg.length - x.l.neg.length || x.m.score - y.m.score).map((r) => r.m.label),
        rankedMove: [...lr].sort((x, y) => MR[y.m.mark] - MR[x.m.mark] || x.l.neg.length - y.l.neg.length || y.m.score - x.m.score).map((r) => r.m.label),
      });
      const inner = arr(analysis.hapchung).filter((h) => /충|형|원진/.test(str(h.type))).map((h) => `${PILLAR_WORD[str(h.sourcePosition).slice(0, 1)] ?? str(h.sourcePosition)}과 ${PILLAR_WORD[str(h.targetPosition).slice(0, 1)] ?? str(h.targetPosition)}이 ${relWordOf(str(h.type))}`);
      key.push(`- 원국 안의 부딪힘: ${inner.length ? [...new Set(inner)].slice(0, 4).join(" / ") : "원국 안에 큰 부딪힘이 없다 — 액은 주로 바깥 운에서 들어온다"}`);
      key.push(`- 나를 누르는 기운(기신): ${c.roles.기신 || "미상"} · 나를 무겁게 하는 기운(구신): ${c.roles.구신 || "미상"}`);
      luck.push([`- 액이 들어오는 길 근거: 나를 누르는 기운 ${c.roles.기신} — ${c.roles.기신 === "금" ? "말과 결단(날 선 말·급한 결정)" : c.roles.기신 === "수" ? "걱정과 밤(잠 못 드는 생각·몰래 새는 돈)" : c.roles.기신 === "목" ? "욕심과 벌임(한꺼번에 늘린 일)" : c.roles.기신 === "화" ? "체면과 열(보여 주려는 지출·급한 화)" : "고집과 묵힘(미룬 정리·떠안은 짐)"} / 나를 무겁게 하는 기운 ${c.roles.구신}`]);
      const sam = SAMJAE[c.branches.년] ?? [];
      const ups = upcomingSeuns(analysis, MG_TARGET_YEAR, 5);
      years = ups
        .map((y) => {
          const why = [...(y.score < 0 && /흉/.test(y.verdict) ? [`그해 전체 흐름 ${vw(y.verdict)}`] : []), ...hitWords(hitAt(y, ["일", "년"], /충|형|원진/))];
          const si = sam.indexOf(yearBranch(y.year));
          if (si >= 0) why.push(`삼재 ${SAMJAE_NAME[si]}`);
          return { year: y.year, age: y.age, why };
        })
        .filter((y) => y.why.length);
      yearsBlock = years.length ? years.map((y) => `- ${y.year}년(${y.age}세): ${y.why.join(" · ")}`).join("\n") : "- 앞으로 5년 안에 크게 피해야 할 해가 없다 — 그렇다고 쓰고 해마다 지킬 것 하나로 바꾼다";
      if (sam.length) key.push(`- 삼재: 태어난 해의 띠(${c.branches.년}) 기준으로 ${sam.join("·")}년이 삼재다(세 해 동안 드는 액)`);
      break;
    }
    case "mg-career": {
      plan = pickMonths(months, lens, c, { nMove: 3, nStop: 2 });
      const type = c.sum.관성 >= 2 ? "조직형(조직 안에서 직책을 쥘 때 가장 강하다)" : c.sum.식상 >= 2 && c.sum.재성 >= 1 ? "독립형(내 일을 벌일 때 가장 강하다)" : c.sum.인성 >= 2 ? "전문가형(한 분야를 깊게 팔 때 가장 강하다)" : c.sum.비겁 >= 3 ? "독립형(남 밑보다 내 판에서 강하다)" : "전문가형(손에 익은 기술로 오래 간다)";
      const road = type.startsWith("조직") ? "승진" : type.startsWith("독립") ? "창업" : "이직(더 깊게 쓸 수 있는 곳으로)";
      key.push(`- 일 그릇 판정: ${type}`, `- 근거: ${sipCount(c)}`);
      luck.push([`- 맞는 길 판정: ${road}`, `- 근거: 일 그릇 ${type.split("(")[0]}`]);
      luck.push([`- 막히는 고비 판정: ${c.sum.관성 >= 3 ? "과로(책임을 다 떠안는 결)" : c.sum.식상 >= 2 ? "윗사람(말이 앞서 부딪히는 결)" : c.sum.비겁 >= 2 ? "동료(같은 편과 몫을 다투는 결)" : "과로(혼자 버티는 결)"}`]);
      break;
    }
    case "mg-study": {
      plan = pickMonths(months, lens, c, { nMove: 3, nStop: 2 });
      const studyG = [...guiinJi(analysis, "munchang"), ...guiinJi(analysis, "hakdang")];
      const type = c.sum.인성 >= 2 ? "읽고 외우는 결" : c.sum.식상 >= 2 ? "말하고 써 보는 결" : c.sum.관성 >= 2 ? "날짜를 박아야 하는 결" : c.sum.인성 === 0 ? "말하고 써 보는 결" : "날짜를 박아야 하는 결";
      key.push(`- 공부 그릇 판정: ${type}`, `- 근거: ${sipCount(c)}${studyG.length ? ` · 글과 시험을 돕는 귀인(문창·학당) 있음` : ""}`);
      luck.push([`- 공부법 판정: ${type}`]);
      break;
    }
    case "mg-people": {
      plan = pickMonths(months, lens, c, { nMove: 3, nStop: 2 });
      const ch = [...guiinJi(analysis, "cheoneul")];
      key.push(`- 사람 그릇: 같은 편의 기운(비겁) ${c.sum.비겁} · 도움의 기운(인성) ${c.sum.인성}${ch.length ? ` · 귀인(천을귀인)이 드는 띠 ${ch.join("·")}` : ""}`);
      const EL_PERSON: Record<string, string> = { 목: "앞장서 길을 터 주는 사람", 화: "밝게 사람을 이어 주는 사람", 토: "묵묵히 뒤를 받쳐 주는 사람", 금: "딱 잘라 정리해 주는 사람", 수: "조용히 듣고 길을 알려 주는 사람" };
      luck.push([`- 돕는 사람의 결: ${EL_PERSON[c.roles.용신] ?? "곁을 지켜 주는 사람"} (나를 살리는 기운 ${c.roles.용신})`]);
      luck.push([`- 막는 사람의 결: ${EL_PERSON[c.roles.기신]?.replace("주는", "들지만 결국 내 몫을 가져가는") ?? "말로 앞서는 사람"} (나를 누르는 기운 ${c.roles.기신})`]);
      break;
    }
    case "mg-health": {
      plan = pickMonths(months, lens, c, { nMove: 2, nStop: 3 });
      const ent = Object.entries(c.elements).sort((x, y) => y[1] - x[1]);
      const most = ent[0], least = ent.filter(([, n]) => n === ent[ent.length - 1][1]).map(([k]) => k);
      key.push(`- 오행 분포: ${ent.map(([k, n]) => `${k}${n}`).join(" ")} — 넘치는 기운 ${most[0]}(${most[1]}) · 모자란 기운 ${least.join("·")}`);
      key.push(`- 명리에서 그 기운이 맡는다고 보는 곳(병명 아님): ${[most[0], ...least].filter((v, i, s) => s.indexOf(v) === i).map((k) => `${k}=${BODY_OF[k]}`).join(" / ")}`);
      luck.push([`- 약한 기운: ${least.join("·")} — 신호는 ${least.map((k) => BODY_OF[k]).join(", ")} 쪽 피로로 본다`, `- 넘치는 기운: ${most[0]} — ${BODY_OF[most[0]]} 쪽을 과하게 쓰기 쉽다`]);
      const ups = upcomingSeuns(analysis, MG_TARGET_YEAR, 5);
      years = ups.map((y) => ({ year: y.year, age: y.age, why: [...hitWords(hitAt(y, ["일"], /충|형/)), ...(y.score <= -20 ? [`그해 전체 흐름 ${vw(y.verdict)}`] : [])] })).filter((y) => y.why.length);
      yearsBlock = years.length ? years.map((y) => `- ${y.year}년(${y.age}세): ${y.why.join(" · ")}`).join("\n") : "- 앞으로 5년 안에 몸을 크게 아낄 해가 뚜렷하지 않다 — 그렇다고 쓰고 해마다 챙길 검진 하나로 바꾼다";
      break;
    }
    case "mg-child": {
      plan = pickMonths(months, lens, c, { nMove: 3, nStop: 2 });
      const childCat: SipCat = input.gender === "female" ? "식상" : "관성";
      key.push(`- 자녀를 뜻하는 기운(${childCat === "식상" ? "식상 — 여성은 낳고 기르는 기운" : "관성 — 남성은 이끌고 책임지는 기운"}): ${c.sum[childCat]}개${c.hasHour ? ` · 자녀를 뜻하는 기둥(시주) 지지 ${c.branches.시}` : " · 태어난 시각을 몰라 자녀를 뜻하는 기둥은 보지 않는다"}`);
      luck.push([`- 잘 통하는 길: ${childCat === "식상" ? (c.sum.식상 >= 2 ? "같이 무언가를 만들고 먹는 시간" : "말보다 챙겨 주는 손") : c.sum.관성 >= 2 ? "규칙을 같이 정하는 대화" : "뒤에서 믿어 주는 태도"}`, `- 부딪히는 길: ${c.sum.인성 >= 2 ? "걱정이 잔소리로 나오는 것" : c.sum.비겁 >= 2 ? "내 방식대로 끌고 가는 것" : "돈 얘기를 미루다 한꺼번에 꺼내는 것"}`]);
      break;
    }
  }

  const past = pastYears(slug, analysis, input.gender);
  // 바탕(장면·쪽·까닭)은 열 권이 같이 쓰는 값 — 권마다 다른 것은 「이 권의 눈」 한마디뿐(12/29 대장 고침3)
  const pastBlock = past.map((p) => `- ${p.year}년(${p.age}세) — 장면: ${p.scene} — 가리키는 쪽: ${p.side} 쪽 — 까닭(열 권이 같이 쓰는 바탕): ${p.why.join(" · ")} — 이 권의 눈: ${p.eye}`).join("\n");
  const baseTable = months.map((m) => `- ${m.month}월(${m.ganji}): ${m.mark} ${m.base} — ${baseWhy(m)}`).join("\n");
  const soon = plan.move[0]?.label;

  const chapterFacts: (string | null)[] = [];
  const monthPlan: MonthAssignment[] = [];
  let luckIdx = 0;
  for (const k of kinds) {
    switch (k) {
      case "grit":
        chapterFacts.push(key.length ? `[이 장의 확정값 — 타고난 그릇]\n${key.join("\n")}` : null);
        monthPlan.push({ allow: [], ownsYears: false });
        break;
      case "past":
        chapterFacts.push(`[이 장의 확정값 — 지나온 해(만세력 세운·대운에서 뽑은 것). 이 해들만 쓴다. 장면·쪽·까닭은 다른 권도 똑같이 쓰는 바탕이라 바꾸지 않고, 「이 권의 눈」 쪽에서 본다]\n${pastBlock || "- (지나온 해 자료가 없다 — 해를 지어내지 말고, 타고난 그릇에서 반복된 모습을 짚는다)"}`);
        monthPlan.push({ allow: [], ownsYears: true });
        break;
      case "luck": {
        const lines = luck[luckIdx++] ?? [];
        chapterFacts.push(lines.length ? `[이 장의 확정값 — 길과 흉]\n${lines.join("\n")}` : null);
        // 「크게 벌리는 해」처럼 해를 든 줄이 있으면 해를 말해도 된다
        monthPlan.push({ allow: [], ownsYears: lines.some((l) => /해\(|10년|\d{4}/.test(l)) });
        break;
      }
      case "years":
        chapterFacts.push(`[이 장의 확정값 — ${slug === "mg-life" ? "10년마다 바뀌는 큰 운(대운) 표" : "앞으로의 해"}]\n${yearsBlock}`);
        monthPlan.push({ allow: [], ownsYears: true });
        break;
      case "move":
      case "stop": {
        const picks = k === "move" ? plan.move : plan.stop;
        chapterFacts.push(
          `[이 장의 확정값 — 2027년 열두 달]\n바탕 판정(열 권이 함께 쓰는 판정이다. 다르게 말하지 않는다):\n${baseTable}\n\n이 권의 「${k === "move" ? labels.move : labels.stop}」(이 달들만 쓴다):\n${picks.map(fmtPick).join("\n") || "- (없다 — 달을 지어내지 말고 없다고 쓴 뒤, 열두 달을 어떻게 쓸지로 바꾼다)"}`,
        );
        monthPlan.push({ allow: picks.map((p) => p.label), ownsYears: false });
        break;
      }
      case "advice":
        chapterFacts.push(soon ? `[이 장의 확정값]\n- 가장 가까운 「${labels.move}」: ${soon}` : null);
        monthPlan.push({ allow: soon ? [soon] : [], ownsYears: false });
        break;
    }
  }

  // 첫 장 말고는 근거 줄에 그 장의 판단 근거만 — 쓸 근거를 계산값으로 미리 준다(12/29 대장 「일간·강약을 장마다 되풀이」)
  kinds.forEach((k, i) => {
    if (i === 0 || k === "advice") return;
    const basis = basisItems(k, i, chapterFacts, plan, past);
    if (basis.length) chapterFacts[i] = `${chapterFacts[i] ?? "[이 장의 확정값]"}\n\n근거 줄로 쓸 것(맨 끝 「사주로 보면 — 」 한 문장, 이 장의 판단 근거만 — 일간·강약·격은 쓰지 않는다): ${basis.join(" · ")}`;
  });

  const keyFacts = key.length ? `[이 권의 바탕 — 이미 계산된 값. 그대로 인용할 것]\n${key.join("\n")}` : "";
  // 같은 달을 다른 권은 반대로 말하면 표 아래에 까닭 한 줄(12/29 대장 고침3) — 다른 권 계획은 같은 명식으로 한 번만 계산해 둔다
  // 12/29 고침4: 그 주문에서 산 권끼리만 견준다 — 한 권만 샀거나 산 권끼리 엇갈리지 않으면 줄 자체가 없다
  const bought = (opts.bought ?? [slug]).filter((b) => b !== slug && isMgVolumeSlug(b));
  const cross = opts.solo || !bought.length ? "" : crossMonthLine(slug, plan, labels, allMgPlans(analysis, input), bought);
  return { keyFacts, chapterFacts, monthPlan, calendarMd: buildCalendarMd(months, plan, labels, mgVolumeOf(slug)?.key ?? "", cross), months, plan, past, years };
}

const planMemo = new WeakMap<object, Map<string, Map<MgVolumeSlug, MgMonthPlan>>>();
/** 열 권의 2027년 움직일·멈출 달 — 같은 명식·성별이면 한 번만 계산한다 */
export function allMgPlans(analysis: SajuAnalysisResponse, input: { gender: "male" | "female"; partnerSex?: "male" | "female" }): Map<MgVolumeSlug, MgMonthPlan> {
  const k = `${input.gender}|${input.partnerSex ?? ""}`;
  let byInput = planMemo.get(analysis as object);
  if (!byInput) planMemo.set(analysis as object, (byInput = new Map()));
  let m = byInput.get(k);
  if (!m) {
    m = new Map();
    for (const s of MG_VOLUME_SLUGS as MgVolumeSlug[]) {
      const f = buildMgVolumeFacts(s, analysis, input, { solo: true });
      if (f) m.set(s, f.plan);
    }
    byInput.set(k, m);
  }
  return m;
}

/** 같은 달인데 다른 권은 반대(밀기 ↔ 미루기) — 몇 월이 어느 권과 갈리나 */
export function mgCrossMonths(slug: MgVolumeSlug, plan: MgMonthPlan, plans: Map<MgVolumeSlug, MgMonthPlan>, among: readonly string[] = MG_VOLUME_SLUGS): { month: number; kind: "move" | "stop"; others: MgVolumeSlug[]; why: string }[] {
  const out: { month: number; kind: "move" | "stop"; others: MgVolumeSlug[]; why: string }[] = [];
  for (const kind of ["move", "stop"] as const) {
    const opp = kind === "move" ? "stop" : "move";
    for (const p of plan[kind]) {
      const others = (MG_VOLUME_SLUGS as MgVolumeSlug[]).filter((o) => o !== slug && among.includes(o) && plans.get(o)?.[opp].some((q) => q.month === p.month));
      if (!others.length) continue;
      const why = (p.why.find((w) => !/^전체 흐름은/.test(w)) ?? p.why[0] ?? "").replace(/\s+—\s+/g, ", ").replace(/[.。]$/, "").trim();
      out.push({ month: p.month, kind, others, why });
    }
  }
  return out.sort((x, y) => x.month - y.month);
}

function crossMonthLine(slug: MgVolumeSlug, plan: MgMonthPlan, labels: { move: string; stop: string }, plans: Map<MgVolumeSlug, MgMonthPlan>, among: readonly string[]): string {
  const rows = mgCrossMonths(slug, plan, plans, among);
  if (!rows.length) return "";
  const sentences = rows.map((r) => `${r.month}월은 ${r.others.map((o) => mgVolumeOf(o)?.key ?? o).join("·")}에서는 ${r.kind === "move" ? "미루는" : "미는"} 달이지만, 이 권에서는 「${labels[r.kind]}」입니다${r.why ? ` — 이 권의 까닭: ${r.why}` : ""}.`);
  return `**다른 권과 다른 달** — ${sentences.join(" ")}`;
}

/** 2027년 열두 달 표 — 상세 v1.6 「2027년, 움직일 달과 멈출 달」 카드의 완성판(열두 달 전부) */
export function buildCalendarMd(months: MgMonth[], plan: MgMonthPlan, labels: { move: string; stop: string }, volumeKey = "", crossLine = ""): string {
  const moveSet = new Set(plan.move.map((p) => p.label));
  const stopSet = new Set(plan.stop.map((p) => p.label));
  // 고르지 않은 좋은 달도 「좋음」으로 보인다 — 고른 달과 헷갈리지 않게 칸 말을 따로 둔다(12/28 대장 「6월·10월도 아주 좋음인데」)
  const GENERIC: Record<MgBase, string> = { 좋음: "좋은 달 · 하던 일 키우기", 보통: "하던 대로", 조심: "조심 · 크게 벌이지 않기" };
  const rows = months.map((m) => {
    const mine = moveSet.has(m.label) ? `**${labels.move}**` : stopSet.has(m.label) ? `**${labels.stop}**` : GENERIC[m.base];
    return `| ${m.month}월 | ${m.mark} ${m.base} | ${mine} |`;
  });
  return [`**${MG_TARGET_YEAR}년 열두 달 — 이 권의 달력**`, "", "| 달 | 판정 | 이 권에서 |", "|:--|:--|:--|", ...rows, "", "◎ 아주 좋음 · ○ 좋음 · · 보통 · △ 조심 · × 크게 조심", "", whyPickedLine(months, plan, labels, volumeKey), ...(crossLine ? ["", crossLine] : [])].join("\n").trimEnd();
}

/**
 * 「왜 이 달만 골랐나」 한 줄 — 표에 좋은 달이 더 있는데 고른 달이 적을 때 손님이 묻는 것. 계산값으로만 만든다.
 * 고른 달이 바탕 점수 순 그대로면 「기운이 가장 센」, 권의 계산(재물·인연 등)이 순서를 바꿨으면 「○○운과 가장 잘 맞물리는」.
 */
function whyPickedLine(months: MgMonth[], plan: MgMonthPlan, labels: { move: string; stop: string }, volumeKey: string): string {
  const list = (ms: number[]) => ms.sort((a, b) => a - b).join("·");
  const picked = new Set([...plan.move, ...plan.stop].map((p) => p.month));
  const part = (kind: "move" | "stop"): string => {
    const base: MgBase = kind === "move" ? "좋음" : "조심";
    const other: "move" | "stop" = kind === "move" ? "stop" : "move";
    const picks = (kind === "move" ? plan.move : plan.stop);
    const same = picks.filter((p) => p.base === base).map((p) => p.month);
    const pool = months.filter((m) => m.base === base);
    if (!pool.length || !same.length) return "";
    const rest = pool.filter((m) => !picked.has(m.month)).map((m) => m.month);
    const opp = pool.filter((m) => plan[other].some((p) => p.month === m.month)).map((m) => m.month);
    const oppLine = opp.length ? ` ${list(opp)}월은 흐름은 ${base}이지만 이 권에서는 「${labels[other]}」입니다.` : "";
    const byScore = [...pool].sort((x, y) => (kind === "move" ? y.score - x.score : x.score - y.score)).slice(0, same.length).map((m) => m.month);
    const strongest = byScore.every((m) => same.includes(m));
    const how = strongest ? (kind === "move" ? "기운이 가장 센" : "가장 무거운") : `${volumeKey || "이 권의 운"}과 가장 잘 맞물리는`;
    const head = `${kind === "move" ? "좋은 달(◎·○)" : "조심할 달(△·×)"}은 ${list(pool.map((m) => m.month))}월입니다.`;
    if (!rest.length) return opp.length ? `${head} 그중 ${list(same)}월을 「${labels[kind]}」로 골랐습니다.${oppLine}` : `${head} 모두 「${labels[kind]}」로 골랐습니다.`;
    const tail = kind === "move" ? "새로 크게 벌이기보다 하던 일을 키워 가는 달입니다" : "멈출 것까진 없고, 크게 벌이지 않으면 되는 달입니다";
    return `${head} 그중 ${how} ${list(same)}월을 「${labels[kind]}」로 골랐고, ${list(rest)}월은 ${tail}.${oppLine}`;
  };
  const lines = [part("move"), part("stop")].filter(Boolean);
  return lines.length ? `**왜 이 달만 골랐나** — ${lines.join(" ")}` : "";
}

/**
 * 달력은 코드만 그린다 — 모델이 흉내 낸 달 표·「왜 이 달만 골랐나」·범례를 걷어 낸다(12/28 견본: 모델이 표를 한 번 더 그림).
 * 코드가 넣은 달력도 같이 걷히지만 insertCalendar 가 바로 다시 넣으므로 멱등이다.
 */
export function stripModelCalendar(md: string): string {
  const lines = md.split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t.startsWith("|")) {
      let j = i;
      while (j < lines.length && lines[j].trim().startsWith("|")) j++;
      const run = lines.slice(i, j);
      if (run.some((l) => /^\|\s*(달|\d{1,2}월)\s*\|/.test(l.trim()))) { i = j - 1; continue; }
      out.push(...run); i = j - 1; continue;
    }
    if (/^\**\s*\d{4}년 열두 달 — 이 권의 달력\s*\**$/.test(t) || /^◎ 아주 좋음/.test(t) || /^\**\s*왜 이 달만 골랐나/.test(t) || /^\**\s*다른 권과 다른 달/.test(t)) continue;
    out.push(lines[i]);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}

/** 생성된 글의 첫 추택 장 첫 문단(결론) 아래에 달력 표를 끼운다. 모델이 그린 표는 먼저 걷어 낸다(멱등). */
export function insertCalendar(md: string, slug: string, calendarMd: string): string {
  if (!calendarMd) return md;
  md = stripModelCalendar(md);
  const idx = mgChapterKinds(slug).findIndex((k) => k === "move" || k === "stop");
  if (idx < 0) return md;
  // 장 첫 문단(결론 한 문장) 아래에 끼운다 — 결론부터 읽히게(12/28 대장). 첫 문단이 바로 「**2027년 ○월**」이면 제목 바로 아래.
  const re = new RegExp(`^(###\\s+${idx + 1}\\.[^\\n]*\\n)(\\s*\\n)*((?!\\*\\*${MG_TARGET_YEAR}년)(?!#)[^\\n]+\\n)?`, "m");
  return re.test(md) ? md.replace(re, (_m, head: string, _blank: string, first?: string) => (first ? `${head}\n${first}\n${calendarMd}\n\n` : `${head}\n${calendarMd}\n\n`)) : md;
}

/** 본문에서 빼야 할 사주 용어(12/28 대장 「계수·중강·정재격·용신·희신」) — 흔한 낱말과 겹치는 것(상관없다 등)은 앞뒤로 거른다 */
export const MG_JARGON = /(갑목|을목|병화|정화(?=\s|[은는이가을를의]|$)|무토|기토|경금|신금|임수|계수)(?=[은는이가을를의\s(]|$)|일간|신강|신약|중강|중화(?=[된한\s])|태강|태약|(정재|편재|정관|편관|칠살|식신|상관|정인|편인|건록|양인|월겁)격|격국|용신|희신|기신|구신|한신|비견|겁재|식신|상관(?![없이하있])|정재|편재|정관|편관|정인|편인|식상|재성|관성|인성|비겁|세운(?=[(이의은에과으])|월운|원진|(?<![가-힣])충(?![가-힣])/g;

/** 지나온 해에서 줄일 흐린 말 — 한 해에 한 번까지(12/29 대장) */
export const MG_HEDGE = /가능성이 (?:큽|크|높|있)[가-힣]*|수(?:도)? 있(?:습니다|으니|었을)|수도 있[가-힣]*|을 (?:겁니다|것입니다)|지도 모릅니다|듯합니다|것 같습니다|(?<![가-힣])아마(?![가-힣])/g;
/** 지나온 해 장을 「**○○○○년(○○세)**」 덩이로 — 덩이 첫 문장은 장면 검사에 쓴다 */
export function pastBlocks(body: string): { year: number; first: string; text: string }[] {
  const out: { year: number; first: string; text: string }[] = [];
  const parts = body.split(/\n(?=\*\*\d{4}년)/);
  for (const part of parts) {
    const m = part.match(/^\*\*(\d{4})년[^\n]*\n?([\s\S]*)$/);
    if (!m) continue;
    const rest = m[2].replace(/^\s+/, "");
    out.push({ year: Number(m[1]), first: (rest.split(/(?<=[.!?])\s/)[0] ?? "").slice(0, 200), text: rest });
  }
  return out;
}

/** 장 하나의 읽히는 꼴 검사 — 결론 먼저 · 본문 용어 · 맨 끝 근거 줄 · 양쪽 말 · 맡지 않은 달(12/28 대장 의견) */
export function mgChapterIssues(text: string, kind: MgChapterKind | undefined, allow: string[], past: MgPastYear[] = []): string[] {
  const lines = stripModelCalendar(text).split("\n").map((l) => l.trim()).filter(Boolean);
  const issues: string[] = [];
  const first = lines[1] ?? "";
  if (/^(\*\*|\||사주로 보면)/.test(first)) issues.push("장 제목 바로 다음 첫 문장을 이 장의 결론 한 문장(굵은 글씨 없이)으로 시작하세요.");
  if (kind !== "advice" && !/^사주로 보면/.test(lines[lines.length - 1] ?? "")) issues.push("장 맨 끝 줄에 「사주로 보면 — 」으로 시작하는 근거 한 문장을 두세요(용어는 이 줄에서만, 괄호로 풀이).");
  const body = lines.slice(1).filter((l) => !/^사주로 보면/.test(l)).join("\n");
  const jargon = [...new Set([...body.matchAll(MG_JARGON)].map((m) => m[0]))];
  if (jargon.length) issues.push(`본문에서 사주 용어(${jargon.join("·")})를 빼고 생활 말로 바꾸세요. 용어는 맨 끝 「사주로 보면」 줄에서만 씁니다.`);
  if (/[가-힣]+거나,?\s*반대로|반대로[^.\n]{0,40}수 있습니다/.test(body)) issues.push("「~했거나, 반대로 ~」처럼 양쪽 다 맞는 말을 지우고, 확정값이 가리키는 쪽 하나로 말하세요.");
  if (kind === "past") {
    for (const b of pastBlocks(body)) {
      const hedges = b.text.match(MG_HEDGE) ?? [];
      if (hedges.length > 1) issues.push(`${b.year}년 단락: 「${hedges[0]}」 같은 흐린 말은 한 해에 한 번까지만 쓰세요.`);
      const p = past.find((x) => x.year === b.year);
      if (p && !MG_SCENE_WORDS[p.scene].test(b.first)) issues.push(`${b.year}년 단락 첫 문장을 「${p.scene}」 장면(생활 모습 하나)으로 여세요.`);
    }
  }
  if (kind && kind !== "advice") {
    const allowed = new Set(allow.map((a) => Number(a.replace(/^\d{4}년\s*/, "").replace("월", ""))));
    const said = [...new Set([...body.matchAll(/(?<![\d년])(?:2027년\s*)?(\d{1,2})월/g)].map((m) => Number(m[1])))].filter((m) => m >= 1 && m <= 12);
    const extra = said.filter((m) => !allowed.has(m));
    if (extra.length) issues.push(allowed.size ? `이 장이 맡은 달(${[...allowed].join("·")}월) 말고 다른 달(${extra.join("·")}월)은 쓰지 마세요.` : `이 장에서는 달(${extra.join("·")}월)을 쓰지 마세요.`);
  }
  return issues;
}

/** 장의 판단 근거(계산값) — 근거 줄 제안과 안전판이 같이 쓴다. 「1월: 겉은 …」처럼 짧은 항목들 */
function basisItems(k: MgChapterKind, i: number, chapterFacts: (string | null)[], plan: MgMonthPlan, past: MgPastYear[]): string[] {
  const clean = (t: string) => t.replace(/^-\s*/, "").replace(/\(바탕 [^)]*\)\s*/g, "").replace(/까닭:\s*/g, "").replace(/10년마다 바뀌는 /g, "")
    .replace(/\s+—\s+/g, ", ").replace(/이다\s*·\s*/g, "이고, ").replace(/\s*·\s*흐름 /g, ", 흐름 ").replace(/\s+/g, " ").replace(/[.。]$/, "").trim();
  let items: string[] = [];
  if (k === "move" || k === "stop") items = (k === "move" ? plan.move : plan.stop).map((p) => `${p.month}월은 ${clean(p.why[0] ?? p.base)}`);
  else if (k === "past") items = past.map((p) => `${p.year}년은 ${clean(p.why[0] ?? "")}`);
  else {
    const lines = (chapterFacts[i] ?? "").split("\n").filter((l) => l.startsWith("- "));
    const pick = k === "years" && lines.some((l) => /^- (지금|다음) 10년/.test(l)) ? lines.filter((l) => /^- (지금|다음) 10년/.test(l)) : lines;
    // 「근거 하나만」(12/29 대장) — 10년 흐름 장만 지금·다음 두 줄이 한 판단이다
    items = pick.slice(0, k === "years" ? 2 : 1).map(clean);
  }
  return items.filter((x) => x.length > 4);
}

/** 근거 줄에서 첫 장만 쓰는 바탕 근거 — 일간·천간 이름·강약·격·오행 개수(12/29 대장) */
export const MG_BASE_TERMS = /일간|(?<![가-힣])(갑목|을목|병화|정화|무토|기토|경금|신금|임수|계수)(?=[^가-힣]|[은는이가을를의]|$)|신강|신약|중강|중화|태강|태약|(정재|편재|정관|편관|칠살|식신|상관|정인|편인|건록|양인|월겁|비견|겁재)격|격국|[목화토금수]\s?\d\s?·/;

/**
 * 근거 줄 맞추기 — 다시 쓰기 뒤의 마지막 안전판.
 *  ① 근거 줄이 빠진 장에는 계산값으로 한 줄을 붙인다(12/28 견본 30장 중 1장이 빠짐).
 *  ② 첫 장이 아닌데 근거 줄이 일간·강약을 되풀이하면, 그 장의 판단 근거(계산값) 한 줄로 바꾼다(12/29 대장 「지시로 안 되면 코드로」).
 * 쓰다 만 장(자리표시)·당부 장은 건드리지 않는다.
 */
export function ensureBasisLines(md: string, slug: string, f: Pick<MgVolumeFacts, "chapterFacts" | "plan" | "past">): string {
  const kinds = mgChapterKinds(slug);
  const lineFor = (i: number): string | null => {
    const items = basisItems(kinds[i], i, f.chapterFacts.map((c) => (c ?? "").split("\n\n근거 줄로 쓸 것")[0]), f.plan, f.past);
    return items.length ? `사주로 보면 — ${items.join(" · ")}.` : null;
  };
  const parts = md.split(/\n(?=###\s+\d+\.)/);
  return parts
    .map((part) => {
      const m = part.match(/^###\s+(\d+)\./);
      if (!m) return part;
      const i = Number(m[1]) - 1;
      if (kinds[i] === "advice" || part.includes(PENDING_MARK_MG)) return part;
      const has = /^사주로 보면/m.test(part);
      if (has && (i === 0 || !part.split("\n").some((l) => /^사주로 보면/.test(l.trim()) && MG_BASE_TERMS.test(l)))) return part;
      const line = lineFor(i);
      if (!line) return part;
      if (has) return part.split("\n").map((l) => (/^사주로 보면/.test(l.trim()) && MG_BASE_TERMS.test(l) ? line : l)).join("\n");
      return `${part.replace(/\s+$/, "")}\n\n${line}\n`;
    })
    .join("\n");
}

// ── 본문 다듬기(기계로 정답이 하나인 것) ─────────────────────
const ROLE_PLAIN: Record<string, string> = { 용신: "나를 살리는", 희신: "나를 돕는", 기신: "나를 누르는", 구신: "나를 무겁게 하는", 한신: "보통" };
const EL_PLAIN: Record<string, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };
const AFTER = "(?=$|[^가-힣]|[은는이가을를의도과와로에만으])";
const JOSA_AFTER_BATCHIM: Record<string, string> = { 가: "이", 를: "을", 는: "은", 와: "과", 로: "으로", 라: "이라", 랑: "이랑", 야: "이야", 여: "이여" };
const TERM_PLAIN: [RegExp, string | ((...a: string[]) => string)][] = [
  [new RegExp(`(?<![가-힣])(용신|희신|기신|구신|한신)\\s*([목화토금수])(\\([^)]*\\))?${AFTER}`, "g"), (_m, r, e) => `${ROLE_PLAIN[r]} ${EL_PLAIN[e]} 기운`],
  [new RegExp(`(?<![가-힣])(용신|희신|기신|구신|한신)(\\([^)]*\\))?${AFTER}`, "g"), (_m, r) => `${ROLE_PLAIN[r]} 기운`],
  // 「세운」은 동사(기준을 세운 것)와 겹친다 — 괄호·조사가 바로 붙은 것만 사주 용어로 본다(12/29: 액운 2장 「세운」은 동사였다)
  [new RegExp(`(?<![가-힣])(?:그해의?\\s*|해당\\s*)?세운(\\([^)]*\\)|(?=[이의은에과으]))`, "g"), "그해 운"],
  [new RegExp(`(?<![가-힣])월운(\\([^)]*\\))?${AFTER}`, "g"), "그달 운"],
  [new RegExp(`(?<![가-힣])재성(\\([^)]*\\))?${AFTER}`, "g"), "돈의 기운"],
  [new RegExp(`(?<![가-힣])관성(\\([^)]*\\))?${AFTER}`, "g"), "직책의 기운"],
  [new RegExp(`(?<![가-힣])인성(\\([^)]*\\))?${AFTER}`, "g"), "배움의 기운"],
  [new RegExp(`(?<![가-힣])식상(\\([^)]*\\))?${AFTER}`, "g"), "재주의 기운"],
  [new RegExp(`(?<![가-힣])비겁(\\([^)]*\\))?${AFTER}`, "g"), "같은 편의 기운"],
  [new RegExp(`(?<![가-힣])원진(\\([^)]*\\))?${AFTER}`, "g"), "서로 어긋남"],
  [new RegExp(`(?<![가-힣])충(\\([^)]*\\))?${AFTER}`, "g"), "정면으로 부딪힘"],
];

/**
 * 명과학 본문 다듬기 — 근거 줄(「사주로 보면」)·제목·표는 그대로 두고 본문만.
 *  ① 손님을 「이분」으로 부르지 않는다 → 이름+님, 이름이 없으면 주어를 뺀다(12/29 대장 — 읽는 사람이 손님 본인)
 *  ② 뜻이 하나로 정해진 사주 용어(세운·용신·재성·원진·충 …)는 확정값과 같은 쉬운 말로 바꾼다(12/28 액운 2장 「세운」)
 */
export function polishMgText(md: string, name?: string | null): { text: string; fixed: number } {
  let fixed = 0;
  const who = name?.trim() ? `${name.trim()}님` : "";
  const out = md.split("\n").map((line) => {
    const t = line.trim();
    if (!t || /^(#|\||사주로 보면)/.test(t)) return line;
    let l = line;
    l = l.replace(/(?<![가-힣])이분(?!법|야|들|화)(께서|에게|은|이|의|을|를|도|과|만)?(\s?)/g, (_m, josa: string | undefined, sp: string) => {
      fixed++;
      if (who) return `${who}${josa ?? ""}${sp}`;
      return ""; // 이름이 없으면 주어를 뺀다(「이분의 강점은」 → 「강점은」)
    });
    for (const [re, to] of TERM_PLAIN) {
      l = l.replace(re, (...a: string[]) => {
        fixed++;
        return `${typeof to === "string" ? to : to(...a)}\u0000`;
      });
    }
    // 바꾼 말은 모두 받침으로 끝난다(기운·운·어긋남·부딪힘) — 뒤 조사를 받침 꼴로(「토가」 → 「흙 기운이」)
    return l.replace(/\u0000(가|를|는|와|로|라|랑|야|여)/g, (_m, j: string) => JOSA_AFTER_BATCHIM[j] ?? j).replace(/\u0000/g, "");
  });
  return { text: out.join("\n"), fixed };
}

/** generateByChapters 의 revise — 걸린 장만 한 번 다시 쓴다(나아진 쪽을 남김) */
export function mgReviser(slug: string, f: Pick<MgVolumeFacts, "monthPlan" | "past">, name?: string | null): (text: string, i: number) => { note: string; score: number } | null {
  const kinds = mgChapterKinds(slug);
  return (text, i) => {
    // 기계로 고칠 것(이분·뜻이 하나인 용어)은 고친 뒤에 본다 — 다시 쓰기 몫을 기계로 못 고치는 것에 쓴다
    const issues = mgChapterIssues(polishMgText(text, name).text, kinds[i], f.monthPlan[i]?.allow ?? [], f.past);
    // 다시 쓰기 몫(기본 3장)은 큰 문제부터 — 양쪽 다 맞는 말·흐린 말은 손님이 「아무 말」로 읽는다(12/29: 연애운 6장이 몫이 모자라 남았다)
    const score = issues.reduce((n, x) => n + (/양쪽|흐린 말/.test(x) ? 3 : 1), 0);
    return issues.length ? { note: `\n\n■ 고쳐 쓸 것(앞서 쓴 글에서 걸린 것):\n${issues.map((x) => `- ${x}`).join("\n")}`, score } : null;
  };
}

/** 이 상품 새 문구엔 「자리」를 쓰지 않는다(형님 규칙) — 모델이 흘린 흔한 꼴만 기계로 바꾼다 */
export function stripJari(md: string): { text: string; fixed: number } {
  let fixed = 0;
  const rules: [RegExp, string][] = [
    [/배우자\s?자리/g, "배우자 칸"],
    [/짝을 뜻하는 자리/g, "짝을 뜻하는 기운"],
    [/그 자리에서/g, "그때 바로"],
    [/(직장|일)\s?자리/g, "일터"],
    [/자리를 옮기/g, "일터를 옮기"],
    [/자리 이동/g, "직책 이동"],
    [/자리가 잡/g, "틀이 잡"],
    [/자리를 잡/g, "뿌리를 내리"],
    [/자리 잡/g, "뿌리내리"],
    // 「식사 자리·배움의 자리」처럼 모임·때를 뜻하는 자리
    [/(식사|술|회식|소개|만남|상견례|모임|가족|명절|약속)\s?자리/g, "$1 모임"],
    [/(배움|대화|공부|공식|인사)의?\s?자리/g, "$1의 기회"],
    // 남은 것 — 조사까지 맞춰 「곳」으로(「제자리」는 다른 낱말이라 둔다)
    [/(?<!제)자리가/g, "곳이"],
    [/(?<!제)자리를/g, "곳을"],
    [/(?<!제)자리는/g, "곳은"],
    [/(?<!제)자리와/g, "곳과"],
    [/(?<!제)자리로/g, "곳으로"],
    [/(?<!제)자리/g, "곳"],
  ];
  let text = md;
  for (const [re, to] of rules) text = text.replace(re, (...m: string[]) => { fixed++; return to.replace(/\$(\d)/g, (_, k: string) => m[Number(k)] ?? ""); });
  return { text, fixed };
}

export type { MgChapterKind };
