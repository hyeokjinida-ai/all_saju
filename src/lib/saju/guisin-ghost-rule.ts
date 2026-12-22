// =====================================================
// 귀신사주 — 손님 사주에 붙은 귀신 하나 고르기 (W24, 2026-12-22)
// =====================================================
// 뼈대는 원조처럼 「넘치는 기운 + 신살」로 고른다. 규칙은 명운록이 새로 정했다(원조·천기문 규칙은 못 봤다).
// · 입력은 사주 여덟 글자(시를 모르면 여섯 글자)뿐이다 — API 의 해설 값에 기대지 않아서,
//   같은 생일이면 언제 어디서 불러도 같은 귀신이 나온다(순수 함수).
// · 글자마다 다섯 기운과, 태어난 날 천간에 견준 열 가지 기운(십성)을 센다(지지는 본기 하나만).
// · 귀신 열둘마다 「넘침 점수」를 매기고 가장 큰 귀신을 고른다. 같은 점수면 GHOST_ORDER 앞의 것.
// · 규칙 표와 500명 분포: docs/guisin-ghost-rule.md (scripts/guisin-ghost-dist.ts 가 만든다)

export type GhostId =
  | "galgwi" | "janggungwi" | "yagwanggwi" | "agwi" | "yeogwi" | "dokgakgwi"
  | "yeokgwi" | "mulgwisin" | "sangsagwi" | "mujugohon" | "saengnyeong" | "dalgyalgwisin";

/** 같은 점수일 때 앞의 것을 고른다 */
export const GHOST_ORDER: GhostId[] = [
  "galgwi", "janggungwi", "yagwanggwi", "agwi", "yeogwi", "dokgakgwi",
  "yeokgwi", "mulgwisin", "sangsagwi", "mujugohon", "saengnyeong", "dalgyalgwisin",
];

type El = "wood" | "fire" | "earth" | "metal" | "water";
const EL_ORDER: El[] = ["wood", "fire", "earth", "metal", "water"];
export type Sip = "bigyeon" | "geopjae" | "siksin" | "sanggwan" | "pyeonjae" | "jeongjae" | "pyeongwan" | "jeonggwan" | "pyeonin" | "jeongin";
export type SipGroup = "bigyeop" | "siksang" | "jaeseong" | "gwanseong" | "inseong";

const GAN = "갑을병정무기경신임계";
const GAN_HANJA = "甲乙丙丁戊己庚辛壬癸";
const JI = "자축인묘진사오미신유술해";
const JI_HANJA = "子丑寅卯辰巳午未申酉戌亥";
const GAN_EL: El[] = ["wood", "wood", "fire", "fire", "earth", "earth", "metal", "metal", "water", "water"];
/** 지지 본기 — 천간 번호로(자=계, 축=기, 인=갑, 묘=을, 진=무, 사=병, 오=정, 미=기, 신=경, 유=신, 술=무, 해=임) */
const JI_MAIN_GAN = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];

export type PillarChars = { gan: string; ji: string };
export type GhostPillars = { year: PillarChars; month: PillarChars; day: PillarChars; hour?: PillarChars | null };
type Pos = "year" | "month" | "day" | "hour";

const ganIndex = (c: string) => {
  const ch = (c ?? "").trim().charAt(0);
  const i = GAN.indexOf(ch);
  return i >= 0 ? i : GAN_HANJA.indexOf(ch);
};
const jiIndex = (c: string) => {
  const ch = (c ?? "").trim().charAt(0);
  const i = JI.indexOf(ch);
  return i >= 0 ? i : JI_HANJA.indexOf(ch);
};

/** 태어난 날 천간(dm)에 견준 십성 — 천간 번호 두 개로 */
function sipOf(dm: number, other: number): Sip {
  const de = EL_ORDER.indexOf(GAN_EL[dm]);
  const oe = EL_ORDER.indexOf(GAN_EL[other]);
  const same = dm % 2 === other % 2;
  const d = (oe - de + 5) % 5; // 0 같은 기운 · 1 내가 낳음 · 2 내가 누름 · 3 나를 누름 · 4 나를 낳음
  if (d === 0) return same ? "bigyeon" : "geopjae";
  if (d === 1) return same ? "siksin" : "sanggwan";
  if (d === 2) return same ? "pyeonjae" : "jeongjae";
  if (d === 3) return same ? "pyeongwan" : "jeonggwan";
  return same ? "pyeonin" : "jeongin";
}
const GROUP_OF: Record<Sip, SipGroup> = {
  bigyeon: "bigyeop", geopjae: "bigyeop", siksin: "siksang", sanggwan: "siksang", pyeonjae: "jaeseong", jeongjae: "jaeseong",
  pyeongwan: "gwanseong", jeonggwan: "gwanseong", pyeonin: "inseong", jeongin: "inseong",
};

// 신살 — 해 띠(년지)와 태어난 날 지지(일지) 두 군데를 기준으로 본다(삼합 머리).
// 인오술 · 사유축 · 신자진 · 해묘미 → 도화(묘·오·유·자) · 역마(신·해·인·사) · 화개(술·축·진·미)
const TRIAD = (ji: number) => [2, 5, 8, 11].map((h) => [h, (h + 4) % 12, (h + 8) % 12]).findIndex((t) => t.includes(ji));
const DOHWA = [3, 6, 9, 0];
const YEOKMA = [8, 11, 2, 5];
const HWAGAE = [10, 1, 4, 7];
/** 양인 — 양 천간 날만(갑→묘, 병·무→오, 경→유, 임→자) */
const YANGIN: Record<number, number> = { 0: 3, 2: 6, 4: 6, 6: 9, 8: 0 };
/** 괴강 날 — 경진·경술·임진·임술·무술 */
const GOEGANG = new Set(["6-4", "6-10", "8-4", "8-10", "4-10"]);

export type GhostFeatures = {
  /** 몇 글자로 봤나(8 또는 6) */
  chars: number;
  el: Record<El, number>;
  /** 태어난 날 천간을 뺀 글자들의 십성 */
  sip: Record<Sip, number>;
  group: Record<SipGroup, number>;
  missing: El[];
  dohwa: boolean;
  yeokma: boolean;
  hwagae: boolean;
  yangin: boolean;
  goegang: boolean;
  /** 나를 돕는 글자(같은 기운 + 나를 낳는 기운) 수 — 태어난 날 천간 빼고 */
  support: number;
  /** 십성이 처음 나오는 기둥(해→달→날→시) */
  firstPos: Partial<Record<SipGroup, Pos>>;
  elFirstPos: Partial<Record<El, Pos>>;
  /** 어릴 때 기운(해 천간 십성) · 곁 기운(날 지지, 시를 알면 시 천간) — 천기문식 B판 문장용 */
  youngSip: Sip;
  nearSip: Sip;
};

export function ghostFeatures(p: GhostPillars): GhostFeatures | null {
  const order: [Pos, PillarChars | null | undefined][] = [["year", p.year], ["month", p.month], ["day", p.day], ["hour", p.hour]];
  const dm = ganIndex(p.day?.gan);
  if (dm < 0) return null;
  const el: Record<El, number> = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  const sip = { bigyeon: 0, geopjae: 0, siksin: 0, sanggwan: 0, pyeonjae: 0, jeongjae: 0, pyeongwan: 0, jeonggwan: 0, pyeonin: 0, jeongin: 0 } as Record<Sip, number>;
  const group: Record<SipGroup, number> = { bigyeop: 0, siksang: 0, jaeseong: 0, gwanseong: 0, inseong: 0 };
  const firstPos: GhostFeatures["firstPos"] = {};
  const elFirstPos: GhostFeatures["elFirstPos"] = {};
  const jis: number[] = [];
  let chars = 0;
  for (const [pos, pillar] of order) {
    if (!pillar) continue;
    const g = ganIndex(pillar.gan);
    const j = jiIndex(pillar.ji);
    if (g < 0 || j < 0) {
      if (pos === "hour") continue;
      return null;
    }
    jis.push(j);
    for (const gi of [g, JI_MAIN_GAN[j]]) {
      chars++;
      const e = GAN_EL[gi];
      el[e]++;
      elFirstPos[e] ??= pos;
    }
    const targets = pos === "day" ? [JI_MAIN_GAN[j]] : [g, JI_MAIN_GAN[j]];
    for (const gi of targets) {
      const s = sipOf(dm, gi);
      sip[s]++;
      group[GROUP_OF[s]]++;
      firstPos[GROUP_OF[s]] ??= pos;
    }
  }
  const yearJi = jiIndex(p.year.ji);
  const dayJi = jiIndex(p.day.ji);
  const hit = (table: number[]) => [yearJi, dayJi].some((base, k) => {
    const t = TRIAD(base);
    if (t < 0) return false;
    const target = table[t];
    // 기준 자리 말고 다른 지지에 있으면 걸린다
    return jis.some((j, idx) => j === target && !(k === 0 ? idx === 0 : idx === 2));
  });
  const dayGan = dm;
  const hasHour = !!p.hour && ganIndex(p.hour.gan) >= 0 && jiIndex(p.hour.ji) >= 0;
  return {
    chars,
    el,
    sip,
    group,
    missing: EL_ORDER.filter((e) => el[e] === 0),
    dohwa: hit(DOHWA),
    yeokma: hit(YEOKMA),
    hwagae: hit(HWAGAE),
    yangin: YANGIN[dayGan] != null && jis.includes(YANGIN[dayGan]),
    goegang: GOEGANG.has(`${dayGan}-${dayJi}`),
    support: group.bigyeop + group.inseong,
    firstPos,
    elFirstPos,
    youngSip: sipOf(dm, ganIndex(p.year.gan)),
    nearSip: hasHour ? sipOf(dm, ganIndex(p.hour!.gan)) : sipOf(dm, JI_MAIN_GAN[dayJi]),
  };
}

/**
 * 넘침 점수 — 귀신마다 「얼마나 넘치나」를 센 값(raw) + 귀신별 보정(GHOST_OFFSET).
 * · 기운·십성 쪽 귀신은 그 갈래 글자 수에서 여덟 글자 기준 기대값을 뺀다(시를 모르면 6/8 로 줄여 본다).
 * · 신살·빈 기운 쪽 귀신은 그 신살이 있을 때만 후보가 된다(없으면 후보에서 빠짐).
 * · 보정값은 가짜 생일 2만 명(씨앗 7, 시 모름 30%)에서 열두 귀신이 고르게 나오도록 맞춘 값이다
 *   (scripts/guisin-ghost-dist.ts --tune). 검사는 다른 씨앗 500명으로 한다.
 */
export const GHOST_WEIGHTS = {
  groupBase: 1.4,
  elBase: 1.6,
  sub: 0.5,
} as const;

export const GHOST_OFFSET: Record<GhostId, number> = {
  galgwi: -0.80, janggungwi: -0.81, yagwanggwi: -0.91, agwi: -0.80, yeogwi: 0.05, dokgakgwi: -0.41,
  yeokgwi: 0.29, mulgwisin: 0.29, sangsagwi: 0.69, mujugohon: 0.34, saengnyeong: 0.27, dalgyalgwisin: 1.79,
};

export type GhostScore = { id: GhostId; score: number };

/** 귀신별 넘침 값(보정 전). 후보가 아니면 null. */
export function ghostRaw(f: GhostFeatures, gender?: "male" | "female" | null): Record<GhostId, number | null> {
  const W = GHOST_WEIGHTS;
  const k = f.chars / 8;
  const gb = W.groupBase * k;
  const eb = W.elBase * k;
  const spouseStar = gender === "female" ? f.group.gwanseong : f.group.jaeseong;
  const gwan = f.sip.jeonggwan + f.sip.pyeongwan;
  return {
    galgwi: f.group.jaeseong - gb + W.sub * f.sip.pyeonjae,
    janggungwi: f.group.gwanseong - gb + W.sub * f.sip.pyeongwan + (f.goegang ? 0.5 : 0),
    yagwanggwi: f.group.inseong - gb + W.sub * f.sip.pyeonin,
    agwi: f.group.siksang - gb + W.sub * f.sip.siksin,
    // 할 말 하는 기운(상관)이 윗사람 기운(관)과 부딪치거나, 칼 같은 양인이 서 있을 때
    yeogwi: (f.sip.sanggwan && gwan) || f.yangin ? f.sip.sanggwan * 0.5 + Math.min(gwan, 2) * 0.3 + (f.yangin ? 0.5 : 0) : null,
    dokgakgwi: f.group.bigyeop - gb + W.sub * f.sip.geopjae,
    yeokgwi: f.el.fire - eb,
    mulgwisin: f.el.water - eb,
    // 도화가 서 있을 때만 — 짝 별(여자는 관, 남자는 재)이 있으면 더
    sangsagwi: f.dohwa ? 0.5 * Math.min(spouseStar, 2) : null,
    // 역마·화개(떠돌고 홀로 도는 신살)가 있을 때만
    mujugohon: f.yeokma || f.hwagae ? (f.yeokma ? 0.5 : 0) + (f.hwagae ? 0.5 : 0) + 0.25 * f.missing.length : null,
    // 나를 돕는 글자가 적을수록(기운이 여릴수록)
    saengnyeong: 2.5 * k - f.support,
    // 빈 기운이 둘 넘을 때만
    dalgyalgwisin: f.missing.length >= 2 ? f.missing.length - 2 : null,
  };
}

export function ghostScores(f: GhostFeatures, gender?: "male" | "female" | null): GhostScore[] {
  const raw = ghostRaw(f, gender);
  return GHOST_ORDER.filter((id) => raw[id] != null).map((id) => ({ id, score: Math.round(((raw[id] as number) + GHOST_OFFSET[id]) * 1000) / 1000 }));
}

export type GhostPick = { id: GhostId; score: number; runnerUp: GhostId; features: GhostFeatures };

export function pickGhostFromPillars(p: GhostPillars, gender?: "male" | "female" | null): GhostPick | null {
  const f = ghostFeatures(p);
  if (!f) return null;
  const scores = ghostScores(f, gender);
  const sorted = scores.slice().sort((a, b) => b.score - a.score || GHOST_ORDER.indexOf(a.id) - GHOST_ORDER.indexOf(b.id));
  return { id: sorted[0].id, score: sorted[0].score, runnerUp: sorted[1].id, features: f };
}

/** API 응답의 ganji({year:{gan,ji},…}) → 기둥 */
export function pillarsFromAnalysisGanji(ganji: unknown): GhostPillars | null {
  if (!ganji || typeof ganji !== "object") return null;
  const g = ganji as Record<string, { gan?: unknown; ji?: unknown } | undefined>;
  const pc = (x: { gan?: unknown; ji?: unknown } | undefined): PillarChars | null =>
    x && typeof x.gan === "string" && typeof x.ji === "string" ? { gan: x.gan, ji: x.ji } : null;
  const year = pc(g.year);
  const month = pc(g.month);
  const day = pc(g.day);
  if (!year || !month || !day) return null;
  return { year, month, day, hour: pc(g.hour) };
}

/** 십성 쉬운 말 — 천기문 v280 실측 낱말 대응(상관=말재주 …). B판 「{어릴 때 기운}이 {곁 기운}과 만나는 길목」에 쓴다. */
export const SIP_PLAIN: Record<Sip, string> = {
  sanggwan: "말재주", siksin: "손재주", pyeonjae: "큰돈", jeongjae: "모으는 돈", pyeongwan: "배짱",
  jeonggwan: "반듯한", jeongin: "배움", pyeonin: "남다른 눈", geopjae: "홀로서기", bigyeon: "어깨동무",
};
