// 사주 등급 15장 — 결과지 뼈대(부·장 제목, 장마다 쓸 범위, 데이터 카드 종류, ★ 딱지).
// 제목은 무료 결과의 잠긴 목차(GRADE_REPORT_OUTLINE)를 **그대로** 가져다 쓴다 — 결제 전에 본 제목과 한 글자도 다르면 안 된다.
// v3(2026-12-22): 장마다 말풍선 3~4개 + 계산 카드 1개 + 한 줄 결론 + 직언 + 자세히 보기(접힘) + 다음 장 예고.
import { GRADE_REPORT_OUTLINE } from "@/lib/saju/grade-reading";

export const PART_HANJA = ["第 1 部", "第 2 部", "第 3 部", "第 4 部", "第 5 部"] as const;
export const PART_SUB = ["성격 · 기질 · 장단점", "돈이 열리는 시기", "맞는 일과 돈을 지키는 법", "끌리는 인연과 관계의 해법", "흉살 대처 · 10년 로드맵"] as const;

/** 데이터 카드 종류 — 전부 코드가 사실 묶음으로 채운다(cards.ts). */
export type CardKind =
  | "bars" | "distance" | "stress" | "timeline" | "years" | "months12" | "work" | "versus"
  | "sip5" | "partner" | "inyeonTimeline" | "conflict" | "ohaeng5" | "sinsal" | "roadmap3";

export type ChapterPlan = {
  no: number;
  part: number;
  title: string;
  star: boolean;
  card: CardKind;
  /** 이 장이 다룰 범위와 근거 — 프롬프트에 그대로 들어간다 */
  direction: string;
};

/** 목차 「★ 꼭 읽어」 — 돈이 열리는 해(4)·조심할 해(5)·올해의 한 가지(15). 고정값(대장 지시 12/22). */
export const STAR_CHAPTERS = [4, 5, 15] as const;

/** 자세히 보기를 500~700자로 두껍게 쓰고 화면에서 펼친 채 보여 주는 장(W15 — ★ 4·5·15 + 9장 돈 새는 습관). */
export const DEEP_CHAPTERS = [4, 5, 9, 15] as const;
/** 「그래서 이렇게」 세 줄을 넣는 장(W15 — ★장 + 돈 장 1·7·8·9 · W26 13장 — 무료가 잠가 둔 「매일 채우는 습관」). */
export const TODO_CHAPTERS = [1, 4, 5, 7, 8, 9, 13, 15] as const;
/** 한 줄 결론에 해나 달 숫자가 꼭 있어야 하는 장(W15). */
export const DATED_ONE_LINE = [4, 5, 6, 11, 15] as const;
export const isDeep = (no: number) => (DEEP_CHAPTERS as readonly number[]).includes(no);
export const hasTodo = (no: number) => (TODO_CHAPTERS as readonly number[]).includes(no);

/** 「바쁘면 여기만」 세 줄 — 이름과 장 번호는 고정, 글만 AI가 쓴다. */
export const SKIM_LINES = [
  { no: 4, label: "돈이 열리는 해" },
  { no: 5, label: "조심할 해" },
  { no: 15, label: "지금 할 한 가지" },
] as const;

/** 들어가며 「이 풀이 읽는 법」 — 고정 문구(손님마다 같다). */
export const HOWTO_LINES = [
  "바쁘면 맨 위 「바쁘면 여기만」 세 줄과 ★ 붙은 장만 보세요.",
  "장마다 형광펜 한 줄이 결론이에요. 그 줄만 따라가도 돼요.",
  "★ 장은 풀이를 펼쳐 뒀어요. 나머지는 궁금한 장만 「자세히 보기」를 눌러요.",
] as const;

const DIRECTIONS: string[] = [
  // 1부 나를 알아보기
  "재능 지표 상위 1~2개와 가장 많은 십성을 근거로, 그 재주가 어디서 돈이 되는지 콕 집는다.",
  "비겁·인성 개수와 신강도(관계 쪽 신살이 있으면 그것도)를 근거로, 사람 일을 떠안다 지치는 장면과 거리 두는 규칙 하나.",
  "신강도·가장 많은 오행·없는 기운을 근거로, 스트레스가 터지기 전 신호와 진정법(용신 기운을 생활로 채우기) 하나.",
  // 2부 타이밍의 기술
  "지금 대운(손님 말 표의 「지금 시기」), 재물이 크게 오르는 해, 앞으로 5년 세운을 근거로 몇 년에 오르고 그 전 해마다 무엇을 할지. 무료 결과가 가려 둔 「가장 크게 오르는 해」를 채운다. years 에 앞으로 5년 해마다 할 일 한마디를 쓴다.",
  "돈이 새기 쉬운 해(조심할 해)와 돈 들어오는 문(손님 말 표)을 근거로, 그 해에 새는 선택과 막는 규칙. 조심할 해가 없으면 해를 지어내지 말고 새는 습관으로 쓴다. stops 에 「이런 제안이 오면 멈춰」 3가지를 쓴다.",
  "앞으로 12달의 추진할 달·피할 달을 근거로 시험·이직·계약을 어느 달에 밀고 어느 달에 미룰지. 달은 사실 묶음에 적힌 달만.",
  // 3부 재물과 직업
  "가장 많은 십성·재능 지표 상위·일 쪽 신살(있으면)을 근거로, 몰입하며 돈이 되는 일과 소모되는 일을 가른다.",
  "사실 묶음의 「사업이냐 조직이냐(판정)」을 그대로 단정하고 근거를 댄다. 판정 쪽에서 잡아야 할 자리 하나.",
  "돈 들어오는 문·내 편과 손 벌리는 사람(손님 말 표)과 재물그릇 점수를 근거로, 돈이 새는 거래 습관(빌려주기·보증·동업·카톡으로 한 약속 같은 것)을 장면별로 짚고 지키는 규칙을 못 박는다.",
  // 4부 관계와 연애
  // W49·W50 — 10장은 무료 장면 「근데 네 앞을 / 누가 막고 서 있네」 · 「“{앞 토막} ██” 이 말을 자주 해」의 답. 유형은 코드 표(grade-binder.ts), 글은 그 유형을 그대로 받는다.
  "무료에서 가려 둔 「네 앞을 막은 사람」에 먼저 답한다. 사실 묶음의 「네 앞을 막은 사람」 유형을 그대로 쓰고(다른 유형을 지어내지 않는다), 한 사람을 짚지 말고 「이런 말을 자주 하는 사람」으로 그린다 — 첫 말풍선에서 도사가 무료에서 뒷부분을 가린 그 첫 말을 끝까지 그대로 짚어 준다. 한 줄 결론은 그 사람을 알아보는 말, 직언은 그 말이 오면 먼저 할 말(비켜서게 하는 법) 그대로. 그 사람 칸(자주 하는 말·어디 사람·어떤 사람·비켜서게 하는 법)은 화면 맨 앞에 따로 붙으니 자세히 보기에서 되풀이하지 않는다. 자세히 보기 첫 문단은 그 사람이 네 앞을 막아서는 장면, 둘째 문단은 끌리는 사람(짝의 결·도화·홍염이 있으면 그것, 여자는 관성·남자는 재성 개수)을 조건형으로 짧게(두 문단 합쳐 350자 안쪽). 만나는 해·달은 11장 몫이라 10장엔 쓰지 않는다. 관계를 끊으라고 하지 않는다. 줄·밧줄·「묶였다」 같은 비유는 쓰지 않는다.",
  "10장의 「네 앞을 막은 사람」을 받아 「그럼 네 길 터 줄 사람은 언제 오는지」로 연다(첫 말풍선이 그 물음). 인연이 크게 움직이는 해와 들어오기 좋은 달을 근거로 그 사람이 들어오는 때와 만남·결혼에 좋은 시기를 콕 집는다. 결혼·자녀·배우자 유무는 단정하지 않는다.",
  "사실 묶음의 「관계에서 되풀이되는 버릇(판정)」을 그대로 쓰고, 갈등이 되풀이되는 고리와 끊는 말 한마디.",
  // 5부 실천 전략
  "오행 개수·없는 기운·용신(색·방향)과 사실 묶음의 「지금 채워야 할 기운」을 근거로, 무료 결과가 잠가 둔 「그 기운을 어떻게 채우는지」에 바로 답한다. 한 줄 결론은 그 기운을 채우는 매일 습관 하나, todo 는 매일 채우는 습관 두 가지와 하지 말 것 하나(생활 말로).",
  "신살 목록을 근거로, 흉살이 있으면 그 살이 움직일 때의 대처를, 없으면 귀인·기운을 쓰는 법을.",
  "기준 해, 지금 시기와 다음 시기(손님 말 표), 채울 기운을 근거로 10년을 한 번에 정리하고 기준 해에 할 한 가지를 못 박는다. steps 에 그 한 가지를 달별 순서 3단계(언제까지 무엇을)로 쓴다. 달은 사실 묶음의 추진할 달·피할 달만.",
];

const CARDS: CardKind[] = [
  "bars", "distance", "stress",
  "timeline", "years", "months12",
  "work", "versus", "sip5",
  "partner", "inyeonTimeline", "conflict",
  "ohaeng5", "sinsal", "roadmap3",
];

export const CHAPTER_PLANS: ChapterPlan[] = GRADE_REPORT_OUTLINE.flatMap((part, pi) =>
  part.solved.map((title, ci) => {
    const idx = pi * 3 + ci;
    const no = idx + 1;
    return { no, part: pi + 1, title, star: (STAR_CHAPTERS as readonly number[]).includes(no), card: CARDS[idx], direction: DIRECTIONS[idx] };
  }),
);

export const PART_TITLES: string[] = GRADE_REPORT_OUTLINE.map((p) => p.title);

/** 옛 「잠긴 풀이 4종」 이름(W26 전 저장본에만 있다). 지금 잠긴 넷은 grade-paywall.ts gradeLockedHeads · 유료 화면은 promise.ts. */
export const SECRET_LABELS = [
  { key: "ilgan", label: "일간의 의미" },
  { key: "ohaeng", label: "오행의 작용" },
  { key: "sinsal", label: "신살의 발현" },
  { key: "sipseong", label: "십성의 흐름" },
] as const;
