import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";

// 다른 작업의 3214/3215/3216 서버에 주문을 쓰지 않도록 검수 서버를 명시한다.
const base = process.env.PAYWALL_QA_BASE_URL;
if (!base) throw new Error("PAYWALL_QA_BASE_URL에 이 worktree의 로컬 검수 서버 주소를 지정하세요.");
const target = new URL(base);
assert.ok(target.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(target.hostname), "QA requires a local HTTP server");
assert.ok(!["3214", "3215", "3216", "3217"].includes(target.port), "3214/3215/3216/3217 are reserved for other work");
const out = "downloads/saju_grade/paywall_1221";
await mkdir(out, { recursive: true });
const fixture = JSON.parse(await readFile(".qa/paywall-fixture.json", "utf8"));
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
const page = await context.newPage();
const errors = [];
const widths = [];
const forbiddenWrites = [];
page.on("pageerror", error => errors.push(error.message));
page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
page.on("request", request => {
  if (/supabase\.(co|com)|api\/orders\/(create|confirm)|api\.tosspayments/.test(request.url())) forbiddenWrites.push(request.url());
});
await page.route("**/api/saju/chart", route => route.fulfill({ json: fixture }));
async function shot(name, locator) {
  if (locator) await locator.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  const width = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  widths.push({ name, ...width });
  assert.deepEqual(width, { sw: 390, iw: 390 }, `${name}: horizontal overflow`);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: false });
}
async function api(body, id, method = "POST") {
  // 의도적인 4xx/5xx 검증은 브라우저 콘솔이 아닌 별도 API 클라이언트에서 실행한다.
  const response = await context.request.fetch(`${base}/api/saju-grade`, { method,
    headers: { Origin: base, ...(id ? { Authorization: `Bearer ${id}` } : {}) },
    ...(body ? { data: body } : {}),
  });
  return { status: response.status(), data: await response.json() };
}
try {
  await page.goto(`${base}/products/saju-grade?demo=1`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.locator("[data-saju-grade]").waitFor();
  assert.equal(await page.getByRole("button", { name: /잠금 해제 안내/ }).count(), 5);
  await shot("01-free-result");
  const card = page.getByRole("button", { name: /잠금 해제 안내/ }).first();
  await shot("02-five-locked-chapters", card);
  await card.click();
  await page.waitForURL(/\/unlock#/, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: /그다음 다섯 장/ }).waitFor();
  const id = new URL(page.url()).hash.slice(1);
  await writeFile(".qa/paywall-result-id.txt", id);
  await shot("03-unlock-offer");
  const initial = await api(null, id, "GET");
  assert.equal(initial.status, 200);
  assert.equal(initial.data.chapters, null);
  assert.equal((await api(null, null, "GET")).status, 401);
  assert.equal((await api({ action: "confirm-card", paymentKey: "fake", orderId: "fake", amount: 34900 }, id)).status, 503);
  if (process.env.PAYWALL_QA_MISSING_BANK === "1") {
    assert.equal(initial.data.bank.ready, false);
    assert.equal((await api({ action: "order", depositor: "검수", consent: true }, id)).status, 503);
    await shot("10-bank-not-configured", page.getByRole("heading", { name: "가격과 제공 방식" }));
    assert.equal(await page.getByRole("button", { name: "입금 계좌 준비 중" }).isDisabled(), true);
    await writeFile(`${out}/missing-bank.json`, JSON.stringify({ errors, widths }, null, 2));
    assert.deepEqual(errors, []);
    console.log("Missing bank: blocked safely; console errors 0; sw=iw=390");
  } else {
    assert.equal(initial.data.bank.ready, true, "Use explicitly labelled QA bank env for this test; never a real transfer");
    await shot("04-before-after", page.getByRole("heading", { name: "잠금 전과 후" }));
    await shot("05-reviews-refund", page.getByRole("heading", { name: "환불과 문의" }));
    await page.getByLabel("입금자명", { exact: true }).fill("검수용 입금자");
    assert.equal(await page.getByRole("button", { name: "무통장 입금으로 주문하기" }).isDisabled(), true);
    await page.getByRole("checkbox").check();
    await shot("06-checkout-consent", page.getByRole("heading", { name: "가격과 제공 방식" }));
    await page.getByRole("button", { name: "무통장 입금으로 주문하기" }).click();
    await page.getByRole("heading", { name: /아래 계좌로/ }).waitFor();
    await shot("07-transfer-instructions", page.getByRole("heading", { name: "무통장 입금 안내" }));
    let state = await api(null, id, "GET");
    assert.equal(state.data.order.amount, 34900);
    assert.equal(state.data.order.status, "awaiting_deposit");
    assert.equal(state.data.chapters, null);
    const originalOrder = state.data.order.id;
    const duplicate = await Promise.all(Array.from({ length: 4 }, () => api({ action: "order", depositor: "다른 이름", consent: true, amount: 1, status: "paid" }, id)));
    duplicate.forEach(r => { assert.equal(r.data.order.id, originalOrder); assert.equal(r.data.order.amount, 34900); assert.equal(r.data.order.status, "awaiting_deposit"); });
    await page.getByRole("button", { name: "입금했어요 · 확인 요청" }).click();
    await page.getByRole("heading", { name: /입금 확인을/ }).waitFor();
    await shot("08-order-received-awaiting-confirmation");
    state = await api(null, id, "GET");
    assert.equal(state.data.order.status, "deposit_reported");
    assert.equal(state.data.chapters, null);
    // 브라우저의 상태/금액을 바꿔도 서버의 해금 상태는 바뀌지 않는다.
    await page.evaluate(id => localStorage.setItem(`saju-grade-order:${id}`, JSON.stringify({ status: "paid", amount: 1 })), id);
    await page.reload();
    await page.getByRole("heading", { name: /입금 확인을/ }).waitFor();
    assert.equal((await api(null, id, "GET")).data.chapters, null);
    const cli = args => execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/saju-grade-orders.ts", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    assert.throws(() => cli(["confirm", id, "1", "QA amount mismatch"]));
    assert.equal((await api(null, id, "GET")).data.chapters, null);
    cli(["confirm", id, "34900", "QA ONLY synthetic deposit; no money transferred"]);
    await page.getByRole("button", { name: "입금 확인 상태 조회" }).click();
    await page.getByRole("heading", { name: /다섯 장을 엽니다/ }).waitFor();
    await shot("09-confirmed-five-chapters");
    state = await api(null, id, "GET");
    assert.equal(state.data.order.status, "paid");
    assert.equal(state.data.chapters.length, 5);
    assert.ok(state.data.chapters.every(c => c.paragraphs.length >= 4));
    cli(["confirm", id, "34900", "QA repeated confirmation"]);
    await page.getByRole("link", { name: "‹ 무료 결과" }).click();
    await page.locator("[data-saju-grade]").waitFor();
    await page.getByRole("button", { name: /잠금 해제 안내/ }).last().click();
    await page.waitForURL(/\/unlock#/, { waitUntil: "domcontentloaded" });
    assert.equal(new URL(page.url()).hash.slice(1), id, "Restored free result must reuse the original result/order");
    await page.getByRole("heading", { name: /다섯 장을 엽니다/ }).waitFor();
    assert.deepEqual(forbiddenWrites, []);
    assert.deepEqual(errors, []);
    await writeFile(`${out}/verification.json`, JSON.stringify({ viewport: { width: 390, height: 844 }, errors, forbiddenWrites, widths,
      checks: ["5 locked chapter buttons", "result session carried forward", "paid content absent before confirmation", "no-token access blocked", "manual cannot accept card success", "consent required", "server price authoritative", "concurrent order creation idempotent", "localStorage tampering cannot unlock", "wrong deposit amount rejected", "admin CLI confirmation unlocks five chapters", "repeated confirmation idempotent", "free-result return reuses order"] }, null, 2));
    console.log("Full manual flow PASS; console errors 0; forbidden DB/PG calls 0; sw=iw=390");
  }
} catch (error) {
  await page.screenshot({ path: ".qa/paywall-failure.png" });
  console.error(JSON.stringify({ url: page.url(), errors, status: await page.getByRole("status").allTextContents(), alerts: await page.getByRole("alert").allTextContents() }));
  throw error;
} finally { await browser.close(); }
