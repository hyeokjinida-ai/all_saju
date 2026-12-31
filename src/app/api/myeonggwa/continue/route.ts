import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { generateResultForOrder } from "@/lib/saju/generate-result";
import { isMgPack } from "@/config/myeonggwa";

// 명과학 묶음 — 결과지 화면이 남은 권을 이어 쓰게 한다(12/28).
// 열 권은 결제 확인 한 번(300초)에 다 못 쓴다 → 다 쓴 권부터 열고, 결과지 화면(MgLive)이 이 길로 나머지를 부른다.
// 본인 확인은 결과지 화면과 같다: 회원 주문이면 그 회원만, 비회원이면 결과지 주소(결과 id)를 아는 사람.
// 실제로 쓰는 일은 generateResultForOrder 의 명과학 갈래가 한다 — 멱등이고, 깃발로 한 곳만 쓴다(겹쳐 불러도 같은 권을 두 번 안 쓴다).
// 명과학 묶음이 아닌 주문은 여기서 아무것도 하지 않는다.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const body = z.object({ resultId: z.string().uuid() });
const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: NextRequest) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: "잘못된 요청입니다", stop: true }, 400);

  const service = createServiceClient();
  const { data: result } = await service.from("saju_results").select("order_id").eq("id", parsed.data.resultId).maybeSingle();
  if (!result) return reply({ error: "결과지를 찾을 수 없습니다", stop: true }, 404);
  const { data: order } = await service.from("orders").select("id, user_id, status, product_id").eq("id", result.order_id).maybeSingle();
  if (!order) return reply({ error: "결과지를 찾을 수 없습니다", stop: true }, 404);
  if (order.user_id) {
    const { data: { user } } = await (await createClient()).auth.getUser();
    if (!user || user.id !== order.user_id) return reply({ error: "결과지를 찾을 수 없습니다", stop: true }, 404);
  }
  if (order.status !== "paid") return reply({ stop: true, reason: "not_paid" });
  const { data: product } = await service.from("products").select("slug").eq("id", order.product_id).maybeSingle();
  if (!product || !isMgPack(product.slug)) return reply({ stop: true, reason: "not_myeonggwa" });

  const outcome = await generateResultForOrder(order.id, { service });
  if (outcome.ok) return reply({ done: !outcome.pending, pending: outcome.pending ?? 0, busy: !!outcome.busy });
  // 다른 곳이 쓰는 중이면 잠시 뒤 다시. 고른 권 꼬리표가 틀린 주문은 다시 불러도 소용없다(멈춘다).
  return reply({ busy: outcome.reason === "busy", stop: outcome.reason === "bad_pick", reason: outcome.reason });
}
