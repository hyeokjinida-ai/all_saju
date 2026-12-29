import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { realEmail } from "@/lib/no-email";
import { addonMailLinks, deliverResultMail } from "@/lib/result-mail";
import { isMgPack } from "@/config/myeonggwa";
import { countPendingChapters, hasRealInterpretation } from "@/lib/saju/chapters";

// 결제 뒤 대기 화면에서 받은 이메일을 주문에 적는다(12/23 — 이메일을 결제 앞에서 뒤로 옮김).
// 본인 확인은 /api/orders/generate 와 같다: 결제 키(paymentKey)를 아는 비회원만.
// 풀이가 아직이면 적어만 두고 generate-result 가 다 만든 뒤 보낸다. 이미 나왔으면 여기서 바로 보낸다.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60; // 메일 서버가 막히면 그 자리에서 두 번 더 보낸다(길어야 35초)

const body = z.object({ orderId: z.string().min(1).max(80), paymentKey: z.string().min(1).max(300), email: z.string().trim().email().max(200) });
const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(request: NextRequest) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !realEmail(parsed.data.email)) return reply({ error: "이메일 주소를 확인해 주세요." }, 400);
  const { orderId, paymentKey, email } = parsed.data;

  const service = createServiceClient();
  const { data: order } = await service.from("orders")
    .select("id, user_id, status, guest_email, toss_payment_key, product_id")
    .eq("order_id", orderId).maybeSingle();
  if (!order || order.user_id) return reply({ error: "주문을 찾을 수 없습니다" }, 404);
  // 승인이 막 끝나는 중이면 결제 키가 아직 안 적혀 있다 — 화면이 잠깐 뒤 다시 보낸다.
  if (!order.toss_payment_key && order.status === "pending") return reply({ code: "NOT_READY" }, 409);
  if (order.toss_payment_key !== paymentKey) return reply({ error: "주문을 찾을 수 없습니다" }, 404);

  const finishedRows = async () => {
    const { data } = await service.from("saju_results").select("id, interpretation_md, product_slug").eq("order_id", order.id).limit(20);
    return (data ?? []).filter(r => hasRealInterpretation(r.interpretation_md) && !countPendingChapters(r.interpretation_md)) as { id: string; product_slug?: string | null }[];
  };
  const { data: product } = await service.from("products").select("name, slug, bundle_slugs").eq("id", order.product_id).maybeSingle();
  // 명과학 묶음은 고른 권이 **다** 돼야 끝난 것이다 — 한 권만 됐을 때는 아직 메일이 안 갔으니 주소를 고칠 수 있다(addonMailLinks 와 같은 잣대).
  const finished = async () => {
    const done = await finishedRows();
    if (!done.length || (product && isMgPack(product.slug) && await addonMailLinks(service, order.id, product, done) === "wait")) return null;
    return done[0].id;
  };
  const before = realEmail(order.guest_email);
  // 이미 보낸 뒤에는 다른 주소로 또 보내지 않는다(한 주문으로 여러 곳에 메일을 뿌리지 못하게).
  if (before && await finished()) return reply({ saved: true, sent: before === email });

  const { error } = await service.from("orders").update({ guest_email: email }).eq("id", order.id);
  if (error) return reply({ error: "이메일을 저장하지 못했어요. 한 번만 더 눌러 주세요." }, 503);

  // 적은 **뒤에** 결과를 다시 본다 — generate-result 는 결과를 저장한 뒤 이메일을 다시 읽으므로 둘 중 하나는 반드시 보낸다.
  const rows = await finishedRows();
  if (!rows.length) return reply({ saved: true, sent: false });
  // W63 등급 묶음 주문 — 등급 단추 + 재물운 단추 한 통. 재물운이 아직이면 지금은 안 보낸다(다 되면 generate-result 가 이 주소로 보낸다).
  const links = await addonMailLinks(service, order.id, product as { slug?: string; bundle_slugs?: string[] | null } | null, rows);
  if (links === "wait") return reply({ saved: true, sent: false });
  const mail = await deliverResultMail(service, { order: order.id, to: email, member: false, resultId: links?.resultId ?? rows[0].id, productName: product?.name ?? "사주", from: "email",
    ...(links?.also.length ? { also: links.also } : {}) });
  if (!mail.ok) console.error("[result-email] 발송 실패", mail.code ?? "skipped");
  return reply({ saved: true, sent: mail.ok });
}
