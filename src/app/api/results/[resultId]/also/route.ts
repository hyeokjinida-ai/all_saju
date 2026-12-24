import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { GRADE_PAID_SLUG } from "@/lib/saju-grade/shared-flow";
import { WEALTH_RESULT_SLUG } from "@/lib/saju/wealth-result";

// W63 — 등급 묶음 주문(결제 화면에서 「재물운 같이」 체크)의 재물운이 다 만들어졌는지 묻는 읽기 전용 자리.
// 등급 풀이가 먼저 열리고 재물운은 뒤에서 이어서 만든다 — 대기 화면·결과지의 재물운 카드가 몇 초마다 물어
// 다 되면 「재물운 보기」 단추로 바꾼다. 아무것도 만들지 않는다(만드는 건 confirm 의 after · 복구 크론).
// 열람 권한은 결과지 화면과 같다: 회원 주문은 본인만, 비회원은 결과지 주소(uuid)가 곧 열쇠.
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

export async function GET(_req: NextRequest, ctx: { params: Promise<{ resultId: string }> }) {
  const { resultId } = await ctx.params;
  if (!z.string().uuid().safeParse(resultId).success) return NextResponse.json({ error: "bad id" }, { status: 400, headers: noStore });

  const service = createServiceClient();
  const { data: result } = await service.from("saju_results").select("order_id, product_slug").eq("id", resultId).maybeSingle();
  if (!result || result.product_slug !== GRADE_PAID_SLUG) return NextResponse.json({ error: "not found" }, { status: 404, headers: noStore });

  const { data: order } = await service.from("orders").select("user_id").eq("id", result.order_id).maybeSingle();
  if (!order) return NextResponse.json({ error: "not found" }, { status: 404, headers: noStore });
  const ownerId = (order as { user_id?: string | null }).user_id ?? null;
  if (ownerId) {
    const { data: { user } } = await (await createClient()).auth.getUser();
    if (!user || user.id !== ownerId) return NextResponse.json({ error: "not found" }, { status: 404, headers: noStore });
  }

  const { data: wealth } = await service
    .from("saju_results")
    .select("id")
    .eq("order_id", result.order_id)
    .eq("product_slug", WEALTH_RESULT_SLUG)
    .maybeSingle();
  return NextResponse.json({ wealthId: (wealth as { id?: string } | null)?.id ?? null }, { headers: noStore });
}
