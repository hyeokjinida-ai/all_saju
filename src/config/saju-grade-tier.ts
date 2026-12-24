// 등급 자리 넷 — 결제 화면 맨 위(PayTier)와 산 뒤 첫 화면(GradeTierOpen)이 같이 쓴다. 순서·이름은 lib/saju/grade.ts TIERS 의 앞 넷과 같다(시험이 맞춰 본다).
// 12/24 형님 「최소한 3등급은 나와야」 + 뮤즈 안(실제로 나오는 자리만 걸고, 숫자 대신 이름을 앞세운다).
export const SAJU_GRADE_ANIMALS = ["용", "봉황", "호랑이", "거북"] as const;

/** 산 뒤 첫 화면 두 줄. */
export const GRADE_TIER_SAY: readonly (readonly [string, string])[] = [
  ["근데 왜 아직", "그만큼 못 누렸을까?"],
  ["높이 날 자리인데", "왜 여태 못 날았을까?"],
  ["힘은 있는데,", "막힌 데가 있어."],
  ["한 끗이 막혀서", "못 올라간 자리야."],
];

/** 손님에게 여는 자리의 점수선 — 3등급을 61점부터로 넓혔다. 저장된 풀이 600건 기준 1등급 72 · 2등급 134 · 3등급 387 · 4등급 7.
 *  점수로만 정한다(사람마다 올려 주지 않는다). 유형 이름은 grade.ts TIERS 그대로라 저장된 풀이 글과 어긋나지 않는다. */
const OPEN_MIN = [90, 82, 61] as const;
export function gradeOpenTier(score: number): number {
  const i = OPEN_MIN.findIndex((min) => score >= min);
  return i < 0 ? 4 : i + 1;
}
/** 이 시각 전에 만들어진 풀이는 그때 본 등급 그대로 연다. 올릴 때 배포 시각으로 맞춘다. */
export const GRADE_OPEN_FROM = "2026-12-24T14:20:00+09:00";
