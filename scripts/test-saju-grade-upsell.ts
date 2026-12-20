import assert from "node:assert/strict";
import { GRADE_PACK_SKU, GRADE_WEALTH_SKU, gradeUpsellQuote, assignGradeUpsell,
  resolveGradeUpsell, isGradePackRequest } from "../src/lib/saju/grade-upsell";

const single = gradeUpsellQuote("saju");
const pack = gradeUpsellQuote("wealth");
assert.equal(single.price, 34900);
assert.equal(single.regularTotal, 54600);
assert.equal(single.totalDiscount, 19700);
assert.equal(single.available, true);
assert.equal(pack.price, 44800);
assert.equal(pack.regularTotal, 69500);
assert.equal(pack.saleDiscount, 19700);
assert.equal(pack.packDiscount, 5000);
assert.equal(pack.totalDiscount, 24700);
assert.equal(pack.wealthPrice, 9900);
assert.equal(pack.available, false);
for (const quote of [single, pack]) {
  assert.equal(quote.regularTotal - quote.saleDiscount - quote.packDiscount, quote.price);
  assert.equal(quote.totalDiscount, quote.regularTotal - quote.price);
  assert.equal(quote.discountPercent, Math.round(quote.totalDiscount / quote.regularTotal * 100));
}
let variants = 0;
for (let i = 0; i < 10000; i++) {
  const unit = `visitor-${i}`;
  const assigned = assignGradeUpsell(unit);
  if (assigned === "variant") variants++;
  assert.equal(resolveGradeUpsell(false, null, unit), "control");
  assert.equal(resolveGradeUpsell(true, null, unit), assigned);
  assert.equal(assignGradeUpsell(unit), assigned);
  assert.equal(resolveGradeUpsell(false, "variant", unit), "control");
  assert.equal(resolveGradeUpsell(true, "variant", unit), "variant");
  assert.equal(resolveGradeUpsell(true, "control", unit), "control");
}
assert.equal(variants, 5000);
assert.equal(resolveGradeUpsell(true, null, ""), "control");
assert.equal(isGradePackRequest({ productId: "ordinary-product", displayedAmount: 34900 }), false);
for (const field of ["checkoutSku", "sku", "packCode", "packageCode", "productSlug", "productId"]) {
  assert.equal(isGradePackRequest({ [field]: GRADE_PACK_SKU }), true);
  assert.equal(isGradePackRequest({ [field]: GRADE_WEALTH_SKU }), true);
}
assert.equal(isGradePackRequest({ pkg: "wealth" }), true);
assert.equal(isGradePackRequest({ sajuGradeSelection: "wealth" }), true);
assert.equal(isGradePackRequest({}, "http://localhost/api/orders/create?pkg=wealth"), true);
console.log("업셀 검증 통과: 가격 항등식·잠금·기본 off·강제값·고정 50:50·예약 SKU 및 URL 가드");

// Direct handler invocation only: no HTTP order POST, no configured DB, no payment service.
async function checkRoute() {
  process.env.NEXT_PUBLIC_SITE_URL ||= "http://localhost:3219";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://YOUR_PROJECT.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||= "local-placeholder";
  process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ||= "local-placeholder";
  const { POST } = await import("../src/app/api/orders/create/route");
  for (const body of [
    { checkoutSku: GRADE_PACK_SKU, displayedAmount: 1 },
    { productId: "00000000-0000-4000-8000-000000000000", sku: GRADE_WEALTH_SKU, displayedAmount: 34900 },
  ]) {
    const request = new Request("http://localhost:3219/api/orders/create", {
      method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" },
    });
    const response = await POST(request as Parameters<typeof POST>[0]);
    assert.equal(response.status, 409);
    const json = await response.json();
    assert.equal(json.code, "SAJU_GRADE_PACK_UNAVAILABLE");
    assert.equal(json.quote.price, 44800);
  }
  console.log("주문 핸들러 검증 통과: 위조 패키지는 DB·인증·상품 조회 이전에 409 (네트워크 POST 없음)");
}
void checkRoute();
