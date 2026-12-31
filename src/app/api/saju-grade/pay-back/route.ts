import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { checkoutRetryPath } from "@/lib/checkout-recovery";
import { gradePayReturn } from "@/lib/saju-grade/pay-return";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 12/31 ② 실패 화면 「결제 화면으로 돌아가기」(단추·뒤로 가기) — 보던 결제 화면으로 보내기 직전에 앞 주문이 이미 결제됐는지 본다.
// 결제됐으면 그 주문 화면(/checkout/주문번호: 결과지로 보내거나 「다시 결제하지 마세요」)으로 — 「같은 주문으로 다시 시도」와 같은 길이라
// 새 주문으로 또 결제하지 않는다. 주문 상태 말고는 읽지도 돌려주지도 않는다(주문번호를 아는 사람에게 /checkout/주문번호 가 이미 하는 일).
// 조회가 안 되면 예전처럼 결제 화면으로 보낸다 — 돌아가기 자체를 막지 않는다.
export async function GET(request: NextRequest) {
  const orderId = request.nextUrl.searchParams.get("orderId");
  let dest = gradePayReturn("saju-grade", request.nextUrl.searchParams.get("to")) ?? "/products/saju-grade/pay";
  const retry = checkoutRetryPath(orderId);
  if (retry && orderId) {
    try {
      // 손님을 오래 세우지 않는다 — 2.5초 안에 답이 없으면 예전처럼 결제 화면.
      const { data } = await createServiceClient().from("orders").select("status").eq("order_id", orderId)
        .abortSignal(AbortSignal.timeout(2_500)).maybeSingle();
      if (data?.status === "paid") dest = retry;
    } catch { /* 예전처럼 결제 화면 */ }
  }
  // 상대 주소로 보낸다 — 브라우저가 지금 연 주소(같은 사이트·같은 저장소)에 붙여 연다. 서버가 아는 호스트 이름에 기대지 않는다.
  return new NextResponse(null, { status: 303, headers: { Location: dest, "Cache-Control": "no-store" } });
}
