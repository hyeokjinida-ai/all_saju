// =====================================================
// 귀신사주(鬼神四柱) — 명운록 고유 창작 캐릭터 「봉화 안도순 할머니」의 무료 풀이 조립
// =====================================================
// · 토속사주(/guija, 故 김귀자 할머니)의 **구조**(랜딩 → 폼 → 무료 「魂 니 넋에 박힌 결」 → 잠금 5갈래
//   → 10편 52장 목차 → 가격 앵커 → 후기 → 39,900원 결제)만 따라가고,
//   W55(12/23 형님 「원조순서대로」): 무료 화면 = 할매 얼굴·이름 → 장부 종이(추켜세움 → 「근데 …제?」) → 니 탓 아이다
//   → 귀신 그림·이름 가림 → 막고 선 자리 셋(돈·사람·때 + 붙은 날) → 차례·값. 다섯 갈래 잠금 카드는 뺐다.
//   인물·지역·생몰년·문구·말투는 전부 명운록이 새로 만든 가상 캐릭터의 것이다.
// · 실존 인물(김귀자·김귀순 등)의 이름·사진·문구를 쓰지 않는다. 「안도순」은 가상 인물이다.
// · 무료 풀이는 만세력 실측값(일간 오행·십성·신강약)과 입력(생일)에서
//   결정론적으로 조립한다 — 같은 입력이면 같은 글이 나온다(등급 계산과 같은 원칙).
// · 무료 잠금 목차와 유료 결과지는 같은 편 제목·장수와 페이지 분할 함수를 공유한다.

import type { SajuAnalysisResponse } from "./saju-api";
import type { ResultView, ElementKey } from "./result-view";
import { pickGhostFromPillars, pillarsFromAnalysisGanji, SIP_PLAIN, type GhostPick } from "./guisin-ghost-rule";
import { GUISIN_GHOSTS, type GuisinGhost, type GuisinGhostPublic } from "./guisin-ghosts";
import { guisinStarYear, type GuisinYearAt } from "./guisin-year";

/** 명운록 고유 가상 캐릭터 — 광고·신년사주로 확장할 때도 이 값 하나만 바꾸면 된다. */
export const GUISIN_CHARACTER = {
  name: "안도순",
  hanja: "安道順",
  born: 1918,
  died: 2005,
  region: "경상북도 봉화",
  regionShort: "봉화",
  epithet: "봉화 귀신 할매",
  seal: "鬼神",
  productName: "귀신사주",
  price: 39900,
  // 대면 사주 1회 앵커 — 토속사주가 쓰는 50만 원 앵커와 같은 값대, 문장은 새로 쓴다.
  anchorPrice: 500000,
  totalChapters: 10,
  totalPages: 52,
  /** 운영 전 반드시 교체: 화면의 후기·열람 수는 샘플이다(SAMPLE_SOCIAL_PROOF 와 같은 방침). */
  sampleProof: true,
} as const;

export type GuisinChapter = { no: number; title: string; pages: number; desc?: string };

export type GuisinReading = {
  name: string | null;
  metaLine: string;
  zodiac: string;
  calendarLabel: string;
  genderLabel: string;
  elementKey: ElementKey;
  elementKo: string;
  elementHanja: string;
  spiritTitle: string;
  /** W55 — 화면에 안 나간다(「물 같은 사람」 비유는 뺐다). 유료 생성·옛 화면 호환용으로만 남긴다. */
  lead: string;
  /** W55 무료 2번 장부 종이 — 손님 사주에서 나온 추켜세우는 생활 모습 세 줄(제일 센 기운 · 타고난 바탕 · 기운 세기) */
  paragraphs: string[];
  closing: string;
  dayPillar: string;
  strengthLabel: string;
  chapters: GuisinChapter[];
  totalPages: number;
  /** 손님한테 붙은 귀신(W24) — 무료 화면에 내려보내는 값만. 이름·버릇은 유료에서 GUISIN_GHOSTS 로 찾는다. */
  ghost: GuisinGhostPublic | null;
};

/** 사주 여덟 글자로 귀신 하나 — 같은 생일이면 늘 같은 귀신(guisin-ghost-rule.ts). 명식이 없으면 null. */
export function guisinGhostOf(analysis: SajuAnalysisResponse, gender?: "male" | "female" | null): { ghost: GuisinGhost; pick: GhostPick } | null {
  const pillars = pillarsFromAnalysisGanji(obj(analysis as unknown).ganji);
  const pick = pillars ? pickGhostFromPillars(pillars, gender) : null;
  return pick ? { ghost: GUISIN_GHOSTS[pick.id], pick } : null;
}

export function guisinGhostPublic(analysis: SajuAnalysisResponse, gender?: "male" | "female" | null, at?: GuisinYearAt): GuisinGhostPublic | null {
  const found = guisinGhostOf(analysis, gender);
  if (!found) return null;
  const { ghost, pick } = found;
  return ghostPublicOf(ghost, {
    young: SIP_PLAIN[pick.features.youngSip],
    near: SIP_PLAIN[pick.features.nearSip],
    hasYear: guisinStarYear(analysis, at) != null,
  });
}

/** 귀신 사전 값 → 무료 응답에 싣는 값. 이름·한자·버릇·정체·가린 답(ans)·해 숫자는 여기서 걸러진다(W55: 미리 보기 화면도 이 함수로 갈아 끼운다). */
export function ghostPublicOf(ghost: GuisinGhost, extra: { young: string; near: string; hasYear: boolean }): GuisinGhostPublic {
  const { money, people, time } = ghost.seats;
  return {
    id: ghost.id,
    image: ghost.image,
    line: ghost.line,
    since: ghost.free,
    particle: ghost.particle,
    nameLength: ghost.name.length,
    young: extra.young,
    near: extra.near,
    sting: ghost.sting,
    seats: {
      money: { pre: money.pre, len: money.ans.length, post: money.post },
      people: { pre: people.pre, len: people.ans.length, post: people.post },
      time: extra.hasYear ? time : null,
    },
    frame: ghost.frame,
  };
}

type Row = Record<string, unknown>;
const obj = (v: unknown): Row => (v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {});
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);

const ELEMENT_ORDER: ElementKey[] = ["wood", "fire", "earth", "metal", "water"];
const ELEMENT_KO: Record<ElementKey, string> = { wood: "목", fire: "화", earth: "토", metal: "금", water: "수" };
const ELEMENT_HANJA: Record<ElementKey, string> = { wood: "木", fire: "火", earth: "土", metal: "金", water: "水" };

/** 일간 오행별 첫 문장 — 「니는 ○○ 같은 사람이다」. W55: 무료 화면에서는 뺐다(비유). 유료 [할매 말 표]의 바탕과 같은 말로 lead 만 남긴다. */
const ELEMENT_LEAD: Record<ElementKey, string> = {
  wood: "흙을 뚫고 올라오는 봄나무 같은 사람",
  fire: "꺼지지 않는 등불 같은 사람",
  earth: "옆에서 난리가 나도 제자리 지키는 큰 산 같은 사람",
  metal: "잘 벼린 칼 같은 사람",
  water: "막혀도 다시 길을 내는 물 같은 사람",
};

type SipKey = "bigyeop" | "siksang" | "jaeseong" | "gwanseong" | "inseong";

// ── W55 무료 2번 「니 넋에 박힌 결」 — 추켜세우는 생활 모습 세 줄(손님 사주에서 고른다) ──
// 비유(「물 같은 사람」)와 「○·○ 기운이 비어 있다」는 뺐다. 첫째 줄 끝 「~아이가」 · 둘째 줄 「~제」 · 셋째 줄 「~데이/~카이」로 끝맺음을 돌린다.
/** 제일 센 기운(십성)별 — 남들 눈에 비친 니 모습 */
const SIP_PRAISE: Record<SipKey, string> = {
  bigyeop: "한번 하겠다 카믄 누가 말려도 기어이 해낸다 아이가.",
  siksang: "니가 말 한번 꺼내믄 다들 니 쪽을 쳐다본다 아이가.",
  jaeseong: "돈 되는 자리는 남보다 니 눈에 먼저 들어온다 아이가.",
  gwanseong: "일 터지믄 다들 니한테 먼저 전화한다 아이가.",
  inseong: "누가 말 안 해도 남 속을 훤히 읽는다 아이가.",
};
/** 타고난 바탕(일간 오행)별 — 비유 없이 하는 짓으로 */
const ELEMENT_PRAISE: Record<ElementKey, string> = {
  wood: "처음 해 보는 일도 몇 달이믄 손에 익히제.",
  fire: "니가 들어서믄 썰렁하던 자리도 금방 데워지제.",
  earth: "옆에서 난리가 나도 니는 꿈쩍 않고 자리를 지키제.",
  metal: "싫은 건 싫다고 그 자리서 말할 줄 알제.",
  water: "막히믄 딴 길도 잘 찾아내제.",
};
/** 기운 세기별 */
const STRENGTH_PRAISE: Record<"strong" | "neutral" | "weak", string> = {
  strong: "남들 다 지쳐 나가떨어져도 니는 끝까지 버틴데이.",
  neutral: "어디 데려다 놔도 제 앞가림은 한다 카이.",
  weak: "남 사정부터 헤아리니 니 곁엔 사람이 모인데이.",
};
/** 제일 센 기운이 없을 때(십성 값이 비었을 때) 첫째 줄 */
const SIP_PRAISE_NONE = "맡긴 일은 어떻게든 해내고 온다 아이가.";
/** 검사기(scripts/guisin-ghost-check.ts)가 말투·겹침을 보는 추켜세움 줄 전부 */
export const GUISIN_PRAISE_LINES: string[] = [...Object.values(SIP_PRAISE), SIP_PRAISE_NONE, ...Object.values(ELEMENT_PRAISE), ...Object.values(STRENGTH_PRAISE)];

const ZODIAC = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"] as const;

/** 생년월일 문자열(YYYY-MM-DD) → 띠. 양력·음력 구분 없이 해만 본다(무료 풀이 표시용). */
export function zodiacOf(birthDate?: string | null): string {
  const y = Number((birthDate ?? "").slice(0, 4));
  if (!Number.isFinite(y) || y < 1900 || y > 2100) return "";
  const idx = (((y - 4) % 12) + 12) % 12;
  return `${ZODIAC[idx]}띠`;
}

/** 10편 52장 — 목차 제목과 장수(합 52). 유료 풀이의 차례를 미리 공개한다. */
export const GUISIN_CHAPTERS: GuisinChapter[] = [
  { no: 1, title: "되는 일마다 막히는 까닭", pages: 6, desc: "한 번씩 잘 풀리다가도 꼭 걸려 넘어지는 자리가 있제. 그놈이 어디서 따라왔는지, 언제부터 니 앞을 막았는지 할매가 짚어 준다." },
  { no: 2, title: "그놈을 쫓지 않고 부리는 법", pages: 5, desc: "없애려 들수록 더 달라붙는 게 그놈이제. 어떻게 달래고 써먹어야 니 일에 힘이 되는지, 할매가 한 수 알려 준다." },
  { no: 3, title: "니 손에 쥘 돈, 얼마까지 불어나나", pages: 5, desc: "사람마다 돈을 담는 그릇이 따로 있제. 니 그릇이 큰지 작은지, 어디로 새는지, 언제 불어나는지 할매가 짚어 준다." },
  { no: 4, title: "나갈 때와 버틸 때, 니 자리는 어디인가", pages: 5, desc: "지금 당장 사표를 던질 때인지, 한 해 더 버텨야 하는지 — 니 명식에 대 보면 어느 쪽인지 금방 갈리니, 할매가 분명하게 말해 준다." },
  { no: 5, title: "인연이 들어오는 때, 누가 오래 남나", pages: 5, desc: "곁에 있는 사람이 니 사람인지, 아직 문밖에 선 사람이 따로 있는지 — 인연이 들어오는 때와 조심할 얼굴을 할매가 가려 준다." },
  { no: 6, title: "번쩍이는 것이 진짜일까, 헛것일까", pages: 5, desc: "눈앞에 번쩍이는 게 다 니 길은 아니더라. 잡았다가 빈손 되는 게 헛것이고, 할매가 짚어 주는 세 가지로 대 보면 진짜는 금방 드러난다." },
  { no: 7, title: "사람을 놓치는 니 버릇, 이번엔 끊어라", pages: 5, desc: "재고 또 재다가 사람이 먼저 지나가 버린 적 있제. 그 버릇이 어디서 왔는지, 다음에는 어떻게 붙잡아야 하는지 할매가 알려 준다." },
  { no: 8, title: "니를 일으켜 줄 세 사람", pages: 5, desc: "할매가 니 명식에 대 보고 귀인의 얼굴을 세 번 짚어 봤다. 어느 때 누가 어떤 모습으로 오는지 — 알아보는 법까지 적어 뒀다." },
  { no: 9, title: "몸이 먼저 울리는 해, 미리 대비하는 법", pages: 5, desc: "병 이름까지 단정할 순 없어도, 니가 어느 대에 목·허리·잠 중 어디서 먼저 무너지는지는 알 수 있다. 지금부터 바꿔야 할 습관 셋을 할매가 알려 준다." },
  { no: 10, title: "니 판이 크게 벌어지는 해", pages: 6, desc: "고생 끝에 숨통이 트이고 판이 벌어지는 때가 꼭 온다. 그해가 언제인지, 그 전에 뭘 해 둬야 하는지 할매가 콕 집어 준다." },
];

export function buildGuisinReading(args: {
  analysis: SajuAnalysisResponse;
  view: ResultView;
  name?: string | null;
  gender?: "male" | "female";
  calendar?: "solar" | "lunar";
  birthDate?: string | null;
  relationship?: string | null;
  /** ★ 해 기준 시각(guisin-year.ts) — 무료 화면은 비워 두면 지금, 유료는 주문 결제 시각 */
  at?: GuisinYearAt;
}): GuisinReading {
  const raw = obj(args.analysis as unknown);
  const summary = obj(obj(raw.sipseong).summary);
  const sipseong: Record<SipKey, number> = {
    bigyeop: count(summary.bigyeop),
    siksang: count(summary.siksang),
    jaeseong: count(summary.jaeseong),
    gwanseong: count(summary.gwanseong),
    inseong: count(summary.inseong),
  };
  const sipKeys: SipKey[] = ["bigyeop", "siksang", "jaeseong", "gwanseong", "inseong"];
  const topSip = sipKeys.reduce<SipKey | null>((best, k) => {
    if (sipseong[k] <= 0) return best;
    if (best === null) return k;
    return sipseong[k] > sipseong[best] ? k : best;
  }, null);

  const strengthRaw = text(obj(raw.sinStrength).strength);
  const strengthKind: "strong" | "neutral" | "weak" = /약/.test(strengthRaw)
    ? "weak"
    : /강|왕/.test(strengthRaw)
      ? "strong"
      : "neutral";

  const day = args.view.pillars?.find((p) => p.isDay);
  const elementKey: ElementKey = (day?.gan?.element ?? args.view.ilgan?.element ?? "earth") as ElementKey;
  const safeElement: ElementKey = ELEMENT_ORDER.includes(elementKey) ? elementKey : "earth";

  // W55 — 원조 순서: 추켜세우는 생활 장면 셋(제일 센 십성·일간 오행·신강약). 「물 같은 사람」 비유와
  // 「○ 기운이 비어 있다」는 무료 화면에서 뺐다(빠진 기운은 유료 풀이 입력값에만 남는다).
  const paragraphs: string[] = [
    topSip ? SIP_PRAISE[topSip] : SIP_PRAISE_NONE,
    ELEMENT_PRAISE[safeElement],
    STRENGTH_PRAISE[strengthKind],
  ];

  const birthDate = args.birthDate ?? "";
  const [yy, mm, dd] = birthDate.split("-");
  const dateLabel = yy && mm && dd ? `${yy}년 ${Number(mm)}월 ${Number(dd)}일` : "";
  const calendarLabel = args.calendar === "lunar" ? "음력" : "양력";
  const genderLabel = args.gender === "male" ? "남성" : "여성";
  const zodiac = zodiacOf(birthDate);
  const metaLine = [dateLabel, calendarLabel, genderLabel, zodiac].filter(Boolean).join(" · ");

  let dayPillar = "";
  if (day?.gan?.char && day?.ji?.char && day.gan.char !== "?") {
    dayPillar = `${day.gan.read}${day.ji.read}(${day.gan.char}${day.ji.char}) 일주`;
  }
  const strengthLabel = strengthKind === "strong" ? "기운이 센 사주" : strengthKind === "weak" ? "기운을 채워야 하는 사주" : "기운이 고른 사주";

  const totalPages = GUISIN_CHAPTERS.reduce((n, c) => n + c.pages, 0);

  return {
    name: args.name?.trim() || null,
    metaLine,
    zodiac,
    calendarLabel,
    genderLabel,
    elementKey: safeElement,
    elementKo: ELEMENT_KO[safeElement],
    elementHanja: ELEMENT_HANJA[safeElement],
    spiritTitle: "니 넋에 박힌 결",
    lead: ELEMENT_LEAD[safeElement],
    paragraphs,
    closing: "그놈이 누구냐면—",
    dayPillar,
    strengthLabel,
    chapters: GUISIN_CHAPTERS,
    totalPages,
    ghost: (() => { try { return guisinGhostPublic(args.analysis, args.gender, args.at); } catch { return null; } })(),
  };
}

/** 목차와 조판이 공유하는 총 장수. */
export const GUISIN_TOTAL_PAGES = GUISIN_CHAPTERS.reduce((sum, chapter) => sum + chapter.pages, 0);

/** 굵은 소제목 구획을 우선하고, 블록·문장 순서를 보존해 장수를 맞춘다. */
export function splitGuisinChapterPages(body: string, pages: number): string[] {
  if (pages <= 0) return [body];
  const target = Math.max(1, Math.floor(pages));
  const blocks = body.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
  const sections: string[][] = [];
  let intro: string[] = [];
  for (const block of blocks) {
    if (/^\*\*[^*\n]+\*\*$/.test(block)) {
      sections.push([...intro, block]);
      intro = [];
    } else if (sections.length) sections[sections.length - 1].push(block);
    else intro.push(block);
  }
  // 소제목이 장 수보다 많으면(모델이 마무리 소제목을 하나 더 세운 경우) 이웃한 두 장 중 합이 가장 짧은 쌍부터 붙인다 —
  // 장이 늘 소제목으로 시작하게 한다(문단 단위로 다시 자르면 소제목이 장 끝에 매달린다).
  if (sections.length > target) {
    const merged = sections.map(s => [...s]);
    const len = (s: string[]) => s.reduce((n, b) => n + b.length, 0);
    while (merged.length > target) {
      let best = 0;
      for (let k = 1; k < merged.length - 1; k++) {
        if (len(merged[k]) + len(merged[k + 1]) < len(merged[best]) + len(merged[best + 1])) best = k;
      }
      merged.splice(best, 2, [...merged[best], ...merged[best + 1]]);
    }
    return merged.map(s => s.join("\n\n").trim());
  }
  if (sections.length === target) return sections.map(s => s.join("\n\n").trim());
  const units = blocks.length >= target ? blocks : blocks.flatMap(b => b.split(/(?<=[.!?…])\s+/).map(s => s.trim()).filter(Boolean));
  const count = Math.min(target, units.length);
  const out: string[] = [];
  let start = 0;
  for (let group = 0; group < count; group++) {
    const remaining = count - group;
    const budget = units.slice(start).reduce((n, b) => n + b.length, 0) / remaining;
    let end = start + 1;
    let size = units[start].length;
    while (end < units.length - remaining + 1 && Math.abs(size + units[end].length - budget) < Math.abs(size - budget)) {
      size += units[end++].length;
    }
    if (remaining === 1) end = units.length;
    out.push(units.slice(start, end).join("\n\n").trim());
    start = end;
  }
  return out;
}
