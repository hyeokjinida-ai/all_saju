// W53 B — /admin/funnel 과 /api/admin/funnel(JSON)이 같이 쓰는 읽기. 집계는 funnel-aggregate.ts(순수 함수).
// 운영 DB 는 읽기만 한다. Supabase 가 없으면(로컬) 가짜 자료로 같은 화면을 그린다.
import { createServiceClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import {
  buildFunnelReport, funnelPeriod, readAllPages, FUNNEL_READ_EVENTS, FUNNEL_TAIL_MS,
  type FunnelEventRow, type FunnelPeriodKey, type FunnelPurchaseRow, type FunnelReport, type FunnelWay, type FunnelWho,
} from "@/lib/funnel-aggregate";
import { demoFunnelData } from "@/lib/funnel-demo";
import type { FunnelSlug } from "@/lib/funnel-points";
import { MG_PACKS } from "@/config/myeonggwa";
import { findUnfinishedOrders, MAX_ATTEMPTS, MIN_AGE_MS } from "@/lib/recover-results";
import { countUnsentMails } from "@/lib/result-mail";
import { hasGradeWealthAddon, isFamilyReading } from "@/lib/saju/grade-wealth-addon";
import { GRADE_WEALTH_SKU } from "@/lib/saju/grade-upsell";

/** 이탈 기록(W53 A)을 처음 내보낸 날 — 「처음 기록」 찾기를 이 뒤로만 훑게 해 옛 줄 전체를 훑지 않는다 */
const TRACKING_SINCE = "2026-12-22T15:00:00.000Z"; // 2026-12-23 00:00 한국시간

export type FunnelQuery = { product: FunnelSlug; periodKey: FunnelPeriodKey; ad: string | null; who: FunnelWho; way: FunnelWay | null };

export function parseFunnelQuery(sp: Record<string, string | string[] | undefined>): FunnelQuery {
  const one = (k: string) => { const v = sp[k]; return (Array.isArray(v) ? v[0] : v) ?? ""; };
  const product: FunnelSlug = one("p") === "guisin" ? "guisin-saju" : "saju-grade";
  const d = one("d");
  const periodKey: FunnelPeriodKey = d === "yesterday" || d === "3d" || d === "7d" ? d : "today";
  const ad = one("ad").slice(0, 60) || null;
  const who: FunnelWho = one("who") === "all" ? "all" : "ad";
  const w = one("way");
  const way: FunnelWay | null = product === "saju-grade" && (w === "two" || w === "old") ? w : null;
  return { product, periodKey, ad, who, way };
}

/** 결제했는데 풀이를 아직 못 받은 주문(최근 3일 · 모든 상품) — 수와 기다린 시간만. null = 확인 못 함 */
export type MissingResults = { count: number; oldestMin: number; slugs: string[]; /** 자동으로 더는 안 만드는 주문 — 사람이 봐야 한다 */ stuck: number } | null;
async function loadMissing(service: ReturnType<typeof createServiceClient>): Promise<MissingResults> {
  try {
    const now = Date.now();
    const late = (await findUnfinishedOrders(service, now)).filter(o => now - Date.parse(o.paidAt) >= MIN_AGE_MS);
    return { count: late.length, oldestMin: late.reduce((m, o) => Math.max(m, Math.round((now - Date.parse(o.paidAt)) / 60_000)), 0), slugs: [...new Set(late.map(o => o.slug))], stuck: late.filter(o => o.attempts >= MAX_ATTEMPTS).length };
  } catch (e) {
    console.error("[funnel] missing results", e instanceof Error ? e.message : "error");
    return null;
  }
}

/** 풀이는 나왔는데 결과 메일을 못 받은 주문(최근 3일 · 모든 상품). null = 확인 못 함 */
export type UnsentMails = { count: number; stuck: number } | null;
const loadUnsent = (service: ReturnType<typeof createServiceClient>): Promise<UnsentMails> =>
  countUnsentMails(service).catch(e => { console.error("[funnel] unsent mails", e instanceof Error ? e.message : "error"); return null; });

export async function loadFunnelReport(q: FunnelQuery): Promise<FunnelReport & { demo: boolean; capped: boolean; rows: number; missing: MissingResults; mail: UnsentMails }> {
  if (!isSupabaseConfigured()) {
    const demo = demoFunnelData(q.product);
    const report = buildFunnelReport({ ...q, events: demo.events, purchases: demo.purchases, startedAt: demo.startedAt, fbStartedAt: demo.fbStartedAt, now: demo.now });
    return { ...report, demo: true, capped: false, rows: demo.events.length, missing: { count: 0, oldestMin: 0, slugs: [], stuck: 0 }, mail: { count: 0, stuck: 0 } };
  }
  const service = createServiceClient();
  const { from, to } = funnelPeriod(q.periodKey);
  const until = new Date(Date.parse(to) + FUNNEL_TAIL_MS).toISOString();

  const firstLand = (withFb: boolean) => {
    let query = service.from("analytics_events").select("created_at")
      .eq("event", "funnel_land").gte("created_at", TRACKING_SINCE).filter("props->>slug", "eq", q.product);
    if (withFb) query = query.not("props->>fb", "is", null);
    return query.order("created_at", { ascending: true }).limit(1);
  };

  const [missing, mail, started, fbStarted, events, purchases, lands] = await Promise.all([
    loadMissing(service),
    loadUnsent(service),
    firstLand(false),
    firstLand(true),
    readAllPages<FunnelEventRow>(async (a, b, withCount) => {
      const { data, count, error } = await service.from("analytics_events")
        .select("event, props, session_id, visitor_id, created_at, path", withCount ? { count: "exact" } : undefined)
        .in("event", [...FUNNEL_READ_EVENTS])
        .gte("created_at", from).lt("created_at", until)
        .order("id", { ascending: true })
        .range(a, b);
      if (error) throw new Error(`analytics_events: ${error.code}`);
      return { rows: (data ?? []) as FunnelEventRow[], count: count ?? null };
    }),
    readAllPages<FunnelPurchaseRow>(async (a, b, withCount) => {
      const { data, count, error } = await service.from("purchase_tracking")
        .select("order_id, context, product_slug, paid_at, amount", withCount ? { count: "exact" } : undefined)
        // 명과학은 따로 한 줄(report.mg). 12/30 재물운 단품·귀신사주는 산 뒤 카드 표시(context.xsell)가 있는 것만 「산 뒤 카드」 표에 쓴다.
        .in("product_slug", q.product === "saju-grade" ? [q.product, ...MG_PACKS.map(p => p.slug), GRADE_WEALTH_SKU, "guisin-saju"] : [q.product])
        .gte("paid_at", from).lt("paid_at", until)
        .order("order_id", { ascending: true })
        .range(a, b);
      if (error) throw new Error(`purchase_tracking: ${error.code}`);
      return { rows: (data ?? []) as FunnelPurchaseRow[], count: count ?? null };
    }),
    // W61 A — 기기·앱 가르기: 브라우저 이름표(ua)는 랜딩 도착 줄에서만 읽는다(모든 줄에 300자씩 읽지 않게). 실패해도 집계는 그대로(「기록 없음」).
    readAllPages<{ session_id: string | null; ua: string | null }>(async (a, b, withCount) => {
      const { data, count, error } = await service.from("analytics_events")
        .select("session_id, ua", withCount ? { count: "exact" } : undefined)
        .eq("event", "funnel_land")
        .gte("created_at", from).lt("created_at", to)
        .order("id", { ascending: true })
        .range(a, b);
      if (error) throw new Error(`analytics_events ua: ${error.code}`);
      return { rows: (data ?? []) as { session_id: string | null; ua: string | null }[], count: count ?? null };
    }).catch(e => { console.error("[funnel] ua", e instanceof Error ? e.message : "error"); return { rows: [], capped: false }; }),
  ]);
  const uaBySession = new Map<string, string>();
  for (const l of lands.rows) if (l.session_id && l.ua && !uaBySession.has(l.session_id)) uaBySession.set(l.session_id, l.ua);
  for (const e of events.rows) if (e.event === "funnel_land" && e.session_id) e.ua = uaBySession.get(e.session_id) ?? null;
  // 「처음 기록」 찾기가 실패하면(질의 오류) 0명·「새 기록 시작 전」으로 잘못 보이지 않게, 읽어 온 기록에서 대신 잡는다.
  const firstIn = (withFb: boolean) => events.rows
    .filter(e => e.event === "funnel_land" && e.props?.slug === q.product && (!withFb || e.props?.fb !== undefined))
    .reduce<string | null>((m, e) => (m === null || e.created_at < m ? e.created_at : m), null);
  const pick = (r: { data: { created_at: string }[] | null; error: unknown }, withFb: boolean) =>
    r.error ? firstIn(withFb) ?? (withFb ? null : TRACKING_SINCE) : r.data?.[0]?.created_at ?? null;
  if (q.product === "saju-grade") await markAddonPurchases(service, purchases.rows as (FunnelPurchaseRow & { order_id?: string })[]);
  const report = buildFunnelReport({
    ...q, events: events.rows, purchases: purchases.rows,
    startedAt: pick(started, false),
    fbStartedAt: pick(fbStarted, true),
  });
  return { ...report, demo: false, capped: events.capped, rows: events.rows.length, missing, mail };
}

/** W63 — 등급 구매 중 재물운을 같이 담은 주문 표시(saju_inputs.concerns). 읽기 실패면 표시 없이 그대로 간다(이탈 화면은 계속 뜬다).
 *  12/30 — 가족 풀이(자식 카드로 산 것) 표시도 같이 붙인다(두 길·새 손님 매출에서 뺀다). */
async function markAddonPurchases(service: ReturnType<typeof createServiceClient>, rows: (FunnelPurchaseRow & { order_id?: string })[]): Promise<void> {
  const ids = [...new Set(rows.map(r => r.order_id).filter((v): v is string => !!v))];
  const bundled = new Set<string>(), family = new Set<string>();
  try {
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await service.from("saju_inputs").select("order_id, concerns").in("order_id", ids.slice(i, i + 100));
      if (error) throw new Error(`saju_inputs: ${error.code}`);
      for (const r of (data ?? []) as { order_id: string; concerns: string[] | null }[]) {
        if (hasGradeWealthAddon(r.concerns)) bundled.add(r.order_id);
        if (isFamilyReading(r.concerns)) family.add(r.order_id);
      }
    }
  } catch (e) {
    console.error("[funnel] addon purchases", e instanceof Error ? e.message : "error");
    return;
  }
  for (const r of rows) {
    if (r.order_id && bundled.has(r.order_id)) r.addon = true;
    if (r.order_id && family.has(r.order_id)) r.family = true;
  }
}
