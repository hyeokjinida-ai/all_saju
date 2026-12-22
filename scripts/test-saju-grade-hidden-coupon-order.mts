// W23g 숨은 쿠폰 — 공용 주문 라우트(/api/saju-grade/order)가 주문 금액을 서버 값으로 넣는지(가짜 DB, 결제·네트워크 없음).
// 실행: node --experimental-test-module-mocks --import tsx scripts/test-saju-grade-hidden-coupon-order.mts
import assert from "node:assert/strict";
import { mock } from "node:test";
import path from "node:path";
import { pathToFileURL } from "node:url";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://YOUR_PROJECT.supabase.co";
process.env.SUPABASE_SECRET_KEY = "placeholder";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "placeholder";
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
process.env.NEXT_PUBLIC_SAJU_GRADE_15JANG = "1";
globalThis.fetch = (async (input: unknown) => { throw new Error(`시험 중 네트워크 호출 차단: ${String(input)}`); }) as typeof fetch;

type Row = Record<string, unknown>;
const inserted: { table: string; row: Row }[] = [];
/** 주문 라우트가 부르는 모양만 흉내 내는 가짜 service client. */
function fakeService() {
  return {
    from(table: string) {
      let op: "select" | "insert" = "select";
      const q: Record<string, unknown> = {
        select: () => q, eq: () => q, gte: () => q, order: () => q, limit: () => q, is: () => q, delete: () => q, update: () => q,
        insert: (row: Row) => { op = "insert"; inserted.push({ table, row }); return q; },
        maybeSingle: async () => ({ data: table === "products" ? { id: "prod-grade", slug: "saju-grade-paid" } : null, error: null }),
        single: async () => ({ data: op === "insert" ? { id: `row-${inserted.length}` } : null, error: null }),
        then: (ok: (v: unknown) => unknown) => ok({ data: null, error: null }),
      };
      return q;
    },
  };
}
const root = process.cwd();
mock.module(pathToFileURL(path.join(root, "src/lib/supabase/server.ts")).href, {
  exports: {
    createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
    createServiceClient: () => fakeService(),
  },
});
mock.module(pathToFileURL(path.join(root, "src/lib/purchase-tracking.ts")).href, { exports: { capturePurchaseContext: async () => {} } });

const { NextRequest } = await import("next/server");
const { POST } = await import("../src/app/api/saju-grade/order/route.ts");
const { issueGradeCoupon } = await import("../src/lib/saju-grade/coupon.ts");

const input = { name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false, gender: "female", calendar: "solar" };
let n = 0;
async function order(couponToken?: unknown) {
  const body = { input, email: `qa${++n}@example.com`, ...(couponToken === undefined ? {} : { couponToken }) };
  const res = await POST(new NextRequest("http://localhost:3000/api/saju-grade/order", {
    method: "POST", headers: { "Content-Type": "application/json", origin: "http://localhost:3000", host: "localhost:3000" }, body: JSON.stringify(body),
  }));
  const data = await res.json() as { amount?: number; code?: string };
  const row = inserted.filter(i => i.table === "orders").at(-1)?.row;
  return { status: res.status, amount: data.amount, code: data.code, dbAmount: row?.amount };
}

const exit = issueGradeCoupon("exit"), revisit = issueGradeCoupon("revisit"), landing = issueGradeCoupon();
const cases: [string, unknown, number][] = [
  ["쿠폰 없음", undefined, 34900], ["머뭇거림 15,000", exit.token, 19900], ["다시 옴 10,000", revisit.token, 24900],
  ["예전 랜딩 10,000", landing.token, 24900], ["둘 다(배열)", [revisit.token, exit.token], 19900],
];
for (const [label, token, want] of cases) {
  const before = inserted.length;
  const r = await order(token);
  assert.equal(r.status, 200, label);
  assert.equal(r.amount, want, `${label} 응답 금액`);
  assert.equal(r.dbAmount, want, `${label} 주문 행 금액`);
  assert.ok(inserted.length > before, `${label} 주문 행이 생김`);
  console.log(`  ${label}: 응답 ${r.amount} · 주문 행 ${r.dbAmount}`);
}
const ordersBefore = inserted.filter(i => i.table === "orders").length;
const [p, sig] = exit.token.split(".");
const tampered = `${Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p, "base64url").toString()), a: 100 })).toString("base64url")}.${sig}`;
for (const [label, token] of [["위조", "forged"], ["금액 바꿈", tampered], ["진짜+가짜", [exit.token, "forged"]]] as const) {
  const r = await order(token);
  assert.equal(r.status, 403, label); assert.equal(r.code, "COUPON_INVALID", label);
}
assert.equal(inserted.filter(i => i.table === "orders").length, ordersBefore, "거절된 요청은 주문 행을 만들지 않는다");
console.log("✓ 공용 주문: 34,900 / 19,900 / 24,900 / 24,900 / 둘이면 19,900 — 응답·주문 행 모두 서버 값 · 위조 3종 403(주문 행 0)");
