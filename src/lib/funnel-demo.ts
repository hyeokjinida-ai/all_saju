// W53 B — /admin/funnel 로컬 가짜 자료(Supabase 가 없을 때만 — 운영에서는 안 쓰인다).
// 실제 손님 화면이 보내는 것과 같은 사건·값 모양으로, 고정 씨앗이라 늘 같은 그림이 나온다.
import type { FunnelEventRow, FunnelPurchaseRow } from "@/lib/funnel-aggregate";
import { GRADE_WEBTOON_POINTS, GUISIN_POINTS, type FunnelSlug } from "@/lib/funnel-points";

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Step = { keep: number; ev: (p: { slug: FunnelSlug; utm: string }) => { event: string; props: Record<string, unknown> } };
const reach = (code: string) => ({ event: "funnel_reach", props: { pts: code, deep: code } });

const GRADE_KEEP: Record<string, number> = {
  cut01: 0.99, chart: 0.95, rarity: 0.94, sipseong: 0.92, sinsal: 0.92, mind: 0.9, manga1: 0.62, manga2: 0.86, knot: 0.93,
  ohaeng: 0.94, yongsin: 0.94, potential: 0.93, blocker: 0.9, say: 0.93, money: 0.9, lock4: 0.9, summary: 0.94, score: 0.93,
  toc: 0.95, end: 0.9, reviews: 0.85,
};
const GUISIN_KEEP: Record<string, number> = {
  top: 0.99, spirit: 0.9, bridge: 0.86, ghost: 0.8, lock: 0.86, toc: 0.9, offer: 0.86, proof: 0.82, reviews: 0.86, offer2: 0.82,
};

const GRADE_STEPS: Step[] = [
  { keep: 0.78, ev: () => ({ event: "funnel_start", props: { at: "hero" } }) },
  { keep: 0.9, ev: () => ({ event: "funnel_step", props: { n: 2, name: "birth" } }) },
  { keep: 0.84, ev: () => ({ event: "funnel_step", props: { n: 3, name: "time" } }) },
  { keep: 0.9, ev: () => ({ event: "funnel_step", props: { n: 4, name: "name" } }) },
  { keep: 0.88, ev: () => ({ event: "grade_lead", props: {} }) },
  { keep: 0.97, ev: () => ({ event: "teaser_view", props: {} }) },
  ...GRADE_WEBTOON_POINTS.map(p => ({ keep: GRADE_KEEP[p.code] ?? 0.9, ev: () => reach(p.code) })),
  { keep: 0.3, ev: () => ({ event: "funnel_buy", props: { at: "score" } }) },
  { keep: 0.9, ev: () => ({ event: "funnel_pay", props: { s: "arrive", found: 1 } }) },
  { keep: 0.7, ev: () => ({ event: "pay_view", props: { via: "pay-page" } }) },
  { keep: 0.98, ev: () => ({ event: "funnel_pay", props: { s: "blocked", field: "email", code: "empty" } }) },
  { keep: 0.8, ev: () => ({ event: "funnel_pay", props: { s: "email_focus" } }) },
  { keep: 0.85, ev: () => ({ event: "funnel_pay", props: { s: "email_ok" } }) },
  { keep: 0.92, ev: () => ({ event: "funnel_pay", props: { s: "order" } }) },
  { keep: 0.6, ev: () => ({ event: "purchase", props: { value: 34900, currency: "KRW" } }) },
];
const GUISIN_STEPS: Step[] = [
  { keep: 0.7, ev: () => ({ event: "funnel_start", props: { at: "hero" } }) },
  { keep: 0.9, ev: () => ({ event: "funnel_step", props: { n: 1, name: "form" } }) },
  { keep: 0.95, ev: () => ({ event: "funnel_step", props: { n: 2, name: "gender" } }) },
  { keep: 0.93, ev: () => ({ event: "funnel_step", props: { n: 3, name: "rel" } }) },
  { keep: 0.84, ev: () => ({ event: "funnel_step", props: { n: 4, name: "birth" } }) },
  { keep: 0.9, ev: () => ({ event: "funnel_step", props: { n: 5, name: "time" } }) },
  { keep: 0.9, ev: () => ({ event: "funnel_submit", props: {} }) },
  { keep: 0.95, ev: () => ({ event: "teaser_view", props: {} }) },
  ...GUISIN_POINTS.map(p => ({ keep: GUISIN_KEEP[p.code] ?? 0.9, ev: () => reach(p.code) })),
  { keep: 0.22, ev: () => ({ event: "guisin_ghost_pay", props: { via: "button", at: "offer" } }) },
  { keep: 0.8, ev: () => ({ event: "pay_email_focus", props: {} }) },
  { keep: 0.85, ev: () => ({ event: "pay_email_valid", props: {} }) },
  { keep: 0.8, ev: () => ({ event: "begin_checkout", props: {} }) },
  { keep: 0.8, ev: () => ({ event: "checkout_method_select", props: {} }) },
  { keep: 0.9, ev: () => ({ event: "checkout_pay_request", props: {} }) },
  { keep: 0.55, ev: () => ({ event: "purchase", props: { value: 19900, currency: "KRW" } }) },
];

// 광고 꼬리표 · 비중 · 앞 단계 붙잡는 힘 · 광고 클릭(fbclid) 비율 — G20·g04a 는 심사·미리보기 방문처럼
const ADS: Record<FunnelSlug, [string, number, number, number][]> = {
  "saju-grade": [["G3", 5, 1.02, 0.95], ["G1o", 3, 0.97, 0.95], ["G01", 3, 1, 0.94], ["G4", 2, 0.94, 0.95], ["G17", 2, 1.01, 0.93], ["G20", 1, 0.8, 0.1], ["", 0.5, 0.9, 0]],
  "guisin-saju": [["K05", 4, 1.02, 0.95], ["g01", 3, 1, 0.94], ["K06", 2, 0.96, 0.95], ["g02", 2, 0.98, 0.93], ["g04a", 0.6, 0.8, 0]],
};

export function demoFunnelData(product: FunnelSlug, now = Date.now()) {
  const rand = rng(product === "saju-grade" ? 5301 : 5302);
  const startedAt = new Date(now - 2.4 * 86_400_000).toISOString();
  const fbStartedAt = new Date(now - 1.6 * 86_400_000).toISOString();
  const ads = ADS[product];
  const weight = ads.reduce((s, a) => s + a[1], 0);
  const steps = product === "saju-grade" ? GRADE_STEPS : GUISIN_STEPS;
  const events: FunnelEventRow[] = [];
  const purchases: FunnelPurchaseRow[] = [];
  const total = product === "saju-grade" ? 1300 : 900;
  const span = now - Date.parse(startedAt);
  for (let i = 0; i < total; i++) {
    let r = rand() * weight, pick = ads[0];
    for (const a of ads) { if ((r -= a[1]) <= 0) { pick = a; break; } }
    const [utm, , hold, fbRate] = pick;
    const sid = `demo-${product}-${i}`;
    const vid = `demo-v-${i}`;
    let t = Date.parse(startedAt) + rand() * span;
    const qa = rand() < 0.02;
    const base = (event: string, props: Record<string, unknown>) => {
      events.push({ event, props: { slug: product, ...props, ...(utm ? { utm } : {}), ...(qa ? { qa: true } : {}) }, session_id: sid, visitor_id: vid,
        created_at: new Date(Math.min(t, now - 1000)).toISOString(), path: `/products/${product}` });
      t += 2000 + rand() * 9000;
    };
    const fb = t >= Date.parse(fbStartedAt) ? (rand() < fbRate ? 1 : 0) : undefined;
    base("funnel_land", fb === undefined ? {} : { fb });
    for (const [n, step] of steps.entries()) {
      const keep = Math.min(0.995, step.keep * (n < 6 ? hold : 1));
      if (rand() > keep) break;
      const e = step.ev({ slug: product, utm });
      base(e.event, e.props);
      if (e.event === "purchase" && rand() < 0.5) {
        purchases.push({ context: { session: sid, utm, environment: "production", qa }, product_slug: product, paid_at: new Date(t).toISOString() });
      }
    }
  }
  return { events, purchases, startedAt, fbStartedAt, now };
}
