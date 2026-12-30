// 사주 등급 15장 — 「사실 묶음」.
// 만세력 원본(analysis)과 무료 결과 판정(grade)에서 **글에 쓸 수 있는 숫자와 판정**만 골라 한 덩어리로 만든다.
// AI는 이 묶음에 있는 숫자·연도·달만 쓸 수 있고(check.ts 가 확인한다), 그래프는 전부 이 묶음으로 코드가 그린다.
import { ELEMENT_META, ILGAN_TITLE, type ElementKey } from "@/lib/saju/result-view";
import { plainBlock } from "./plain";
import { gradeBinderType, type GradeBinderType } from "@/lib/saju/grade-binder";
import type { SajuGrade } from "@/lib/saju/grade";
import { gradeFillTarget, gradeLockedHeads } from "@/lib/saju/grade-paywall";
import { FAMILY_RELATION_KO, type FamilyVoice } from "@/lib/saju-grade/family-voice";
import {
  computeDaeunTimeline,
  computeInyeonFacts,
  computeWealthFacts,
  computeWealthYears,
  type SajuAnalysisResponse,
} from "@/lib/saju/saju-api";

export type FactsInput = {
  name: string | null;
  birthDate: string;
  birthTime: string | null;
  timeUnknown: boolean;
  gender: "male" | "female";
  calendar: "solar" | "lunar";
};

export type YearFact = { year: number; age: number | null; verdict: string; score: number; tone: "up" | "flat" | "down"; rel: string };
export type MonthFact = { label: string; year: number; month: number; verdict: string; score: number; cls: "추진" | "점검" | "피함"; rel: string };

export type GradeFacts = {
  version: 1;
  person: {
    name: string; nameVoc: string; gender: "male" | "female"; birthYear: number; timeUnknown: boolean;
    ageKorean: number | null; ageMan: number | null; knownChars: number; today: string; currentYear: number; focusYear: number;
  };
  grade: {
    typeName: string; typeLine: string; score: number; rankPercent: number; tier: number;
    headline: string; verdict: string; archetype: string; reasons: string[];
    /** 무료 「총 잠재력」 카드 숫자(W26 — 유료 첫 카드도 이 값). 원국 지표 총점·상위 %는 무료에 안 나와서 글에 안 준다. */
    totalPotential: number | null;
  };
  /** W26 무료 결제 직전 칸 「잠긴 넷」 머리 줄(= /pay 표)과 ④의 채울 기운 */
  promise: { heads: [string, string, string, string]; fillTarget: string; fillMissing: string };
  ilgan: { hanja: string; ko: string; elementKo: string; elementHanja: string; strength: string; level: number | null; title: string; ilju: string };
  ohaeng: { key: ElementKey; ko: string; hanja: string; count: number }[];
  missing: string[];
  strongest: { ko: string; hanja: string; count: number } | null;
  sipseong: {
    groups: { key: string; label: string; count: number }[];
    detail: { label: string; count: number }[];
    dominant: { label: string; count: number } | null;
  };
  sinsal: { name: string; count: number; kind: "귀인" | "흉살" | "기운"; meaning: string }[];
  yongsin: { ko: string; hanja: string; key: ElementKey; sipsin: string; hee: string; gi: string; color: string; dir: string } | null;
  daeun: {
    rows: { range: string; years: string; ganji: string; favor: string; line: string; when: "past" | "now" | "future"; yearStart: number | null }[];
    current: { range: string; years: string; favor: string; line: string } | null;
    nextStart: number | null;
  };
  years: YearFact[]; // 앞으로 5년 세운(기준 해부터)
  wealth: { score: number; topYears: { year: number; age: number | null; verdict: string }[];
    /** W59 — 오르는 해 가운데 그해 전체 점수가 가장 높은 하나(같으면 먼저 오는 해). 결과지에서 「큰돈」은 이 해만 가리킨다(A 실측: 요약 2027 · 4장 2029로 갈렸다). */
    best: { year: number; age: number | null; verdict: string } | null; leakYears: { year: number; age: number | null; verdict: string }[] };
  months: MonthFact[]; // 앞으로 12달 월운
  inyeon: { topYears: { year: number; age: number | null }[]; topMonths: string[]; partnerKind: string; pattern: string; spouseSeat: string };
  workLean: { side: "조직" | "사업" | "조직 안의 내 판"; reason: string; org: number; biz: number };
  potential: { label: string; score: number; percent: number | null }[];
  secrets: string[];
  lockedLines: string[];
  hasHarmfulSinsal: boolean;
  /** W49·W50 10장 「네 앞을 막은 사람」 — 코드 표에서 고른 유형(grade-binder.ts). 무료 장면 큰 글자 앞 토막과 같은 함수. */
  binder: GradeBinderType;
  /** W70 — 가족 카드로 산 풀이만. 읽는 사람 = 부모·식구(프롬프트가 말하는 상대를 바꾼다). 본인 풀이엔 없다 — 없으면 글이 한 글자도 안 바뀐다 */
  family?: FamilyVoice;
};

const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as Record<string, unknown>[]) : []);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);
const str = (v: unknown) => (v == null ? "" : String(v).trim());

const KO_TO_KEY: Record<string, ElementKey> = { 목: "wood", 화: "fire", 토: "earth", 금: "metal", 수: "water" };
const COLOR_DIR: Record<ElementKey, { color: string; dir: string }> = {
  wood: { color: "초록", dir: "동쪽" }, fire: { color: "붉은색", dir: "남쪽" }, earth: { color: "노랑", dir: "중앙" },
  metal: { color: "흰색", dir: "서쪽" }, water: { color: "검정", dir: "북쪽" },
};
const GROUPS = [
  { key: "bigyeop", label: "비겁" }, { key: "siksang", label: "식상" }, { key: "jaeseong", label: "재성" },
  { key: "gwanseong", label: "관성" }, { key: "inseong", label: "인성" },
] as const;

/** 신살 이름 → 한 줄 뜻(무료 결과의 표현과 같은 결). 숫자 없음. */
export const SINSAL_MEANING: Record<string, string> = {
  천을귀인: "막힐 때 손을 잡아 주는 사람이 나타나는 별", 금여성: "귀하게 대접받고 생활이 안정되는 별",
  화개살: "혼자 깊이 파고들어 무언가를 만들어 내는 재주", 도화살: "가만있어도 사람 눈이 끌리는 매력",
  홍염살: "가까운 사이에서 드러나는 은근한 매력", 역마살: "움직일수록 길이 트이는 기운",
  겁살: "갑자기 빼앗기기 쉬운 자리 — 지킬 것을 먼저 챙길 것", 재살: "다툼과 송사를 조심할 자리",
  천살: "뜻밖의 변수가 끼어드는 자리 — 계획에 여유를 둘 것", 지살: "자리를 옮기며 일이 생기는 기운",
  년살: "사람의 시선과 구설이 따르는 자리", 월살: "일이 막혔다가 풀리는 고비가 있는 자리",
  망신살: "체면이 깎일 일을 조심할 자리", 장성살: "앞장서서 사람을 이끄는 장수의 별",
  반안살: "말 위의 안장처럼 자리를 잡아 가는 별", 육해살: "몸과 마음이 쉽게 지치는 자리 — 쉬는 법이 필요",
};
const LUCKY = new Set(["천을귀인", "금여성", "화개살", "도화살", "홍염살", "장성살", "반안살"]);
const HARMFUL = new Set(["겁살", "재살", "천살", "지살", "년살", "연살", "월살", "망신살", "육해살"]);

function toneOf(score: number): "up" | "flat" | "down" {
  return score >= 25 ? "up" : score <= -15 ? "down" : "flat";
}
function relOf(o: Record<string, unknown>): string {
  const r = rec(o.sipseongRelation);
  return [str(r.gan), str(r.ji)].filter(Boolean).join("·");
}

export function buildGradeFacts(args: { analysis: SajuAnalysisResponse; grade: SajuGrade; input: FactsInput; now?: Date; family?: FamilyVoice | null }): GradeFacts {
  const { analysis, grade, input } = args;
  const now = args.now ?? new Date();
  const kst = new Date(now.getTime() + 9 * 3600_000);
  const currentYear = kst.getUTCFullYear();
  const currentMonth = kst.getUTCMonth() + 1;
  // 12월에 결과지를 받은 손님에게 「올해의 한 가지」를 남은 열흘로 말하지 않는다 — 11월부터는 새해 기준.
  const focusYear = currentMonth >= 11 ? currentYear + 1 : currentYear;
  const name = (input.name ?? "").trim() || "고객";
  const daeunRaw = rec(analysis.daeun);
  const ageKorean = num(daeunRaw.current_age);

  // 일간
  const dayG = rec(rec(analysis.ganji).day);
  const elementKo = str(rec(dayG.ohaeng).gan);
  const elementKey = KO_TO_KEY[elementKo];
  const sinS = rec(analysis.sinStrength);

  // 오행·십성
  const ohaeng = grade.ohaeng.map((o) => ({ key: o.key as ElementKey, ko: o.ko, hanja: o.hanja, count: o.count }));
  const missing = ohaeng.filter((o) => o.count === 0).map((o) => o.ko);
  const strongestRow = ohaeng.reduce<(typeof ohaeng)[number] | null>((a, b) => (!a || b.count > a.count ? b : a), null);
  const summary = rec(rec(analysis.sipseong).summary);
  const groups = GROUPS.map((g) => ({ key: g.key, label: g.label, count: num(summary[g.key]) ?? 0 }));
  const detailMap = new Map<string, number>();
  for (const r of arr(rec(analysis.sipseong).sipseongs)) {
    const label = str(r.sipseong);
    if (label) detailMap.set(label, (detailMap.get(label) ?? 0) + 1);
  }
  const detail = [...detailMap].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
  const dominantG = groups.reduce<(typeof groups)[number] | null>((a, b) => (!a || b.count > a.count ? b : a), null);

  // 신살 — 무료 결과가 보여 준 목록(grade.sinsal)을 기준으로 개수를 붙인다.
  const counts = new Map<string, number>();
  for (const r of arr(rec(analysis.sibisinsals).sibisinsals)) counts.set(str(r.name), (counts.get(str(r.name)) ?? 0) + 1);
  const guiin = rec(analysis.guiin);
  counts.set("천을귀인", arr(guiin.cheoneul).length);
  counts.set("금여성", arr(guiin.geumyeo).length);
  counts.set("화개살", Math.max(arr(rec(analysis.hwagae).hwagae).length, counts.get("화개살") ?? 0));
  counts.set("도화살", arr(rec(analysis.dohwa).dohwa).length);
  counts.set("홍염살", arr(rec(analysis.hongyeom).hongyeom).length);
  const sinsal = grade.sinsal.map((n) => ({
    name: n, count: Math.max(1, counts.get(n) ?? 1),
    kind: (LUCKY.has(n) ? "귀인" : HARMFUL.has(n) ? "흉살" : "기운") as "귀인" | "흉살" | "기운",
    meaning: SINSAL_MEANING[n] ?? "원국에 붙은 기운",
  }));

  // 용신
  const gg = rec(analysis.gyeokguk);
  const yKo = [...str(rec(gg.yongsin)["오행"])].find((c) => KO_TO_KEY[c]) ?? "";
  const yKey = yKo ? KO_TO_KEY[yKo] : (grade.yongsinKey as ElementKey | null) ?? null;
  const yongsin = yKey
    ? { ko: ELEMENT_META[yKey].ko, hanja: ELEMENT_META[yKey].hanja, key: yKey, sipsin: str(rec(gg.yongsin)["십신"]),
        hee: str(gg["희신오행"]), gi: str(gg["기신오행"]), ...COLOR_DIR[yKey] }
    : null;

  // 대운
  const timeline = computeDaeunTimeline(analysis);
  const allD = arr(daeunRaw.all_daeun);
  const rows = timeline.map((r, i) => ({ ...r, yearStart: num(allD[i]?.year_start) }));
  const cur = rows.find((r) => r.when === "now") ?? null;
  const nextStart = num(rec(daeunRaw.next_daeun).year_start) ?? rows.find((r) => r.when === "future")?.yearStart ?? null;

  // 세운 — 기준 해부터 5년
  const se = rec(analysis.seun);
  const yearRows: YearFact[] = [];
  const seenY = new Set<number>();
  for (const o of [rec(se.currentSeun), rec(se.nextSeun), ...arr(se.upcomingSeuns)]) {
    const y = num(o.year);
    if (y == null || seenY.has(y)) continue;
    seenY.add(y);
    const j = rec(o.yongsinJudgment);
    const sc = num(j["종합점수"]) ?? 0;
    yearRows.push({ year: y, age: num(o.age), verdict: str(j["종합판정"]) || "평", score: sc, tone: toneOf(sc), rel: relOf(o) });
  }
  yearRows.sort((a, b) => a.year - b.year);
  const years = yearRows.filter((r) => r.year >= focusYear).slice(0, 5);
  const wealthYears = computeWealthYears(analysis);
  const allTop = wealthYears.map((w) => {
    const y = Number(w.label.slice(0, 4));
    const row = yearRows.find((r) => r.year === y);
    return { year: y, age: row?.age ?? null, verdict: w.verdict };
  });
  // 12월에 받은 손님에게 「올해(거의 끝난 해) 재물이 오른다」고 짚지 않는다 — 기준 해부터. 남는 게 없으면 원래 목록.
  const aheadTop = allTop.filter((t) => t.year >= focusYear);
  const topYears = aheadTop.length ? aheadTop : allTop;
  const topSet = new Set(topYears.map((t) => t.year));
  const scoreOf = (y: number) => yearRows.find((r) => r.year === y)?.score ?? -999;
  const best = [...topYears].sort((a, b) => scoreOf(b.year) - scoreOf(a.year) || a.year - b.year)[0] ?? null;
  // 같은 해가 「오르는 해」와 「새는 해」에 함께 서면 글이 모순된다(12/22 시험 생성 A에서 2030년 실측) — 오르는 해는 뺀다.
  const leakYears = [...years].filter((r) => r.score < 0 && !topSet.has(r.year)).sort((a, b) => a.score - b.score).slice(0, 2)
    .sort((a, b) => a.year - b.year).map((r) => ({ year: r.year, age: r.age, verdict: r.verdict }));

  // 월운 — 앞으로 12달
  const w = rec(analysis.weolun);
  const monthRows = [rec(w.currentWeolun), rec(w.nextWeolun), ...arr(w.upcomingWeoluns)]
    .map((o) => {
      const j = rec(o.yongsinJudgment);
      return { label: str(o.monthLabel), year: num(o.year) ?? 0, month: num(o.month) ?? 0,
        verdict: str(j["종합판정"]) || "평", score: num(j["종합점수"]) ?? 0, rel: relOf(o) };
    })
    .filter((m) => m.label && m.month)
    .slice(0, 12);
  const byScore = [...monthRows].sort((a, b) => b.score - a.score);
  const push = new Set(byScore.filter((m) => m.score > 0).slice(0, 4).map((m) => m.label));
  const avoid = new Set(byScore.filter((m) => m.score < 0 && !push.has(m.label)).slice(-3).map((m) => m.label));
  const months: MonthFact[] = monthRows.map((m) => ({ ...m, cls: push.has(m.label) ? "추진" : avoid.has(m.label) ? "피함" : "점검" }));

  // 인연
  let inyeon: GradeFacts["inyeon"] = { topYears: [], topMonths: [], partnerKind: "", pattern: "", spouseSeat: "" };
  try {
    const f = computeInyeonFacts(analysis, input.gender);
    inyeon = {
      topYears: f.topYears.slice(0, 2).map((r) => ({ year: r.year, age: r.age ?? null })),
      topMonths: f.top3.map((r) => r.label),
      partnerKind: f.spouseType === "편" ? "강렬하게 끌리는 인연(불꽃이 먼저 튄다)" : "바르게 오래 가는 인연(신뢰가 먼저 쌓인다)",
      pattern: f.pattern.verdict,
      spouseSeat: f.ilji ? `${f.ilji}${f.iljiHurt ? " · 원국에서 흔들림 있음" : ""}` : "",
    };
  } catch { /* 인연 계산이 없어도 장은 쓴다 — 이 경우 4부는 시기 숫자 없이 쓴다 */ }

  // 사업이냐 조직이냐 — 판정은 코드가 한다(모델이 고르면 명식이 달라도 같은 답이 나온다).
  const g = Object.fromEntries(groups.map((x) => [x.key, x.count])) as Record<string, number>;
  const strong = /강|왕/.test(str(sinS.strength));
  const org = g.gwanseong * 2 + g.inseong;
  const biz = g.jaeseong * 2 + g.siksang + (strong ? 1 : 0) + (g.bigyeop >= 3 ? 1 : 0);
  const workLean: GradeFacts["workLean"] = org > biz
    ? { side: "조직", reason: `관성 ${g.gwanseong}개·인성 ${g.inseong}개 — 기준과 자리가 받쳐 줄 때 힘이 나는 짜임`, org, biz }
    : biz > org + 1
      ? { side: "사업", reason: `재성 ${g.jaeseong}개·식상 ${g.siksang}개·비겁 ${g.bigyeop}개 — 내 손으로 판을 벌일 때 힘이 나는 짜임`, org, biz }
      : { side: "조직 안의 내 판", reason: `관성 ${g.gwanseong}개와 재성 ${g.jaeseong}개가 팽팽 — 조직에 있되 내 몫이 분명한 자리가 맞는 짜임`, org, biz };

  const reportParts = grade.reportParts ?? [];
  return {
    version: 1,
    person: {
      name, nameVoc: `${name}님`, gender: input.gender, birthYear: Number(input.birthDate.slice(0, 4)), timeUnknown: input.timeUnknown,
      ageKorean, ageMan: ageKorean != null ? ageKorean - 1 : null, knownChars: grade.knownCharacterCount ?? 0,
      today: `${currentYear}년 ${currentMonth}월`, currentYear, focusYear,
    },
    grade: {
      typeName: grade.typeName, typeLine: grade.typeLine, score: grade.score, rankPercent: grade.rankPercent, tier: grade.tier,
      headline: grade.headline, verdict: grade.verdict, archetype: grade.archetype, reasons: grade.reasons,
      totalPotential: grade.totalPotential ?? null,
    },
    promise: (() => {
      const fill = gradeFillTarget(grade, elementKey);
      return { heads: gradeLockedHeads(fill.target), fillTarget: fill.target, fillMissing: fill.missing };
    })(),
    ilgan: {
      hanja: grade.ilgan.hanja, ko: grade.ilgan.ko, elementKo, elementHanja: elementKey ? ELEMENT_META[elementKey].hanja : grade.ilgan.element,
      strength: grade.ilgan.strength || str(sinS.strength), level: num(sinS.level), title: ILGAN_TITLE[grade.ilgan.hanja] ?? "",
      ilju: grade.dayPillar ?? "",
    },
    ohaeng, missing,
    strongest: strongestRow && strongestRow.count > 0 ? { ko: strongestRow.ko, hanja: strongestRow.hanja, count: strongestRow.count } : null,
    sipseong: { groups, detail, dominant: dominantG && dominantG.count > 0 ? { label: dominantG.label, count: dominantG.count } : null },
    sinsal, yongsin,
    daeun: { rows, current: cur ? { range: cur.range, years: cur.years, favor: cur.favor, line: cur.line } : null, nextStart },
    years,
    wealth: { score: computeWealthFacts(analysis).score, topYears, best, leakYears },
    months, inyeon, workLean,
    potential: grade.potential.map((p) => ({ label: p.label, score: p.score, percent: p.percent })),
    secrets: grade.secrets ?? [],
    lockedLines: reportParts.map((p) => p.locked),
    hasHarmfulSinsal: sinsal.some((s) => s.kind === "흉살"),
    binder: gradeBinderType(analysis, input.gender),
    ...(args.family ? { family: args.family } : {}),
  };
}

const yearLabel = (y: { year: number; age: number | null }) => `${y.year}년${y.age != null ? `(${y.age}세)` : ""}`;

/** AI에게 주는 사실 묶음 글. 여기 나온 숫자만 본문에 쓸 수 있다(check.ts 가 같은 글에서 허용 숫자를 뽑는다). */
export function factsBlock(f: GradeFacts): string {
  const L: string[] = [];
  const p = f.person;
  L.push(`[사실 묶음 — 이미 계산된 값이다. 다시 계산하지 말고, 여기 없는 숫자·연도·달·나이·퍼센트는 한 글자도 쓰지 말 것]`);
  const fam = f.family;
  if (fam) {
    // W70 가족 풀이 — 풀이 주인과 읽는 사람이 다르다(읽는 사람 = 부모·식구). 계산값은 모두 풀이 주인 것.
    const rel = fam.relation ? FAMILY_RELATION_KO[fam.relation] : null;
    L.push(`- 풀이 주인: ${p.nameVoc} · ${p.gender === "male" ? "남성" : "여성"} · ${p.birthYear}년생${p.ageKorean != null ? ` · 지금 ${p.ageKorean}세(세는나이)` : ""}${fam.ageMan != null ? ` · 만 ${fam.ageMan}세${fam.minor ? "(미성년)" : ""}` : ""}`);
    L.push(`- 이 결과지를 읽는 사람: 풀이 주인의 ${fam.reader}${rel ? `(읽는 사람에게 풀이 주인은 「${rel}」)` : "(관계는 모른다)"} — 아래 값은 모두 풀이 주인의 사주다`);
  } else
  L.push(`- 손님: ${p.nameVoc} · ${p.gender === "male" ? "남성" : "여성"} · ${p.birthYear}년생${p.ageKorean != null ? ` · 지금 ${p.ageKorean}세(세는나이)` : ""}`);
  L.push(`- 기준 시점: ${p.today} · 「올해의 한 가지」는 ${p.focusYear}년 기준으로 쓴다`);
  L.push(`- 원국 범위: ${p.timeUnknown ? `태어난 시간 모름 → 확인된 ${p.knownChars}글자로만 본다(시주 이야기 금지)` : "사주팔자 8글자 확인"}`);
  L.push(`- 사주 유형: ${f.grade.typeName} — ${f.grade.typeLine}`);
  if (f.grade.totalPotential != null) L.push(`- 총 잠재력(무료 결과 첫 카드와 같은 값): ${f.grade.totalPotential}점`);
  L.push(`- 무료 결과 총평: ${f.grade.verdict}`);
  if (f.grade.reasons.length) L.push(`- 무료 결과에서 보여 준 판정 근거: ${f.grade.reasons.join(" / ")}`);
  L.push(`- 일간: ${f.ilgan.hanja}(${f.ilgan.ko}, ${f.ilgan.elementKo}) — ${f.ilgan.title}${f.ilgan.ilju ? ` · ${f.ilgan.ilju}` : ""}`);
  L.push(`- 신강도: ${f.ilgan.strength}${f.ilgan.level != null ? `(7단계 중 ${f.ilgan.level}단계)` : ""}`);
  L.push(`- 오행 개수: ${f.ohaeng.map((o) => `${o.ko} ${o.count}개`).join(" · ")}${f.missing.length ? ` (없는 기운: ${f.missing.join("·")})` : " (빠진 기운 없음)"}`);
  if (f.strongest) L.push(`- 가장 많은 오행: ${f.strongest.ko}(${f.strongest.hanja}) ${f.strongest.count}개`);
  L.push(`- 십성 묶음: ${f.sipseong.groups.map((g) => `${g.label} ${g.count}개`).join(" · ")}${f.sipseong.dominant ? ` → 가장 많은 십성 ${f.sipseong.dominant.label} ${f.sipseong.dominant.count}개` : ""}`);
  if (f.sipseong.detail.length) L.push(`- 십성 낱개: ${f.sipseong.detail.map((d) => `${d.label} ${d.count}개`).join(" · ")}`);
  L.push(`- 신살: ${f.sinsal.length ? f.sinsal.map((s) => `${s.name} ${s.count}개(${s.kind} — ${s.meaning})`).join(" / ") : "원국에 붙은 신살 없음"}`);
  if (f.yongsin) L.push(`- 용신: ${f.yongsin.ko}(${f.yongsin.hanja})${f.yongsin.sipsin ? ` · ${f.yongsin.sipsin}` : ""} · 색 ${f.yongsin.color} · 방향 ${f.yongsin.dir}${f.yongsin.hee ? ` · 희신 ${f.yongsin.hee}` : ""}${f.yongsin.gi ? ` · 기신 ${f.yongsin.gi}(멀리할 기운)` : ""}`);
  if (f.daeun.current) L.push(`- 지금 대운: ${f.daeun.current.range}(${f.daeun.current.years}) · ${f.daeun.current.favor} — ${f.daeun.current.line}`);
  if (f.daeun.nextStart) L.push(`- 다음 대운 시작: ${f.daeun.nextStart}년`);
  // 대운은 지난 15년 + 지금 + 다음 둘까지만 — 먼 미래 대운까지 주면 15장이 연도만 늘어놓는다(12/22 시험 B 15장 실측).
  const futureRows = f.daeun.rows.filter((r) => r.when === "future").slice(0, 2);
  const shown = f.daeun.rows.filter((r) => (r.when === "past" && (r.yearStart ?? 0) >= p.currentYear - 15) || r.when === "now" || futureRows.includes(r));
  if (shown.length) L.push(`- 대운 흐름: ${shown.map((r) => `${r.years}(${r.range}) ${r.favor}`).join(" / ")}`);
  if (f.years.length) L.push(`- 앞으로 5년 세운: ${f.years.map((y) => `${yearLabel(y)} ${y.verdict}${y.rel ? `·${y.rel}` : ""}`).join(" / ")}`);
  if (f.wealth.best) {
    const rest = f.wealth.topYears.filter((t) => t.year !== f.wealth.best!.year);
    L.push(`- 가장 큰돈이 들어오는 해(딱 하나 — 「큰돈」 「돈이 크게」는 결과지 어디서나 이 해에만 붙인다): ${yearLabel(f.wealth.best)}`);
    if (rest.length) L.push(`- 그 밖에 돈이 붙는 해: ${rest.map((t) => `${yearLabel(t)}${t.year < f.wealth.best!.year ? "(맛보기로 먼저 붙는 해)" : "(이어서 한 번 더 붙는 해)"}`).join(", ")}`);
  }
  if (f.wealth.leakYears.length) L.push(`- 돈이 새기 쉬운 해(조심할 해): ${f.wealth.leakYears.map(yearLabel).join(", ")}`);
  else L.push(`- 돈이 새기 쉬운 해: 앞으로 5년 안에 흉으로 판정된 해 없음 — 해를 지어내지 말고 습관으로 쓸 것`);
  L.push(`- 재물그릇 점수: ${f.wealth.score}점`);
  if (f.months.length) {
    const by = (c: string) => f.months.filter((m) => m.cls === c).map((m) => m.label);
    L.push(`- 앞으로 12달 월운: 추진할 달 ${by("추진").join(", ") || "없음"} / 피할 달 ${by("피함").join(", ") || "없음"} / 나머지는 점검하며 갈 달`);
  }
  if (f.inyeon.topYears.length) L.push(`- 인연이 크게 움직이는 해: ${f.inyeon.topYears.map(yearLabel).join(", ")}`);
  if (f.inyeon.topMonths.length) L.push(`- 인연이 들어오기 좋은 달: ${f.inyeon.topMonths.join(", ")}`);
  if (f.inyeon.partnerKind) L.push(`- 짝의 결: ${f.inyeon.partnerKind}`);
  if (f.inyeon.pattern) L.push(`- 관계에서 되풀이되는 버릇(판정): ${f.inyeon.pattern}`);
  {
    const b = f.binder;
    L.push(`- ${fam ? (fam.minor ? `앞으로 ${fam.self} 앞을 막을 수 있는 사람` : `${fam.ne} 앞을 막은 사람`) : "네 앞을 막은 사람"}(코드가 고른 유형 — 바꾸거나 다른 유형을 지어내지 않는다): ${b.name} — ${b.who} · 어디서 만난 쪽: ${b.where} · 자주 하는 말: ${b.says.map((x) => `「${x}」`).join(" ")}(무료 장면은 첫 말을 「${b.front} ██」로 가렸다) · 비켜서게 하는 법: 먼저 할 말 「${b.first}」 / 하지 말 것: ${b.dont} · 근거: ${b.basis}`);
  }
  L.push(`- 사업이냐 조직이냐(판정): ${f.workLean.side} — ${f.workLean.reason}`);
  L.push(`- 재능 지표(100점 만점): ${f.potential.map((x) => `${x.label} ${x.score}점${x.percent ? `(상위 ${x.percent}%)` : ""}`).join(" · ")}`);
  // W26 — 유료 첫머리 「잠겨 있던 네 가지」는 이 네 줄을 아래 장의 한 줄 결론·직언으로 다시 보여 준다(그 장이 이 물음에 바로 답해야 한다).
  const [h1, h2, h3, h4] = f.promise.heads;
  L.push(`- 무료 결과가 잠가 둔 네 가지와 답하는 장: 「${h1}」→ 가장 크게 오르는 대운과 세운 / 「${h2}」→ 끌리는 상대의 유형과 피할 유형·만남과 결혼에 좋은 시기 / 「${h3}」→ 돈이 새는 해와 조심할 선택·관계에서 반복되는 갈등 패턴·흉살이 움직이는 해의 대처법·10년 단위 로드맵과 올해의 한 가지 / 「${h4}」→ 지금 채워야 할 오행과 생활 습관`);
  if (f.promise.fillTarget) L.push(`- 지금 채워야 할 기운(무료 결과가 약속한 값): ${f.promise.fillTarget}${f.promise.fillMissing && f.promise.fillMissing !== f.promise.fillTarget ? ` · 원국에 없는 기운 ${f.promise.fillMissing}` : ""}`);
  if (f.lockedLines.length) L.push(`- 무료 결과가 ███로 가려 둔 문장(이번에 채운다): ${f.lockedLines.map((s) => `「${s}」`).join(" ")}`);
  L.push("");
  L.push(plainBlock(f));
  return L.join("\n");
}
