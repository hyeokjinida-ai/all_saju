import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const base = process.env.PAYWALL_QA_BASE_URL;
const output = process.env.PROD_QA_OUT || ".qa/prod";
assert.ok(base && new URL(base).port === "3219" && ["localhost", "127.0.0.1"].includes(new URL(base).hostname));
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce",
  userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" });
const page = await context.newPage();
const errors = [], widths = [], samples = [], rejected = [], forbidden = [], failedResources = [];
page.on("pageerror", e => errors.push(e.message));
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
page.on("request", r => { if (/supabase\.(co|com)|\/api\/orders\//.test(r.url())) forbidden.push(r.url()); });
page.on("response", r => { if (r.status() >= 400) failedResources.push({ status: r.status(), url: r.url().split("?")[0] }); });
async function shot(name) {
  const width = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
  widths.push({ name, ...width }); assert.deepEqual(width, { sw: 390, iw: 390 });
  await page.screenshot({ path: `${output}/prod_${name}.png` });
}
async function api(body, id, origin = base) {
  const r = await context.request.post(`${base}/api/saju-grade`, { headers: { Origin: origin, Authorization: `Bearer ${id}` }, data: body });
  return { status: r.status(), data: await r.json() };
}
let widget = false, paymentWindow = false;
try {
  for (const [i, birthDate, gender] of [[0, "1990-05-15", "male"], [1, "1995-11-03", "female"], [2, "2001-02-27", "female"]]) {
    await page.goto(`${base}/products/saju-grade`, { waitUntil: "networkidle" });
    await page.locator("[data-grade-hero-cta]").click();
    // 단계형 입력 창(천기문식): 성별 → 양력·생년월일 → 시간 → 이름
    await page.locator(`[data-grade-gender="${gender}"]`).click();
    await page.getByRole("button", { name: "양력", exact: true }).click();
    const [yy, mo, dd] = birthDate.split("-");
    await page.locator("#grade-year").selectOption(yy);
    await page.locator("#grade-month").selectOption(String(+mo));
    await page.locator("#grade-day").selectOption(String(+dd));
    await page.locator("[data-grade-step-next]").click();
    await page.locator("#grade-time-unknown").setChecked(i === 2);
    if (i !== 2) { await page.locator("#grade-hour").selectOption(i === 0 ? "14" : "21"); await page.locator("#grade-minute").selectOption(i === 0 ? "30" : "40"); }
    await page.locator("[data-grade-step-next]").click();
    await page.locator("#grade-name").fill(`검수${i + 1}`);
    const pending = page.waitForResponse(r => r.url() === `${base}/api/saju/chart`);
    await page.getByRole("button", { name: /무료로 내 사주 등급 보기/ }).click();
    const chart = await (await pending).json(); assert.equal(chart.ok, true, JSON.stringify({ reason: chart.reason }));
    samples.push({ birthDate, typeName: chart.grade.typeName, potential: chart.grade.potential, pillars: chart.view.pillars });
    await page.locator("[data-saju-grade]").waitFor();
    assert.equal(await page.getByRole("button", { name: /잠금 해제 안내/ }).count(), 5);
    assert.ok(!/44,800|재물운 함께/.test(await page.locator("body").innerText()));
    await shot(`free_${i + 1}`);
    await page.getByRole("button", { name: /잠금 해제 안내/ }).first().click();
    await page.waitForURL(/\/unlock#/);
    await page.getByRole("heading", { name: /그다음 다섯 장/ }).waitFor();
    const id = new URL(page.url()).hash.slice(1);
    const input = await page.evaluate(id => {
      const r = JSON.parse(localStorage.getItem(`saju-grade-result:${id}`));
      return { sessionId: id, name: r.name, birthDate: r.birthDate, birthTime: r.birthTime, timeUnknown: r.timeUnknown, gender: r.gender, calendar: r.calendar, grade: { ...r.grade, daeunYears: r.grade.daeunYears ?? [] } };
    }, id);
    const status = await api({ action: "status", input }, id);
    assert.equal(status.status, 200); assert.equal(status.data.mode, "live"); assert.equal(status.data.tossUi, "widget"); assert.equal(status.data.liveReady, true); assert.equal(status.data.chapters, null);
    assert.ok(!/44,800|재물운 함께/.test(await page.locator("body").innerText()));
    await page.getByRole("heading", { name: "가격과 제공 방식" }).scrollIntoViewIfNeeded();
    await shot(`before_${i + 1}`);
    if (i !== 2) continue;
    // Real SDK and public test-key widgets; no card approval is attempted.
    const methods = page.locator("#saju-grade-payment-methods iframe");
    try { await methods.waitFor({ timeout: 45000 });
      await page.getByRole("checkbox").first().check();
      await page.getByRole("button", { name: "결제하기", exact: true }).waitFor({ state: "visible" });
      await page.waitForFunction(() => !Array.from(document.querySelectorAll("button")).find(b => b.textContent.trim() === "결제하기")?.disabled, null, { timeout: 45000 });
      widget = true;
      await page.locator("#saju-grade-payment-methods").scrollIntoViewIfNeeded(); await shot("widget");
      const methodFrame = page.frameLocator("#saju-grade-payment-methods iframe");
      await methodFrame.getByText("신용·체크카드", { exact: true }).click();
      await methodFrame.getByText("국민", { exact: true }).click();
      const agreementFrame = page.frameLocator("#saju-grade-agreement iframe");
      await agreementFrame.getByRole("checkbox").first().check();
      await writeFile(`${output}/prod_widget_frames.json`, JSON.stringify(await Promise.all(page.frames().map(async f => ({ url: f.url().split(/[?#]/)[0], text: (await f.locator("body").innerText().catch(() => "")).slice(0, 2500) }))), null, 2));
      await shot("card_selection");
      const popup = page.waitForEvent("popup", { timeout: 12000 }).catch(() => null);
      await page.getByRole("button", { name: "결제하기", exact: true }).click();
      const paymentPage = await popup;
      if (paymentPage) {
        await paymentPage.waitForLoadState("domcontentloaded");
        await paymentPage.waitForFunction(() => document.body?.innerText.trim().length > 20, null, { timeout: 20000 });
        await paymentPage.screenshot({ path: `${output}/prod_payment_window.png` });
        await writeFile(`${output}/prod_payment_window.json`, JSON.stringify({ url: paymentPage.url().split(/[?#]/)[0], text: (await paymentPage.locator("body").innerText()).slice(0, 3000) }, null, 2));
        paymentWindow = true; await paymentPage.close();
      } else {
        await shot("payment_request");
        paymentWindow = page.frames().some(f => /payment-gateway|payment-window|card\//.test(f.url()));
        await writeFile(`${output}/prod_payment_frames.json`, JSON.stringify(await Promise.all(page.frames().map(async f => ({ url: f.url().split(/[?#]/)[0], text: (await f.locator("body").innerText().catch(() => "")).slice(0, 2500) }))), null, 2));
      }
    } catch (error) { console.log("Widget unavailable:", error.message.split("\n")[0]); }
    const order = await api({ action: "order", input, depositor: input.name, consent: true }, id);
    assert.equal(order.status, 200); assert.equal(order.data.order.id, `SG-${id}`); assert.equal(order.data.order.amount, 34900);
    const confirm = { action: "confirm-card", input, orderId: order.data.order.id, amount: 34900, paymentKey: `local-qa-${id}` };
    for (const [name, value] of [["amount", { ...confirm, amount: 100 }], ["order", { ...confirm, orderId: "SG-other" }], ["key", { ...confirm, paymentKey: undefined }]]) {
      const result = await api(value, id); assert.equal(result.status, 400); rejected.push({ name, ...result });
    }
    assert.equal((await api(confirm, id, "http://evil.invalid")).status, 403);
    // Capture HTTP rejection evidence in an isolated local document.
    const evidence = await context.newPage();
    await evidence.setContent(`<html lang="ko"><meta charset="utf-8"><h1>위조 요청 거부 검증</h1><pre>${JSON.stringify(rejected, null, 2)}</pre></html>`);
    await evidence.screenshot({ path: `${output}/prod_tamper_rejected.png` }); await evidence.close();
    // Local guarded mock only. Return through the real browser confirmation handler.
    await page.goto(`${base}/products/saju-grade/unlock?tossReturn=1&paymentKey=${confirm.paymentKey}&orderId=${confirm.orderId}&amount=34900`);
    await page.getByRole("heading", { name: /다섯 장을 엽니다/ }).waitFor();
    assert.equal(await page.locator("section").filter({ has: page.locator("h2") }).count(), 5);
    await shot("paid");
    assert.ok((await page.locator("body").innerText()).includes("승인 시각"));
    await page.reload(); await page.getByRole("heading", { name: /다섯 장을 엽니다/ }).waitFor();
    await shot("paid_reload");
    const restored = await api({ action: "status", input, paymentKey: confirm.paymentKey, orderId: confirm.orderId }, id);
    assert.equal(restored.data.order.status, "paid"); assert.equal(restored.data.chapters.length, 5);
    assert.equal((await api({ action: "status", input, paymentKey: "unconfirmed", orderId: confirm.orderId }, id)).data.chapters, null);
  }
  assert.equal(new Set(samples.map(s => JSON.stringify(s.potential))).size, 3);
  assert.equal(new Set(samples.map(s => JSON.stringify(s.pillars))).size, 3);
  assert.deepEqual(forbidden, []);
  await writeFile(`${output}/prod_verification.json`, JSON.stringify({ samples, errors, failedResources, widths, forbidden, rejected, widget, paymentWindow, approval: "local guarded mock; no real card approval" }, null, 2));
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ result: "PASS", samples: 3, errors, widths, widget, paymentWindow, approval: "local mock" }, null, 2));
} catch (error) {
  await page.screenshot({ path: `${output}/prod_failure.png` });
  await writeFile(`${output}/prod_failure.json`, JSON.stringify({ errors, widths, url: page.url(), alerts: await page.getByRole("alert").allTextContents() }, null, 2));
  throw error;
} finally { await browser.close(); }
