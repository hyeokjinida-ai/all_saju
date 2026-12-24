import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { formatKRW, formatDate } from "@/lib/utils";
import { cookies } from "next/headers";
import { previewEnabled, listPreviewOrders, PREVIEW_COOKIE } from "@/lib/saju/wealth-preview-store";
import { resultLinksByOrder } from "@/lib/saju/grade-wealth-addon";

export const metadata = { title: "결제 내역" };

const STATUS_LABEL: Record<string, string> = {
  paid: "결제완료",
  pending: "결제대기",
  failed: "실패",
};

export default async function MyOrdersPage() {
  if (previewEnabled()) {
    const orders = await listPreviewOrders((await cookies()).get(PREVIEW_COOKIE)?.value);
    return <main className="mx-auto max-w-md px-6 py-10 text-bone min-h-screen">
      <h1 className="font-myeongjo text-2xl mb-4">주문내역 · 미리보기</h1>
      <p className="text-sm mb-8">미리보기 · 가상 결제(실제 결제 아님)</p>
      {!orders.length && <p>이 브라우저의 주문이 아직 없어요.</p>}
      {orders.map(order => <article key={order.id} className="border-y border-hairline py-6 space-y-4 mb-6">
        <h2 className="font-myeongjo text-xl">{order.grade && order.wealth ? '사주 등급 + 재물운 사주' : order.wealth ? '재물운 사주' : '사주 등급'}</h2>
        <p>{formatKRW(order.amount)} · 결제완료 · 미리보기</p>
        <p className="text-sm">{order.input.birthDate} · {order.input.gender === 'female' ? '여성' : '남성'} · {order.input.calendar === 'lunar' ? '음력' : '양력'} · {order.input.timeUnknown || !order.input.birthTime ? '시각 모름' : order.input.birthTime}</p>
        {order.grade && <Link className="block underline text-gold-bright" href={`/results/wealth/${order.id}?grade=1`}>사주 등급 보기</Link>}
        {order.wealth && <Link className="block underline text-gold-bright" href={`/results/wealth/${order.id}`}>재물운 보기</Link>}
      </article>)}
      <Link className="underline" href="/products/saju-grade/wealth">재물운 사주</Link>
    </main>;
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirect=/mypage/orders");

  // 본인 user_id + guest_email 매칭 둘 다 조회 (게스트 결제 후 가입한 케이스)
  const service = createServiceClient();
  const { data: orders } = await service
    .from("orders")
    .select("id, order_id, amount, status, created_at, product_id, user_id")
    .or(`user_id.eq.${user.id},guest_email.eq.${user.email}`)
    .order("created_at", { ascending: false });

  const productIds = Array.from(new Set((orders ?? []).map((o) => o.product_id)));
  const { data: products } = productIds.length
    ? await service.from("products").select("id, name").in("id", productIds)
    : { data: [] };
  const productMap = new Map((products ?? []).map((p) => [p.id, p.name]));

  const orderIds = (orders ?? []).map((o) => o.id);
  const { data: results } = orderIds.length
    ? await service.from("saju_results").select("id, order_id, product_slug").in("order_id", orderIds)
    : { data: [] };
  // W63 — 등급과 재물운을 한 주문으로 산 손님은 「결과 보기」(등급) + 「재물운 보기」 둘 다
  const resultLinks = resultLinksByOrder((results ?? []) as { id: string; order_id: string; product_slug?: string | null }[]);
  const { data: reviews } = orderIds.length
    ? await service.from("reviews").select("order_id").in("order_id", orderIds)
    : { data: [] };
  const reviewedSet = new Set((reviews ?? []).map((r) => r.order_id));

  return (
    <div className="container py-12 max-w-3xl">
      <header className="mb-10 text-center">
        <p className="font-brush text-gold-soft/60 text-base tracking-[0.3em] mb-2">記錄</p>
        <h1 className="font-myeongjo text-2xl font-semibold tracking-[0.04em] text-bone">결제 내역</h1>
        <div className="gold-diamond mx-auto mt-5" />
      </header>

      {!orders || orders.length === 0 ? (
        <div className="text-center py-20 text-sm text-body">
          아직 결제 내역이 없어요.
        </div>
      ) : (
        <ul className="divide-y divide-hairline border-y border-hairline">
          {orders.map((o) => {
            const resultId = resultLinks.get(o.id)?.main;
            const wealthResultId = resultLinks.get(o.id)?.wealth;
            const canReview = o.status === "paid" && o.user_id === user.id && !reviewedSet.has(o.id);
            return (
              <li key={o.id} className="py-5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-ink truncate">
                    {productMap.get(o.product_id) ?? "-"}
                  </p>
                  <p className="text-xs text-body mt-1">
                    {formatDate(o.created_at)} · <span className="font-mono">{formatKRW(o.amount)}</span>
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Badge
                    variant={
                      o.status === "paid" ? "success" : o.status === "failed" ? "destructive" : "secondary"
                    }
                  >
                    {STATUS_LABEL[o.status] ?? o.status}
                  </Badge>
                  {o.status === "pending" && (
                    <Link
                      href={`/checkout/${o.order_id}`}
                      className="text-sm font-bold underline underline-offset-4 text-gold-bright"
                    >
                      결제 계속하기 →
                    </Link>
                  )}
                  {resultId && (
                    <Link href={`/results/${resultId}`} className="text-sm font-medium underline underline-offset-4 text-ink">
                      결과 보기
                    </Link>
                  )}
                  {wealthResultId && (
                    <Link href={`/results/${wealthResultId}`} className="text-sm font-medium underline underline-offset-4 text-ink" data-wealth-open>
                      재물운 보기
                    </Link>
                  )}
                  {canReview && (
                    <Link
                      href={`/mypage/orders/${o.id}/review`}
                      className="text-sm font-medium underline underline-offset-4 text-ink"
                    >
                      후기 쓰기
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
