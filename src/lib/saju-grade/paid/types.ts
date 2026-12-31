// 사주 등급 유료 결과지 — v3 「짧은 유료 웹툰」 구조(2026-12-22 형님: 「그 정도로 길지 않아도 되겠다」).
// 이 JSON 한 덩어리가 saju_results.interpretation_md 맨 앞 HTML 주석 안에 담기고, 뒤에 같은 내용의 마크다운이 붙는다(markdown.ts).
// 숫자(점수·개수·연도·달)는 전부 코드가 계산해 넣는다. AI는 말풍선·한 줄·직언·자세히 보기·예고·편지 글만 쓴다.
import type { FamilyVoice } from "@/lib/saju-grade/family-voice";

export type Speaker = "dosa" | "guest";

/** 말풍선 — slot 은 그 장 말풍선 장면의 그림 칸 번호(1~3). 하나에 40자 이내. */
export type Bubble = { slot: 1 | 2 | 3; speaker: Speaker; text: string };

/** 데이터 카드 — AI가 쓰지 않는다. 전부 사실 묶음에서 코드가 채운다. */
export type GradeCard =
  | { kind: "bars"; title: string; sub?: string; rows: [string, number, string][]; max?: number }
  | { kind: "timeline"; title: string; items: { when: string; label: string; state: "past" | "now" | "next" }[]; tip?: string }
  | { kind: "years"; title: string; items: { year: number; age: number | null; verdict: string; tone: "up" | "flat" | "down" }[]; tip?: string }
  | { kind: "months12"; title: string; legend: [string, string][]; items: { label: string; cls: "추진" | "점검" | "피함" }[]; tip?: string }
  | { kind: "sip5"; title: string; sub?: string; items: [string, number, string, string][]; tip?: string }
  | { kind: "ohaeng5"; title: string; sub?: string; items: [string, string, number, string][]; tip?: string }
  | { kind: "sinsal"; title: string; items: [string, string, string][]; tip?: string }
  | { kind: "roadmap3"; title: string; items: [string, string, string][]; tip?: string }
  | { kind: "ilgan"; title: string; hanja: string; ko: string; element: string; strength: string; line: string }
  /** 이름-값 표 — 거리·스트레스·일·인연·갈등처럼 그래프로 그릴 숫자가 적은 장 */
  | { kind: "facts"; title: string; rows: [string, string][]; tip?: string }
  /** 신강·신약 게이지 */
  | { kind: "gauge"; title: string; level: number | null; max: number; left: string; right: string; label: string; tip?: string }
  /** 둘 중 어느 쪽 — 사업이냐 조직이냐 */
  | { kind: "versus"; title: string; left: { label: string; score: number }; right: { label: string; score: number }; verdict: string; tip?: string };

/** 「그래서 이렇게」 세 줄(W15) — 할 것 2줄(✓) + 하지 말 것 1줄(✕). 카드 아래·한 줄 결론 위. ★ 4·5·15장과 돈 장(1·7·8·9장)만. */
export type GradeTodo = { do: string[]; dont: string };

/**
 * ★장 덧칸(W15) — 카드 옆에 붙는 「그래서 언제 뭘」. 해·나이·길흉은 코드 값, AI는 행동 한마디만 쓴다.
 *  yearPlan(4장): 앞으로 5년 해마다 한 줄 · stops(5장): 「이런 제안이 오면 멈춰」 3가지 · steps(15장): 올해 할 일 하나 + 달별 순서 3단계
 *  binder(10장, W49·W50): 네 앞을 막은 사람 — 자주 하는 말 셋·어디 사람·어떤 사람·비켜서게 하는 법(W50부터 10장 맨 앞)
 */
export type GradeExtra =
  | { kind: "yearPlan"; title: string; items: { year: number; age: number | null; verdict: string; tone: "up" | "flat" | "down"; tag: string; act: string; best?: boolean }[] }
  | { kind: "stops"; title: string; items: string[] }
  | { kind: "steps"; title: string; goal: string; items: { when: string; what: string }[] }
  /** W49·W50 10장 「네 앞을 막은 사람」 — 칸 글은 전부 코드 표(grade-binder.ts) 그대로. AI는 장 글만 이 유형에 맞춰 쓴다.
   *  W49 전 저장본엔 없다(화면은 그대로). */
  | { kind: "binder"; title: string; type: string; who: string; where: string; says: string[]; first: string; dont: string; /** 무료 장면 큰 글자 앞 토막(says[0] 머리) */ front?: string };

/** 장 하나. 생성 실패로 비어 있으면 pending=true(「도사가 아직 이 장을 쓰고 있어요」). */
export type GradeChapter = {
  no: number; // 1~15
  part: number; // 1~5
  title: string; // 무료 잠긴 목차와 한 글자도 다르지 않다(GRADE_REPORT_OUTLINE)
  star: boolean; // 목차 「★ 꼭 읽어」 — 4·5·15장 고정
  bubbles: Bubble[];
  card: GradeCard | null;
  /** 둘째 계산 카드(W15) — 15장 「올해 달력」(6장의 좋은 달·피할 달을 기준 해만) */
  card2?: GradeCard | null;
  todo?: GradeTodo;
  extra?: GradeExtra;
  one_line: string; // 한 줄 결론 — 형광펜
  jikeon: string; // 도사의 직언 — 시기와 행동 한 문장
  detail: string[]; // 「자세히 보기」 — 보통 장은 접힘 2문단, 깊은 장(DEEP_CHAPTERS)은 펼친 채 3~4문단
  bold: string[]; // detail 안에 글자 그대로 있는 낱말 2~3개
  next: string; // 다음 장 예고 내레이션
  /** W70 가족 풀이만 — 장 끝 「부모가 해 줄 한 가지」(어른 식구면 「곁에서 해 줄 한 가지」) 한 줄. 본인 풀이엔 없다 */
  help?: string;
  pending?: boolean;
};

export type GradePart = { no: number; hanja: string; title: string; sub: string; chapters: GradeChapter[] };

export type GradeSecret = {
  key: "ilgan" | "ohaeng" | "sinsal" | "sipseong";
  label: string; // 결제 화면 「잠긴 풀이 4종」 이름(일간의 의미 …)
  title: string; // 무료에서 잠겨 보이던 제목 그대로(grade.secrets)
  dosa: string; // 도사 한마디(반말)
  body: string; // 150~200자
  card: GradeCard; // 작은 그림 — 계산값
  pending?: boolean;
};

/** 「바쁘면 여기만」 — 줄마다 장 번호. W59부터 글은 다 쓴 4·5·15장의 한 줄에서 코드가 가져온다(요약과 본문의 해가 어긋나지 않게). */
export type GradeSkimLine = { no: number; label: string; text: string };

export type GradeIntro = { bubbles: Bubble[]; howto: string[]; pending?: boolean };

/** W59 맨 위 「왜 남들보다 뒤처지는 것 같지?」의 답 — 도사 말풍선 셋(찌르기 → 까닭 → 풀리는 때). 옛 저장본엔 없다(칸을 안 그린다). */
export type GradeWhy = { hit: string; reason: string; turn: string };

export type GradeLetter = { greeting: string; body: string; sign: string; pending?: boolean };

export type GradePaidSummary = {
  person: string;
  typeName: string;
  typeLine: string;
  /** 무료 「총 잠재력」 카드 숫자 — 유료 첫 카드(W26). 옛 저장본엔 없다(화면이 무료 함수로 다시 센다). */
  totalPotential?: number;
  /** 원국 지표 총점·상위 % — 기록용. 무료 화면에 없는 숫자라 결과 화면엔 안 쓴다(W26). */
  score: number;
  rankPercent: number;
  tierHeadline: string;
  ilju: string;
};

export type GradePaidResult = {
  version: "saju-grade-v3";
  createdAt: string;
  dosa: "m" | "f"; // 손님 성별의 반대 — 남자 손님이면 f(여자 도사)
  summary: GradePaidSummary;
  skim: GradeSkimLine[];
  intro: GradeIntro;
  /** W59 — 옛 저장본엔 없다 */
  why?: GradeWhy;
  /** W59 — 가장 큰돈이 들어오는 해 하나(코드가 고름: facts.ts wealth.best). 4장 큰 장면·잠긴 넷 ①·재물운 업셀이 같은 해를 쓴다. 옛 저장본엔 없다 */
  money?: { year: number; age: number | null };
  /** W26 전 저장본의 AI 잠긴 풀이 4종. 새 결과는 [] — 화면은 promise.ts 로 15장 대목을 보여 준다. */
  secrets: GradeSecret[];
  parts: GradePart[];
  letter: GradeLetter;
  /** W70 — 가족 카드로 산 풀이(for=family)만. 읽는 사람이 부모·식구라 화면 고정 글·부르는 말을 이 값으로 바꾼다. 본인 풀이엔 없다 */
  family?: FamilyVoice;
  /** 검사기 결과 요약(운영 로그용 — 화면에는 안 쓴다) */
  qa?: { rewrites: number; pending: number; calls: number; chars: number; warnings: string[] };
};
