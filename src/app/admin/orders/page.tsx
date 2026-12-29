import { realEmail } from "@/lib/no-email";
import Link from "next/link";
import { requireAdminPassword } from "@/lib/admin-auth";
import { createServiceClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { Badge } from "@/components/ui/badge";
import { formatKRW, formatDate } from "@/lib/utils";
import { isBadAddress, MAIL_EVENT, mailStates, MAX_MAIL_TRIES, toMailLogs } from "@/lib/result-mail";
import { resendResultMail } from "./actions";
import { resultLinksByOrder } from "@/lib/saju/grade-wealth-addon";

export const metadata = { title: "관리자 - 결제 내역" };

type SearchParams = Promise<{ status?: string }>;

const STATUS_LABEL: Record<string, string> = {
  paid: "결제완료",
  pending: "결제대기",
  failed: "실패",
};

type OrderRow = {
  id: string;
  order_id: string;
  amount: number;
  status: string;
  created_at: string;
  user_id: string | null;
  guest_email: string | null;
  product_id: string;
  toss_payment_key: string | null;
};

export default async function AdminOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPassword("/admin/orders");

  const { status } = await searchParams;
  const demoMode = !isSupabaseConfigured();

  let orders: OrderRow[] = [];
  let productMap = new Map<string, string>();
  let resultMap = new Map<string, string>();
  let wealthMap = new Map<string, string>();
  let mailMap: ReturnType<typeof mailStates> = new Map();
  let mailUnknown = false;

  if (!demoMode) {
    const service = createServiceClient();

    let query = service
      .from("orders")
      .select("id, order_id, amount, status, created_at, user_id, guest_email, product_id, toss_payment_key")
      .order("created_at", { ascending: false })
      .limit(200);
    if (status && ["pending", "paid", "failed"].includes(status)) {
      query = query.eq("status", status as "pending" | "paid" | "failed");
    }
    const { data } = await query;
    orders = (data ?? []) as OrderRow[];

    const productIds = Array.from(new Set(orders.map((o) => o.product_id)));
    const { data: products } = productIds.length
      ? await service.from("products").select("id, name").in("id", productIds)
      : { data: [] };
    productMap = new Map((products ?? []).map((p) => [p.id, p.name]));

    const orderIds = orders.map((o) => o.id);
    const { data: results } = orderIds.length
      ? await service.from("saju_results").select("id, order_id, product_slug").in("order_id", orderIds)
      : { data: [] };
    // W63 — 등급과 재물운을 한 주문으로 산 주문은 등급을 대표로, 재물운은 옆에 「+재물운」. 금액은 결제액 한 번 그대로.
    const links = resultLinksByOrder((results ?? []) as { id: string; order_id: string; product_slug?: string | null }[]);
    resultMap = new Map([...links].map(([order, l]) => [order, l.main]));
    wealthMap = new Map([...links].filter(([, l]) => l.wealth).map(([order, l]) => [order, l.wealth!]));

    const paidIds = orders.filter((o) => o.status === "paid").map((o) => o.id);
    if (paidIds.length) {
      const { data: logs, error } = await service.from("analytics_events").select("props, created_at")
        .eq("event", MAIL_EVENT).in("props->>order", paidIds).order("created_at", { ascending: false }).limit(1000);
      if (error) mailUnknown = true;
      else mailMap = mailStates(toMailLogs(logs));
    }
  }

  const unsent = [...mailMap.values()].filter((m) => !m.sentAt).length;
  const filters = [
    { key: "", label: "전체" },
    { key: "paid", label: "결제완료" },
    { key: "pending", label: "결제대기" },
    { key: "failed", label: "실패" },
  ];

  return (
    <div className="container py-12">
      <header className="mb-8">
        <p className="text-xs font-mono text-mute mb-2">ADMIN / ORDERS</p>
        <h1 className="text-2xl font-semibold tracking-tight">결제 내역</h1>
      </header>

      {demoMode ? (
        <div className="mb-6 rounded-lg border border-hairline bg-canvas p-4 text-xs text-body leading-relaxed">
          <p className="font-semibold text-ink mb-1">데모 모드 — DB 미연결</p>
          <code className="font-mono text-ink">.env.local</code> 의 <code className="font-mono text-ink">NEXT_PUBLIC_SUPABASE_URL</code> 가 placeholder 입니다.
          실제 결제 내역을 보려면 Supabase 프로젝트를 연결하고 마이그레이션을 적용하세요.
        </div>
      ) : null}

      <div className="flex gap-2 mb-6">
        {filters.map((f) => {
          const active = (status ?? "") === f.key;
          return (
            <Link
              key={f.key || "all"}
              href={f.key ? `/admin/orders?status=${f.key}` : "/admin/orders"}
              className={`px-4 h-8 inline-flex items-center rounded-full text-sm border transition-colors ${active ? "bg-ink text-canvas border-ink" : "border-hairline text-ink hover:border-ink"}`}
            >
              {f.label}
            </Link>
          );
        })}
      </div>

      {unsent > 0 ? <p className="mb-3 text-sm font-semibold text-red-600" data-mail-unsent={unsent}>결과 메일을 못 받은 주문 {unsent}건</p> : null}
      {mailUnknown ? <p className="mb-3 text-xs text-mute">메일 기록을 지금 읽지 못했습니다.</p> : null}
      <p className="text-xs text-mute font-mono mb-3">{orders.length} ROWS</p>

      <div className="border border-hairline rounded-lg overflow-hidden">
        {orders.length === 0 ? (
          <div className="py-16 text-center text-sm text-mute">
            {demoMode ? "데모 모드에서는 결제 내역이 비어 있습니다." : "조건에 맞는 결제 내역이 없습니다."}
          </div>
        ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-hairline">
              <th className="px-4 py-3 text-left text-[11px] font-mono uppercase tracking-wider text-mute">생성일</th>
              <th className="px-4 py-3 text-left text-[11px] font-mono uppercase tracking-wider text-mute">주문번호</th>
              <th className="px-4 py-3 text-left text-[11px] font-mono uppercase tracking-wider text-mute">상품</th>
              <th className="px-4 py-3 text-left text-[11px] font-mono uppercase tracking-wider text-mute">고객</th>
              <th className="px-4 py-3 text-right text-[11px] font-mono uppercase tracking-wider text-mute">금액</th>
              <th className="px-4 py-3 text-left text-[11px] font-mono uppercase tracking-wider text-mute">상태</th>
              <th className="px-4 py-3 text-left text-[11px] font-mono uppercase tracking-wider text-mute">결과</th>
              <th className="px-4 py-3 text-left text-[11px] font-mono uppercase tracking-wider text-mute">결과 메일</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-b border-hairline last:border-0">
                <td className="px-4 py-3 text-xs text-body">{formatDate(o.created_at)}</td>
                <td className="px-4 py-3 font-mono text-xs">{o.order_id}</td>
                <td className="px-4 py-3">{productMap.get(o.product_id) ?? "-"}</td>
                <td className="px-4 py-3 text-xs">{o.user_id ? "회원" : realEmail(o.guest_email) ?? "이메일 없음"}</td>
                <td className="px-4 py-3 text-right font-mono">{formatKRW(o.amount)}</td>
                <td className="px-4 py-3">
                  <Badge
                    variant={
                      o.status === "paid" ? "success" : o.status === "failed" ? "destructive" : "secondary"
                    }
                  >
                    {STATUS_LABEL[o.status] ?? o.status}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  {resultMap.get(o.id) ? (
                    <>
                      <Link href={`/results/${resultMap.get(o.id)}`} className="text-xs underline underline-offset-2">
                        보기
                      </Link>
                      {wealthMap.get(o.id) && (
                        <Link href={`/results/${wealthMap.get(o.id)}`} className="ml-2 text-xs underline underline-offset-2" data-admin-wealth>
                          +재물운
                        </Link>
                      )}
                    </>
                  ) : (
                    <span className="text-xs text-mute">-</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs" data-mail>
                  <MailCell paid={o.status === "paid"} state={mailMap.get(o.id)} unknown={mailUnknown} />
                  {o.status === "paid" && resultMap.get(o.id) && (o.user_id || realEmail(o.guest_email)) ? (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-mute">다시 보내기</summary>
                      <form action={resendResultMail}>
                        <input type="hidden" name="order" value={o.id} />
                        <button type="submit" className="mt-1 rounded border border-hairline px-2 py-1 hover:border-ink">손님에게 지금 보내기</button>
                      </form>
                    </details>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
      </div>
    </div>
  );
}

const kst = (iso: string) => new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

function MailCell({ paid, state, unknown }: { paid: boolean; state?: { sentAt: string | null; fails: number; code: string | null }; unknown: boolean }) {
  if (!paid) return <span className="text-mute">-</span>;
  if (unknown) return <span className="text-mute">확인 못 함</span>;
  if (!state) return <span className="text-mute">기록 없음</span>;
  if (state.sentAt) return <span>보냄 {kst(state.sentAt)}</span>;
  const why = isBadAddress(state.code) ? "주소 확인 필요" : state.fails >= MAX_MAIL_TRIES ? "자동으로는 그만 보냄" : "곧 다시 보냄";
  return <span className="font-semibold text-red-600">못 보냄 {state.fails}번 · {why}</span>;
}
