import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { gradeCheckoutMode, SAJU_GRADE_HIDDEN_COUPONS, SAJU_GRADE_PRICE } from "@/config/saju-grade-checkout";
import { resultInput } from "@/lib/saju-grade/schema";
import { REMOTE, createGradeOrder, createDirectGradeOrder, createGradeResult, readGradeRecord, reportGradeDeposit, confirmGradeCard, saveGradeInput, type GradeRecord } from "@/lib/saju-grade/store";
import { buildPaidGradeReport } from "@/lib/saju-grade/report";
import { manualBank } from "@/lib/saju-grade/settings";
import { liveReady, tossPayUi } from "@/lib/toss/keys";
import { approveGradePayment, lookupGradePayment, remoteOrder, remoteOrderDirect } from "@/lib/saju-grade/payment";
import { gradeCouponTokenField, gradePriceFor, issueGradeCoupon } from "@/lib/saju-grade/coupon";
import { gradePurchaseContext, gradePurchaseReceipt, sendGradePurchase } from "@/lib/saju-grade/purchase-signal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
function reply(body: unknown, status = 200) { return NextResponse.json(body, { status, headers: noStore }); }
function isLocal(request: NextRequest) {
  return !process.env.VERCEL && ["localhost", "127.0.0.1", "[::1]"].includes(request.nextUrl.hostname);
}
function sameOrigin(request: NextRequest) {
  try {
    // Next 서버가 내부 URL을 localhost로 정규화할 수 있으므로 실제 Host와 비교한다.
    const origin = new URL(request.headers.get("origin") ?? "");
    if (REMOTE) {
      const site = process.env.NEXT_PUBLIC_SITE_URL;
      return origin.host === request.headers.get("host") || (!!site && origin.host === new URL(site).host);
    }
    return origin.host === request.headers.get("host")
      && origin.protocol === request.nextUrl.protocol
      && ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
  } catch { return false; }
}
function capability(request: NextRequest) {
  return z.string().uuid().safeParse(request.headers.get("authorization")?.replace(/^Bearer /, ""));
}
const couponToken = gradeCouponTokenField;
const depositorField = z.string().trim().max(60).optional();

function localSnapshot(record: GradeRecord, price: { amount: number; listPrice: number; discount: number; couponApplied: boolean }) {
  const order = record.order ? {
    id: record.order.id, amount: record.order.amount, depositor: record.order.depositor,
    status: record.order.status, createdAt: record.order.createdAt, method: record.order.method,
    confirmedAt: record.order.confirmedAt,
  } : null;
  return {
    person: record.input?.name || record.order?.depositor || "고객",
    typeName: record.input?.grade.typeName ?? "",
    order, bank: manualBank(), mode: gradeCheckoutMode(), liveReady: liveReady(), tossUi: tossPayUi(), remote: false,
    price: order?.amount ?? price.amount, listPrice: SAJU_GRADE_PRICE,
    discount: Math.max(0, SAJU_GRADE_PRICE - (order?.amount ?? price.amount)),
    couponApplied: (order?.amount ?? price.amount) < SAJU_GRADE_PRICE,
    chapters: order?.status === "paid" && record.input ? buildPaidGradeReport(record.input) : null,
  };
}

export async function GET(request: NextRequest) {
  if (REMOTE || !isLocal(request)) return reply({ error: "로컬 검토 전용 경로입니다." }, 403);
  const id = capability(request);
  if (!id.success) return reply({ error: "결과 접근 정보가 없습니다." }, 401);
  const price = gradePriceFor(request.nextUrl.searchParams.get("coupon") ?? undefined);
  if (!price.ok) return reply({ error: price.error, code: "COUPON_INVALID" }, 403);
  try {
    const record = await readGradeRecord(id.data);
    if (!record) return reply({ error: "무료 결과를 찾을 수 없습니다. 다시 확인해 주세요." }, 404);
    return reply(localSnapshot(record, price));
  } catch { return reply({ error: "주문을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요." }, 503); }
}
const action = z.discriminatedUnion("action", [
  // kind 없음 = 예전 랜딩 쿠폰(10,000원·30일). exit = 결제 단계 머뭇거림 15,000원 · revisit = 다시 온 손님 10,000원(둘 다 3시간).
  z.object({ action: z.literal("coupon"), kind: z.enum(["landing", "exit", "revisit"]).optional() }),
  z.object({ action: z.literal("result"), input: resultInput }),
  z.object({ action: z.literal("order"), depositor: depositorField, consent: z.literal(true), input: resultInput.optional(), couponToken }),
  z.object({ action: z.literal("status"), input: resultInput.optional(), depositor: depositorField, paymentKey: z.string().min(1).max(300).optional(), orderId: z.string().max(100).optional(), couponToken }),
  z.object({ action: z.literal("deposit") }),
  z.object({ action: z.literal("confirm-card"), orderId: z.string().max(100), amount: z.number().int().positive(), paymentKey: z.string().min(1).max(300), input: resultInput.optional(), depositor: depositorField, couponToken }),
]);
export async function POST(request: NextRequest) {
  if ((!REMOTE && !isLocal(request)) || !sameOrigin(request)) {
    return reply({ error: "허용되지 않은 요청입니다." }, 403);
  }
  if (Number(request.headers.get("content-length") ?? 0) > 40000) return reply({ error: "요청이 너무 큽니다." }, 413);
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > 40000) return reply({ error: "요청이 너무 큽니다." }, 413);
  let json: unknown;
  try { json = JSON.parse(raw); } catch { return reply({ error: "잘못된 요청입니다." }, 400); }
  const parsed = action.safeParse(json);
  if (!parsed.success) return reply({ error: "입력 정보를 확인해 주세요." }, 400);
  const data = parsed.data;
  try {
    if (data.action === "coupon") {
      const kind = data.kind ?? "landing";
      if (kind !== "landing" && !SAJU_GRADE_HIDDEN_COUPONS) return reply({ error: "지금은 받을 수 없는 쿠폰이에요." }, 404);
      return reply({ coupon: issueGradeCoupon(kind) });
    }
    if (data.action === "result") return reply({ resultId: await createGradeResult(data.input) });
    const id = capability(request);
    if (!id.success) return reply({ error: "결과 접근 정보가 없습니다." }, 401);
    const expectedOrder = `SG-${id.data}`;

    if (REMOTE) {
      if (data.action === "deposit") return reply({ error: "입력 정보를 확인해 주세요." }, 400);
      // 3시간 쿠폰은 결제창에 머무는 사이 만료될 수 있다 — 새 주문(order)은 만료 그대로, 승인·조회는 1시간 여유를 둔다.
      const price = gradePriceFor(data.couponToken, { graceMs: data.action === "order" ? 0 : 60 * 60 * 1000 });
      if (!price.ok) return reply({ error: price.error, code: "COUPON_INVALID" }, 403);
      const priceFields = { price: price.amount, listPrice: price.listPrice, discount: price.discount, couponApplied: price.couponApplied };
      if (data.action === "status") {
        if (data.input && data.input.sessionId !== id.data) return reply({ error: "입력 정보를 확인해 주세요." }, 400);
        const payment = data.paymentKey && data.orderId === expectedOrder
          ? await lookupGradePayment({ paymentKey: data.paymentKey, orderId: expectedOrder, amount: price.amount }) : null;
        const depositor = data.depositor || data.input?.name || "고객";
        const order = data.paymentKey
          ? (data.input ? remoteOrder(data.input, depositor, payment, price.amount) : remoteOrderDirect(id.data, depositor, payment, price.amount))
          : null;
        return reply({ person: data.input?.name || depositor, typeName: data.input?.grade.typeName ?? "",
          order, bank: manualBank(), mode: gradeCheckoutMode(), liveReady: liveReady(), tossUi: tossPayUi(), remote: true,
          ...priceFields, chapters: payment && data.input ? buildPaidGradeReport(data.input) : null,
          // 승인 응답을 못 받고 새로고침한 손님도 같은 이벤트 ID 로 브라우저 Purchase 를 낸다(중복은 메타가 합친다).
          purchase: payment ? gradePurchaseReceipt(payment) : null });
      }
      if (data.action === "confirm-card") {
        if (data.input && data.input.sessionId !== id.data) return reply({ error: "입력 정보를 확인해 주세요." }, 400);
        if (data.orderId !== expectedOrder) return reply({ error: "주문 정보가 일치하지 않습니다." }, 400);
        // 금액 위조 차단: 서버가 검증한 금액(쿠폰 토큰 → 24,900 / 미적용 → 34,900)과 다르면 결제 승인 전에 끊는다.
        if (data.amount !== price.amount) {
          return reply({ error: "결제 금액이 주문 금액과 일치하지 않습니다.", code: "PRICE_MISMATCH" }, 409);
        }
        if (!liveReady()) return reply({ error: "카드결제 준비 중입니다." }, 503);
        const payment = await approveGradePayment({ paymentKey: data.paymentKey, orderId: data.orderId, amount: data.amount });
        if (!payment) return reply({ error: "카드결제 승인이 완료되지 않았습니다." }, 402);
        const depositor = data.depositor || data.input?.name || "고객";
        const order = data.input ? remoteOrder(data.input, depositor, payment, price.amount) : remoteOrderDirect(id.data, depositor, payment, price.amount);
        // 메타 구매 신호 — 서버 전송은 응답 뒤에(손님을 기다리게 하지 않는다), 브라우저는 같은 ID 로 받아 낸다.
        const purchase = gradePurchaseReceipt(payment);
        const signal = gradePurchaseContext(request);
        after(async () => {
          const sent = await sendGradePurchase(purchase, signal);
          if (sent.state !== "sent" && sent.state !== "disabled") console.info("[purchase] saju-grade capi", sent.state, sent.status ?? "");
        });
        return reply({ paid: true, person: data.input?.name || depositor, typeName: data.input?.grade.typeName ?? "",
          order, ...priceFields, chapters: data.input ? buildPaidGradeReport(data.input) : null, purchase });
      }
      // action === "order"
      if (data.input && data.input.sessionId !== id.data) return reply({ error: "입력 정보를 확인해 주세요." }, 400);
      if (!liveReady()) return reply({ error: "카드결제 준비 중입니다." }, 503);
      const depositor = data.depositor || data.input?.name || "고객";
      const order = data.input ? remoteOrder(data.input, depositor, undefined, price.amount) : remoteOrderDirect(id.data, depositor, undefined, price.amount);
      return reply({ order, ...priceFields });
    }

    // ── 로컬 검토 모드 ──
    const price = gradePriceFor(data.action === "deposit" ? undefined : data.couponToken);
    if (!price.ok) return reply({ error: price.error, code: "COUPON_INVALID" }, 403);
    if (data.action === "status") {
      let record = await readGradeRecord(id.data);
      if (!record) return reply({ error: "무료 결과를 찾을 수 없습니다. 다시 확인해 주세요." }, 404);
      if (data.input) {
        if (data.input.sessionId !== id.data) return reply({ error: "입력 정보를 확인해 주세요." }, 400);
        if (!record.input) {
          if (record.order?.status !== "paid") return reply({ error: "결제 확인 후 생년월일을 입력할 수 있습니다." }, 409);
          record = await saveGradeInput(id.data, data.input);
        }
      }
      return reply(localSnapshot(record, price));
    }
    if (data.action === "confirm-card") {
      if (!liveReady()) return reply({ error: "카드결제 준비 중입니다." }, 503);
      const record = await readGradeRecord(id.data);
      const { orderId, amount, paymentKey } = data;
      if (!record?.order || record.order.method !== "toss" || record.order.id !== orderId) {
        return reply({ error: "주문 정보가 일치하지 않습니다." }, 400);
      }
      if (record.order.amount !== amount) {
        return reply({ error: "결제 금액이 주문 금액과 일치하지 않습니다.", code: "PRICE_MISMATCH" }, 409);
      }
      if (record.order.status === "paid") {
        return record.order.confirmationReference === paymentKey ? reply({ paid: true }) : reply({ error: "승인 정보가 일치하지 않습니다." }, 403);
      }
      // 기존 토스 승인 모듈 재사용. 기존 /api/orders/confirm의 운영 DB 쓰기는 호출하지 않는다.
      const confirmed = await approveGradePayment({ orderId, amount, paymentKey });
      if (!confirmed) return reply({ error: "카드결제 승인이 완료되지 않았습니다." }, 402);
      await confirmGradeCard(id.data, orderId, amount, paymentKey);
      return reply({ paid: true });
    }
    if (data.action === "deposit") {
      const order = await reportGradeDeposit(id.data);
      return reply({ order: { id: order.id, amount: order.amount, depositor: order.depositor, status: order.status, method: order.method },
        price: order.amount, listPrice: SAJU_GRADE_PRICE, discount: Math.max(0, SAJU_GRADE_PRICE - order.amount), couponApplied: order.amount < SAJU_GRADE_PRICE });
    }
    if (gradeCheckoutMode() === "manual" && !manualBank().ready) return reply({ error: "입금 계좌 준비 중입니다. 아직 송금하지 마세요." }, 503);
    if (gradeCheckoutMode() === "live" && !liveReady()) return reply({ error: "카드결제 준비 중입니다." }, 503);
    const method = gradeCheckoutMode() === "live" ? "toss" : "manual";
    const depositor = data.depositor || data.input?.name || "고객";
    const order = data.input
      ? await createGradeOrder(id.data, depositor, method, price.amount)
      : await createDirectGradeOrder(id.data, depositor, method, price.amount);
    return reply({ order: { id: order.id, amount: order.amount, depositor: order.depositor, status: order.status, method: order.method },
      price: order.amount, listPrice: price.listPrice, discount: Math.max(0, price.listPrice - order.amount), couponApplied: order.amount < price.listPrice });
  } catch { return reply({ error: "주문을 처리하지 못했습니다. 잠시 후 다시 확인해 주세요." }, 503); }
}
