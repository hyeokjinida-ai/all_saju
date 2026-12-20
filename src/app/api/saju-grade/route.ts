import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { gradeCheckoutMode, SAJU_GRADE_PRICE } from "@/config/saju-grade-checkout";
import { resultInput } from "@/lib/saju-grade/schema";
import { REMOTE, createGradeOrder, createGradeResult, readGradeRecord, reportGradeDeposit, confirmGradeCard } from "@/lib/saju-grade/store";
import { buildPaidGradeReport } from "@/lib/saju-grade/report";
import { manualBank } from "@/lib/saju-grade/settings";
import { liveReady, tossPayUi } from "@/lib/toss/keys";
import { approveGradePayment, lookupGradePayment, remoteOrder } from "@/lib/saju-grade/payment";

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
export async function GET(request: NextRequest) {
  if (REMOTE || !isLocal(request)) return reply({ error: "로컬 검토 전용 경로입니다." }, 403);
  const id = capability(request);
  if (!id.success) return reply({ error: "결과 접근 정보가 없습니다." }, 401);
  try {
    const record = await readGradeRecord(id.data);
    if (!record) return reply({ error: "무료 결과를 찾을 수 없습니다. 다시 확인해 주세요." }, 404);
    const order = record.order ? {
      id: record.order.id, amount: record.order.amount, depositor: record.order.depositor,
      status: record.order.status, createdAt: record.order.createdAt, method: record.order.method,
      confirmedAt: record.order.confirmedAt,
    } : null;
    return reply({ person: record.input.name || "당신", typeName: record.input.grade.typeName,
      order, bank: manualBank(), mode: gradeCheckoutMode(), liveReady: liveReady(), tossUi: tossPayUi(), remote: false,
      chapters: order?.status === "paid" ? buildPaidGradeReport(record.input) : null });
  } catch { return reply({ error: "주문을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요." }, 503); }
}
const action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("result"), input: resultInput }),
  z.object({ action: z.literal("order"), depositor: z.string().trim().min(1).max(60), consent: z.literal(true), input: resultInput.optional() }),
  z.object({ action: z.literal("status"), input: resultInput, paymentKey: z.string().min(1).max(300).optional(), orderId: z.string().max(100).optional() }),
  z.object({ action: z.literal("deposit") }),
  z.object({ action: z.literal("confirm-card"), orderId: z.string().max(100), amount: z.number().int().positive(), paymentKey: z.string().min(1).max(300), input: resultInput.optional() }),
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
  try {
    if (parsed.data.action === "result") {
      return reply({ resultId: await createGradeResult(parsed.data.input) });
    }
    const id = capability(request);
    if (!id.success) return reply({ error: "결과 접근 정보가 없습니다." }, 401);
    if (REMOTE) {
      const data = parsed.data;
      if (data.action === "deposit" || !data.input || data.input.sessionId !== id.data) return reply({ error: "입력 정보를 확인해 주세요." }, 400);
      const input = data.input;
      const expectedOrder = `SG-${id.data}`;
      if (data.action === "status") {
        const payment = data.paymentKey && data.orderId === expectedOrder
          ? await lookupGradePayment({ paymentKey: data.paymentKey, orderId: expectedOrder, amount: SAJU_GRADE_PRICE }) : null;
        return reply({ person: input.name || "당신", typeName: input.grade.typeName,
          order: data.paymentKey ? remoteOrder(input, undefined, payment) : null,
          bank: manualBank(), mode: gradeCheckoutMode(), liveReady: liveReady(), tossUi: tossPayUi(), remote: true,
          chapters: payment ? buildPaidGradeReport(input) : null });
      }
      if (data.action === "confirm-card") {
        if (data.amount !== SAJU_GRADE_PRICE || data.orderId !== expectedOrder) return reply({ error: "주문 정보가 일치하지 않습니다." }, 400);
        if (!liveReady()) return reply({ error: "카드결제 준비 중입니다." }, 503);
        const payment = await approveGradePayment(data);
        if (!payment) return reply({ error: "카드결제 승인이 완료되지 않았습니다." }, 402);
        return reply({ paid: true, order: remoteOrder(input, undefined, payment), chapters: buildPaidGradeReport(input) });
      }
      if (!liveReady()) return reply({ error: "카드결제 준비 중입니다." }, 503);
      return reply({ order: remoteOrder(input, data.depositor) });
    }
    if (parsed.data.action === "status") return reply({ error: "로컬 결과는 GET으로 확인해 주세요." }, 400);
    if (parsed.data.action === "confirm-card") {
      if (!liveReady()) return reply({ error: "카드결제 준비 중입니다." }, 503);
      const record = await readGradeRecord(id.data);
      const { orderId, amount, paymentKey } = parsed.data;
      if (!record?.order || record.order.method !== "toss" || record.order.id !== orderId || record.order.amount !== amount) {
        return reply({ error: "주문 정보가 일치하지 않습니다." }, 400);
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
    if (gradeCheckoutMode() === "manual" && !manualBank().ready) return reply({ error: "입금 계좌 준비 중입니다. 아직 송금하지 마세요." }, 503);
    if (gradeCheckoutMode() === "live" && !liveReady()) return reply({ error: "카드결제 준비 중입니다." }, 503);
    const order = parsed.data.action === "order"
      ? await createGradeOrder(id.data, parsed.data.depositor, gradeCheckoutMode() === "live" ? "toss" : "manual")
      : await reportGradeDeposit(id.data);
    return reply({ order: { id: order.id, amount: order.amount, depositor: order.depositor, status: order.status, method: order.method } });
  } catch { return reply({ error: "주문을 처리하지 못했습니다. 잠시 후 다시 확인해 주세요." }, 503); }
}
