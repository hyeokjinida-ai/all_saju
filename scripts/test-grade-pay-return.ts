// 12/31 ② 결제창을 닫은 뒤 — 사주 등급 주문만 「결제 화면으로 돌아가기」, 다른 상품 실패 화면은 그대로.
// 실행: node node_modules/tsx/dist/cli.mjs scripts/test-grade-pay-return.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PAY_RETURN_ACTED_KEY, PAY_RETURN_KEY, gradePayReturn, markPayReturnActed, payReturnPath, takePayReturnActed } from "../src/lib/saju-grade/pay-return";

const ID = "0f4c6d2a-1b2c-4d5e-8f90-123456789abc";

// 1. 어느 결제 화면이었나
assert.equal(payReturnPath(false, ID), `/products/saju-grade/pay#${ID}`, "무료 결과로 온 결제 화면");
assert.equal(payReturnPath(true, ID), "/products/saju-grade/pay?direct=1", "바로결제");
assert.equal(payReturnPath(false, "not-a-result"), "/products/saju-grade/pay?direct=1");

// 2. 실패 화면 — 사주 등급 주문만
assert.equal(gradePayReturn("saju-grade", `/products/saju-grade/pay#${ID}`), `/products/saju-grade/pay#${ID}`);
assert.equal(gradePayReturn("saju-grade", "/products/saju-grade/pay?direct=1"), "/products/saju-grade/pay?direct=1");
assert.equal(gradePayReturn("saju-grade", null), "/products/saju-grade/pay", "적어 둔 길이 없으면 결제 화면(마지막 무료 결과로 찾는다)");
assert.equal(gradePayReturn("saju-grade", "https://evil.example/x"), "/products/saju-grade/pay", "남의 주소로는 안 보낸다");
assert.equal(gradePayReturn("saju-grade", "/products/saju-grade/pay#x\"><script>"), "/products/saju-grade/pay");
for (const other of [null, "", "guisin-saju", "sangun-sinjeom", "inyeon-saju", "reunion-saju", "myeonggwa-pack", "wealth-saju"]) {
  assert.equal(gradePayReturn(other, `/products/saju-grade/pay#${ID}`), null, `다른 상품(${other}) 실패 화면은 그대로`);
}

// 3. 코드 자리 — 결제 단추를 누른 탭에만 적고, 실패 화면은 「같은 주문으로 다시 시도」를 그대로 둔다
const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const pay = src("components/products/SajuGradePay.tsx");
assert.ok(pay.includes("sessionStorage.setItem(PAY_RETURN_KEY, payReturnPath(direct, id))"));
assert.ok(pay.indexOf("sessionStorage.setItem(PAY_RETURN_KEY") > pay.indexOf("sessionStorage.setItem(LAST_ORDER_SLUG_KEY, \"saju-grade\")"));
const fail = src("app/checkout/fail/page.tsx");
assert.ok(fail.includes("같은 주문으로 다시 시도"));
assert.ok(fail.includes("{gradeBack && ("), "새 단추는 사주 등급 주문일 때만");
assert.ok(fail.indexOf("결제 화면으로 돌아가기") < fail.indexOf("같은 주문으로 다시 시도"), "맨 위");
assert.ok(fail.includes("if (!back) return;"), "다른 상품은 뒤로 가기도 그대로");
assert.equal(PAY_RETURN_KEY, "saju-grade-pay-return");

// 4. 돌아간 결제 화면 = 결제 단추를 누른 화면 이어 받기(숨은 쿠폰 판정이 떠나기 전 화면과 같게)
const box = new Map<string, string>();
(globalThis as { sessionStorage?: unknown }).sessionStorage = {
  getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, String(v)), removeItem: (k: string) => void box.delete(k),
};
const T0 = 1_767_000_000_000;
assert.equal(takePayReturnActed(T0), false, "실패 화면을 안 거친 결제 화면은 예전 그대로");
markPayReturnActed(T0);
assert.equal(takePayReturnActed(T0 + 1_500), true, "실패 화면에서 막 돌아옴");
assert.equal(box.has(PAY_RETURN_ACTED_KEY), false, "한 번 쓰면 지운다");
assert.equal(takePayReturnActed(T0 + 2_000), false, "다음 결제 화면엔 안 남는다");
markPayReturnActed(T0);
assert.equal(takePayReturnActed(T0 + 120_001), false, "2분 지난 표시는 안 쓴다");
assert.ok(fail.includes("onClick={() => markPayReturnActed()}"), "단추로 돌아갈 때");
assert.ok(fail.includes("{ markPayReturnActed(); window.location.replace(back); }"), "뒤로 가기로 돌아갈 때");
assert.ok(pay.includes('useEffect(() => { if (takePayReturnActed()) markAction("pay_button"); }, [markAction]);'), "결제 화면은 누른 화면으로 이어 받는다");
// 숨은 쿠폰: 2분 머묾·다른 앱 갔다 옴은 무언가 누른 손님에겐 안 뜨고, 뒤로 가기는 누른 손님에게도 묻는다(규칙은 그대로)
const hidden = src("components/products/SajuGradeHiddenCoupons.tsx");
assert.ok(hidden.includes('if (signal !== "back" && acted.size > 0) return "action";'));

console.log("test-grade-pay-return: ok");
