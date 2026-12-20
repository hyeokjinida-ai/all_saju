import { ELEMENT_META, ELEMENT_ORDER, ILGAN_TITLE, type ResultView } from "./result-view";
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
    { key: "bigyeop", label: "비겁", type: "자기 길을 가는 독립형" },
    { key: "siksang", label: "식상", type: "재주를 펼치는 표현형" },
    { key: "jaeseong", label: "재성", type: "부를 쌓는 재물형" },
    { key: "gwanseong", label: "관성", type: "책임을 지는 책임형" },
    { key: "inseong", label: "인성", type: "지혜를 품은 탐구형" },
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
  if (hanja && strength) reasons.push(`일간 ${hanja}${element} · ${strength} — 만세력에서 확인한 일간의 강약을 반영했어요.`);
  const active = traits.filter(t => sp[t.key] > 0);
  if (active.length) reasons.push(`${active.map(t => `${t.label} ${sp[t.key]}개`).join(" · ")} — 확인된 십성의 분포와 균형을 반영했어요.`);
  const lucky = [["천을귀인", cheoneul], ["금여성", geumyeo], ["화개살", hwagae], ["도화살", dohwa], ["홍염살", hongyeom]] as const;
  const presentLucky = lucky.filter(([, n]) => n > 0);
  if (presentLucky.length) reasons.push(`${presentLucky.map(([name, n]) => `${name} ${n}개`).join(" · ")} — 실제 원국에서 확인된 길신을 반영했어요.`);
  if (missing.length) reasons.push(`${missing.map(o => o.hanja).join("·")} 없음 — 확인된 글자에서 부족한 오행을 보완점으로 봤어요.`);
  const harmful = formed.find(s => HARMFUL.has(s.name));
  if (harmful && reasons.length < 4) reasons.push(`${harmful.name} ${harmful.count}개 — 성립이 확인된 신살을 점수에 반영했어요.`);
  if (reasons.length < 2 && hanja) reasons.push(`일간 ${hanja}${element} — ${ILGAN_TITLE[hanja]}의 기질을 바탕으로 유형을 정했어요.`);
  if (reasons.length < 2 && knownOhaeng.length) reasons.push(`확인된 오행 ${knownOhaeng.reduce((n, o) => n + o.count, 0)}글자의 분포를 기준으로 계산했어요.`);
  if (reasons.length < 2) reasons.push("등급은 확인된 항목만 기본 점수에 더하거나 빼서 계산해요.");
  if (reasons.length < 2) reasons.push("응답에 없는 항목은 추가 가점이나 신살 판정의 근거로 쓰지 않아요.");
  const bubbles = [{ who: "박수무당", text: `네 사주, ${gradeLabel}이다.` }];
  if (hanja && sp[dominant.key] > 0) bubbles.push({ who: "박수무당", text: `일간 ${hanja}${element}에 ${dominant.label} ${sp[dominant.key]}개까지 — 네가 가진 결을 먼저 봐라.` });
  if (harmful) bubbles.push({ who: "박수무당", text: `다만 ${harmful.name} ${harmful.count}개가 등급을 깎고 있지.` });
  if (bubbles.length < 2) bubbles.push({ who: "박수무당", text: "등급은 출발점이다. 네 길을 정하는 건 지금부터야." });
  const keyline = `같은 날 태어나도 이 여덟 글자는 상위 ${definition.rankPercent}% 구간에 들어요.`;
  return {
    tier, gradeLabel, animal: definition.animal, hanja: definition.hanja, rankPercent: definition.rankPercent,
    headline: definition.headline, verdict: definition.verdict, keyline, score, archetype,
    tagline: `${archetype ? `${archetype} — ` : ""}${gradeLabel} ${definition.animal}, 상위 ${definition.rankPercent}%`,
    ilgan: { hanja, ko: hanja ? text(day?.gan?.read) : "", element: hanja ? element : "", strength }, ohaeng, potential,
    reasons: reasons.slice(0, 4), sinsal: [...new Set([...presentLucky.map(([name]) => name), ...formed.map(s => s.name)])],
    bubbles: bubbles.slice(0, 3),
    lockedToc: [
      { title: "이 등급이 돈으로 터지는 시기", teaser: "가장 크게 오르는 대운과 세운", mask: "네 재물이 열리는 해는 ███년입니다" },
      { title: "이 등급이 직업에서 빛나는 자리", teaser: "맞는 일과 피해야 할 일", mask: "가장 빛나는 자리는 ███ 분야입니다" },
      { title: "연애에서 이 등급이 작동하는 방식", teaser: "끌리는 상대와 조심할 인연", mask: "너를 흔드는 인연은 ███입니다" },
      { title: "등급을 깎아먹는 흉살 피하는 법", teaser: "내 사주에 붙은 살 대처", mask: "이 살은 ███할 때 풀립니다" },
      { title: "등급을 한 칸 올리는 10년 로드맵", teaser: "채워야 할 오행과 실천", mask: "지금 채워야 할 기운은 ███입니다" },
    ],
    ladder: TIERS.map((t, i) => ({ tier: i + 1, animal: t.animal, hanja: t.hanja, rankPercent: t.rankPercent, mine: tier === i + 1 })),
  };
}
