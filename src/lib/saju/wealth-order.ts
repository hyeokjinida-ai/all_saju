import { GRADE_WEALTH_SKU } from "./grade-upsell";

// 재물운 사주 업셀 주문 본문 — 카드(WealthUpsellCard)와 흐름 검사(scripts/test-grade-wealth-upsell.ts)가 같이 쓴다.
// 사주 등급에서 받은 명식을 그대로 넘기고, 금액은 화면에 보인 값(displayedAmount)만 싣는다.
// 실제 청구액은 서버 견적(gradeRequestQuote)이 정한다 — 다르면 /api/orders/create 가 409 로 막는다.

export type WealthUpsellInput = {
  name?: string | null;
  birthDate: string;
  /** "HH:mm" 또는 "HH:mm:ss". 모르면 null/빈 문자열 */
  birthTime?: string | null;
  timeUnknown?: boolean;
  gender: "male" | "female";
  calendar: "solar" | "lunar";
};

export function wealthOrderBody(input: WealthUpsellInput, price: number, email?: string | null) {
  const time = !input.timeUnknown && input.birthTime ? input.birthTime.slice(0, 5) : null;
  return {
    checkoutSku: GRADE_WEALTH_SKU,
    displayedAmount: price,
    name: (input.name ?? "").trim().slice(0, 50),
    birthDate: input.birthDate,
    birthTime: time,
    timeUnknown: !time,
    gender: input.gender,
    calendar: input.calendar,
    concerns: [] as string[],
    ...(email ? { email } : {}),
  };
}
