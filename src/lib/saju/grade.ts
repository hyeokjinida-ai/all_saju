import { ELEMENT_META, ELEMENT_ORDER, ILGAN_TITLE, type ElementKey, type ResultView } from "./result-view";
import type { SajuAnalysisResponse } from "./saju-api";
import type { SajuTeaser } from "./teaser";

export type SajuGrade = {
  tier: number;
  gradeLabel: string;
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
  potential: { key: string; label: string; score: number; percent: number }[];
  reasons: string[];
  sinsal: string[];
  bubbles: { who: string; text: string }[];
  lockedToc: { title: string; teaser: string; mask: string }[];
  ladder: { tier: number; animal: string; hanja: string; rankPercent: number; mine: boolean }[];
  // 추가 필드는 이전 등급 JSON을 읽는 화면과도 호환된다.
  dayPillar?: string;
  knownCharacterCount?: number;
  freeReadings?: {
    key: string; hanja: string; title: string; lead: string; focusElements: ElementKey[];
    paragraphs: string[]; mask: string;
  }[];
  daeunYears?: number[];
  secrets?: string[];
};

const TIERS = [
  { min: 90, animal: "용", hanja: "龍", rankPercent: 3.9, headline: "하늘로 오르는 용 — 타고난 기운이 크게 트이는 사주", verdict: "여러 기운이 어우러져 크게 펼칠 바탕이 있어요. 좋은 때를 알아보고 꾸준히 움직이면 강점을 살릴 수 있어요." },
  { min: 82, animal: "봉황", hanja: "鳳", rankPercent: 9, headline: "날개를 펴는 봉황 — 내 빛깔로 높이 오르는 사주", verdict: "타고난 강점과 조화를 함께 갖춘 자리예요. 자신에게 맞는 방향을 정할 때 가진 힘이 더 잘 드러나요." },
  { min: 72, animal: "호랑이", hanja: "虎", rankPercent: 18, headline: "산을 지키는 호랑이 — 기운이 크게 트이는 자리", verdict: "자신만의 힘으로 길을 넓혀갈 바탕이 있어요. 강점을 살리고 치우친 기운을 돌보면 한결 단단해져요." },
  { min: 61, animal: "거북", hanja: "龜", rankPercent: 33, headline: "길을 아는 거북 — 쌓을수록 단단해지는 사주", verdict: "서두르기보다 자기 속도를 지킬 때 힘이 쌓이는 자리예요. 부족한 기운을 살피며 꾸준히 나아가는 것이 좋아요." },
  { min: 49, animal: "잉어", hanja: "鯉", rankPercent: 52, headline: "물길을 거스르는 잉어 — 때를 만나 도약하는 사주", verdict: "아직 펼치지 않은 가능성을 품고 있는 자리예요. 내게 맞는 환경과 흐름을 만나면 강점을 더 잘 쓸 수 있어요." },
  { min: 37, animal: "참새", hanja: "雀", rankPercent: 74, headline: "새벽을 여는 참새 — 작은 날갯짓으로 길을 여는 사주", verdict: "작은 실천을 이어가며 내 자리를 넓혀가는 사주예요. 치우친 기운을 보완하는 습관이 좋은 바탕이 돼요." },
  { min: 20, animal: "메기", hanja: "鯰", rankPercent: 92, headline: "물속에서 때를 기다리는 메기 — 채우는 만큼 오르는 사주", verdict: "가능성이 아직 물속에 잠겨 있는 자리예요. 부족한 기운을 채우고 자기에게 맞는 때를 준비해 보세요." },
] as const;

export const SAJU_GRADE_LADDER = TIERS.map((t, i) => ({
  tier: i + 1, animal: t.animal, hanja: t.hanja, rankPercent: t.rankPercent,
}));

const ILGAN_READING: Record<string, string> = {
  甲: "큰 나무가 위로 가지를 뻗듯, 스스로 세운 기준을 따라 자라려는 기질입니다. 시작한 일에 의미가 있어야 오래 힘을 쏟습니다.",
  乙: "풀꽃이 바람을 따라 휘듯, 상황을 읽고 다른 길을 찾는 유연함이 있습니다. 사람과 환경의 작은 변화도 민감하게 알아차리는 편입니다.",
  丙: "태양이 주변을 밝히듯, 생각과 마음을 밖으로 드러내는 기질입니다. 함께 움직일 사람이 있을 때 활기가 살아나기 쉽습니다.",
  丁: "등불이 한곳을 비추듯, 마음이 향한 대상에 깊이 집중하는 기질입니다. 가까운 사람의 작은 반응에도 마음을 쓰는 편입니다.",
  戊: "큰 산이 제자리를 지키듯, 맡은 일을 끝까지 버티려는 기질입니다. 쉽게 흔들리지 않는 만큼, 이미 내린 결정을 바꾸는 데 시간이 필요합니다.",
  己: "밭이 씨앗을 품듯, 일을 돌보고 차근차근 키우는 기질입니다. 눈에 띄는 한 번의 성과보다 생활 속에서 쌓이는 신뢰에 힘이 있습니다.",
  庚: "무쇠를 벼려 도구를 만들듯, 복잡한 문제를 정리하고 결론을 내리려는 기질입니다. 기준이 선명한 만큼 다른 사람의 속도를 기다리는 연습이 도움이 됩니다.",
  辛: "보석의 결을 다듬듯, 작은 차이와 완성도를 살피는 기질입니다. 스스로 세운 기준이 높아 자기 결과물에도 엄격한 편입니다.",
  壬: "큰 강물이 물길을 넓히듯, 한 가지 관점에 머물기보다 여러 가능성을 살피는 기질입니다. 폭넓게 본 것을 하나의 방향으로 모을 때 힘이 살아납니다.",
  癸: "이슬비가 땅을 적시듯, 드러나지 않는 분위기와 사정을 읽는 기질입니다. 충분히 살핀 뒤 움직이므로 조용해 보여도 속으로는 많은 생각을 합니다.",
};

const SUPPORT: Record<ElementKey, ElementKey> = { wood: "water", fire: "wood", earth: "fire", metal: "earth", water: "metal" };
const WEALTH: Record<ElementKey, ElementKey> = { wood: "earth", fire: "metal", earth: "water", metal: "wood", water: "fire" };

function strengthReading(strength: string) {
  if (/약/.test(strength)) return "주변의 도움과 쉴 자리가 갖춰질 때 자기 힘을 오래 쓰는 사주입니다. 무리하게 혼자 감당하기보다, 믿을 만한 사람과 일의 몫을 나누는 편이 좋습니다.";
  if (/강|왕/.test(strength)) return "자기 중심을 지키고 밀고 나가는 힘이 단단한 사주입니다. 다만 내 방식만 고집하면 마찰이 생길 수 있어, 다른 의견을 받아들이는 여유가 강점을 더 오래 지켜줍니다.";
  if (/중화/.test(strength)) return "밀고 나갈 때와 한발 물러설 때를 조율할 바탕이 있습니다. 여러 역할을 한꺼번에 떠안기보다 지금 중요한 일에 힘을 모으는 것이 좋습니다.";
  return "일간의 강약이 확인되지 않아 버티는 힘의 크기는 단정하지 않습니다. 확인된 글자의 기질부터 차근차근 살펴보세요.";
}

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

function potentialPercent(n: number) {
  return n >= 92 ? 3 : n >= 87 ? 5 : n >= 82 ? 8 : n >= 77 ? 12 : n >= 70 ? 18 : n >= 63 ? 25 : n >= 55 ? 35 : 45;
}

export function buildSajuGrade(args: {
  analysis: SajuAnalysisResponse;
  view: ResultView;
  teaser?: SajuTeaser | null;
  name?: string | null;
  gender?: "male" | "female";
  birthDate?: string | null;
}): SajuGrade {
  const raw = obj(args.analysis);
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
  const availableOhaeng = Array.isArray(args.view?.ohaeng) ? args.view.ohaeng : [];
  const ohaeng = ELEMENT_ORDER.map(key => ({ key, ko: ELEMENT_META[key].ko, hanja: ELEMENT_META[key].hanja,
    count: count(availableOhaeng.find(o => o.key === key)?.count) }));
  const knownOhaeng = ohaeng.filter(o => availableOhaeng.some(a => a.key === o.key && typeof a.count === "number" && Number.isFinite(a.count)));
  const missing = knownOhaeng.filter(o => o.count === 0);
  const gk = obj(raw.gyeokguk);
  // 합충의 설명문을 검색하지 않는다. 관계 양끝과 식별 가능한 type 이 있는 행만 센다.
  const relations = rows(raw.hapchung).filter(r => text(r.source) && text(r.target) && r.formed !== false);
  const hapCount = relations.filter(r => /^(천간합|지지합|육합|삼합|방합|반합|반방합|합)(\(|$)/.test(text(r.type))).length;
  const chungCount = relations.filter(r => /^(천간충|지지충|충)(\(|$)/.test(text(r.type))).length;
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
  const potential = [
    { key: "insight", label: "통찰력", score: 46 + sp.inseong * 15 + hwagae * 4 },
    { key: "drive", label: "추진력", score: 46 + sp.bigyeop * 13 + sp.siksang * 6 },
    { key: "wealth", label: "재물감각", score: 46 + sp.jaeseong * 16 + sp.siksang * 4 },
    { key: "responsibility", label: "책임감", score: 46 + sp.gwanseong * 13 + sp.inseong * 5 },
    { key: "expression", label: "표현력", score: 44 + sp.siksang * 15 + dohwa * 5 + hongyeom * 3 },
    { key: "relationship", label: "관계운", score: 44 + (args.gender === "male" ? sp.jaeseong : sp.gwanseong) * 12 + sp.inseong * 3 + cheoneul * 5 },
  ].map(p => { const score = clamp(p.score, 30, 99); return { ...p, score, percent: potentialPercent(score) }; });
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
  const bubbles = [{ who: "등급 판정관", text: `네 사주, ${gradeLabel}이다.` }];
  if (hanja && sp[dominant.key] > 0) bubbles.push({ who: "등급 판정관", text: `일간 ${hanja}${element}에 ${dominant.label} ${sp[dominant.key]}개까지 — 네가 가진 결을 먼저 봐라.` });
  if (harmful) bubbles.push({ who: "등급 판정관", text: `다만 ${harmful.name} ${harmful.count}개가 등급을 깎고 있지.` });
  if (bubbles.length < 2) bubbles.push({ who: "등급 판정관", text: "등급은 출발점이다. 네 길을 정하는 건 지금부터야." });
  const knownLetters = (args.view?.pillars ?? []).flatMap(p => [p.gan, p.ji]).filter(g => text(g.char) && g.char !== "?");
  const knownCharacterCount = knownLetters.length;
  const extent = knownCharacterCount === 8 ? "여덟 글자" : `확인된 ${knownCharacterCount}글자`;
  const keyline = `${extent}의 짜임으로 본 사주 등급, 상위 ${definition.rankPercent}% 구간입니다.`;
  const dayPillar = day && hanja && text(day.ji.char) && day.ji.char !== "?"
    ? `${text(day.gan.read)}${text(day.ji.read)}(${hanja}${day.ji.char}) 일주` : "";
  const freeReadings: NonNullable<SajuGrade["freeReadings"]> = [];
  if (hanja && elementKey && knownCharacterCount > 0) {
    const countElements = (keys: ElementKey[]) => knownLetters.filter(g => keys.includes(g.element)).length;
    const lead = (n: number, subject: string) => `${extent} 중 ${n}글자가 ${subject}에 큰 영향을 끼칩니다.`;
    const support = SUPPORT[elementKey];
    const wealth = WEALTH[elementKey];
    const wealthMeta = ELEMENT_META[wealth];
    const wealthCount = countElements([wealth]);
    freeReadings.push({
      key: "nature", hanja: "性 氣 質", title: "타고난 기질", focusElements: [elementKey],
      lead: lead(countElements([elementKey]), "타고난 기질"),
      paragraphs: [
        `당신을 나타내는 일간은 ${text(day?.gan.read)}${ELEMENT_META[elementKey].ko}(${hanja}${element})입니다. ${ILGAN_READING[hanja]}`,
        `일간의 강약은 ${strength || "미확인"}입니다. ${strengthReading(strength)}`,
      ], mask: "이 기질이 가장 크게 빛나는 자리는 ███입니다.",
    }, {
      key: "self", hanja: "自 我", title: "자아와 기질", focusElements: [elementKey, support],
      lead: lead(countElements([elementKey, support]), "자기 중심을 지키는 힘"),
      paragraphs: [
        `나와 같은 ${ELEMENT_META[elementKey].ko}(${element}) 기운과 나를 돕는 ${ELEMENT_META[support].ko}(${ELEMENT_META[support].hanja}) 기운을 함께 살폈습니다. ${extent}에서 이 두 기운은 ${countElements([elementKey, support])}글자입니다.`,
        active.length ? `십성에서는 ${dominant.label} ${sp[dominant.key]}개가 가장 두드러집니다. ${dominant.reading}` : "십성 분포가 확인되지 않아 성향의 우선순위를 정하지 않습니다. 지금은 일간과 오행에서 드러난 기질까지 살펴보세요.",
      ], mask: "이 성향이 관계에서 반복되는 순간은 ███입니다.",
    }, {
      key: "wealth", hanja: "財 物", title: "재물 감각", focusElements: [wealth],
      lead: wealthCount ? lead(wealthCount, "재물을 다루는 감각") : `${extent}에서 재물에 해당하는 ${wealthMeta.ko}(${wealthMeta.hanja}) 기운은 보이지 않습니다.`,
      paragraphs: [
        `${hanja}${element} 일간에게 재물에 해당하는 오행은 ${wealthMeta.ko}(${wealthMeta.hanja})입니다. ${wealthCount ? `원국에 ${wealthCount}글자가 있어, 이 기운이 어느 자리에 놓였는지를 함께 살펴야 합니다.` : "이 기운이 없다고 재물이 없다는 뜻은 아닙니다. 성과를 만드는 습관과 앞으로 들어오는 흐름을 함께 봐야 합니다."}`,
        typeof summary.jaeseong !== "number" || !Number.isFinite(summary.jaeseong) || summary.jaeseong < 0
          ? "재성의 개수가 확인되지 않아 재물 성향의 강약은 단정하지 않습니다. 돈이 열리는 시기는 대운과 세운을 겹쳐 읽습니다."
          : sp.jaeseong > 0 ? `십성에서 재성이 ${sp.jaeseong}개 확인됩니다. 성과를 현실의 보상으로 연결하려는 기질이 있습니다. 들어오는 돈뿐 아니라 지출과 책임의 범위도 함께 정하는 것이 좋습니다.` : `십성에서 재성은 ${sp.jaeseong}개입니다. ${sp.siksang > 0 ? `식상 ${sp.siksang}개의 표현과 생산 능력을 실제 수익으로 잇는 과정이 중요합니다.` : sp.bigyeop > 0 ? `비겁 ${sp.bigyeop}개의 자기 주도성을 살리되, 거래에서는 내 몫과 상대의 몫을 분명히 하는 것이 좋습니다.` : "수입과 지출을 기록하고, 성과를 보상으로 연결하는 구조부터 점검해 보세요."} 돈이 열리는 시기는 대운과 세운을 겹쳐 읽습니다.`,
      ], mask: "재물이 열리는 시기와 지켜야 할 해는 ███입니다.",
    });
  }
  const sinsal = [...new Set([...presentLucky.map(([name]) => name), ...formed.map(s => s.name)])];
  const strongestElement = knownOhaeng.reduce<(typeof ohaeng)[number] | null>((a, b) => !a || b.count > a.count ? b : a, null);
  const secrets = [
    hanja ? `일간 ${hanja}${element}의 의미` : "일간에 담긴 나의 기질",
    strongestElement && strongestElement.count > 0 ? `${strongestElement.ko}(${strongestElement.hanja}) 오행 ${strongestElement.count}글자의 작용` : "오행의 균형과 보완할 자리",
    sinsal.length ? `${sinsal.length}종 신살의 발현` : "원국에서 확인된 신살 없음 · 대운과 만나는 자리",
    active.length ? `최다 십성 ${dominant.label} ${sp[dominant.key]}개의 흐름` : "십성이 드러나는 관계와 역할",
  ];
  const daeunYears = [...new Set(rows(obj(raw.daeun).all_daeun).map(r => r.year_start)
    .filter((n): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1800 && n <= 2300))].sort((a, b) => a - b).slice(0, 5);
  return {
    tier, gradeLabel, animal: definition.animal, hanja: definition.hanja, rankPercent: definition.rankPercent,
    headline: definition.headline, verdict: definition.verdict, keyline, score, archetype,
    tagline: `${archetype ? `${archetype} — ` : ""}${gradeLabel} ${definition.animal}, 상위 ${definition.rankPercent}%`,
    ilgan: { hanja, ko: hanja ? text(day?.gan?.read) : "", element: hanja ? element : "", strength }, ohaeng, potential,
    reasons: reasons.slice(0, 4), sinsal,
    dayPillar, knownCharacterCount, freeReadings, secrets, daeunYears,
    bubbles: bubbles.slice(0, 3),
    lockedToc: [
      { title: "이 등급이 돈으로 터지는 시기", teaser: "가장 크게 오르는 대운과 세운", mask: "네 재물이 열리는 해는 ███년입니다" },
      { title: "이 등급이 직업에서 빛나는 자리", teaser: "맞는 일과 피해야 할 일", mask: "가장 빛나는 자리는 ███ 분야입니다" },
      { title: "연애에서 이 등급이 작동하는 방식", teaser: "끌리는 상대와 조심할 인연", mask: "너를 흔드는 인연은 ███입니다" },
      { title: "등급을 깎아먹는 흉살 피하는 법", teaser: "내 사주에 붙은 살 대처", mask: "이 살은 ███할 때 풀립니다" },
      { title: "등급을 한 칸 올리는 10년 로드맵", teaser: "채워야 할 오행과 실천", mask: "지금 채워야 할 기운은 ███입니다" },
    ],
    ladder: SAJU_GRADE_LADDER.map(t => ({ ...t, mine: tier === t.tier })),
  };
}
