import { confirmTossPayment, fetchTossPayment, type TossConfirmRequest, type TossConfirmResponse } from "@/lib/toss/confirm";
import { SAJU_GRADE_PRICE } from "@/config/saju-grade-checkout";
import type { GradeResultInput } from "./schema";
import type { GradeOrder } from "./store";

// QA only: never permit a synthetic approval on Vercel. Mock lookup only restores
// payments actually confirmed in this local process, not arbitrary browser claims.
const mockPayments = new Map<string, TossConfirmResponse>();
const mock = () => !process.env.VERCEL && process.env.SAJU_GRADE_TOSS_MOCK === "1";
// body.amount 는 라우트가 서버에서 검증한 금액(쿠폰 토큰 검증 후 24,900 또는 정가 34,900)이다.
// 토스가 돌려준 totalAmount 가 그 금액과 정확히 같을 때만 승인으로 본다.
export function matchesPayment(data: TossConfirmResponse, body: TossConfirmRequest) {
  return data.status === "DONE" && data.totalAmount === body.amount
    && data.orderId === body.orderId && data.paymentKey === body.paymentKey;
}
export async function lookupGradePayment(body: TossConfirmRequest) {
  const response = mock() ? { ok: true, data: mockPayments.get(body.paymentKey) } : await fetchTossPayment(body.paymentKey);
  return response.ok && response.data && matchesPayment(response.data, body) ? response.data : null;
}
export async function approveGradePayment(body: TossConfirmRequest) {
  if (mock()) {
    const data: TossConfirmResponse = { ...body, totalAmount: body.amount, status: "DONE", approvedAt: new Date().toISOString() };
    const existing = mockPayments.get(body.paymentKey);
    if (existing) return matchesPayment(existing, body) ? existing : null;
    mockPayments.set(body.paymentKey, data);
    return data;
  }
  const response = await confirmTossPayment(body);
  if (response.ok) return matchesPayment(response.data, body) ? response.data : null;
  if (["ALREADY_PROCESSED_PAYMENT", "ALREADY_APPROVED"].includes(response.error.code)) return lookupGradePayment(body);
  return null;
}
export function remoteOrder(input: GradeResultInput, depositor = input.name || "당신", payment?: TossConfirmResponse | null, amount: number = SAJU_GRADE_PRICE): GradeOrder {
  return { id: `SG-${input.sessionId}`, amount, depositor, method: "toss",
    status: payment ? "paid" : "awaiting", createdAt: payment?.requestedAt as string || payment?.approvedAt || new Date().toISOString(),
    ...(payment ? { confirmedAt: payment.approvedAt, confirmationReference: payment.paymentKey } : {}) };
}
/** 선결제 세션의 주문 — 생년월일 입력 전이므로 sessionId 와 결제 정보만으로 만든다. */
export function remoteOrderDirect(sessionId: string, depositor = "고객", payment?: TossConfirmResponse | null, amount: number = SAJU_GRADE_PRICE): GradeOrder {
  return { id: `SG-${sessionId}`, amount, depositor, method: "toss",
    status: payment ? "paid" : "awaiting", createdAt: payment?.requestedAt as string || payment?.approvedAt || new Date().toISOString(),
    ...(payment ? { confirmedAt: payment.approvedAt, confirmationReference: payment.paymentKey } : {}) };
}
