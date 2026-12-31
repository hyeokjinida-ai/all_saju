// 12/31 형님 「고쳐」 ④ — 다시 결제하는 화면(/checkout/[orderId])의 사주 등급 영수증.
// 사주 등급 주문은 만들 때 회원 할인을 받지 않는다(/api/saju-grade/order). 회원 할인 1,900원은 비회원 주문에서 로그인했을 때
// (claimPendingOrder) 한 번만 깎인다. 그래서 「회원이면 +1,900원을 되돌려 정가를 세우는」 공용 셈을 쓰면
// 회원이 34,900원에 만든 주문이 36,800원 − 1,900원으로 보였다. 여기서는 주문 금액을 등급 값 + 재물운 묶음으로 나눠 거꾸로 세운다.
// 청구액(order.amount)·로그인 할인(1,900원)은 손대지 않는다. 나눠지지 않는 금액이면 null — 화면은 예전 셈 그대로.

import { GRADE_COUPON_KIND_LIST, SAJU_GRADE_PRICE, gradeCouponPrice } from "@/config/saju-grade-checkout";
import { MEMBER_DISCOUNT } from "@/lib/pricing";
import { GRADE_OWN_WEALTH_PRICE, GRADE_WEALTH_ADDON_PRICE } from "@/lib/saju/grade-upsell";

export type GradeReceipt = {
  /** 영수증 첫 줄(등급 정가 + 같이 담은 재물운 값) */
  listPrice: number;
  /** 「지금 결제 시 할인」 줄 = 쿠폰으로 깎인 값 */
  saleOff: number;
  /** 「회원 할인」 줄 = 로그인으로 깎인 값(0 또는 1,900) */
  memberOff: number;
};

const GRADE_PRICES = [...new Set([SAJU_GRADE_PRICE, ...GRADE_COUPON_KIND_LIST.map(gradeCouponPrice)])];

function split(base: number, withWealth: boolean): { grade: number; addon: number } | null {
  for (const addon of withWealth ? [GRADE_WEALTH_ADDON_PRICE, GRADE_OWN_WEALTH_PRICE] : [0]) {
    const grade = base - addon;
    if (GRADE_PRICES.includes(grade)) return { grade, addon };
  }
  return null;
}

export function gradeReceipt({ amount, isMember, withWealth }: { amount: number; isMember: boolean; withWealth: boolean }): GradeReceipt | null {
  if (!Number.isSafeInteger(amount) || amount <= 0) return null;
  // 만든 값 그대로면 회원 할인 없음(회원이 만든 주문 포함). 회원 주문이고 1,900원을 되돌려야 나눠지면 로그인으로 깎인 주문.
  let memberOff = 0;
  let parts = split(amount, withWealth);
  if (!parts && isMember) {
    parts = split(amount + MEMBER_DISCOUNT, withWealth);
    if (parts) memberOff = MEMBER_DISCOUNT;
  }
  if (!parts) return null;
  return { listPrice: SAJU_GRADE_PRICE + parts.addon, saleOff: SAJU_GRADE_PRICE - parts.grade, memberOff };
}
