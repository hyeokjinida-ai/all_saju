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
  "「자세히 보기」는 궁금한 장만 펼쳐 보세요.",
] as const;

const DIRECTIONS: string[] = [
  // 1부 나를 알아보기
  "재능 지표 상위 1~2개와 가장 많은 십성을 근거로, 그 재주가 어디서 돈이 되는지 콕 집는다.",
  "비겁·인성 개수와 신강도(관계 쪽 신살이 있으면 그것도)를 근거로, 사람 일을 떠안다 지치는 장면과 거리 두는 규칙 하나.",
  "신강도·가장 많은 오행·없는 기운을 근거로, 스트레스가 터지기 전 신호와 진정법(용신 기운을 생활로 채우기) 하나.",
  // 2부 타이밍의 기술
  "지금 대운, 재물이 크게 오르는 해를 근거로 언제 오르는지 콕 집고, 그 전에 준비할 것 하나. 무료 결과가 가려 둔 「가장 크게 오르는 해」를 채운다.",
  "돈이 새기 쉬운 해(조심할 해)와 재성 개수를 근거로, 그 해에 새는 선택과 막는 규칙 하나. 조심할 해가 없으면 해를 지어내지 말고 새는 습관으로 쓴다.",
  "앞으로 12달의 추진할 달·피할 달을 근거로 시험·이직·계약을 어느 달에 밀고 어느 달에 미룰지. 달은 사실 묶음에 적힌 달만.",
  // 3부 재물과 직업
  "가장 많은 십성·재능 지표 상위·일 쪽 신살(있으면)을 근거로, 몰입하며 돈이 되는 일과 소모되는 일을 가른다.",
  "사실 묶음의 「사업이냐 조직이냐(판정)」을 그대로 단정하고 근거를 댄다. 판정 쪽에서 잡아야 할 자리 하나.",
  "재성·비겁 개수와 재물그릇 점수를 근거로, 돈이 새는 거래 습관(빌려주기·동업·말로 한 약속 같은 것)과 지키는 규칙 하나.",
  // 4부 관계와 연애
  "짝의 결과 도화·홍염(있으면), 여자는 관성·남자는 재성 개수를 근거로 끌리는 사람과 조심할 사람. 연애 상태를 모르니 조건형으로.",
  "인연이 크게 움직이는 해와 들어오기 좋은 달을 근거로 만남·결혼에 좋은 시기를 콕 집는다. 결혼·자녀·배우자 유무는 단정하지 않는다.",
  "사실 묶음의 「관계에서 되풀이되는 버릇(판정)」을 그대로 쓰고, 갈등이 되풀이되는 고리와 끊는 말 한마디.",
  // 5부 실천 전략
  "오행 개수·없는 기운·용신(색·방향)을 근거로 지금 채워야 할 기운과 생활 습관. 무료 결과가 가려 둔 「지금 채워야 할 기운」을 채운다.",
  "신살 목록을 근거로, 흉살이 있으면 그 살이 움직일 때의 대처를, 없으면 귀인·기운을 쓰는 법을.",
  "기준 해, 지금 대운, 다음 대운 시작 해, 용신을 근거로 10년 흐름을 한 번에 정리하고 올해 할 한 가지를 못 박는다.",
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

/** 결제 화면(/pay) 「잠긴 풀이 4종」 이름 — 순서가 무료 grade.secrets 와 같다. */
export const SECRET_LABELS = [
  { key: "ilgan", label: "일간의 의미" },
  { key: "ohaeng", label: "오행의 작용" },
  { key: "sinsal", label: "신살의 발현" },
  { key: "sipseong", label: "십성의 흐름" },
] as const;
