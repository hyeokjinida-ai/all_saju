// 풀이를 못 받은 주문 — 찾기 · 다시 만들기 · 멈추기. 돈·AI·DB 안 씀.
//   node --experimental-test-module-mocks --import tsx scripts/test-recover-results.mts
import assert from "node:assert/strict";
import { mock } from "node:test";
import { PENDING_CHAPTER_NOTE } from "../src/lib/saju/chapters";

Object.assign(process.env, { NEXT_PUBLIC_SITE_URL: "http://localhost:3000", NEXT_PUBLIC_SUPABASE_URL: "http://localhost:9", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "x", NEXT_PUBLIC_TOSS_CLIENT_KEY: "x", SUPABASE_SECRET_KEY: "x", TOSS_SECRET_KEY: "x" });
type Call = { id: string; allowPartial?: boolean };
const calls: Call[] = []; let answer: unknown = { ok: true, resultId: "r" };
mock.module(new URL("../src/lib/saju/generate-result.ts", import.meta.url).href, { namedExports: { EXTRA_QUESTION_SLUG: "extra-question", generateResultForOrder: async (id: string, o: { allowPartial?: boolean }) => { calls.push({ id, allowPartial: o.allowPartial }); return answer; } } });
const { backoffMs, findUnfinishedOrders, isDue, recoverResults, MAX_ATTEMPTS } = await import("../src/lib/recover-results");

type Row = Record<string, unknown>;
const now = Date.parse("2026-12-23T12:00:00Z"), ago = (m: number) => new Date(now - m * 60_000).toISOString();
let T: Record<string, Row[]> = {}, broken = "", wrote: Row[] = [];
// 진짜로 거르는 작은 가짜 DB — 조건이 빠지면 시험이 알아챈다
const service = { from: (t: string) => {
  let rows = [...(T[t] ?? [])], one = false, cols = "*";
  const get = (r: Row, k: string) => k === "props->>order" ? (r.props as Row)?.order : r[k];
  const q: Record<string, unknown> = {
    select: (c = "*") => { cols = c; return q; }, order: () => q, single: () => { one = true; return q; }, limit: (n: number) => { rows = rows.slice(0, n); return q; },
    eq: (k: string, v: unknown) => { rows = rows.filter(r => get(r, k) === v); return q; }, in: (k: string, v: unknown[]) => { rows = rows.filter(r => v.includes(get(r, k))); return q; },
    gte: (k: string, v: string) => { rows = rows.filter(r => String(get(r, k)) >= v); return q; }, lt: (k: string, v: number) => { rows = rows.filter(r => Number(get(r, k)) < v); return q; },
    filter: (k: string, _: string, v: unknown) => { rows = rows.filter(r => get(r, k) === v); return q; },
    like: (k: string, v: string) => { rows = rows.filter(r => String(get(r, k)).includes(v.replace(/^%|%$/g, ""))); return q; },
    insert: (r: Row) => { const row = { id: 1000 + wrote.length, created_at: new Date(now).toISOString(), ...r }; wrote.push(row); (T[t] ??= []).push(row); rows = [row]; return q; },
    then: (f: (v: unknown) => unknown) => Promise.resolve(broken === t ? { data: null, error: { code: "X" } } : { data: one ? rows[0] : rows, error: null, cols }).then(f),
  }; return q; } } as never;
const order = (id: string, min: number, x: Row = {}): Row => ({ id, product_id: "p", status: "paid", paid_at: ago(min), created_at: ago(min), amount: 34900, refunded_amount: 0, ...x });
const full = "### 1. 첫 장\n" + "가나다 ".repeat(100), halfMd = full + `\n### 2. 둘째 장\n${PENDING_CHAPTER_NOTE}\n`;
const tries = (id: string, n: number, last: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1, event: "result_recover", props: { order: id }, created_at: ago(last + (n - 1 - i) * 30) }));
const seed = () => { wrote = []; calls.length = 0; broken = ""; answer = { ok: true, resultId: "r" }; T = {
  products: [{ id: "p", slug: "saju-grade", bundle_slugs: null }, { id: "b", slug: "set", bundle_slugs: ["x", "y"] }, { id: "q", slug: "extra-question", bundle_slugs: null }],
  orders: [order("done", 60), order("none", 60), order("fresh", 2), order("half", 60), order("tried", 60), order("refund", 60, { refunded_amount: 34900 }), order("unpaid", 60, { status: "pending" }), order("old", 5 * 1440),
    order("set1", 60, { product_id: "b" }), order("asked", 60, { product_id: "q" }), order("waiting", 60, { product_id: "q" })],
  saju_results: [{ id: "r1", order_id: "done", interpretation_md: full }, { id: "r2", order_id: "half", interpretation_md: halfMd }, { id: "r3", order_id: "set1", interpretation_md: full }],
  extra_questions: [{ order_id: "asked", status: "answered" }], analytics_events: tries("tried", 1, 5) }; };

seed();
const left = await findUnfinishedOrders(service, now);
assert.deepEqual(left.map(o => o.id), ["none", "fresh", "half", "tried", "set1", "waiting"], "환불·미결제·3일 지난 주문은 빠지고, 덜 된 풀이·한쪽만 된 묶음은 잡힌다");
assert.deepEqual(left.filter(o => isDue(o, now)).map(o => o.id), ["none", "half", "set1", "waiting"], "방금 결제·조금 전 시도는 기다린다");
console.log("1 ✓ 찾기");

let out = await recoverResults(service, { limit: 1, from: "visit", now });
assert.deepEqual(calls, [{ id: "none", allowPartial: false }]); assert.equal(out.outcomes[0].ok, true);
assert.deepEqual((wrote[0].props as Row), { order: "none", from: "visit", n: 1 }, "손님 정보 없이 주문 번호만 남긴다");
out = await recoverResults(service, { limit: 1, from: "visit", now }); assert.equal(calls[1].id, "half", "방금 시도한 주문은 건너뛰고 다음 주문");
console.log("2 ✓ 한 번에 한 건, 같은 주문을 연달아 만들지 않음");

seed(); T.orders = [order("none", 60)]; T.analytics_events = [];
const [a, b] = await Promise.all([recoverResults(service, { limit: 1, from: "visit", now }), recoverResults(service, { limit: 1, from: "cron", now })]);
assert.equal(calls.length, 1, "두 곳에서 동시에 집어도 한 번만 만든다"); assert.ok([a, b].some(r => r.outcomes[0]?.reason === "busy"));
console.log("3 ✓ 동시에 집으면 한쪽만");

seed(); T.orders = [order("hard", 1440)]; T.analytics_events = tries("hard", 6, 400);
answer = { ok: false, reason: "llm" }; out = await recoverResults(service, { limit: 1, from: "visit", now });
assert.equal(calls[0].allowPartial, true, "여섯 번 실패하면 되는 데까지 준다"); assert.equal(out.outcomes[0].ok, false);
T.analytics_events = tries("hard", MAX_ATTEMPTS, 400); calls.length = 0; out = await recoverResults(service, { limit: 1, from: "visit", now });
assert.equal(calls.length, 0, "열두 번이면 멈춘다"); assert.equal(out.left, 1, "멈춰도 경고에는 남는다");
console.log("4 ✓ 계속 실패하면 되는 데까지, 끝내 안 되면 멈추고 경고에 남음");

for (const t of ["orders", "products", "saju_results", "extra_questions", "analytics_events"]) { seed(); broken = t; await assert.rejects(() => recoverResults(service, { limit: 1, from: "visit", now }), `${t} 못 읽음`); assert.equal(calls.length, 0); }
console.log("5 ✓ DB를 못 읽으면 아무것도 다시 만들지 않음");
const hours = Array.from({ length: MAX_ATTEMPTS - 1 }, (_, i) => backoffMs(i + 1)).reduce((x, y) => x + y, 0) / 3600_000;
assert.ok(hours > 24 && hours < 72); console.log(`6 ✓ 쉬는 시간 10분 → 최대 6시간, ${MAX_ATTEMPTS}번에 ${hours.toFixed(0)}시간`);
