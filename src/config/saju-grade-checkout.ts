// 가격은 무료 결과·주문 생성·입금 검증에 공통 사용한다.
export const SAJU_GRADE_PRICE = 34_900;
// 10,000원 쿠폰: 서버가 서명한 쿠폰 토큰이 있을 때만 이 금액이 허용된다.
export const SAJU_GRADE_COUPON_CODE = "MYEONGUNROK10000";
export const SAJU_GRADE_COUPON_DISCOUNT = 10_000;
export const SAJU_GRADE_COUPON_PRICE = SAJU_GRADE_PRICE - SAJU_GRADE_COUPON_DISCOUNT;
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
