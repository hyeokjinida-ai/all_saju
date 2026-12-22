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
  jae: { line: "들어온 돈이 손에 붙어 있질 않는다", talk: "번 돈이 다 어디 갔나 싶을 때 있지?" },
  gwan: { line: "붙잡아 줄 울타리가 없어 마음이 흩어진다", talk: "누가 딱 잡아 주면 좋겠다 싶을 때 있지?" },
  sik: { line: "속에 든 걸 밖으로 꺼내 보이기가 어렵다", talk: "할 말 삼키고 넘어간 적 많지?" },
  in: { line: "기댈 언덕 없이 혼자 버텨 온 자리다", talk: "힘들 때 기댈 데가 마땅치 않았지?" },
  bi: { line: "내 편 들어 줄 사람이 늘 모자라다", talk: "혼자 다 짊어진 적 많지?" },
};
const SINSAL_KNOT: Record<string, string> = {
  역마살: "한자리에 오래 못 붙고 자꾸 떠돈다",
  망신살: "믿던 사람 앞에서 체면 구길 일이 생긴다",
  도화살: "원치 않는 눈길까지 같이 끌려온다",
  홍염살: "가까운 사이일수록 마음 소모가 크다",
  화개살: "혼자 파고들다 사람과 멀어진다",
  겁살: "급하게 움직이다 손해를 본다",
  재살: "도장 찍는 자리에서 발목이 잡힌다",
  천살: "뜻밖의 일에 계획이 엎어진다",
  지살: "사는 곳·일터가 자주 바뀐다",
  년살: "마음이 먼저 앞서 일을 그르친다",
  연살: "마음이 먼저 앞서 일을 그르친다",
  월살: "될 듯하다가 막판에 막힌다",
  육해살: "몸도 사람도 쉽게 지친다",
  장성살: "앞장선 만큼 견제가 붙는다",
  반안살: "자리 욕심이 시비를 부른다",
};
export const KNOT_NO = ["一", "二", "三", "四", "五", "六"] as const;
/** 계산할 재료가 모자라 채운 줄 — 무료에선 늘 흐린 자리(四~六)에만 들어간다. */
export const KNOT_FILLER = { title: "이 줄은 전체 풀이에서 이어서 푼다.", line: "아직 안 드러난 기운이 한 겹 더 있다" } as const;

export type GradeKnot = {
  title: string; line: string; talk?: string; filler?: true;
  /** W34 — 무료 결과 맨 위 「애매한 이유는 ○○」의 ○○(「목(木)이 한 글자도 없어서」). 같은 원국 값만 쓴다. 채움 줄엔 없다. */
  why?: string;
};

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

/**
 * 매듭 여섯 줄. 순서: 비거나 하나뿐인 오행 → 원국의 살 → 지지 충 → 한쪽에 뭉친 십성 → 최근 깔린 대운 → (모자라면) 채움 줄.
 * sipseongCounts 는 무료 화면이 원국 표(chartRows)에서 센 십성 갈래 개수 — 희소 카드의 십성이 셋 미만일 때만 쓴다.
 */
export function buildGradeKnots(args: {
  grade: Pick<SajuGrade, "ohaeng" | "twelveSinsal" | "chungPairs" | "rarity" | "daeunYears">;
  dayElement?: ElementKey;
  /** 「辛금」처럼 일간 한자 + 오행 한글 */
  ilganText: string;
  sipseongCounts?: { label: string; count: number }[];
  birthDate?: string | null;
  nowYear?: number;
}): GradeKnot[] {
  const { grade, dayElement, ilganText } = args;
  const total = grade.ohaeng.reduce((n, o) => n + o.count, 0);
  const missing = total > 0 ? grade.ohaeng.filter(o => o.count === 0) : [];
  const rows: GradeKnot[] = [];
  if (dayElement && total > 0) {
    const pick = (list: typeof grade.ohaeng) => list.slice().sort((a, b) =>
      KNOT_KIND_ORDER.indexOf(knotKind(dayElement, a.key as ElementKey)) - KNOT_KIND_ORDER.indexOf(knotKind(dayElement, b.key as ElementKey)))[0];
    const empty = pick(missing);
    const thin = empty ? null : pick(grade.ohaeng.filter(o => o.count === 1));
    const target = empty ?? thin;
    if (target) {
      const meaning = KNOT_MEANING[knotKind(dayElement, target.key as ElementKey)];
      rows.push({
        title: empty
          ? `${ilganText} 일간인데 ${target.ko}(${target.hanja}) 기운이 한 글자도 없다.`
          : `${ilganText} 일간인데 ${target.ko}(${target.hanja}) 기운이 딱 한 글자뿐이다.`,
        line: meaning.line, talk: meaning.talk,
        why: `${target.ko}(${target.hanja})${josa(target.ko, "이", "가")} ${empty ? "한 글자도 없어서" : "딱 한 글자뿐이라서"}`,
      });
    }
  }
  const knotSinsal = (grade.twelveSinsal ?? []).slice(0, 3);
  if (knotSinsal.length) {
    const last = knotSinsal[knotSinsal.length - 1];
    rows.push({
      title: knotSinsal.length === 1
        ? `${last}${josa(last, "이", "가")} 원국에 들어앉아 있다.`
        : `${knotSinsal.join(" · ")}${josa(last, "이", "가")} 한 사주에 같이 들었다.`,
      line: SINSAL_KNOT[knotSinsal[0]] ?? "기운이 한쪽으로 거칠게 몰린다",
      why: knotSinsal.length === 1
        ? `${last}${josa(last, "이", "가")} 들어앉아 있어서`
        : `${knotSinsal.join("·")}${josa(last, "이", "가")} 같이 들어서`,
    });
  }
  const chung = grade.chungPairs?.[0];
  if (chung) rows.push({ title: `${chung.a}·${chung.b}${josa(chung.b.replace(/\(.*$/, ""), "이", "가")} 맞부딪치는 충이 있다.`, line: "내가 고른 길이 주변 사정과 자꾸 어긋난다",
    why: `${chung.a}·${chung.b}${josa(chung.b.replace(/\(.*$/, ""), "이", "가")} 맞부딪쳐서` });
  const rarity = grade.rarity ?? null;
  const topSip = (args.sipseongCounts ?? []).reduce<{ label: string; count: number } | null>((a, b) => (!a || b.count > a.count ? b : a), null);
  const crowd = rarity && rarity.sipseongCount >= 3 ? { label: rarity.sipseong, count: rarity.sipseongCount }
    : topSip && topSip.count >= 3 ? { label: topSip.label, count: topSip.count } : null;
  if (crowd) rows.push({ title: `${crowd.label} ${countKo(crowd.count)} 글자가 한쪽에 뭉쳐 있다.`, line: "쏠린 기운이 나머지 자리를 짓누른다",
    why: `${crowd.label} ${countKo(crowd.count)} 글자가 한쪽에 뭉쳐서` });
  const birthYear = Number(/^(\d{4})/.exec(args.birthDate ?? "")?.[1] ?? 0);
  const nowYear = args.nowYear ?? new Date().getFullYear();
  const recentDaeun = birthYear ? (grade.daeunYears ?? []).filter(y => y <= nowYear && y >= nowYear - 4).pop() : undefined;
  if (recentDaeun) rows.push({ title: `${recentDaeun - birthYear + 1}세 무렵 대운 판이 새로 깔렸다.`, line: "판이 바뀐 직후 두세 해가 제일 출렁인다",
    why: `${recentDaeun - birthYear + 1}세 무렵 대운 판이 새로 깔려서` });
  while (rows.length < KNOT_NO.length) rows.push({ ...KNOT_FILLER, filler: true });
  return rows.slice(0, KNOT_NO.length);
}
