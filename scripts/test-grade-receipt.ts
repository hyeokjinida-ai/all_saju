// 12/31 ④ 다시 결제하는 화면(/checkout/[orderId])의 사주 등급 영수증 — 표로 맞춰 본다.
// 청구액(order.amount)·로그인 할인(1,900원)은 그대로, 보이는 줄만 실제 셈과 맞춘다. 다른 상품 영수증은 예전 셈 그대로.
// 실행: node node_modules/tsx/dist/cli.mjs scripts/test-grade-receipt.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gradeReceipt } from "../src/lib/saju-grade/receipt";
import { chargeFor } from "../src/lib/pricing";

type Row = { case: string; amount: number; member: boolean; wealth?: boolean; list: number; sale: number; memberOff: number };
// 첫 줄 − 지금 결제 시 할인 − 회원 할인 = 결제금액
const TABLE: Row[] = [
  { case: "비회원 정가", amount: 34900, member: false, list: 34900, sale: 0, memberOff: 0 },
  { case: "회원이 만든 정가 주문", amount: 34900, member: true, list: 34900, sale: 0, memberOff: 0 },
  { case: "비회원 정가 → 로그인", amount: 33000, member: true, list: 34900, sale: 0, memberOff: 1900 },
  { case: "비회원 나가기·가족 쿠폰", amount: 19900, member: false, list: 34900, sale: 15000, memberOff: 0 },
  { case: "회원이 만든 19,900 주문", amount: 19900, member: true, list: 34900, sale: 15000, memberOff: 0 },
  { case: "19,900 → 로그인", amount: 18000, member: true, list: 34900, sale: 15000, memberOff: 1900 },
  { case: "비회원 다시 옴·랜딩 쿠폰", amount: 24900, member: false, list: 34900, sale: 10000, memberOff: 0 },
  { case: "회원이 만든 24,900 주문", amount: 24900, member: true, list: 34900, sale: 10000, memberOff: 0 },
  { case: "24,900 → 로그인", amount: 23000, member: true, list: 34900, sale: 10000, memberOff: 1900 },
  { case: "정가 + 재물운 묶음", amount: 44800, member: false, wealth: true, list: 44800, sale: 0, memberOff: 0 },
  { case: "회원 정가 + 재물운", amount: 44800, member: true, wealth: true, list: 44800, sale: 0, memberOff: 0 },
  { case: "정가 + 재물운 → 로그인", amount: 42900, member: true, wealth: true, list: 44800, sale: 0, memberOff: 1900 },
  { case: "19,900 + 재물운", amount: 29800, member: false, wealth: true, list: 44800, sale: 15000, memberOff: 0 },
  { case: "24,900 + 재물운", amount: 34800, member: false, wealth: true, list: 44800, sale: 10000, memberOff: 0 },
  { case: "24,900 + 재물운 → 로그인", amount: 32900, member: true, wealth: true, list: 44800, sale: 10000, memberOff: 1900 },
  { case: "가족 풀이 + 내 재물운 세트", amount: 29900, member: false, wealth: true, list: 44900, sale: 15000, memberOff: 0 },
  { case: "가족 세트 → 로그인", amount: 28000, member: true, wealth: true, list: 44900, sale: 15000, memberOff: 1900 },
];
for (const r of TABLE) {
  const got = gradeReceipt({ amount: r.amount, isMember: r.member, withWealth: !!r.wealth });
  assert.ok(got, `${r.case}: 나눠져야 함`);
  assert.deepEqual(got, { listPrice: r.list, saleOff: r.sale, memberOff: r.memberOff }, r.case);
  assert.equal(got.listPrice - got.saleOff - got.memberOff, r.amount, `${r.case}: 줄을 빼면 결제금액`);
  // 로그인 할인은 지금 규칙 그대로(claimPendingOrder = chargeFor(만든 값, 회원)) — 영수증은 그 결과를 되읽을 뿐
  if (r.memberOff) assert.equal(chargeFor(r.amount + r.memberOff, true), r.amount);
}
// 나눠지지 않는 금액(옛 값·다른 셈)은 null → 화면은 예전 공용 셈
assert.equal(gradeReceipt({ amount: 12345, isMember: true, withWealth: false }), null);
assert.equal(gradeReceipt({ amount: 33000, isMember: false, withWealth: false }), null, "비회원에게 회원 할인을 세우지 않는다");
assert.equal(gradeReceipt({ amount: 0, isMember: false, withWealth: false }), null);

// 화면 자리 — 사주 등급 상품에서만 쓰고, 다른 상품은 예전 식 그대로
const page = readFileSync(new URL("../src/app/checkout/[orderId]/page.tsx", import.meta.url), "utf8");
assert.match(page, /const gradeBill = slug === GRADE_PAID_SLUG \? gradeReceipt\(\{ amount: order\.amount, isMember, withWealth \}\) : null;/);
assert.match(page, /const memberOff = gradeBill \? gradeBill\.memberOff : isMember && !fixedPrice \? MEMBER_DISCOUNT : 0;/);
assert.match(page, /const listPrice = gradeBill \? gradeBill\.listPrice : compareAt != null && compareAt > baseCharge \? compareAt : baseCharge;/);
// 결제 단추·위젯·로그인 미끼는 실제 청구액(order.amount)·1,900원 그대로
assert.match(page, /amount=\{order\.amount\}/);
assert.match(page, /\{!isMember && !fixedPrice && <LoginNudge orderId=\{order\.order_id\} discount=\{MEMBER_DISCOUNT\} \/>\}/);

console.log("test-grade-receipt: ok");
