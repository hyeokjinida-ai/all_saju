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

// 숨은 쿠폰 두 가지 — 천기문 v9 실측·번들 코드 그대로(2026-12-22 형님 「쿠폰 따라해」, W23g).
//  - exit:    결제 단계(/pay)에서 머뭇거림(아무 입력 없이 2분 · 다른 앱 갔다 3초~30분 안에 돌아옴 · 뒤로 가기 — 12/23부터 아무것도 안 눌렀어도)
//             → 15,000원 쿠폰(34,900 → 19,900), 3시간. 천기문 exp_pay_exit_return.
//  - revisit: 무료 결과를 본 기기가 30분 넘게 비웠다가 다시 옴 → 10,000원 선물(24,900), 3시간 + 마감 뒤 다시 오면 마지막 한 번.
//             천기문 exp_revisit_deadline_offer.
//  - landing: 예전 랜딩 쿠폰(10,000원, 30일). 화면은 꺼져 있고(SAJU_GRADE_COUPON_UI) 이미 받은 토큰만 계속 통한다.
// 금액은 서버가 서명 토큰의 종류로만 정한다(손님이 금액을 못 바꾼다). 둘 이상이면 할인이 큰 하나만.
// false = 두 숨은 쿠폰의 화면·발급을 끈다(이미 받은 토큰은 만료까지 통한다).
export const SAJU_GRADE_HIDDEN_COUPONS = true;
export const GRADE_HIDDEN_COUPON_MS = 3 * 60 * 60 * 1000;
export const GRADE_COUPON_KINDS = {
  landing: { code: SAJU_GRADE_COUPON_CODE, discount: SAJU_GRADE_COUPON_DISCOUNT, ttlMs: 30 * 24 * 60 * 60 * 1000 },
  exit: { code: "MYEONGUNROK-PAY15000", discount: 15_000, ttlMs: GRADE_HIDDEN_COUPON_MS },
  revisit: { code: "MYEONGUNROK-AGAIN10000", discount: 10_000, ttlMs: GRADE_HIDDEN_COUPON_MS },
  // family: 유료 결과지를 연 손님에게만 서버가 결과 화면에서 직접 내준다(쿠폰 받기 API 로는 못 받는다) — 자식·남편 등 가족 풀이 19,900원.
  family: { code: "MYEONGUNROK-FAMILY15000", discount: 15_000, ttlMs: 30 * 24 * 60 * 60 * 1000 },
} as const;
export type GradeCouponKind = keyof typeof GRADE_COUPON_KINDS;
export const GRADE_COUPON_KIND_LIST = Object.keys(GRADE_COUPON_KINDS) as GradeCouponKind[];
export const gradeCouponPrice = (kind: GradeCouponKind) => SAJU_GRADE_PRICE - GRADE_COUPON_KINDS[kind].discount;

// W62 결제 화면 「다른 분 풀이 견본」(첫 그림 칸 바로 아래, GradePaySample) — "a" 한 장 크게 · "b" 옆으로 넘기는 세 장 · "off" 안 그림.
// 12/24 (나) 세 장으로 정함(고침1). 주소 ?sample=a|b|off 로 어느 판이든 미리 볼 수 있다.
export const GRADE_PAY_SAMPLE: "a" | "b" | "off" = "b";

// W63 결제 화면 「재물운 같이 보기」 체크 한 줄(결제수단 바로 위, 처음엔 체크 안 됨) — 12/24 형님 「재물운 같이 파는거 언제 묶을거야」.
// 체크하면 등급 값(쿠폰가 그대로) + 9,900원. 값은 서버가 정한다(grade-upsell.ts gradeWealthAddonQuote).
// false = 체크 줄을 안 그리고, 서버(/api/saju-grade/order)도 묶음 주문을 안 받는다(옛 화면이 보내면 409 로 새 값 안내).
//   이미 결제된 묶음 주문의 두 풀이·복구·메일은 이 값과 상관없이 그대로 나간다.
export const GRADE_WEALTH_ADDON = true;

/** 12/26 형님 「추가 셀링할 수 있는 요소들 만들어줘」 — 유료 등급 결과지 끝 「자식 앞길은 언제 트일까?」 카드(FamilyUpsellCard, 무료 풀이 먼저 → 19,900원).
 *  12/30 켜고 끄기는 src/config/after-buy.ts 의 family 한 곳(기본 꺼짐). 꺼도 이미 받은 쿠폰은 만료까지 통한다. */
/** 12/26 형님 「그 세개를 세트로」 — 가족 풀이 결제 화면(19,900원)에서 「10,000원만 더하면 네 재물운도」 = 세트 29,900원(따로 사면 34,800원).
 *  세트는 자식 카드에서 받은 가족 쿠폰에 「내 등급 결과지」가 적혀 있을 때만(재물운을 아직 안 가진 손님). */
export const GRADE_FAMILY_SET_PRICE = 29_900;
/** 12/26 이어 팔기 — 등급 결과지 끝 귀신사주(정가 39,900원)를 등급 결제 뒤 24시간 이 값에. 켜고 끄기는 after-buy.ts 의 guisin(꺼지면 서버도 이 값을 안 받는다). */
export const GUISIN_BUYER_PRICE = 24_900;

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

/** 결제 첫 칸 「막은 사람 말버릇을 열어 주기」(12/29 16:28~). false = 그림자 「용일까 호랑이일까?」로 시작(12/24~28일 126명 중 19명 구매).
 *  12/30 형님 「ㅇㅋ」 — 짧은 길과 결제 첫 칸을 맞추려고 끔. 새 길 시험이 끝나면 다시 붙여 본다. */
export const GRADE_PAY_OPEN: boolean = false;
