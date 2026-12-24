import { buildGradePotential, gradeTotalPotential, potentialHash, type Potential } from "./grade-potential";
import { ELEMENT_META, ELEMENT_ORDER, ILGAN_TITLE, type ElementKey, type ResultView } from "./result-view";
import type { SajuAnalysisResponse } from "./saju-api";
import type { SajuTeaser } from "./teaser";
import { buildGradeNarrative, GRADE_TYPE_NAMES, type SajuGradeReading, type SajuGradeVariable, type SajuGradePivot, type SajuGradePartPreview } from "./grade-reading";

export type SajuGrade = {
  tier: number;
  gradeLabel: string;
  typeName: string;
  typeLine: string;
  animal: string;
  hanja: string;
  rankPercent: number;
  headline: string;
  verdict: string;
  keyline: string;
  score: number;
  archetype: string;
  tagline: string;
  ilgan: { hanja: string; ko: string; element: string; strength: string };
  ohaeng: { key: string; ko: string; hanja: string; count: number }[];
  potential: Potential[];
  reasons: string[];
  sinsal: string[];
  bubbles: { who: string; text: string }[];
  lockedToc: { title: string; teaser: string; mask: string }[];
  ladder: { tier: number; animal: string; hanja: string; rankPercent: number; mine: boolean }[];
  // 추가 필드는 이전 등급 JSON을 읽는 화면과도 호환된다.
  dayPillar?: string;
  knownCharacterCount?: number;
  freeReadings?: SajuGradeReading[];
  variables?: SajuGradeVariable[];
  pivots?: SajuGradePivot[];
  reportParts?: SajuGradePartPreview[];
  tierNote?: string;
  /** W41 — 유료 4장 세운 표에 「돈이 크게 붙는 해」가 서는 손님(서버에서 grade-money-ahead.ts 로 채운다). 해 숫자는 싣지 않는다. */
  moneyAhead?: boolean;
  /** W49 — 잠긴 네 줄 둘째 줄 앞 토막(「급한데」 등). 서버가 유형 표(grade-binder.ts)에서 고른 앞 토막만 싣는다 — 나머지 말은 싣지 않는다. */
  binderFront?: string;
  daeunYears?: number[];
  /** W36 — 대운이 바뀌는 해 전부(오름차순, 최대 12). daeunYears 는 앞 다섯만이라 50·60대의 가장 최근 대운이 빠진다.
   *  符 매듭이 「가장 최근에 바뀐 때(지난 나이)」와 「다음에 바뀌는 때(가린 나이)」를 여기서 찾는다. */
  daeunAll?: number[];
  secrets?: string[];
  /** 재성 개수(십성 요약값). 확인되지 않으면 없음. 웹툰 v11 64컷 {재성수} 자리표시자용. */
  jaeseongCount?: number;
  /** 격국에서 잡힌 용신 오행. 없으면 null (웹툰 v11 64컷 {용신} 자리표시자용). */
  yongsinKey?: ElementKey | null;
  /** W17 천기문판 희소 장면 — 「천 명 중 N명」. N 은 일주 × 가장 많은 십성 무리(그 무리에서 가장 많은 낱개 십성과 개수)로만 정한다.
   *  이름·생일 숫자는 쓰지 않는다. 같은 원국이면 늘 같은 N(2~7). 일주를 모르면 없음. */
  rarity?: { perThousand: number; dots: number[]; ilju: string; sipseong: string; sipseongCount: number; tags: string[] };
  /** W17 「총 잠재력」 — 잠재력 지표 상위 넷의 평균을 90~98 안으로. */
  totalPotential?: number;
  /** W50 — 4등급 아래인데 총 잠재력이 80 넘고, 등급을 깎은 자리를 코드로 댈 수 있을 때만 true → 무료 점수 아래 「이만큼 타고났는데 왜 N등급일까?」.
   *  답(어느 기운이 막았는지)은 유료 첫 카드에만(gradeTierDrags → paid/tier-why.ts). */
  tierAsk?: boolean;
  /** /pay 「왜 그 등급」 줄 — 앞 토막 + 가림(paid/tier-why.ts gradeTierHint). 무료 결과에는 그리지 않는다. */
  tierHint?: import("./grade-lock-lines").GradeLockPart[];
  /** W17 符 「팔자에 걸린 매듭」 재료 — 원국의 살 이름(역마살·흉살 먼저) */
  twelveSinsal?: string[];
  /** W17 符 재료 — 원국 지지끼리 충(한글 글자 → 화면에서 한자 병기) */
  chungPairs?: { a: string; b: string }[];
};

const TIERS = [
  { min: 90, animal: "용", hanja: "龍", rankPercent: 4.2, headline: "하늘로 오르는 용 — 타고난 기운이 크게 트이는 사주", verdict: "여러 기운이 어우러져 크게 펼칠 바탕이 있어요. 좋은 때를 알아보고 꾸준히 움직이면 강점을 살릴 수 있어요." },
  { min: 82, animal: "봉황", hanja: "鳳", rankPercent: 11, headline: "날개를 펴는 봉황 — 내 빛깔로 높이 오르는 사주", verdict: "타고난 강점과 조화를 함께 갖춘 자리예요. 자신에게 맞는 방향을 정할 때 가진 힘이 더 잘 드러나요." },
  { min: 72, animal: "호랑이", hanja: "虎", rankPercent: 22, headline: "산을 지키는 호랑이 — 기운이 크게 트이는 자리", verdict: "자신만의 힘으로 길을 넓혀갈 바탕이 있어요. 강점을 살리고 치우친 기운을 돌보면 한결 단단해져요." },
  { min: 61, animal: "거북", hanja: "龜", rankPercent: 38, headline: "길을 아는 거북 — 쌓을수록 단단해지는 사주", verdict: "서두르기보다 자기 속도를 지킬 때 힘이 쌓이는 자리예요. 부족한 기운을 살피며 꾸준히 나아가는 것이 좋아요." },
  { min: 49, animal: "잉어", hanja: "鯉", rankPercent: 56, headline: "물길을 거스르는 잉어 — 때를 만나 도약하는 사주", verdict: "아직 펼치지 않은 가능성을 품고 있는 자리예요. 내게 맞는 환경과 흐름을 만나면 강점을 더 잘 쓸 수 있어요." },
  { min: 37, animal: "참새", hanja: "雀", rankPercent: 76, headline: "새벽을 여는 참새 — 작은 날갯짓으로 길을 여는 사주", verdict: "작은 실천을 이어가며 내 자리를 넓혀가는 사주예요. 치우친 기운을 보완하는 습관이 좋은 바탕이 돼요." },
  { min: 20, animal: "메기", hanja: "鯰", rankPercent: 94, headline: "물속에서 때를 기다리는 메기 — 채우는 만큼 오르는 사주", verdict: "가능성이 아직 물속에 잠겨 있는 자리예요. 부족한 기운을 채우고 자기에게 맞는 때를 준비해 보세요." },
] as const;

// 티어 1~7 순서의 유형 한 줄 총평 (GRADE_TYPE_NAMES 와 같은 순서).
const TYPE_LINES = [
  "하늘을 등에 지고 크게 펼치는, 판을 키우는 부의 그릇",
  "조용히 쌓아 크게 남기는, 티 안 나는 부자의 기질",
  "한 수 앞을 읽고 내 판을 짜는 사람",
  "없는 길도 내 기준으로 뚫어 놓는 사람",
  "때를 만나면 한 번에 도약하는 사람",
  "아직 빛을 안 봤을 뿐, 값은 이미 정해진 사람",
  "바닥을 알면 반대로 튀어 오르는 사람",
];

export const SAJU_GRADE_LADDER = TIERS.map((t, i) => ({
  tier: i + 1, animal: t.animal, hanja: t.hanja, rankPercent: t.rankPercent,
}));

type Row = Record<string, unknown>;
const obj = (v: unknown): Row => v !== null && typeof v === "object" && !Array.isArray(v) ? v as Row : {};
const text = (v: unknown) => typeof v === "string" ? v.trim() : "";
const count = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
const rows = (v: unknown): Row[] => Array.isArray(v) ? v.filter((r): r is Row => r !== null && typeof r === "object" && !Array.isArray(r)) : [];
const clamp = (n: number, lo: number, hi: number) => Math.round(Math.max(lo, Math.min(hi, n)));

// 비어 있는 객체·설명 문자열은 존재 근거가 아니다. 명시적 부정은 항상 우선한다.
function occurrences(value: unknown, key: string): number {
  const wrapped = obj(value);
  if (wrapped.formed === false || wrapped.exists === false) return 0;
  const list = Array.isArray(value) ? value : wrapped[key];
  if (Array.isArray(list)) return rows(list).filter(r => r.formed !== false && r.exists !== false && Object.keys(r).length > 0).length;
  return wrapped.formed === true || wrapped.exists === true ? Math.max(1, count(wrapped.occurrenceCount)) : 0;
}

const SIN_NAMES: Record<string, string> = {
  geopsal: "겁살", jaesal: "재살", cheonsal: "천살", jisal: "지살", nyeonsal: "년살", yeonsal: "년살",
  wolsal: "월살", mangsinsal: "망신살", jangseongsal: "장성살", banansal: "반안살", yeokma: "역마살", yeokmasal: "역마살",
  yukhaesal: "육해살", hwagae: "화개살", hwagaesal: "화개살",
};
const HARMFUL = new Set(["겁살", "재살", "천살", "지살", "년살", "연살", "월살", "망신살", "육해살"]);

function formedSinsal(value: unknown): { name: string; count: number }[] {
  const root = obj(value);
  const list = [...rows(value), ...rows(root.sibisinsals)];
  for (const [key, v] of Object.entries(root)) {
    const name = SIN_NAMES[key] ?? (Object.values(SIN_NAMES).includes(key) ? key : "");
    if (name) list.push({ ...obj(v), name: text(obj(v).name) || name });
  }
  return list.filter(r => r.formed === true && text(r.name)).map(r => ({
    name: text(r.name), count: Math.max(1, count(r.occurrenceCount)),
  }));
}

// W17 천기문판 — 「천 명 중 N명」(실측 2·7·2·2명) 계단. 낮은 수가 더 자주 나온다.
const RARITY_STEPS = [2, 2, 2, 3, 3, 4, 4, 5, 6, 7] as const;
// 무리 안 낱개 십성 — 같은 수면 앞쪽(편 먼저)을 고른다.
const GROUP_MEMBERS = {
  bigyeop: ["비견", "겁재"], siksang: ["식신", "상관"], jaeseong: ["편재", "정재"], gwanseong: ["편관", "정관"], inseong: ["편인", "정인"],
} as const;
// 유형 카드 딱지 세 개(일간 오행 · 가장 많은 십성 무리 · 강약)
const RARITY_TAG_ELEMENT: Record<ElementKey, string> = { wood: "곧게 뻗음", fire: "환히 드러남", earth: "묵직한 뚝심", metal: "끊고 맺음", water: "깊이 스밈" };
const RARITY_TAG_GROUP = { bigyeop: "내 판은 내가", siksang: "손이 먼저 감", jaeseong: "셈이 빠름", gwanseong: "약속은 지킴", inseong: "알고 나서 감" } as const;
const JI_HANJA: Record<string, string> = { 자: "子", 축: "丑", 인: "寅", 묘: "卯", 진: "辰", 사: "巳", 오: "午", 미: "未", 신: "申", 유: "酉", 술: "戌", 해: "亥" };

/** 등급 점수 재료 — buildSajuGrade 와 「왜 N등급」(gradeTierDrags)이 같은 값을 쓴다 */
function gradeInputs(analysis: SajuAnalysisResponse, view: ResultView) {
  const raw = obj(analysis);
  const summary = obj(obj(raw.sipseong).summary);
  const sp = {
    bigyeop: count(summary.bigyeop), siksang: count(summary.siksang), jaeseong: count(summary.jaeseong),
    gwanseong: count(summary.gwanseong), inseong: count(summary.inseong),
  };
  const strength = text(obj(raw.sinStrength).strength);
  const formed = formedSinsal(raw.sibisinsals);
  const guiin = obj(raw.guiin);
  const cheoneul = occurrences(guiin.cheoneul, "cheoneul");
  const geumyeo = occurrences(guiin.geumyeo, "geumyeo");
  const hwagae = occurrences(raw.hwagae, "hwagae") || formed.filter(s => s.name === "화개살").reduce((n, s) => n + s.count, 0);
  const dohwa = occurrences(raw.dohwa, "dohwa");
  const hongyeom = occurrences(raw.hongyeom, "hongyeom");
  const availableOhaeng = Array.isArray(view?.ohaeng) ? view.ohaeng : [];
  const ohaeng = ELEMENT_ORDER.map(key => ({ key, ko: ELEMENT_META[key].ko, hanja: ELEMENT_META[key].hanja,
    count: count(availableOhaeng.find(o => o.key === key)?.count) }));
  const knownOhaeng = ohaeng.filter(o => availableOhaeng.some(a => a.key === o.key && typeof a.count === "number" && Number.isFinite(a.count)));
  const missing = knownOhaeng.filter(o => o.count === 0);
  const gk = obj(raw.gyeokguk);
  // 합충의 설명문을 검색하지 않는다. 관계 양끝과 식별 가능한 type 이 있는 행만 센다.
  const relations = rows(raw.hapchung).filter(r => text(r.source) && text(r.target) && r.formed !== false);
  const hapCount = relations.filter(r => /^(천간합|지지합|육합|삼합|방합|반합|반방합|합)(\(|$)/.test(text(r.type))).length;
  const chungCount = relations.filter(r => /^(천간충|지지충|충)(\(|$)/.test(text(r.type))).length;
  return { raw, summary, sp, strength, formed, guiin, cheoneul, geumyeo, hwagae, dohwa, hongyeom, availableOhaeng, ohaeng, knownOhaeng, missing, gk, relations, hapCount, chungCount };
}

/** W50 — 「이만큼 타고났는데 왜 N등급일까?」(무료 총 잠재력 아래 물음)의 답 재료. 등급 점수에서 깎이거나 못 받은 자리만, 무게 큰 순.
 *  글(쉬운 말 두 문장)은 유료 앞머리(saju-grade/paid/tier-why.ts)에서 만든다. 무료 grade 값엔 tierAsk(물을지) 하나만 실린다. */
export type GradeTierDrag =
  | { kind: "missing"; els: string[]; pts: number }
  | { kind: "harm"; names: string[]; pts: number }
  | { kind: "crowd"; pts: number }
  | { kind: "chung"; n: number; pts: number }
  | { kind: "weak"; pts: number }
  | { kind: "noGuiin"; pts: number };
function tierDragsOf(x: ReturnType<typeof gradeInputs>): GradeTierDrag[] {
  const out: GradeTierDrag[] = [];
  if (x.missing.length) out.push({ kind: "missing", els: x.missing.map(o => o.ko), pts: x.missing.length * 3 });
  const harm = x.formed.filter(s => HARMFUL.has(s.name));
  if (harm.length) out.push({ kind: "harm", names: [...new Set(harm.map(s => s.name))], pts: harm.reduce((n, s) => n + s.count * 3, 0) });
  const crowd = Object.values(x.sp).filter(n => n >= 5).length;
  if (crowd) out.push({ kind: "crowd", pts: crowd * 4 });
  const chungNet = Math.min(4, x.chungCount * 2) - Math.min(4, x.hapCount * 2);
  if (x.chungCount > 0 && chungNet > 0) out.push({ kind: "chung", n: x.chungCount, pts: chungNet });
  if (/약/.test(x.strength)) out.push({ kind: "weak", pts: 2.5 });
  if (!x.cheoneul && !x.geumyeo) out.push({ kind: "noGuiin", pts: 2 });
  return out.sort((a, b) => b.pts - a.pts);
}
export function gradeTierDrags(args: { analysis: SajuAnalysisResponse; view: ResultView }): GradeTierDrag[] {
  return tierDragsOf(gradeInputs(args.analysis, args.view));
}

export function buildSajuGrade(args: {
  analysis: SajuAnalysisResponse;
  view: ResultView;
  teaser?: SajuTeaser | null;
  name?: string | null;
  gender?: "male" | "female";
  birthDate?: string | null;
  birthTime?: string | null;
  calendar?: "solar" | "lunar";
}): SajuGrade {
  const inputs = gradeInputs(args.analysis, args.view);
  const { raw, summary, sp, strength, formed, cheoneul, geumyeo, hwagae, dohwa, hongyeom, ohaeng, knownOhaeng, missing, gk, relations, hapCount, chungCount } = inputs;
  let score = 50;
  score += /약/.test(strength) ? 3 : /강|왕/.test(strength) ? 8 : /중화/.test(strength) ? 12 : 0;
  score += Object.values(sp).filter(n => n >= 1).length * 3;
  score -= Object.values(sp).filter(n => n >= 5).length * 4;
  score += (cheoneul > 0 ? 6 : 0) + (geumyeo > 0 ? 4 : 0) + (hwagae > 0 ? 2 : 0) + (dohwa > 0 ? 1 : 0) + (hongyeom > 0 ? 1 : 0);
  score -= formed.filter(s => HARMFUL.has(s.name)).reduce((n, s) => n + s.count * 3, 0);
  score -= missing.length * 3;
  if (knownOhaeng.length === 5 && missing.length === 0 && Math.max(...ohaeng.map(o => o.count)) - Math.min(...ohaeng.map(o => o.count)) <= 1) score += 5;
  score += Math.min(4, hapCount * 2) - Math.min(4, chungCount * 2);
  if (text(gk.name) || text(obj(gk.yongsin)["오행"])) score += 5;
  score = clamp(score, 20, 98);
  const tierIndex = TIERS.findIndex(t => score >= t.min);
  const typeName = GRADE_TYPE_NAMES[tierIndex] ?? GRADE_TYPE_NAMES[3];
  const typeLine = TYPE_LINES[tierIndex] ?? TYPE_LINES[3];
  const tier = tierIndex + 1;
  const definition = TIERS[tierIndex];
  const gradeLabel = `${tier}등급`;
  const day = args.view?.pillars?.find(p => p.isDay);
  const dayChar = text(day?.gan?.char);
  const hanja = ILGAN_TITLE[dayChar] ? dayChar : "";
  const elementKey = day?.gan?.element;
  const element = elementKey && ELEMENT_META[elementKey] ? ELEMENT_META[elementKey].hanja : "";
  const traits = [
    { key: "bigyeop", label: "비겁", type: "자기 길을 가는 독립형", reading: "남의 기준보다 자기 판단으로 길을 열려는 힘이 먼저 보입니다. 혼자 결정할 수 있는 일에서 장점이 살아나지만, 협업에서는 서로의 몫을 분명히 하는 편이 좋습니다." },
    { key: "siksang", label: "식상", type: "재주를 펼치는 표현형", reading: "생각을 말이나 결과물로 꺼내는 힘이 먼저 보입니다. 배운 것을 실제로 써 보고, 완성해서 보여주는 경험이 자기 확신을 키워줍니다." },
    { key: "jaeseong", label: "재성", type: "부를 쌓는 재물형", reading: "시간과 노력을 현실의 성과로 바꾸려는 감각이 먼저 보입니다. 얻을 것과 지킬 것을 구분하고, 일의 비용과 보상을 함께 살피는 편이 좋습니다." },
    { key: "gwanseong", label: "관성", type: "책임을 지는 책임형", reading: "기준을 지키고 맡은 역할을 완수하려는 힘이 먼저 보입니다. 약속이 분명한 환경에서 신뢰를 쌓기 좋지만, 남의 기대까지 모두 떠안지는 마세요." },
    { key: "inseong", label: "인성", type: "지혜를 품은 탐구형", reading: "충분히 배우고 이해한 뒤 움직이려는 힘이 먼저 보입니다. 익힌 것을 자기 언어로 정리할 때 강점이 살아나며, 준비만 길어지지 않게 작은 실행을 곁들이는 것이 좋습니다." },
  ] as const;
  const dominant = traits.reduce((a, b) => sp[b.key] > sp[a.key] ? b : a);
  const archetype = [hanja ? ILGAN_TITLE[hanja] : "", sp[dominant.key] > 0 ? dominant.type : ""].filter(Boolean).join(" · ");
  const legacyPotential = {
    insight: clamp(46 + sp.inseong * 15 + hwagae * 4, 30, 99),
    drive: clamp(46 + sp.bigyeop * 13 + sp.siksang * 6, 30, 99),
    wealth: clamp(46 + sp.jaeseong * 16 + sp.siksang * 4, 30, 99),
    responsibility: clamp(46 + sp.gwanseong * 13 + sp.inseong * 5, 30, 99),
    expression: clamp(44 + sp.siksang * 15 + dohwa * 5 + hongyeom * 3, 30, 99),
    relationship: clamp(44 + (args.gender === "male" ? sp.jaeseong : sp.gwanseong) * 12 + sp.inseong * 3 + cheoneul * 5, 30, 99),
  };
  const potentialSeed = JSON.stringify(["myeongun-potential-v1", args.birthDate ?? "", args.birthTime ?? "",
    args.gender ?? "female", args.calendar ?? "solar",
    (args.view?.pillars ?? []).map(p => [p.gan.char, p.ji.char])]);
  const potential = buildGradePotential(potentialSeed, legacyPotential);
  const reasons: string[] = [];
  if (hanja && strength) reasons.push(`일간 ${hanja}${element} · ${strength} — ${/약/.test(strength) ? "도움과 휴식이 갖춰질 때 제 힘을 오래 쓰는 사주" : /강|왕/.test(strength) ? `${ILGAN_TITLE[hanja]}처럼 자기 중심을 지키는 힘이 단단한 사주` : /중화/.test(strength) ? "나아갈 때와 물러설 때를 조율할 바탕을 지닌 사주" : ILGAN_TITLE[hanja]}`);
  const active = traits.filter(t => sp[t.key] > 0);
  const detailedSipseong = rows(obj(raw.sipseong).sipseongs);
  const detailedCounts = new Map<string, number>();
  for (const r of detailedSipseong) {
    const label = text(r.sipseong);
    if (label) detailedCounts.set(label, (detailedCounts.get(label) ?? 0) + 1);
  }
  const detailedLine = [...detailedCounts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([label, n]) => `${label} ${n}개`).join(" · ");
  if (active.length) reasons.push(`${detailedLine || active.map(t => `${t.label} ${sp[t.key]}개`).join(" · ")} — ${dominant.type}의 기질이 살아 있는 짜임`);
  const lucky = [["천을귀인", cheoneul], ["금여성", geumyeo], ["화개살", hwagae], ["도화살", dohwa], ["홍염살", hongyeom]] as const;
  const presentLucky = lucky.filter(([, n]) => n > 0);
  const sinReading: Record<string, string> = {
    천을귀인: "막힐 때 손을 잡아주는 인연을 살필 자리", 금여성: "생활의 안정과 주변의 도움을 살필 자리",
    화개살: "혼자 깊이 파고드는 재능, 마음을 닫지 않는 것이 관건", 도화살: "사람의 시선을 모으는 기운, 관계의 경계를 지키는 것이 관건",
    홍염살: "가까운 사이에서 드러나는 매력, 감정의 속도를 조절할 자리", 역마살: "움직일수록 트이는 기운, 한곳에 뿌리내리는 힘도 함께 필요",
  };
  if (presentLucky.length) reasons.push(`${presentLucky.map(([name, n]) => `${name} ${n}개`).join(" · ")} — ${sinReading[presentLucky[0][0]]}`);
  if (missing.length) reasons.push(`${missing.map(o => `${o.ko}(${o.hanja})`).join("·")} 없음 — 부족한 기운을 어떻게 채우느냐가 다음 길을 여는 열쇠`);
  const harmful = formed.find(s => HARMFUL.has(s.name));
  const movement = formed.find(s => s.name === "역마살");
  if (movement && reasons.length < 4) reasons.push(`역마살 ${movement.count}개 — ${sinReading.역마살}`);
  if (harmful && reasons.length < 4) reasons.push(`${harmful.name} ${harmful.count}개 — 기운이 거칠어지기 쉬운 자리, 선택을 서두르지 않는 여유가 필요`);
  if (reasons.length < 2 && hanja) reasons.push(`일간 ${hanja}${element} — ${ILGAN_TITLE[hanja]}의 기질이 나를 읽는 첫 단서`);
  if (reasons.length < 2 && knownOhaeng.length) reasons.push(`확인된 오행 ${knownOhaeng.reduce((n, o) => n + o.count, 0)}글자 — 기운의 쏠림과 빈자리를 함께 살필 사주`);
  if (reasons.length < 2) reasons.push("아직 드러나지 않은 기운은 단정할 수 없습니다. 확인된 원국의 범위 안에서 읽어주세요.");
  if (reasons.length < 2) reasons.push("사주는 타고난 성향을 살피는 출발점입니다. 삶의 방향은 앞으로의 선택과 함께 달라집니다.");
  const bubbles = [{ who: "유형 판정관", text: `네 사주, ${typeName}이다.` }];
  if (hanja && sp[dominant.key] > 0) bubbles.push({ who: "유형 판정관", text: `일간 ${hanja}${element}에 ${dominant.label} ${sp[dominant.key]}개까지 — 네가 가진 결을 먼저 봐라.` });
  if (harmful) bubbles.push({ who: "유형 판정관", text: `다만 ${harmful.name} ${harmful.count}개가 발목을 잡고 있지.` });
  if (bubbles.length < 2) bubbles.push({ who: "유형 판정관", text: "유형은 출발점이다. 네 길을 정하는 건 지금부터야." });
  const knownLetters = (args.view?.pillars ?? []).flatMap(p => [p.gan, p.ji]).filter(g => text(g.char) && g.char !== "?");
  const knownCharacterCount = knownLetters.length;
  const extent = knownCharacterCount === 8 ? "사주팔자" : `확인된 ${knownCharacterCount}글자`;
  const keyline = `${extent}의 짜임으로 본 사주 유형, 상위 ${definition.rankPercent}% 구간입니다.`;
  const dayPillar = day && hanja && text(day.ji.char) && day.ji.char !== "?"
    ? `${text(day.gan.read)}${text(day.ji.read)}(${hanja}${day.ji.char}) 일주` : "";
  const daeunAll = [...new Set(rows(obj(raw.daeun).all_daeun).map(r => r.year_start)
    .filter((n): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1800 && n <= 2300))].sort((a, b) => a - b).slice(0, 12);
  const daeunYears = daeunAll.slice(0, 5);
  const KO_TO_ELEMENT: Record<string, ElementKey> = { 목: "wood", 木: "wood", 화: "fire", 火: "fire", 토: "earth", 土: "earth", 금: "metal", 金: "metal", 수: "water", 水: "water" };
  const yongsinRaw = text(obj(gk.yongsin)["오행"]);
  const yongsinKey = [...yongsinRaw].map(ch => KO_TO_ELEMENT[ch]).find((k): k is ElementKey => !!k) ?? null;
  const narrative = hanja && elementKey && knownCharacterCount > 0
    ? buildGradeNarrative({
        hanja, dayRead: text(day?.gan?.read), elementKey, strength,
        sp,
        jaeseongKnown: typeof summary.jaeseong === "number" && Number.isFinite(summary.jaeseong) && summary.jaeseong >= 0,
        letterElements: knownLetters.map(g => g.element),
        knownCharCount: knownCharacterCount,
        lucky: presentLucky.map(([name, count]) => ({ name, count })),
        harmful: formed.filter(s => HARMFUL.has(s.name)).map(s => ({ name: s.name, count: s.count })),
        yeokma: movement?.count ?? 0,
        chungCount, hapCount,
        tier, score, gender: args.gender,
        rankPercent: definition.rankPercent,
        daeunYears, yongsinKey,
      })
    : null;
  const sinsal = [...new Set([...presentLucky.map(([name]) => name), ...formed.map(s => s.name)])];
  const strongestElement = knownOhaeng.reduce<(typeof ohaeng)[number] | null>((a, b) => !a || b.count > a.count ? b : a, null);
  // W17 희소 — 일주 × 가장 많은 십성 무리. 무리 안에서 가장 많은 낱개 십성과 그 개수(낱개 표가 없으면 무리 이름·개수).
  const dayJi = text(day?.ji?.char);
  const members = GROUP_MEMBERS[dominant.key];
  const member = members.reduce<string>((a, b) => (detailedCounts.get(b) ?? 0) > (detailedCounts.get(a) ?? 0) ? b : a, members[0]);
  const memberCount = detailedCounts.get(member) ?? 0;
  const rarityLabel = memberCount > 0 ? member : dominant.label;
  const rarityCount = memberCount > 0 ? memberCount : sp[dominant.key];
  const rarityKey = `${hanja}${dayJi}|${rarityLabel}|${rarityCount}`;
  const perThousand = RARITY_STEPS[potentialHash(`myeongun-rarity-v1|${rarityKey}`) % RARITY_STEPS.length];
  const rarityDots: number[] = [];
  for (let i = 0; rarityDots.length < perThousand && i < 60; i++) {
    const dot = potentialHash(`myeongun-rarity-dot-v1|${rarityKey}|${i}`) % 1000;
    if (!rarityDots.includes(dot)) rarityDots.push(dot);
  }
  const rarity = hanja && dayJi && dayJi !== "?" && rarityCount > 0 ? {
    perThousand, dots: rarityDots,
    ilju: `${hanja}${dayJi}`, sipseong: rarityLabel, sipseongCount: rarityCount,
    tags: [elementKey && ELEMENT_META[elementKey] ? RARITY_TAG_ELEMENT[elementKey] : "", RARITY_TAG_GROUP[dominant.key],
      /약/.test(strength) ? "사람 복으로 큼" : /강|왕/.test(strength) ? "밀어붙임" : /중화/.test(strength) ? "치우침 없음" : ""].filter(Boolean),
  } : undefined;
  const totalPotential = gradeTotalPotential(potential);
  const twelveSinsal = [...new Set([
    ...formed.filter(s => s.name === "역마살").map(s => s.name),
    ...formed.filter(s => HARMFUL.has(s.name)).map(s => s.name),
    ...formed.map(s => s.name),
    ...sinsal.filter(name => /살$/.test(name)),
  ])];
  const chungPairs = relations.filter(r => /^(지지충|충)(\(|$)/.test(text(r.type)))
    .map(r => ({ a: text(r.source), b: text(r.target) }))
    .filter(r => JI_HANJA[r.a] && JI_HANJA[r.b])
    .filter((r, i, all) => all.findIndex(x => x.a === r.a && x.b === r.b) === i)
    .map(r => ({ a: `${r.a}(${JI_HANJA[r.a]})`, b: `${r.b}(${JI_HANJA[r.b]})` }));
  const secrets = [
    hanja ? `일간 ${hanja}${element}의 의미` : "일간에 담긴 나의 기질",
    strongestElement && strongestElement.count > 0 ? `${strongestElement.ko}(${strongestElement.hanja}) 오행 ${strongestElement.count}글자의 작용` : "오행의 균형과 보완할 자리",
    sinsal.length ? `${sinsal.length}종 신살의 발현` : "원국에서 확인된 신살 없음 · 대운과 만나는 자리",
    active.length ? `최다 십성 ${dominant.label} ${sp[dominant.key]}개의 흐름` : "십성이 드러나는 관계와 역할",
  ];
  return {
    tier, gradeLabel, typeName, typeLine, animal: definition.animal, hanja: definition.hanja, rankPercent: definition.rankPercent,
    headline: definition.headline, verdict: definition.verdict, keyline, score, archetype,
    tagline: `${archetype ? `${archetype} — ` : ""}${typeName}, 상위 ${definition.rankPercent}%`,
    ilgan: { hanja, ko: hanja ? text(day?.gan?.read) : "", element: hanja ? element : "", strength }, ohaeng, potential,
    reasons: reasons.slice(0, 4), sinsal,
    dayPillar, knownCharacterCount, secrets, daeunYears, daeunAll,
    jaeseongCount: typeof summary.jaeseong === "number" && Number.isFinite(summary.jaeseong) && summary.jaeseong >= 0 ? sp.jaeseong : undefined,
    yongsinKey: yongsinKey ?? null,
    rarity, totalPotential, twelveSinsal, chungPairs,
    tierAsk: false, // 무료에 등급을 안 보여 주므로(형님 결정) 물음은 끈다(등급은 산 뒤 첫 화면에서만 연다). 되살릴 조건: tier >= 4 && (totalPotential ?? 0) > 80 && tierDragsOf(inputs).length > 0
    freeReadings: narrative?.freeReadings ?? [],
    variables: narrative?.variables ?? [],
    pivots: narrative?.pivots ?? [],
    reportParts: narrative?.reportParts ?? [],
    tierNote: narrative?.tierNote ?? "",
    bubbles: bubbles.slice(0, 3),
    lockedToc: [
      { title: "이 유형이 돈으로 터지는 시기", teaser: "가장 크게 오르는 대운과 세운", mask: "네 재물이 열리는 해는 ███년입니다" },
      { title: "이 유형이 직업에서 빛나는 자리", teaser: "맞는 일과 피해야 할 일", mask: "가장 빛나는 자리는 ███ 분야입니다" },
      { title: "연애에서 이 유형이 작동하는 방식", teaser: "끌리는 상대와 조심할 인연", mask: "너를 흔드는 인연은 ███입니다" },
      { title: "기운을 깎아먹는 흉살 피하는 법", teaser: "내 사주에 붙은 살 대처", mask: "이 살은 ███할 때 풀립니다" },
      { title: "운을 한 칸 올리는 10년 로드맵", teaser: "채워야 할 오행과 실천", mask: "지금 채워야 할 기운은 ███입니다" },
    ],
    ladder: SAJU_GRADE_LADDER.map(t => ({ ...t, mine: tier === t.tier })),
  };
}
