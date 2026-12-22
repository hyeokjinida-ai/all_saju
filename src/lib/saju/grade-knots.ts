// 사주 등급 符 「팔자에 걸린 매듭」 여섯 줄 — 무료 웹툰(SajuGradeWebtoon)과 유료 결과지(잠겨 있던 네 가지 ③)가 같이 쓴다.
// W17 천기문판: 무료는 여섯 줄 중 一~三만 보이고 四~六은 흐린다(「남은 매듭은 전체 풀이에서 푼다」).
// W26: 유료 ③ 「남은 매듭 세 줄, 푸는 순서」가 같은 줄을 열어 보여 준다 — 그래서 계산을 이 파일 하나로 둔다.
import type { ElementKey } from "./result-view";
import type { SajuGrade } from "./grade";

// 비어 있는 오행이 일간에게 무엇인지(십성 갈래)로 뜻을 가른다.
const ELEMENT_MAKES: Record<ElementKey, ElementKey> = { wood: "fire", fire: "earth", earth: "metal", metal: "water", water: "wood" };
const ELEMENT_BEATS: Record<ElementKey, ElementKey> = { wood: "earth", earth: "water", water: "fire", fire: "metal", metal: "wood" };
type KnotKind = "jae" | "gwan" | "sik" | "in" | "bi";
const KNOT_KIND_ORDER: KnotKind[] = ["jae", "gwan", "sik", "in", "bi"];
function knotKind(day: ElementKey, other: ElementKey): KnotKind {
  if (day === other) return "bi";
  if (ELEMENT_MAKES[day] === other) return "sik";
  if (ELEMENT_BEATS[day] === other) return "jae";
  if (ELEMENT_BEATS[other] === day) return "gwan";
  return "in";
}
const KNOT_MEANING: Record<KnotKind, { line: string; talk: string }> = {
  // W36 C — 천기문 매듭 줄과 뜻·말이 겹치던 줄(「기댈 언덕 없이 혼자 버틴다」 등)을 다른 장면으로 새로 썼다.
  jae: { line: "통장에 들어온 돈이 한 달을 못 버틴다", talk: "통장에 돈 들어온 날은 든든한데, 한 달 지나면 남은 게 없지?" },
  gwan: { line: "정해 줄 사람이 없으면 결정이 자꾸 밀린다", talk: "누가 이거 하라고 딱 정해 주면 차라리 편하겠다 싶은 날 있지?" },
  sik: { line: "하고 싶은 말이 목까지 와서 멈춘다", talk: "할 말 다 생각해 놓고, 집에 와서야 ‘그 말 할걸’ 하지?" },
  in: { line: "도와 달라는 말이 제일 늦게 나온다", talk: "힘든 날 휴대폰 연락처를 내리다가 그냥 닫은 적 있지?" },
  bi: { line: "내 편이 돼 줄 사람이 늘 모자라다", talk: "다 같이 하자던 일, 끝에 남아서 치우는 건 늘 너였지?" },
};
// W36 A2 — 무료 一~三 은 누구에게나 실제 내용이어야 하므로 줄마다 장면 한 마디(talk)를 붙인다. 무료 캡슐이 一~三 을 이 말로 푼다.
const SINSAL_KNOT: Record<string, { line: string; talk: string }> = {
  역마살: { line: "짐을 풀 만하면 또 싸게 된다", talk: "이사 박스를 안 버리고 접어서 넣어 두는 사람, 그게 너야." },
  망신살: { line: "잘해 놓고도 마지막 한마디로 점수를 깎인다", talk: "다 잘해 놓고 끝에 한마디 보태서 분위기가 식은 날, 한 번은 있었을 거야." },
  도화살: { line: "원치 않는 눈길까지 같이 끌려온다", talk: "길 묻는 사람도 꼭 너한테 와. 반갑지 않은 눈길까지 같이 와서 탈이지." },
  홍염살: { line: "가까운 사이일수록 마음 소모가 크다", talk: "남의 일에 같이 울어 주고 나면, 며칠은 네가 멍하게 지내." },
  화개살: { line: "혼자 파고들다 사람과 멀어진다", talk: "혼자 뭔가에 빠져 있다 고개 들면, 연락 끊긴 사람이 몇 있어." },
  겁살: { line: "급하게 움직이다 손해를 본다", talk: "급해서 덜컥 정한 일이 나중에 보면 꼭 손해 쪽이었어." },
  재살: { line: "도장 찍는 자리에서 발목이 잡힌다", talk: "서류 내러 가는 날마다 뭐가 하나씩 빠져서 두 번 걸음 해." },
  천살: { line: "뜻밖의 일에 계획이 엎어진다", talk: "날 잡아 둔 일이 생각도 못 한 데서 자꾸 밀려." },
  지살: { line: "주소를 고쳐 적는 일이 남보다 잦다", talk: "전입 신고 하러 주민센터 간 횟수, 남보다 많을 거야." },
  년살: { line: "마음이 먼저 앞서 일을 그르친다", talk: "마음이 먼저 달려가서 일 순서가 거꾸로 될 때가 있어." },
  연살: { line: "마음이 먼저 앞서 일을 그르친다", talk: "마음이 먼저 달려가서 일 순서가 거꾸로 될 때가 있어." },
  월살: { line: "될 듯하다가 막판에 막힌다", talk: "다 됐다 싶던 일이 마지막 한 칸에서 멈춘 적, 한두 번이 아니야." },
  육해살: { line: "몸도 사람도 쉽게 지친다", talk: "사람 만나고 온 날은 몸이 먼저 지쳐서 일찍 누워." },
  장성살: { line: "앞장선 만큼 견제가 붙는다", talk: "앞에 나서면 꼭 등 뒤에서 말 보태는 사람이 하나 붙어." },
  반안살: { line: "자리 욕심이 시비를 부른다", talk: "자리 하나 두고 신경전이 붙으면, 이상하게 네가 한가운데 있어." },
};
const SINSAL_KNOT_DEFAULT = { line: "늘 비슷한 데서 비슷한 일로 걸린다", talk: "비슷한 일로 비슷한 데서 걸리는 게, 우연만은 아니야." };
/** 일간 신강약 — 강·중화·약 셋 다 매듭이 된다(실제 값). */
const STRENGTH_KNOT = {
  strong: { line: "혼자 다 짊어지느라 남한테 맡길 줄을 모른다", talk: "남한테 맡긴 일도 결국 네 손으로 다시 하고 있어." },
  balanced: { line: "어느 쪽으로도 안 쏠려 한 방이 늦게 터진다", talk: "다 고르게 잘하는데, 딱 이거다 싶은 한 방이 늘 한발 늦어." },
  weak: { line: "버텨 줄 글자가 적어 남의 말 한마디에 흔들린다", talk: "다 정해 놓은 일도 누가 한마디 보태면 처음부터 다시 고민해." },
} as const;
/** 일주 12운성 — 원국 표(chartRows)의 일주 칸 값 */
const FORTUNE_KNOT: { names: string[]; line: string; talk: string }[] = [
  { names: ["장생", "관대", "건록", "제왕"], line: "힘이 넘쳐 쉴 때를 놓친다", talk: "쉬는 날에도 뭐라도 손에 쥐고 있어야 마음이 놓여." },
  { names: ["목욕"], line: "마음이 쉽게 달아올랐다 식는다", talk: "새로 시작한 일 중에 석 달 넘긴 게 몇 개 안 돼." },
  { names: ["쇠", "병"], line: "남 챙기느라 제 몫은 뒤로 밀린다", talk: "식구들 다 챙기고 앉으면, 네 밥은 늘 식어 있어." },
  { names: ["사", "묘", "절"], line: "한번 꺾이면 다시 일어나기까지 오래 걸린다", talk: "일이 한번 틀어지면 다시 손대기까지 한참 걸려." },
  { names: ["태", "양"], line: "남이 짜 준 판 안에서 더 편하다", talk: "처음 가는 길은 누가 먼저 가 봐야 그제야 따라가." },
];
export const KNOT_NO = ["一", "二", "三", "四", "五", "六"] as const;
/** 계산할 재료가 모자라 채운 줄 — 무료에선 늘 흐린 자리(四~六)에만 들어간다. */
export const KNOT_FILLER = { title: "이 줄은 전체 풀이에서 연다.", line: "흐려 둔 한 줄이 아직 남았다" } as const;

export type GradeKnot = { title: string; line: string; talk?: string; filler?: true };

/** 원국 표(buildChartRows)의 십성 갈래 개수 — 무료 웹툰이 「뭉친 십성」 매듭을 셀 때 쓰는 값과 같다. */
export const SIPSEONG_GROUPS = [
  { key: "bigyeop", label: "비겁", names: ["비견", "겁재"] },
  { key: "siksang", label: "식상", names: ["식신", "상관"] },
  { key: "jaeseong", label: "재성", names: ["정재", "편재"] },
  { key: "gwanseong", label: "관성", names: ["정관", "편관"] },
  { key: "inseong", label: "인성", names: ["정인", "편인"] },
] as const;
export function chartSipseongCounts(chartRows: readonly { ganSip: string; jiSip: string }[] | null | undefined) {
  const sipEntries = (chartRows ?? []).flatMap(r => [r.ganSip, r.jiSip]).filter(Boolean);
  return SIPSEONG_GROUPS.map(g => ({ ...g, count: sipEntries.filter(s => (g.names as readonly string[]).includes(s)).length }));
}

function hasBatchim(word: string) {
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}
const josa = (word: string, withBatchim: string, withoutBatchim: string) => (hasBatchim(word) ? withBatchim : withoutBatchim);
/** 세 / 네 / 다섯 — 「편인 세 글자」 */
const countKo = (n: number) => ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟"][n] ?? String(n);

const KO_TENS = ["", "열", "스물", "서른", "마흔", "쉰", "예순", "일흔", "여든", "아흔"];
const KO_ONES = ["", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟", "아홉"];
/** 33 → 「서른셋」 — 말로 읽는 나이 */
export function koAge(n: number) {
  return n >= 1 && n <= 99 ? `${KO_TENS[Math.floor(n / 10)]}${KO_ONES[n % 10]}` : String(n);
}
function strengthKind(strength: string): keyof typeof STRENGTH_KNOT | "" {
  if (/강|왕/.test(strength)) return "strong";
  if (/중화/.test(strength)) return "balanced";
  if (/약/.test(strength)) return "weak";
  return "";
}

/**
 * 매듭 여섯 줄. 순서: 비거나 하나뿐인 오행 → 원국의 살 → 지지 충 → 한쪽에 뭉친 십성 → 가장 최근에 바뀐 대운
 *   → (W36) 한쪽에 몰린 오행 → 신강약 → 일주 12운성 → 또 비어 있는 오행 → (모자라면) 채움 줄.
 * W36: 一~三 은 누구에게나 실제 값이어야 한다 — 신강약·12운성까지 내려가면 원국이 있는 사람은 셋이 다 찬다.
 * 대운 줄은 「지난 4년 안」이 아니라 「가장 최근에 바뀐 때」(나이는 유료 대운 연표와 같은 세는 나이: 해 − 태어난 해 + 1).
 *   다음에 바뀌는 나이는 무료 장면 말(talk)에서만 ██ 로 가린다 — 유료 2부 4장 「대운 연표」가 그 나이를 연다.
 * sipseongCounts 는 무료 화면이 원국 표(chartRows)에서 센 십성 갈래 개수 — 희소 카드의 십성이 셋 미만일 때만 쓴다.
 */
export function buildGradeKnots(args: {
  grade: Pick<SajuGrade, "ohaeng" | "twelveSinsal" | "chungPairs" | "rarity" | "daeunYears"> & Partial<Pick<SajuGrade, "daeunAll" | "ilgan">>;
  dayElement?: ElementKey;
  /** 「辛금」처럼 일간 한자 + 오행 한글 */
  ilganText: string;
  sipseongCounts?: { label: string; count: number }[];
  /** 일주 12운성(원국 표 일주 칸) — 없으면 그 줄을 건너뛴다 */
  dayFortune?: string;
  birthDate?: string | null;
  nowYear?: number;
}): GradeKnot[] {
  const { grade, dayElement, ilganText } = args;
  const total = grade.ohaeng.reduce((n, o) => n + o.count, 0);
  const missing = total > 0 ? grade.ohaeng.filter(o => o.count === 0) : [];
  const rows: GradeKnot[] = [];
  const pick = (list: typeof grade.ohaeng) => (dayElement ? list.slice().sort((a, b) =>
    KNOT_KIND_ORDER.indexOf(knotKind(dayElement, a.key as ElementKey)) - KNOT_KIND_ORDER.indexOf(knotKind(dayElement, b.key as ElementKey)))[0] : undefined);
  let elementTarget: string | null = null;
  if (dayElement && total > 0) {
    const empty = pick(missing);
    const thin = empty ? null : pick(grade.ohaeng.filter(o => o.count === 1));
    const target = empty ?? thin;
    if (target) {
      elementTarget = target.key;
      const meaning = KNOT_MEANING[knotKind(dayElement, target.key as ElementKey)];
      rows.push({
        title: empty
          ? `${ilganText} 일간인데 ${target.ko}(${target.hanja}) 기운이 한 글자도 없다.`
          : `${ilganText} 일간인데 ${target.ko}(${target.hanja}) 기운이 딱 한 글자뿐이다.`,
        line: meaning.line, talk: meaning.talk,
      });
    }
  }
  const knotSinsal = (grade.twelveSinsal ?? []).slice(0, 3);
  if (knotSinsal.length) {
    const last = knotSinsal[knotSinsal.length - 1];
    const meaning = SINSAL_KNOT[knotSinsal[0]] ?? SINSAL_KNOT_DEFAULT;
    rows.push({
      title: knotSinsal.length === 1
        ? `${last}${josa(last, "이", "가")} 원국에 들어앉아 있다.`
        : `${knotSinsal.join(" · ")}${josa(last, "이", "가")} 한 사주에 같이 들었다.`,
      line: meaning.line, talk: meaning.talk,
    });
  }
  const chung = grade.chungPairs?.[0];
  if (chung) rows.push({
    title: `${chung.a}·${chung.b}${josa(chung.b.replace(/\(.*$/, ""), "이", "가")} 맞부딪치는 충이 있다.`,
    line: "내가 가겠다는 쪽마다 꼭 반대가 붙는다", talk: "뭘 해 보겠다고 꺼내면, 꼭 가까운 누가 “그걸 왜 해” 하고 나서.",
  });
  const rarity = grade.rarity ?? null;
  const topSip = (args.sipseongCounts ?? []).reduce<{ label: string; count: number } | null>((a, b) => (!a || b.count > a.count ? b : a), null);
  const crowd = rarity && rarity.sipseongCount >= 3 ? { label: rarity.sipseong, count: rarity.sipseongCount }
    : topSip && topSip.count >= 3 ? { label: topSip.label, count: topSip.count } : null;
  if (crowd) rows.push({
    title: `${crowd.label} ${countKo(crowd.count)} 글자가 한쪽에 뭉쳐 있다.`,
    line: "잘하는 하나에 기대느라 다른 칸이 빈다", talk: "잘하는 거 하나로 버티는 사이에, 미뤄 둔 일이 쌓여 가.",
  });
  const birthYear = Number(/^(\d{4})/.exec(args.birthDate ?? "")?.[1] ?? 0);
  const nowYear = args.nowYear ?? new Date().getFullYear();
  const daeun = (grade.daeunAll?.length ? grade.daeunAll : grade.daeunYears ?? []).slice().sort((a, b) => a - b);
  const recentDaeun = birthYear ? daeun.filter(y => y <= nowYear).pop() : undefined;
  const recentAge = recentDaeun ? recentDaeun - birthYear + 1 : 0;
  if (recentDaeun && recentAge >= 15) {
    const next = daeun.find(y => y > nowYear);
    rows.push({
      title: `${recentAge}세 무렵 대운 판이 새로 깔렸다.`,
      line: "새 판에 발이 맞기까지 시간이 걸린다",
      talk: `${koAge(recentAge)} 무렵에 판이 한 번 갈렸어. 일이든 사는 곳이든, 그 무렵 크게 바뀐 게 하나는 있을 거야.${next ? "\n다음 판은 ██살에 깔려." : ""}`,
    });
  }
  const strongest = total > 0 ? grade.ohaeng.reduce<(typeof grade.ohaeng)[number] | null>((a, b) => (!a || b.count > a.count ? b : a), null) : null;
  if (!crowd && strongest && strongest.count >= 3) rows.push({
    title: `${strongest.ko}(${strongest.hanja})${josa(strongest.ko, "이", "가")} ${strongest.count}글자로 한쪽에 몰렸다.`,
    line: "센 쪽만 쓰다 보니 다른 칸이 굳는다", talk: "잘 되는 쪽으로만 손이 가서, 안 해 본 일은 계속 안 하게 돼.",
  });
  const strength = grade.ilgan?.strength ?? "";
  const kind = strengthKind(strength);
  if (kind) rows.push({
    title: `${ilganText ? `${ilganText} 일간이 ` : "일간이 "}${strength}${josa(strength, "이다", "다")}.`,
    ...STRENGTH_KNOT[kind],
  });
  const fortune = (args.dayFortune ?? "").trim();
  const fortuneKnot = FORTUNE_KNOT.find(f => f.names.includes(fortune));
  if (fortuneKnot) rows.push({ title: `일주가 12운성 ${fortune} 자리에 앉았다.`, line: fortuneKnot.line, talk: fortuneKnot.talk });
  const otherEmpty = dayElement ? pick(missing.filter(o => o.key !== elementTarget)) : undefined;
  if (dayElement && otherEmpty) {
    const meaning = KNOT_MEANING[knotKind(dayElement, otherEmpty.key as ElementKey)];
    rows.push({ title: `${otherEmpty.ko}(${otherEmpty.hanja})도 한 글자가 없다.`, line: meaning.line, talk: meaning.talk });
  }
  while (rows.length < KNOT_NO.length) rows.push({ ...KNOT_FILLER, filler: true });
  return rows.slice(0, KNOT_NO.length);
}
