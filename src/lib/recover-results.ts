// 결제는 됐는데(paid) 풀이가 없거나 덜 된 주문 찾기 · 다시 만들기.
// 쓰는 곳 셋: 하루 한 번 크론(/api/cron/recover-results) · 손님 방문에 얹은 복구(/api/track, 12/23) · /admin/funnel 경고 줄.
//
// 왜 방문에 얹나: Vercel 요금제가 크론을 하루 한 번만 허락한다. 결제 화면을 닫은 손님은 풀이가 실패하면 최대 하루를 기다렸다.
//   광고가 도는 동안은 몇 분마다 누군가 들어오니, 그 기록 요청 뒤에서 조용히 한 건을 다시 만든다(손님 화면과 무관).
// 시도 횟수: orders.result_attempts(0006)가 운영 DB 에 없다(12/23 확인 — 그래서 「여러 번 실패하면 되는 데까지 준다」가 한 번도 안 돌았다).
//   → analytics_events 에 result_recover 로 남기고 센다. 주문 번호만 적고 이름·생일·메일은 안 적는다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { countPendingChapters, PENDING_MARK } from "@/lib/saju/chapters";
import { EXTRA_QUESTION_SLUG, generateResultForOrder } from "@/lib/saju/generate-result";
import { canHaveAddon, orderResultSlugs } from "@/lib/saju/grade-wealth-addon";
import { mgPack } from "@/config/myeonggwa";

const WINDOW_DAYS = 3; // 최근 3일 주문만 — 그 전은 어드민에서 손으로
export const MAX_ATTEMPTS = 12;
const PARTIAL_AFTER = 6; // 이만큼 실패하면 되는 데까지라도 준다
/** 결제 직후엔 결제 화면이 직접 만드는 중이다(최대 300초) — 그동안은 건드리지 않는다 */
export const MIN_AGE_MS = 7 * 60_000;
export const RECOVER_EVENT = "result_recover";

export type Unfinished = { id: string; slug: string; paidAt: string; attempts: number; lastAt: string | null };

/** 다음 시도까지 쉬는 시간: 10분 → 20 → 40 … 최대 6시간. 12번이면 이틀쯤 걸려 3일 안에 다 쓴다. */
export const backoffMs = (attempts: number) => (attempts <= 0 ? 0 : Math.min(10 * 60_000 * 2 ** (attempts - 1), 6 * 3600_000));
export function isDue(o: Unfinished, now: number): boolean {
  if (o.attempts >= MAX_ATTEMPTS) return false;
  if (now - Date.parse(o.paidAt) < MIN_AGE_MS) return false;
  return !o.lastAt || now - Date.parse(o.lastAt) >= backoffMs(o.attempts);
}

export async function findUnfinishedOrders(service: SupabaseClient, now = Date.now()): Promise<Unfinished[]> {
  const since = new Date(now - WINDOW_DAYS * 86_400_000).toISOString();
  const { data, error } = await service.from("orders").select("id, product_id, paid_at, created_at, amount, refunded_amount")
    .eq("status", "paid").gte("created_at", since).order("created_at", { ascending: true }).limit(200);
  if (error) throw new Error(`orders: ${error.code}`);
  // 다 환불한 주문은 만들 것도, 경고할 것도 없다(환불해도 status 는 paid 로 남는다)
  const orders = ((data ?? []) as { id: string; product_id: string; paid_at: string | null; created_at: string; amount: number; refunded_amount: number | null }[])
    .filter((o) => !((o.refunded_amount ?? 0) > 0 && (o.refunded_amount ?? 0) >= o.amount));
  if (!orders.length) return [];
  const ids = orders.map((o) => o.id);

  // 패키지는 구성품 수만큼 받아야 끝난 것이다
  // 풀이 글(한 편 수십 KB)은 내려받지 않는다 — 몇 분마다 도는 일이라 덜 끝난 것만 DB 에서 골라 받는다
  const [products, results, halves] = await Promise.all([
    service.from("products").select("id, slug, bundle_slugs").in("id", [...new Set(orders.map((o) => o.product_id))]),
    service.from("saju_results").select("id, order_id").in("order_id", ids),
    service.from("saju_results").select("id, interpretation_md").in("order_id", ids).like("interpretation_md", `%${PENDING_MARK}%`),
  ]);
  // 못 읽었는데 「풀이가 없다」로 보면 멀쩡한 주문을 다시 만든다 → 이번은 그만둔다
  const bad = products.error ?? results.error ?? halves.error;
  if (bad) throw new Error(`products/results: ${bad.code}`);
  const productOf = new Map((products.data ?? []).map((p) => [p.id as string, p as { slug: string; bundle_slugs?: string[] | null }]));
  const real = new Map<string, number>();
  const half = new Set((halves.data ?? []).filter((r) => countPendingChapters(r.interpretation_md as string) > 0).map((r) => r.id as string));
  for (const r of results.data ?? []) {
    if (half.has(r.id as string)) continue; // 「준비 중」이 남은 판은 완성이 아니다
    real.set(r.order_id as string, (real.get(r.order_id as string) ?? 0) + 1);
  }
  // 추가질문권은 풀이를 새로 만들지 않는다 — 답이 붙었는지로 본다
  const asks = orders.filter((o) => productOf.get(o.product_id)?.slug === EXTRA_QUESTION_SLUG).map((o) => o.id);
  const answered = new Set<string>();
  if (asks.length) {
    const { data: q, error: askError } = await service.from("extra_questions").select("order_id, status").in("order_id", asks);
    if (askError) throw new Error(`extra_questions: ${askError.code}`);
    for (const x of q ?? []) if (x.status === "answered") answered.add(x.order_id as string);
  }
  // W63 등급 묶음 주문(결제 화면에서 「재물운 같이」)은 등급 + 재물운 두 장이 다 있어야 끝난 것 — 표시는 saju_inputs.concerns 에 있다.
  //   등급 주문의 표시만 읽는다(풀이 글처럼 큰 칸은 안 읽는다). 못 읽으면 한 장짜리로 잘못 보지 않게 이번은 그만둔다.
  const gradeIds = orders.filter((o) => canHaveAddon(productOf.get(o.product_id))).map((o) => o.id);
  const concernsOf = new Map<string, string[] | null>();
  if (gradeIds.length) {
    const { data: inputs, error: inputError } = await service.from("saju_inputs").select("order_id, concerns").in("order_id", gradeIds);
    if (inputError) throw new Error(`saju_inputs: ${inputError.code}`);
    for (const i of inputs ?? []) concernsOf.set(i.order_id as string, (i.concerns as string[] | null) ?? null);
  }
  const left = orders.filter((o) => {
    const p = productOf.get(o.product_id);
    if (p?.slug === EXTRA_QUESTION_SLUG) return !answered.has(o.id);
    // 명과학 묶음은 상품 행에 구성품이 없다(손님이 고른 권이 주문 입력에 있다) — 묶음 권수만큼 받아야 끝이다
    const want = p ? mgPack(p.slug)?.count ?? orderResultSlugs({ slug: p.slug, bundle_slugs: p.bundle_slugs }, concernsOf.get(o.id)).length : 1;
    return (real.get(o.id) ?? 0) < want;
  });
  if (!left.length) return [];

  const { data: tries, error: triesError } = await service.from("analytics_events").select("props, created_at").eq("event", RECOVER_EVENT).gte("created_at", since)
    .order("created_at", { ascending: true }).limit(1000);
  if (triesError) throw new Error(`tries: ${triesError.code}`); // 횟수를 모르면 쉬는 시간·12번 한도가 풀린다
  const tried = new Map<string, { n: number; last: string }>();
  for (const t of tries ?? []) {
    const id = String((t.props as { order?: string } | null)?.order ?? "");
    if (id) tried.set(id, { n: (tried.get(id)?.n ?? 0) + 1, last: t.created_at as string });
  }
  return left.map((o) => ({ id: o.id, slug: productOf.get(o.product_id)?.slug ?? "", paidAt: o.paid_at ?? o.created_at, attempts: tried.get(o.id)?.n ?? 0, lastAt: tried.get(o.id)?.last ?? null }));
}

export type RecoverOutcome = { id: string; ok: boolean; reason?: string };

/** 때가 된 주문을 limit 건까지 다시 만든다. */
export async function recoverResults(service: SupabaseClient, opts: { limit: number; from: "cron" | "visit"; now?: number }): Promise<{ left: number; outcomes: RecoverOutcome[] }> {
  const now = opts.now ?? Date.now();
  const unfinished = await findUnfinishedOrders(service, now);
  const todo = unfinished.filter((o) => isDue(o, now)).slice(0, opts.limit);
  const outcomes: RecoverOutcome[] = [];
  for (const o of todo) {
    // 먼저 적고 시작한다 — 못 적으면 횟수를 셀 수 없으니(끝없는 재시도) 만들지 않는다.
    const { data: mine, error } = await service.from("analytics_events")
      .insert({ event: RECOVER_EVENT, path: "/recover", props: { order: o.id, from: opts.from, n: o.attempts + 1 } as never }).select("id").single();
    if (error || !mine) { outcomes.push({ id: o.id, ok: false, reason: "claim" }); continue; }
    // 두 곳에서 같은 순간에 집었으면 먼저 적은 쪽만 만든다
    const { data: rivals } = await service.from("analytics_events").select("id").eq("event", RECOVER_EVENT)
      .filter("props->>order", "eq", o.id).gte("created_at", new Date(now - 60_000).toISOString()).lt("id", mine.id as number).limit(1);
    if (rivals?.length) { outcomes.push({ id: o.id, ok: false, reason: "busy" }); continue; }
    const res = await generateResultForOrder(o.id, { service, allowPartial: o.attempts >= PARTIAL_AFTER });
    outcomes.push({ id: o.id, ok: res.ok && !res.pending, reason: res.ok ? (res.pending ? `미완 ${res.pending}장` : undefined) : res.reason });
  }
  return { left: unfinished.length, outcomes };
}
