import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { generateResultForOrder } from "@/lib/saju/generate-result";

// 결제 완료된 '내 주문'의 결과지 생성을 재시도한다(자가복구).
// confirm 직후 결과가 보류(pending)면 결제 성공 페이지가 이 엔드포인트를 몇 차례
// 폴링해 결과를 받아낸다. luckyloveme/LLM 의 일시적 장애를 사용자가 떠나기 전에 흡수.
// confirm 과 같은 이유로 기본 제한(15초)을 늘린다 — 여기서 잘리면 폴링이 영원히 pending 만 받는다.
// (300초 근거는 confirm/route.ts 주석 참고 — deepseek-v4-pro 11,000자 실측 125초)
export const maxDuration = 300;

const bodySchema = z.object({ orderId: z.string().min(1), paymentKey: z.string().optional() });

export async function POST(request: NextRequest) {
  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "잘못된 요청입니다" }, { status: 400 });
  }
  const { orderId, paymentKey } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const service = createServiceClient();
  const { data: order } = await service
    .from("orders")
    .select("id, user_id, status, toss_payment_key")
    .eq("order_id", orderId)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ error: "주문을 찾을 수 없습니다" }, { status: 404 });
  }
  // 소유권: 회원이면 user_id 일치 / 비회원이면 paymentKey 일치(capability) 로 본인 확인.
  const isOwnerMember = !!user && order.user_id === user.id;
  const isOwnerGuest =
    !order.user_id && !!paymentKey && paymentKey === order.toss_payment_key;
  if (!isOwnerMember && !isOwnerGuest) {
    return NextResponse.json({ error: "주문을 찾을 수 없습니다" }, { status: 404 });
  }
  if (order.status !== "paid") {
    return NextResponse.json({ resultId: null, pending: true, reason: "not_paid" });
  }

  // W63 등급 묶음 주문의 재물운은 답을 보낸 뒤 이어서 만든다(confirm 과 같이 — 등급이 먼저 열린다).
  const outcome = await generateResultForOrder(order.id, { service, deferAddons: after });
  if (outcome.ok) return NextResponse.json({ resultId: outcome.resultId, ...(outcome.also ? { also: outcome.also } : {}) });
  return NextResponse.json({ resultId: null, pending: true, reason: outcome.reason });
}
