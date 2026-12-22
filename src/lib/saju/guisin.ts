// =====================================================
// 귀신사주(鬼神四柱) — 명운록 고유 창작 캐릭터 「봉화 안도순 할머니」의 무료 풀이 조립
// =====================================================
// · 토속사주(/guija, 故 김귀자 할머니)의 **구조**(랜딩 → 폼 → 무료 「魂 니 넋에 박힌 결」 → 잠금 5갈래
//   → 10편 52장 목차 → 가격 앵커 → 후기 → 39,900원 결제)만 따라가고,
//   인물·지역·생몰년·문구·말투는 전부 명운록이 새로 만든 가상 캐릭터의 것이다.
// · 실존 인물(김귀자·김귀순 등)의 이름·사진·문구를 쓰지 않는다. 「안도순」은 가상 인물이다.
// · 무료 풀이는 만세력 실측값(일간 오행·십성·신강약·빠진 오행)과 입력(연애 상태·생일)에서
//   결정론적으로 조립한다 — 같은 입력이면 같은 글이 나온다(등급 계산과 같은 원칙).
// · 무료 잠금 목차와 유료 결과지는 같은 편 제목·장수와 페이지 분할 함수를 공유한다.

import type { SajuAnalysisResponse } from "./saju-api";
import type { ResultView, ElementKey } from "./result-view";
import { pickGhostFromPillars, pillarsFromAnalysisGanji, SIP_PLAIN, type GhostPick } from "./guisin-ghost-rule";
import { GUISIN_GHOSTS, type GuisinGhost, type GuisinGhostPublic } from "./guisin-ghosts";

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

export type GuisinLock = { hanja: string; title: string; line: string; mask: string };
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
  lead: string;
  paragraphs: string[];
  closing: string;
  dayPillar: string;
  strengthLabel: string;
  locks: GuisinLock[];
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

export function guisinGhostPublic(analysis: SajuAnalysisResponse, gender?: "male" | "female" | null): GuisinGhostPublic | null {
  const found = guisinGhostOf(analysis, gender);
  if (!found) return null;
  const { ghost, pick } = found;
  return {
    id: ghost.id,
    image: ghost.image,
    line: ghost.line,
    since: ghost.free,
    particle: ghost.particle,
    nameLength: ghost.name.length,
    young: SIP_PLAIN[pick.features.youngSip],
    near: SIP_PLAIN[pick.features.nearSip],
  };
}

type Row = Record<string, unknown>;
const obj = (v: unknown): Row => (v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Row) : {});
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);

const ELEMENT_ORDER: ElementKey[] = ["wood", "fire", "earth", "metal", "water"];
const ELEMENT_KO: Record<ElementKey, string> = { wood: "목", fire: "화", earth: "토", metal: "금", water: "수" };
const ELEMENT_HANJA: Record<ElementKey, string> = { wood: "木", fire: "火", earth: "土", metal: "金", water: "水" };

/** 일간 오행별 첫 문장 — 「니는 ○○ 같은 사람이다」 */
const ELEMENT_LINE: Record<ElementKey, string> = {
  wood: "니는 흙을 뚫고 올라오는 봄나무 같은 사람이다. 누가 뭐라 카든 제 갈 길은 꼭 가고야 마는 기라.",
  fire: "니는 꺼지지 않는 등불 같은 사람이다. 어두운 방에 들어가도 니가 딛고 서면 그 자리부터 환해지는 기라.",
  earth: "니는 큰 산 같은 사람이다. 옆에서들 난리가 나도 니는 제자리 지키고 묵묵히 다 받아 내는 기라.",
  metal: "니는 잘 벼린 칼 같은 사람이다. 끊어야 할 때 미련 없이 끊고, 한 번 정한 건 끝까지 밀고 가는 기라.",
  water: "니는 물 같은 사람이다. 돌을 만나면 돌아가고 벼랑을 만나면 떨어져도, 아무튼 다시 길을 만들어 내는 기라.",
};
const ELEMENT_LEAD: Record<ElementKey, string> = {
  wood: "흙을 뚫고 올라오는 봄나무 같은 사람",
  fire: "꺼지지 않는 등불 같은 사람",
  earth: "옆에서 난리가 나도 제자리 지키는 큰 산 같은 사람",
  metal: "잘 벼린 칼 같은 사람",
  water: "막혀도 다시 길을 내는 물 같은 사람",
};

type SipKey = "bigyeop" | "siksang" | "jaeseong" | "gwanseong" | "inseong";
const SIP_LABEL: Record<SipKey, string> = {
  bigyeop: "비겁", siksang: "식상", jaeseong: "재성", gwanseong: "관성", inseong: "인성",
};
const SIP_LINE: Record<SipKey, string> = {
  bigyeop: "헌데 고집이 만만찮다. 남한테 기대는 걸 못 견뎌 하고, 내 일은 내 손으로 끝내야 속이 풀리는 기라.",
  siksang: "말재주와 손재주가 타고났다. 머릿속에 든 생각이 말로도 글로도 잘 나와서, 사람들 앞에 서면 당당한 기라.",
  jaeseong: "돈과 밥은 니가 직접 쥐어야 직성이 풀리는 사람이다. 눈앞에 굴러온 이익을 놓치는 걸 제일 못 견딘다.",
  gwanseong: "맡은 일은 끝까지 해내는 기라. 약속과 체면을 무겁게 여겨서 남 눈에는 좀 빡빡해 보일 수도 있다.",
  inseong: "배운 걸 오래 품는 사람이다. 생각이 깊고 남의 마음을 먼저 헤아리는 기라. 다만 생각만 하다 때를 놓치면 아쉽다.",
};

const STRENGTH_LINE: Record<"strong" | "neutral" | "weak", string> = {
  strong: "기운이 센 편이라 밀어붙이는 힘은 좋은데, 쉬지 않고 내달리다 내 몸을 내가 태우는 기라.",
  neutral: "기운이 고루 섞여 있어 어디에 놓여도 제 갈 길을 찾아내는 기라.",
  weak: "기운이 여린 편이라 혼자 다 짊어지면 금방 지치는 기라. 옆에서 받쳐 주는 사람을 곁에 둬야 제 빛이 난다.",
};

const MISSING_EFFECT: Record<ElementKey, string> = {
  wood: "새로 시작하는 걸 자꾸 뒤로 미루게 되는 기라.",
  fire: "속에 든 열기를 밖으로 못 꺼내서 답답할 때가 많은 기라.",
  earth: "중간에 기대어 쉴 자리가 없어서 늘 혼자 버텨 내는 기라.",
  metal: "끊어야 할 걸 못 끊고 끌고 가다가 더 크게 다치는 기라.",
  water: "머리로는 알면서도 흐름을 못 타서 남보다 반 박자 늦는 기라.",
};

type RelKind = "solo" | "dating" | "married" | "again" | "none";
const REL_LINE: Record<RelKind, string> = {
  solo: "연애는 조급해할수록 멀어지는 기라. 늦어도 제대로 된 사람이 한 번에 들어오는 사주다.",
  dating: "지금 곁에 있는 사람 말이다. 니가 그 사람 앞에서 얼마나 참고 있는지, 할매가 다 보인다.",
  married: "가정이 니 기둥이다. 근데 그 기둥에 가려진 니 기운을 한 번은 꺼내 봐야 한다.",
  again: "한 번 끊어졌다고 끝이 아니다. 니 사주엔 두 번째 문이 첫 번째보다 크게 열려 있다.",
  none: "사람은 좋은데 정작 내 편은 몇 안 되는 기라.",
};

const ZODIAC = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"] as const;

/** 생년월일 문자열(YYYY-MM-DD) → 띠. 양력·음력 구분 없이 해만 본다(무료 풀이 표시용). */
export function zodiacOf(birthDate?: string | null): string {
  const y = Number((birthDate ?? "").slice(0, 4));
  if (!Number.isFinite(y) || y < 1900 || y > 2100) return "";
  const idx = (((y - 4) % 12) + 12) % 12;
  return `${ZODIAC[idx]}띠`;
}

function relKind(relationship?: string | null): RelKind {
  const v = (relationship ?? "").trim();
  if (!v) return "none";
  if (/기혼|결혼/.test(v)) return "married";
  if (/정리|돌싱|이혼/.test(v)) return "again";
  if (/만나는|연애/.test(v)) return "dating";
  if (/솔로|혼자|싱글/.test(v)) return "solo";
  return "none";
}

/** 무료 풀이에 쓰는 5갈래 잠금 — 제목·설명 문장은 전부 명운록이 새로 쓴 것. */
const GUISIN_LOCKS: { hanja: string; title: string; line: string }[] = [
  { hanja: "鬼", title: "니 발목 잡은 그놈", line: "무엇이 니 길을 막고 있는지, 언제부터 따라왔는지, 어떻게 다룰 수 있는지" },
  { hanja: "欲", title: "기회인 척하는 헛것", line: "눈앞에 번쩍이는 게 진짜 길인지, 꿈인지 가려내는 법" },
  { hanja: "情", title: "니 곁에 올 사람", line: "누가 귀인이고 누가 액운인지, 인연이 오는 때" },
  { hanja: "財", title: "니가 쥘 돈의 그릇", line: "얼마나 담을 수 있는지, 어디로 새는지, 크게 불어나는 때" },
  { hanja: "運", title: "니 황금기가 트이는 때", line: "판이 크게 벌어지는 시절, 그 전에 해 둬야 할 한 가지" },
];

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

  const ohaeng = Array.isArray(args.view?.ohaeng) ? args.view.ohaeng : [];
  const missing = ELEMENT_ORDER.filter((k) => {
    const row = ohaeng.find((o) => o.key === k);
    return row != null && count(row.count) === 0;
  });

  const paragraphs: string[] = [];
  paragraphs.push(ELEMENT_LINE[safeElement]);
  if (topSip) paragraphs.push(SIP_LINE[topSip]);
  paragraphs.push(STRENGTH_LINE[strengthKind]);
  if (missing.length > 0) {
    const names = missing.slice(0, 2).map((k) => ELEMENT_KO[k]).join("·");
    paragraphs.push(`헌데 ${names} 기운이 딱 비어 있다. ${MISSING_EFFECT[missing[0]]}`);
  } else {
    paragraphs.push("사주팔자에 다섯 기운이 고루 깔려 있다. 한쪽으로 크게 기울지 않아서 웬만한 일엔 안 흔들린다.");
  }
  paragraphs.push(REL_LINE[relKind(args.relationship)]);
  paragraphs.push("헌데 한 가지가 걸린다. 니 기운이 여기서 딱 막혀 있다. 누가 막은 것도 아닌데, 뭔가가 니 앞을 가로막고 있는 기라.");
  paragraphs.push("니가 모르고 데리고 다니는 게 뭔지, 할매가 한번 짚어 볼게.");

  const missingLead = missing[0] ? ELEMENT_KO[missing[0]] : ELEMENT_KO[safeElement];
  const masks = [
    `니가 데리고 다니는 그건 ${missingLead} 기운을 타고 온 ███이다. ███ 무렵부터 니 기운을 갉아 먹기 시작했다.`,
    "지금 눈앞에 번쩍이는 기회는 ███가 섞인 허상이다. 진짜 기회는 ███이 지난 뒤에 온다.",
    "니 곁에 올 사람 중 ███은 귀인이 아니라 ███이다. 제대로 된 인연은 ███에 들어온다.",
    "니가 쥘 돈의 그릇은 ███ 규모다. 새는 구멍은 ███이고, 크게 불어나는 때는 ███이다.",
    "니 판이 크게 벌어지는 때는 ██세 ███부터다. 그 전에 ███만 해 둬도 숨통이 트인다.",
  ];
  const locks: GuisinLock[] = GUISIN_LOCKS.map((l, i) => ({ ...l, mask: masks[i] }));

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
    closing: "그 놈한테, 할매가 한마디 해 줄께—",
    dayPillar,
    strengthLabel,
    locks,
    chapters: GUISIN_CHAPTERS,
    totalPages,
    ghost: (() => { try { return guisinGhostPublic(args.analysis, args.gender); } catch { return null; } })(),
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
