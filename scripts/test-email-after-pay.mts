// 이메일을 결제 뒤에 받는 길 — 가짜 DB·가짜 메일(네트워크·결제 없음).
// 실행: node --experimental-test-module-mocks --import tsx scripts/test-email-after-pay.mts
import assert from "node:assert/strict";
import { mock } from "node:test";
import path from "node:path";
import { pathToFileURL } from "node:url";

Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: "https://YOUR_PROJECT.supabase.co", SUPABASE_SECRET_KEY: "x", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "x",
  NEXT_PUBLIC_SITE_URL: "https://example.invalid", NEXT_PUBLIC_SAJU_GRADE_15JANG: "1", RESEND_API_KEY: "test", EMAIL_FROM: "a@example.invalid",
});
const mails: string[] = [];
globalThis.fetch = (async (url: unknown, init: { body: string }) => {
  if (String(url) !== "https://api.resend.com/emails") throw new Error(`네트워크 차단: ${String(url)}`);
  mails.push(JSON.parse(init.body).to); return new Response("{}");
}) as never;

type Row = Record<string, unknown>;
const db: Record<string, Row[]> = { products: [], orders: [], saju_inputs: [], saju_results: [], analytics_events: [] };
let user: { id: string } | null = null;
const service = {
  auth: { admin: { getUserById: async () => ({ data: { user: { email: "acc@example.com" } } }) } },
  from(table: string) {
    const where: ((r: Row) => boolean)[] = []; let patch: Row | null = null, added: Row | null = null, drop = false;
    const run = () => {
      if (added) { const row = { id: `${table}-${db[table].length + 1}`, created_at: new Date().toISOString(), ...added }; db[table].push(row); return [row]; }
      const hit = db[table].filter(r => where.every(w => w(r)));
      if (patch) hit.forEach(r => Object.assign(r, patch));
      if (drop) db[table] = db[table].filter(r => !hit.includes(r));
      return hit;
    };
    const q: Record<string, unknown> = {
      select: () => q, order: () => q, limit: () => q, gte: () => q,
      eq: (k: string, v: unknown) => { where.push(r => r[k] === v); return q; }, is: (k: string, v: unknown) => { where.push(r => (r[k] ?? null) === v); return q; },
      insert: (r: Row) => { added = r; return q; }, update: (r: Row) => { patch = r; return q; }, delete: () => { drop = true; return q; },
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }), single: async () => ({ data: run()[0] ?? null, error: null }),
      then: (ok: (v: unknown) => unknown) => ok({ data: run(), error: null }),
    };
    return q;
  },
};
const src = (p: string) => pathToFileURL(path.join(process.cwd(), p)).href;
mock.module(src("src/lib/supabase/server.ts"), { exports: { createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }), createServiceClient: () => service } });
mock.module(src("src/lib/purchase-tracking.ts"), { exports: { capturePurchaseContext: async () => {} } });
mock.module(src("src/lib/gate-order-attribution.ts"), { exports: { recordGateOrder: async () => {} } });
const generated: string[] = [];
mock.module(src("src/lib/saju/generate-result.ts"), { exports: { generateResultForOrder: async (id: string) => { generated.push(id); return { ok: true, resultId: "res" }; } } });

const { NextRequest } = await import("next/server");
const grade = (await import("../src/app/api/saju-grade/order/route.ts")).POST;
const create = (await import("../src/app/api/orders/create/route.ts")).POST;
const save = (await import("../src/app/api/orders/result-email/route.ts")).POST;
const generate = (await import("../src/app/api/orders/generate/route.ts")).POST;
const { realEmail } = await import("../src/lib/no-email.ts");
const { resultMailTarget } = await import("../src/lib/email.ts");
const call = async (fn: (r: never) => Promise<Response>, body: unknown) => {
  const res = await fn(new NextRequest("http://localhost:3000/x", { method: "POST", headers: { "Content-Type": "application/json", origin: "http://localhost:3000", host: "localhost:3000" }, body: JSON.stringify(body) }) as never);
  return { status: res.status, ...(await res.json()) as Row };
};
const last = () => db.orders.at(-1)!;

const G = "10000000-0000-4000-8000-000000000001", S = "10000000-0000-4000-8000-000000000002";
db.products.push({ id: "grade", slug: "saju-grade", name: "사주 등급" }, { id: G, slug: "guisin-saju", name: "귀신사주", price: 39900, is_active: true }, { id: S, slug: "sangun-sinjeom", name: "산군", price: 24900, is_active: true });
const input = { name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false, gender: "female", calendar: "solar" };

// ① 등급: 이메일 없이 주문 — 진짜 주소가 아닌 표시가 주문마다 다르게, 남의 주문을 다시 쓰지 않는다
const a = await call(grade, { input }), b = await call(grade, { input });
assert.deepEqual([a.status, b.status], [200, 200]); assert.notEqual(a.orderId, b.orderId);
assert.equal(db.orders.length, 2); assert.notEqual(db.orders[0].guest_email, db.orders[1].guest_email);
assert.ok(db.orders.every(o => o.guest_email && realEmail(o.guest_email as string) === null), "DB 제약은 채우되 진짜 이메일이 아니다");
user = { id: "m1" }; await call(grade, { input }); assert.deepEqual([last().user_id, last().guest_email], ["m1", null]); user = null;
const old = await call(grade, { input, email: "old@example.com" }), again = await call(grade, { input, email: "old@example.com" });
assert.equal(old.orderId, again.orderId, "배포 전 화면이 보낸 이메일은 예전처럼 주문을 다시 쓴다");
console.log("✓ 등급: 이메일 없이 주문 됨 · 손님끼리 안 섞임 · 회원은 계정 · 배포 전에 열린 화면도 됨");

// ② 귀신은 이메일 없이, 다른 상품은 예전대로 이메일 필수
const base = { ...input, concerns: [] };
assert.equal((await call(create, { ...base, productId: G })).status, 200); assert.equal(realEmail(last().guest_email as string), null);
assert.equal((await call(create, { ...base, productId: S })).status, 400);
assert.equal((await call(create, { ...base, productId: S, email: "s@example.com" })).status, 200);
console.log("✓ 귀신사주만 이메일 없이 주문 · 다른 상품은 이메일 필수 그대로");

// ③ 결제 뒤 이메일
const order = db.orders[0], orderId = order.order_id as string, body = { orderId, paymentKey: "pk", email: "me@example.com" };
assert.equal((await call(save, body)).status, 409, "승인 중이면 잠깐 뒤 다시");
Object.assign(order, { status: "paid", toss_payment_key: "pk" });
assert.equal((await call(save, { ...body, paymentKey: "남의 키" })).status, 404); assert.equal(realEmail(order.guest_email as string), null);
assert.equal((await call(save, { ...body, email: "x" })).status, 400);
assert.equal((await call(generate, { orderId, paymentKey: "pk" })).resultId, "res", "이메일이 없어도 풀이를 다시 받을 수 있다");
assert.equal((await call(generate, { orderId, paymentKey: "x" })).status, 404);
assert.deepEqual(await call(save, body), { status: 200, saved: true, sent: false }); assert.equal(order.guest_email, "me@example.com"); assert.equal(mails.length, 0);
assert.equal((await call(save, { ...body, email: "fixed@example.com" })).saved, true); assert.equal(order.guest_email, "fixed@example.com", "풀이 전에는 고칠 수 있다");
const late = db.orders[1]; Object.assign(late, { status: "paid", toss_payment_key: "pk2" });
db.saju_results.push({ id: "r2", order_id: late.id, interpretation_md: `## 1장\n${"풀이 글이 이어진다. ".repeat(400)}` });
assert.equal((await call(save, { orderId: late.order_id, paymentKey: "pk2", email: "late@example.com" })).sent, true); assert.deepEqual(mails, ["late@example.com"]);
await call(save, { orderId: late.order_id, paymentKey: "pk2", email: "other@example.com" }); assert.deepEqual(mails, ["late@example.com"], "보낸 뒤에는 다른 곳으로 또 안 보낸다");
assert.deepEqual(db.analytics_events.map(e => e.props), [{ order: late.id, ok: true, from: "email" }], "보낸 기록이 한 줄 남고 주소는 없다");
console.log("✓ 결제 뒤 이메일: 승인 중 409 · 남의 키 404 · 풀이 전 저장·고치기 · 풀이 뒤엔 바로 한 번 발송");

// ④ 표시 주소로는 메일이 안 간다
const none = "ord_x@no-email.invalid";
assert.equal(await resultMailTarget(service as never, { user_id: null, guest_email: none }), null);
assert.deepEqual(await resultMailTarget(service as never, { user_id: "m", guest_email: none }), { to: "acc@example.com", member: true });
console.log("✓ 표시 주소로는 메일 0 · 나중에 회원이 되면 계정 주소로\nPASS test-email-after-pay");
