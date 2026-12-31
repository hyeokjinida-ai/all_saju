// 사주 등급 두 길 — 나누기 규칙과 집계(두 길 표·짧은 길 계단·매출). 네트워크·DB 없음.
import assert from "node:assert/strict";
import { GRADE_TWO_SHARE, pickGradeWay } from "@/lib/saju-grade/way";
import { buildFunnelReport, type FunnelEventRow } from "@/lib/funnel-aggregate";
import { funnelHitScript } from "@/lib/funnel-hit";

const ua = "Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile Safari/537.36";
const at = (q: string, o: Partial<Parameters<typeof pickGradeWay>[0]> = {}) => pickGradeWay({ params: new URLSearchParams(q), ua, share: 50, roll: () => .1, ...o });
assert.deepEqual(at("fbclid=x&v=webtoon&utm_content=G3"), { way: "two", fresh: true });
assert.deepEqual(at("fbclid=x", { roll: () => .5 }), { way: "old", fresh: true });
assert.deepEqual(at("fbclid=x", { cookie: "old" }), { way: "old", fresh: false });
assert.deepEqual(at("", { cookie: "two" }), { way: "two", fresh: false }, "광고 없이 다시 와도 같은 길");
assert.equal(at("").way, null, "광고 손님이 아니면 나누지 않는다");
assert.equal(at("fbclid=x&for=family").way, null); assert.equal(at("fbclid=x&demo=1", { cookie: "two" }).way, null);
assert.equal(at("fbclid=x", { ua: "facebookexternalhit/1.1" }).way, null);
assert.equal(at("fbclid=x", { share: 0, cookie: "two" }).way, null, "0이면 모두 지금 길");
assert.equal(at("fbclid=x", { cookie: "뭐" }).fresh, true);
let two = 0; for (let i = 0; i < 20000; i++) if (pickGradeWay({ params: new URLSearchParams("fbclid=1"), ua, share: 50 }).way === "two") two++;
assert.ok(two > 9600 && two < 10400, `반반 ${two}`);

const now = Date.parse("2026-12-30T06:00:00Z"), t0 = now - 3600_000;
const ev = (sid: string, event: string, props: Record<string, unknown>, i: number): FunnelEventRow => ({ event, props: { slug: "saju-grade", ...props }, session_id: sid, visitor_id: `v${sid}`, created_at: new Date(t0 + i * 1000).toISOString() });
const walk = (sid: string, way: "old" | "two" | undefined, buy: boolean) => [
  ev(sid, "funnel_land", { fb: 1, ...(way ? { way } : {}), utm: "G3" }, 0), ev(sid, "funnel_start", {}, 1), ev(sid, "grade_lead", {}, 2), ev(sid, "teaser_view", {}, 3),
  ev(sid, "funnel_reach", { pts: way === "two" ? "s_past,s_why" : "cut01,chart" }, 4),
  ...(buy ? [ev(sid, "funnel_buy", { at: "end" }, 5), ev(sid, "funnel_pay", { s: "arrive" }, 6), ev(sid, "pay_view", { via: "pay-page", method: "kakaopay" }, 7)] : []),
];
const events = [...walk("a", "two", true), ...walk("b", "two", false), ...walk("c", "old", true), ...walk("d", undefined, false)];
const purchases = [{ context: { session: "a", environment: "production" }, product_slug: "saju-grade", paid_at: new Date(now).toISOString(), addon: true, amount: 44800 },
  { context: { session: "c", environment: "production" }, product_slug: "saju-grade", paid_at: new Date(now).toISOString(), amount: 34900 }];
const base = { product: "saju-grade" as const, periodKey: "today" as const, events, purchases, startedAt: "2026-12-22T15:00:00Z", fbStartedAt: "2026-12-22T15:00:00Z", now };
const all = buildFunnelReport(base);
assert.equal(all.total, 4);
assert.deepEqual(all.ways.map(w => [w.key, w.arrive, w.lead, w.pay, w.method, w.purchase, w.addon, w.revenue]), [["old", 1, 1, 1, 1, 1, 0, 34900], ["two", 2, 2, 1, 1, 1, 1, 44800]]);
// 두 길을 같이 볼 때 — 끝까지 읽고 안 산 짧은 길 손님이 「첫 지점에서 나감」으로 잡히지 않는다
{
  const read = walk("z9", "two", false).map(e => e.event === "funnel_reach" ? { ...e, props: { ...e.props, pts: "s_past,s_why,s_fix,s_flow,s_end" } } : e).filter(e => ["funnel_land", "funnel_start", "grade_lead", "teaser_view", "funnel_reach"].includes(e.event));
  const mixed = buildFunnelReport({ ...base, events: read });
  assert.equal(mixed.steps.filter(x => x.key.startsWith("pt:")).every(x => x.people === 1), true, "끝까지 읽은 짧은 길 손님은 지점 계단을 다 내려온 것으로");
}
// 12/30 명과학(mg-*) 매출은 두 길·등급 매출에 안 섞이고 따로 한 줄 — 같은 방문에서 산 것도, 며칠 뒤 다른 방문에서 산 것도
{
  const iso = (ms: number) => new Date(ms).toISOString();
  const mgBuy = (session: string, slug: string, amount: number, at = now - 60_000, ctx = {}) => ({ context: { session, environment: "production", ...ctx }, product_slug: slug, paid_at: iso(at), amount });
  const mgEvents = [ev("a", "purchase", { slug: "mg-pack-2", value: 39800 }, 20), ev("b", "purchase", { slug: "mg-pack-1", value: 30000 }, 21), ev("b", "funnel_pay", { slug: "myeonggwa", s: "order" }, 19)];
  const mixed = buildFunnelReport({ ...base, events: [...events, ...mgEvents], purchases: [...purchases,
    mgBuy("a", "mg-pack-2", 39800), mgBuy("b", "mg-pack-1", 30000), mgBuy("late", "mg-pack-10", 149800),
    mgBuy("a", "mg-pack-6", 99800, now - 60_000, { qa: true }), mgBuy("a", "mg-pack-6", 99800, now - 60_000, { environment: "preview" }), mgBuy("a", "mg-pack-6", 99800, now - 2 * 86400_000)] });
  assert.deepEqual(mixed.ways, all.ways, "명과학을 사도 두 길 비교표(구매·매출)는 그대로");
  assert.deepEqual(mixed.steps, all.steps, "명과학 구매는 등급 계단의 구매로 안 센다");
  assert.deepEqual(mixed.mg, { orders: 3, revenue: 219600 }, "시험 주문·운영 아닌 주문·기간 밖은 빼고 따로 센다");
  assert.deepEqual(all.mg, { orders: 0, revenue: 0 });
  assert.deepEqual(buildFunnelReport({ ...base, product: "guisin-saju", purchases: [mgBuy("a", "mg-pack-2", 39800)] }).mg, { orders: 0, revenue: 0 });
  // 결제창에서 돌아온 기록엔 상품 이름이 없다 — 명과학 결제창이었으면 등급의 「돌아옴」이 아니다
  const back = (slug: string) => buildFunnelReport({ ...base, events: [...events, ev("a", "begin_checkout", { slug }, 30), ev("a", "checkout_fail_view", { slug: undefined, code: "USER_CANCEL" }, 31)] }).pay.stops.length;
  assert.deepEqual([back("mg-pack-2"), back("saju-grade")], [0, 1]);
}
const r = buildFunnelReport({ ...base, way: "two" });
assert.equal(r.total, 2);
assert.equal(r.steps.find(s => s.key === "pt:s_why")?.people, 2);
assert.equal(r.steps.find(s => s.key === "pt:s_fix")?.people, 1);
assert.ok(!r.steps.some(s => s.key === "pt:cut01"));
assert.equal(buildFunnelReport({ ...base, way: "old" }).total, 1);
assert.deepEqual(buildFunnelReport({ ...base, product: "guisin-saju" }).ways, []);
assert.match(funnelHitScript("saju-grade", "two"), /way:"two"/); assert.doesNotMatch(funnelHitScript("saju-grade"), /way/);
new Function(funnelHitScript("saju-grade", "two"));
assert.equal(GRADE_TWO_SHARE, 0, "짧은 길은 12/31 11:52에 닫았다(8f22aa1) — 다시 켤 때는 형님 확인 뒤 이 줄도 같이 바꾼다");
console.log(`통과 · 지금 비율 ${GRADE_TWO_SHARE}%`);
