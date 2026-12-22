// 사주 등급 符 「팔자에 걸린 매듭」 여섯 줄 — 무료 웹툰(SajuGradeWebtoon)과 유료 결과지(잠겨 있던 네 가지 ③)가 같이 쓴다.
// W17 천기문판: 무료는 여섯 줄 중 一~三만 보이고 四~六은 흐린다(「남은 매듭은 전체 풀이에서 푼다」).
// W26: 유료 ③ 「남은 매듭 세 줄, 푸는 순서」가 같은 줄을 열어 보여 준다 — 그래서 계산을 이 파일 하나로 둔다.
// W41(형님 「이걸로 사람들이 궁금해서 사주를 보고 싶을까?」): 四~六 은 통째로 흐리지 않고 생활 말(line)의 앞 토막만 읽히게 두고
//   뒤를 ██ 로 가린다(KNOT_PEEK · knotLocked). 가린 원문은 화면에 싣지 않는다. 다음 대운이 있으면 四 = 「네 판이 다시 바뀌는 나이, ██살」
//   — 유료 ③ 이 같은 줄을 나이까지 열고, 유료 대운 연표가 그 해를 보여 준다. 채움 줄 자리는 가린 척하지 않고 유료 목차 질문 한 줄.
import type { ElementKey } from "./result-view";
import type { SajuGrade } from "./grade";
import { gradeTocAsk } from "./grade-paywall";
import { GRADE_REPORT_OUTLINE } from "./grade-reading";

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
/** 같은 갈래가 빈 사람끼리 풀이가 똑같지 않게 — 빈 오행이 화·금이면 talk2, 목·토·수면 talk(대장 W36 「모든 줄 확인」) */
const TALK2_ELEMENTS: ElementKey[] = ["fire", "metal"];
const KNOT_MEANING: Record<KnotKind, { line: string; talk: string; talk2: string }> = {
  // W36 C — 천기문 매듭 줄과 뜻·말이 겹치던 줄(「기댈 언덕 없이 혼자 버틴다」 등)을 다른 장면으로 새로 썼다.
  jae: { line: "통장에 들어온 돈이 한 달을 못 버틴다", talk: "적금 하나 들어 놓고도, 급한 일 생길 때마다 제일 먼저 깨는 게 그 적금이야.", talk2: "돈 나갈 데는 꼭 월급 받은 그 주에 한꺼번에 몰려와." },
  gwan: { line: "정해 줄 사람이 없으면 결정이 자꾸 밀린다", talk: "‘이번 주엔 정해야지’ 해 놓고, 달력 넘기는 날 같은 메모를 또 옮겨 적어.", talk2: "미용실 가서 ‘알아서 해 주세요’ 하고, 나와서 거울 보며 후회한 적 있지?" },
  sik: { line: "할 말이 목까지 차올랐다가 멈춘다", talk: "단톡방에 길게 써 놓은 말, 결국 다 지우고 이모티콘 하나 보낸 적 있지?", talk2: "서운한 말 들은 날, 씻으면서 혼자 받아칠 말을 다 해 봐." },
  in: { line: "도와 달라는 말이 제일 늦게 나온다", talk: "힘든 날 휴대폰 연락처를 내리다가 그냥 닫은 적 있지?", talk2: "무거운 짐도 ‘괜찮아요’ 하고, 끝까지 혼자 들고 올라가." },
  bi: { line: "내 편이 돼 줄 사람이 늘 모자라다", talk: "다 같이 하자던 일, 끝에 남아서 치우는 건 늘 너였지?", talk2: "편 들어 줄 줄 알았던 사람이, 막상 그 자리에선 조용했던 적 있지?" },
};
// W36 A2 — 무료 一~三 은 누구에게나 실제 내용이어야 하므로 줄마다 장면 한 마디(talk)를 붙인다. 무료 캡슐이 一~三 을 이 말로 푼다.
const SINSAL_KNOT: Record<string, { line: string; talk: string }> = {
  역마살: { line: "짐을 풀 만하면 또 싸게 된다", talk: "이사 박스를 안 버리고 접어서 넣어 두는 사람, 그게 너야." },
  망신살: { line: "잘해 놓고도 마지막 한마디로 점수를 깎인다", talk: "모임 끝나고 오는 길에 ‘아까 그 말은 빼도 됐는데’ 싶은 날이 꽤 있어." },
  도화살: { line: "원치 않는 눈길까지 같이 끌려온다", talk: "길 묻는 사람도 꼭 너한테 와. 웃어 준 것뿐인데 괜히 말이 돈 적도 있지." },
  홍염살: { line: "가까운 사이일수록 마음 소모가 크다", talk: "남의 일에 같이 울어 주고 나면, 며칠은 네가 멍하게 지내." },
  화개살: { line: "혼자 파고들다 사람과 멀어진다", talk: "한동안 뭐에 빠져 지내다 보면, 단톡방 알림이 몇백 개씩 쌓여 있어." },
  겁살: { line: "급하게 움직이다 손해를 본다", talk: "‘오늘까지만 이 값’ 소리에 덜컥 결제하고, 다음 주에 더 싸진 걸 본 적 있지?" },
  재살: { line: "도장 찍는 자리에서 발목이 잡힌다", talk: "서류 내러 가는 날마다 뭐가 하나씩 빠져서 두 번 걸음 해." },
  천살: { line: "뜻밖의 일에 계획이 엎어진다", talk: "큰맘 먹고 예약해 둔 주에 꼭 일이 하나 터져서, 취소 수수료를 물어." },
  지살: { line: "주소를 고쳐 적는 일이 남보다 잦다", talk: "동네에 단골집 하나 생길 만하면, 또 떠날 날이 와." },
  년살: { line: "마음이 먼저 앞서 일을 그르친다", talk: "좋아하는 게 하나 생기면, 하루 종일 그 생각만 하다 할 일을 놓쳐." },
  연살: { line: "마음이 먼저 앞서 일을 그르친다", talk: "좋아하는 게 하나 생기면, 하루 종일 그 생각만 하다 할 일을 놓쳐." },
  월살: { line: "될 듯하다가 막판에 막힌다", talk: "면접 분위기는 좋았는데, 연락은 끝내 안 온 적 있지?" },
  육해살: { line: "몸도 사람도 쉽게 지친다", talk: "약속 잡아 놓고, 그날 아침에 ‘취소됐으면’ 하고 바란 적 솔직히 있지?" },
  장성살: { line: "앞장선 만큼 견제가 붙는다", talk: "동네 일 앞장서서 다 해 놨더니, 고맙단 말보다 ‘왜 그렇게 했어’가 먼저 와." },
  반안살: { line: "자리 욕심이 시비를 부른다", talk: "누가 어느 자리 맡느냐 얘기만 나오면, 가만있던 네 이름이 꼭 같이 오르내려." },
};
const SINSAL_KNOT_DEFAULT = { line: "늘 비슷한 데서 비슷한 일로 걸린다", talk: "작년 이맘때 속 끓이던 일이, 올해 또 이름만 바꿔 와 있어." };
/** 일간 신강약 — 강·중화·약 셋 다 매듭이 된다(실제 값). */
const STRENGTH_KNOT = {
  strong: { line: "혼자 다 짊어지느라 남한테 맡길 줄을 모른다", talk: "집에선 네가 없으면 뭐가 어디 있는지 아무도 몰라." },
  balanced: { line: "어느 쪽으로도 안 쏠려 한 방이 늦게 터진다", talk: "‘넌 뭘 제일 잘해?’ 물으면, 이상하게 한 번에 대답이 안 나와." },
  weak: { line: "버텨 줄 글자가 적어 남의 말 한마디에 흔들린다", talk: "옷 하나 사도 누가 ‘그거 별로다’ 하면, 그 옷은 옷장에서 안 나와." },
} as const;
/** 일주 12운성 — 원국 표(chartRows)의 일주 칸 값 */
const FORTUNE_KNOT: { names: string[]; line: string; talk: string }[] = [
  { names: ["장생", "관대", "건록", "제왕"], line: "힘이 넘쳐 쉴 때를 놓친다", talk: "휴가 가서도 일 생각에 휴대폰을 못 내려놔." },
  { names: ["목욕"], line: "마음이 쉽게 달아올랐다 식는다", talk: "운동 1년 치 끊어 놓고 석 달 다닌 적, 한 번은 있지?" },
  { names: ["쇠", "병"], line: "남 챙기느라 제 몫은 뒤로 밀린다", talk: "남 일 봐주다 보면, 네 일은 꼭 밤 열한 시에 시작해." },
  { names: ["사", "묘", "절"], line: "한번 꺾이면 다시 일어나기까지 오래 걸린다", talk: "한번 서운했던 가게는, 몇 년이 지나도 그 앞을 돌아서 가." },
  { names: ["태", "양"], line: "남이 짜 준 판 안에서 더 편하다", talk: "여행도 누가 일정 짜 주면, 군말 없이 제일 잘 따라다녀." },
];
/** W36 — 한쪽에 뭉친 십성 매듭은 뭉친 갈래마다 다르게(대장 「三이 세 사람 모두 똑같다」). talk 는 줄을 되풀이하지 않고 생활 장면으로 한 걸음 더. */
const CROWD_KNOT: Record<(typeof SIPSEONG_GROUPS)[number]["key"], { line: string; talk: string }> = {
  bigyeop: { line: "나랑 닮은 사람과 자꾸 한자리를 다툰다", talk: "같은 걸 노리는 사람이 꼭 네 가까이에 하나 있어. 친한 사이라 더 말을 못 하고." },
  siksang: { line: "벌여 놓은 일은 많은데 끝맺은 일이 적다", talk: "휴대폰 메모장에 ‘해 볼 것’ 목록만 몇 년째 길어지고 있지?" },
  jaeseong: { line: "셈할 게 많아 마음 놓고 쉬는 날이 없다", talk: "누워서도 이번 달 나갈 돈을 손가락으로 세고 있어." },
  gwanseong: { line: "지켜야 할 게 많아 내 뜻은 늘 뒤로 미룬다", talk: "하고 싶은 걸 말하면 ‘그 나이에?’ 소리부터 들을까 봐, 먼저 입을 닫아." },
  inseong: { line: "생각이 많아 시작이 늘 한 박자 늦는다", talk: "알아보기만 몇 달 하다가, 남이 먼저 해 버린 걸 본 적 있지?" },
};
const CROWD_KNOT_DEFAULT = { line: "한쪽 글자만 쓰다 보니 다른 칸이 빈다", talk: "늘 하던 방식대로만 하다가, 새로 해 볼 일은 해마다 내년으로 넘어가." };

export const KNOT_NO = ["一", "二", "三", "四", "五", "六"] as const;

/** W41 — 무료 四~六 에서 끊는 자리: 보이는 앞 토막(줄 원문의 앞부분). 뜻이 궁금해지는 데까지만 보이고, 가린 뒤쪽은 짐작되지 않게.
 *  열쇠는 매듭 줄(line) 원문 — 위 표의 줄이 하나라도 빠지면 시험이 잡는다. */
export const KNOT_PEEK: Record<string, string> = {
  // 비거나 하나뿐인 오행(KNOT_MEANING)
  "통장에 들어온 돈이 한 달을 못 버틴다": "통장에 들어온 돈이",
  "정해 줄 사람이 없으면 결정이 자꾸 밀린다": "정해 줄 사람이 없으면",
  "할 말이 목까지 차올랐다가 멈춘다": "할 말이 목까지",
  "도와 달라는 말이 제일 늦게 나온다": "도와 달라는 말이",
  "내 편이 돼 줄 사람이 늘 모자라다": "내 편이 돼 줄 사람이",
  // 살(SINSAL_KNOT)
  "짐을 풀 만하면 또 싸게 된다": "짐을 풀 만하면",
  "잘해 놓고도 마지막 한마디로 점수를 깎인다": "잘해 놓고도 마지막 한마디로",
  "원치 않는 눈길까지 같이 끌려온다": "원치 않는 눈길까지",
  "가까운 사이일수록 마음 소모가 크다": "가까운 사이일수록",
  "혼자 파고들다 사람과 멀어진다": "혼자 파고들다",
  "급하게 움직이다 손해를 본다": "급하게 움직이다",
  "도장 찍는 자리에서 발목이 잡힌다": "도장 찍는 자리에서",
  "뜻밖의 일에 계획이 엎어진다": "뜻밖의 일에",
  "주소를 고쳐 적는 일이 남보다 잦다": "주소를 고쳐 적는 일이",
  "마음이 먼저 앞서 일을 그르친다": "마음이 먼저 앞서",
  "될 듯하다가 막판에 막힌다": "될 듯하다가 막판에",
  "몸도 사람도 쉽게 지친다": "몸도 사람도",
  "앞장선 만큼 견제가 붙는다": "앞장선 만큼",
  "자리 욕심이 시비를 부른다": "자리 욕심이",
  "늘 비슷한 데서 비슷한 일로 걸린다": "늘 비슷한 데서",
  // 충
  "내가 가겠다는 쪽마다 꼭 반대가 붙는다": "내가 가겠다는 쪽마다",
  // 한쪽에 뭉친 십성(CROWD_KNOT)
  "나랑 닮은 사람과 자꾸 한자리를 다툰다": "나랑 닮은 사람과",
  "벌여 놓은 일은 많은데 끝맺은 일이 적다": "벌여 놓은 일은 많은데",
  "셈할 게 많아 마음 놓고 쉬는 날이 없다": "셈할 게 많아",
  "지켜야 할 게 많아 내 뜻은 늘 뒤로 미룬다": "지켜야 할 게 많아",
  "생각이 많아 시작이 늘 한 박자 늦는다": "생각이 많아",
  "한쪽 글자만 쓰다 보니 다른 칸이 빈다": "한쪽 글자만 쓰다 보니",
  // 가장 최근 대운 · 한쪽에 몰린 오행
  "새 판에 발이 맞기까지 시간이 걸린다": "새 판에 발이 맞기까지",
  "센 쪽만 쓰다 보니 다른 칸이 굳는다": "센 쪽만 쓰다 보니",
  // 신강약(STRENGTH_KNOT)
  "혼자 다 짊어지느라 남한테 맡길 줄을 모른다": "혼자 다 짊어지느라",
  "어느 쪽으로도 안 쏠려 한 방이 늦게 터진다": "어느 쪽으로도 안 쏠려",
  "버텨 줄 글자가 적어 남의 말 한마디에 흔들린다": "버텨 줄 글자가 적어",
  // 일주 12운성(FORTUNE_KNOT)
  "힘이 넘쳐 쉴 때를 놓친다": "힘이 넘쳐",
  "마음이 쉽게 달아올랐다 식는다": "마음이 쉽게",
  "남 챙기느라 제 몫은 뒤로 밀린다": "남 챙기느라",
  "한번 꺾이면 다시 일어나기까지 오래 걸린다": "한번 꺾이면",
  "남이 짜 준 판 안에서 더 편하다": "남이 짜 준 판",
};
/** 가린 자리 막대 — 원문 길이를 드러내지 않게 자리(四·五·六)마다 모양을 정해 둔다(시안2 그대로) */
export const KNOT_MASK = ["███ █████", "████ ███", "██ ████"] as const;
/** 四 다음 대운 줄의 앞 토막 — 뒤는 「██살」 */
export const NEXT_DAEUN_PEEK = "네 판이 다시 바뀌는 나이,";

/** 무료 매듭 줄이 채움 줄이던 자리를 여는 장 — 차례대로 쓴다(유료 ③ promise.ts 와 무료 符 카드가 같은 차례).
 *  무료는 그 장의 목차 질문을 보여 주고(가린 척하지 않는다), 유료 ③ 은 그 장의 한 줄 결론으로 연다. */
export const KNOT_FILLER_CHAPTERS: readonly { no: number; title: string }[] = [
  { no: 5, title: "돈이 새는 해와 선택이 따로 있다." },
  { no: 12, title: "같은 일로 또 부딪히는 고리가 있다." },
  { no: 14, title: "막히는 때를 넘기는 길이 정해져 있다." },
  { no: 9, title: "돈이 새는 거래 습관이 있다." },
  { no: 3, title: "속이 터지기 전 신호가 있다." },
  { no: 6, title: "밀 달과 미룰 달이 갈린다." },
];
/** j 번째 채움 줄 자리의 유료 목차 질문(「돈이 새는 해엔 무엇을 조심할까?」) */
export function knotFillerAsk(j: number, focusYear?: number): string {
  const ch = KNOT_FILLER_CHAPTERS[j % KNOT_FILLER_CHAPTERS.length];
  const title = GRADE_REPORT_OUTLINE.flatMap((p) => [...p.solved])[ch.no - 1] ?? "";
  return gradeTocAsk(title, focusYear);
}

/** 무료 符 카드 四~六 한 줄 — 앞 토막 + 막대(+ 뒤에 붙는 글자) 또는 목차 질문. 원문 뒤쪽은 담지 않는다. */
export type KnotLocked = { peek: string; mask: string; after: string } | { ask: string };
/** slot = 四~六 안 자리(0~2), fillerNo = 이 줄 앞까지 나온 채움 줄 수 */
export function knotLocked(row: GradeKnot, slot: number, fillerNo: number, focusYear?: number): KnotLocked {
  if (row.filler) return { ask: knotFillerAsk(fillerNo, focusYear) };
  if (row.kind === "nextDaeun") return { peek: NEXT_DAEUN_PEEK, mask: "██", after: "살" };
  const peek = KNOT_PEEK[row.line] ?? row.line.split(" ").slice(0, 2).join(" ");
  return { peek, mask: KNOT_MASK[slot] ?? KNOT_MASK[0], after: "" };
}
/** 계산할 재료가 모자라 채운 줄 — 무료에선 늘 흐린 자리(四~六)에만 들어간다. */
export const KNOT_FILLER = { title: "이 줄은 전체 풀이에서 연다.", line: "흐려 둔 한 줄이 아직 남았다" } as const;

export type GradeKnot = { title: string; line: string; talk?: string; filler?: true; kind?: "nextDaeun" };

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
        line: meaning.line, talk: TALK2_ELEMENTS.includes(target.key as ElementKey) ? meaning.talk2 : meaning.talk,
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
    line: "내가 가겠다는 쪽마다 꼭 반대가 붙는다", talk: "큰맘 먹고 뭘 시작하려는 주엔, 꼭 집안에 일이 하나 생겨서 발이 묶여.",
  });
  const rarity = grade.rarity ?? null;
  const topSip = (args.sipseongCounts ?? []).reduce<{ label: string; count: number } | null>((a, b) => (!a || b.count > a.count ? b : a), null);
  const crowd = rarity && rarity.sipseongCount >= 3 ? { label: rarity.sipseong, count: rarity.sipseongCount }
    : topSip && topSip.count >= 3 ? { label: topSip.label, count: topSip.count } : null;
  if (crowd) {
    const group = SIPSEONG_GROUPS.find(g => g.label === crowd.label || (g.names as readonly string[]).includes(crowd.label));
    rows.push({
      title: `${crowd.label} ${countKo(crowd.count)} 글자가 한쪽에 뭉쳐 있다.`,
      ...(group ? CROWD_KNOT[group.key] : CROWD_KNOT_DEFAULT),
    });
  }
  const birthYear = Number(/^(\d{4})/.exec(args.birthDate ?? "")?.[1] ?? 0);
  const nowYear = args.nowYear ?? new Date().getFullYear();
  const daeun = (grade.daeunAll?.length ? grade.daeunAll : grade.daeunYears ?? []).slice().sort((a, b) => a - b);
  const recentDaeun = birthYear ? daeun.filter(y => y <= nowYear).pop() : undefined;
  const recentAge = recentDaeun ? recentDaeun - birthYear + 1 : 0;
  const next = birthYear ? daeun.find(y => y > nowYear) : undefined;
  if (recentDaeun && recentAge >= 15) {
    rows.push({
      title: `${recentAge}세 무렵 대운 판이 새로 깔렸다.`,
      line: "새 판에 발이 맞기까지 시간이 걸린다",
      talk: `${koAge(recentAge)} 무렵에 판이 한 번 갈렸어. 일이든 사는 곳이든, 그 무렵 크게 바뀐 게 하나는 있을 거야.${next ? "\n다음 판은 ██살에 깔려." : ""}`,
    });
  }
  const strongest = total > 0 ? grade.ohaeng.reduce<(typeof grade.ohaeng)[number] | null>((a, b) => (!a || b.count > a.count ? b : a), null) : null;
  if (!crowd && strongest && strongest.count >= 3) rows.push({
    title: `${strongest.ko}(${strongest.hanja})${josa(strongest.ko, "이", "가")} ${strongest.count}글자로 한쪽에 몰렸다.`,
    line: "센 쪽만 쓰다 보니 다른 칸이 굳는다", talk: "늘 가던 식당, 늘 시키던 메뉴. 새 데 가자 하면 괜히 피곤해.",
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
    rows.push({ title: `${otherEmpty.ko}(${otherEmpty.hanja})도 한 글자가 없다.`, line: meaning.line,
      talk: TALK2_ELEMENTS.includes(otherEmpty.key as ElementKey) ? meaning.talk2 : meaning.talk });
  }
  // W41 — 다음 대운이 있으면 四 자리. 나이는 유료 대운 연표와 같은 세는 나이(해 − 태어난 해 + 1). 一~三 이 다 찬 사람만(一~三 에 나이가 드러나지 않게).
  if (next && rows.length >= 3) {
    const nextAge = next - birthYear + 1;
    rows.splice(3, 0, { title: `${next}년, ${nextAge}세에 대운 판이 다시 깔린다.`, line: `${NEXT_DAEUN_PEEK} ${nextAge}살`, kind: "nextDaeun" });
  }
  while (rows.length < KNOT_NO.length) rows.push({ ...KNOT_FILLER, filler: true });
  return rows.slice(0, KNOT_NO.length);
}
