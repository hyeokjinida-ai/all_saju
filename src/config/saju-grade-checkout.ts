// 가격은 무료 결과·주문 생성·입금 검증에 공통 사용한다.
export const SAJU_GRADE_PRICE = 34_900;
// 10,000원 쿠폰: 서버가 서명한 쿠폰 토큰이 있을 때만 이 금액이 허용된다.
export const SAJU_GRADE_COUPON_CODE = "MYEONGUNROK10000";
export const SAJU_GRADE_COUPON_DISCOUNT = 10_000;
export const SAJU_GRADE_COUPON_PRICE = SAJU_GRADE_PRICE - SAJU_GRADE_COUPON_DISCOUNT;
// 쿠폰 화면 스위치 — 코드 상수(env 아님). 2026-12-22 형님 「따라해」: 천기문 사주 등급(v9) 실측엔
// 랜딩 쿠폰 창·하단 결제 바가 없고, 무료 결과·결제 단계에 쿠폰·할인·지운 값이 없다(34,900원 하나).
// false = 랜딩 쿠폰 창 자동 뜸·하단 「바로 결제하기」 바를 그리지 않고, /pay 「정상가」 줄은 실제 할인이 있을 때만 그린다.
// 서버 쿠폰 발급·검증, 주문·결제 금액, 구매 신호는 그대로 둔다 — 이미 받은 쿠폰 토큰은 계속 24,900원으로 통한다.
// 되돌리려면 true 한 줄.
export const SAJU_GRADE_COUPON_UI = false;
export const CHECKOUT_MODE: "manual" | "live" = "manual";
export function gradeCheckoutMode(): "manual" | "live" {
  const mode = process.env.SAJU_GRADE_CHECKOUT_MODE;
  return mode === "manual" || mode === "live" ? mode : process.env.VERCEL ? "live" : "manual";
}
export const GRADE_CHAPTERS = [
  ["이 유형이 돈으로 터지는 시기", "대운의 전환점과 돈을 지키는 준비"],
  ["이 유형이 직업에서 빛나는 자리", "잠재력에 맞는 업무와 선택 기준"],
  ["연애에서 이 유형이 작동하는 방식", "관계의 강점과 경계 세우기"],
  ["기운을 깎아먹는 흉살 피하는 법", "확인된 신살과 생활 속 대처"],
  ["운을 한 칸 올리는 10년 로드맵", "부족한 오행과 단계별 실천"],
] as const;
