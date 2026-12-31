// 12/31 올리기 전 중복 결제 점검 — ② 「결제 화면으로 돌아가기」가 이미 결제된 앞 주문을 알아보고 결과 쪽(그 주문 화면)으로 보내는지,
// 결제 앱에서 돌아오는 성공 주소는 어느 브라우저에서 열려도 /checkout/success 로 가고 결제 화면(생일 칸)과 상관없는지 못 박는다.
// 실행: node --experimental-test-module-mocks --import tsx scripts/test-grade-pay-back.mts
import assert from "node:assert/strict";
import { mock } from "node:test";
import path from "node:path";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://YOUR_PROJECT.supabase.co";
process.env.SUPABASE_SECRET_KEY = "placeholder";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "placeholder";
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
globalThis.fetch = (async (input: unknown) => { throw new Error(`시험 중 네트워크 호출 차단: ${String(input)}`); }) as typeof fetch;

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const src = (p: string) => readFileSync(path.join(root, "src", p), "utf8");

const ID = "0f4c6d2a-1b2c-4d5e-8f90-123456789abc";
const ORDER = "ord_HJOSCl6fQpt5wIoDq_dF";
const PAY = `/products/saju-grade/pay#${ID}`;

// ── 1. 실패 화면의 돌아가기 주소 ─────────────────────────────
const { payBackHref, PAY_BACK_ROUTE } = await import("../src/lib/saju-grade/pay-return.ts");
assert.equal(payBackHref(ORDER, PAY), `${PAY_BACK_ROUTE}?orderId=${ORDER}&to=${encodeURIComponent(PAY)}`, "주문번호가 있으면 서버 확인을 거친다");
assert.equal(payBackHref(undefined, PAY), PAY, "주문번호가 없으면 바로 결제 화면(확인할 주문이 없다)");
assert.equal(payBackHref("ord_short", PAY), PAY);
assert.equal(payBackHref(`${ORDER}&to=https://evil.example`, PAY), PAY, "이상한 주문번호는 안 싣는다");

// ── 2. 서버 확인(/api/saju-grade/pay-back) ───────────────────
let order: { status: string } | null = null;
let fail = false;
const asked: { table: string; cols: string; eq: [string, string] | null }[] = [];
const fakeService = () => ({
  from(table: string) {
    const q = { table, cols: "", eq: null as [string, string] | null };
    asked.push(q);
    const chain = {
      select(cols: string) { q.cols = cols; return chain; },
      eq(col: string, value: string) { q.eq = [col, value]; return chain; },
      abortSignal(signal: AbortSignal) { assert.ok(signal instanceof AbortSignal, "조회에 시간 제한을 건다"); return chain; },
      async maybeSingle() { if (fail) throw new Error("db down"); return { data: order, error: null }; },
    };
    return chain;
  },
});
mock.module(pathToFileURL(path.join(root, "src/lib/supabase/server.ts")).href, {
  exports: { createServiceClient: () => fakeService(), createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) },
});
const { NextRequest } = await import("next/server");
const { GET } = await import("../src/app/api/saju-grade/pay-back/route.ts");
const go = async (qs: string) => {
  const res = await GET(new NextRequest(`https://myeongunrok.com${PAY_BACK_ROUTE}?${qs}`));
  const raw = res.headers.get("location")!;
  assert.ok(raw.startsWith("/") && !raw.startsWith("//"), `같은 사이트 상대 주소로만 보낸다: ${raw}`);
  const loc = new URL(raw, "https://myeongunrok.com");
  return { status: res.status, to: loc.pathname + loc.search + loc.hash, cache: res.headers.get("cache-control") };
};
const qs = (o: string, to = PAY) => `orderId=${encodeURIComponent(o)}&to=${encodeURIComponent(to)}`;

order = { status: "paid" };
let r = await go(qs(ORDER));
assert.equal(r.to, `/checkout/${ORDER}`, "앞 주문이 이미 결제됐으면 그 주문 화면(→ 결과지)으로 — 새 주문을 안 만든다");
assert.equal(r.status, 303);
assert.equal(r.cache, "no-store");
assert.deepEqual(asked.at(-1), { table: "orders", cols: "status", eq: ["order_id", ORDER] }, "주문 상태 하나만 읽는다");

order = { status: "pending" };
r = await go(qs(ORDER));
assert.equal(r.to, PAY, "결제 안 된 주문이면 보던 결제 화면(결과 번호 그대로)");
r = await go(qs(ORDER, "/products/saju-grade/pay?direct=1"));
assert.equal(r.to, "/products/saju-grade/pay?direct=1", "바로결제 손님은 바로결제 화면");

order = null;
r = await go(qs(ORDER));
assert.equal(r.to, PAY, "주문이 없으면 결제 화면");

fail = true; order = { status: "paid" };
r = await go(qs(ORDER));
assert.equal(r.to, PAY, "조회가 안 되면 예전처럼 결제 화면(돌아가기를 막지 않는다)");
fail = false;

const before = asked.length;
r = await go(qs("ord_bad"));
assert.equal(r.to, PAY);
assert.equal(asked.length, before, "모양이 다른 주문번호는 조회하지 않는다");

order = { status: "pending" };
for (const evil of ["https://evil.example/x", "//evil.example", "/products/saju-grade/pay#x\"><script>", "/admin"]) {
  r = await go(qs(ORDER, evil));
  assert.equal(r.to, "/products/saju-grade/pay", `남의 주소로 안 보낸다: ${evil}`);
}

// ── 3. 실패 화면은 단추·뒤로 가기 모두 이 확인을 거친다 ─────────
const failPage = src("app/checkout/fail/page.tsx");
assert.ok(failPage.includes("const back = saved && payBackHref(orderId, saved);"));
assert.ok(failPage.includes("<a href={gradeBack}"), "단추");
assert.ok(failPage.includes("{ markPayReturnActed(); window.location.replace(back); }"), "뒤로 가기");
assert.ok(failPage.includes("같은 주문으로 다시 시도"), "같은 주문 다시 시도는 그대로");

// ── 4. 결제 앱에서 돌아오는 성공 주소 — 어느 브라우저에서 열려도 /checkout/success, 결제 화면(생일 칸)과 상관없다 ──
const pay = src("components/products/SajuGradePay.tsx");
assert.ok(pay.includes("successUrl: `${window.location.origin}/checkout/success`"), "공용 주문 흐름의 성공 주소");
const successPage = src("app/checkout/success/page.tsx");
const successClient = src("app/checkout/success/success-client.tsx");
assert.ok(successPage.includes("const { paymentKey, orderId, amount } = await searchParams;"), "주소의 세 값만으로 연다(브라우저 저장소 없이)");
assert.ok(successClient.includes('fetch("/api/orders/confirm"'), "승인은 서버(/api/orders/confirm)가 주문번호·결제키로 한다");
for (const s of [successPage, successClient]) {
  assert.ok(!s.includes("/products/saju-grade/pay"), "성공 화면은 결제 화면으로 보내지 않는다");
  assert.ok(!/direct=1/.test(s), "생일 칸 결제 화면으로 안 떨어진다");
}
const mw = src("middleware.ts");
assert.ok(mw.includes('matcher: ["/products/saju-grade"]'), "미들웨어는 상품 첫 화면에서만 돈다(/checkout 은 손대지 않는다)");

console.log("test-grade-pay-back: ok");
