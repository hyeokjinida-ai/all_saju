import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function main() {
  // Assemble unmistakably synthetic fixtures without key-shaped literals, so
  // the repository's secret scanner can keep rejecting real credentials.
  const fixtureKey = (mode: string, kind: string) => [mode, kind, "placeholder"].join("_");
  Object.assign(process.env, {
    VERCEL: "1", SAJU_GRADE_TOSS_MOCK: "1", NEXT_PUBLIC_SITE_URL: "https://qa.example.test",
    NEXT_PUBLIC_SUPABASE_URL: "https://YOUR_PROJECT.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "placeholder",
    SUPABASE_SECRET_KEY: "placeholder", LLM_MODEL: "placeholder",
    NEXT_PUBLIC_TOSS_CLIENT_KEY: fixtureKey("live", "gck"), TOSS_SECRET_KEY: fixtureKey("live", "gsk"),
    NEXT_PUBLIC_TOSS_API_CLIENT_KEY: "", TOSS_API_SECRET_KEY: "",
  });
  delete process.env.SAJU_GRADE_CHECKOUT_MODE;
  const { gradeCheckoutMode } = await import("../src/config/saju-grade-checkout");
  const { widgetPayReady, tossPayUi, liveReady } = await import("../src/lib/toss/keys");
  const { publicEnv, serverEnv } = await import("../src/lib/env");
  assert.equal(gradeCheckoutMode(), "live");
  assert.equal(widgetPayReady(), true); assert.equal(tossPayUi(), "widget"); assert.equal(liveReady(), true);
  publicEnv.NEXT_PUBLIC_TOSS_CLIENT_KEY = fixtureKey("test", "gck");
  assert.equal(widgetPayReady(), false); assert.equal(liveReady(), false);
  serverEnv().TOSS_SECRET_KEY = fixtureKey("test", "gsk");
  assert.equal(widgetPayReady(), true); assert.equal(liveReady(), false);
  delete process.env.VERCEL;
  assert.equal(gradeCheckoutMode(), "manual"); process.env.SAJU_GRADE_CHECKOUT_MODE = "live";
  assert.equal(liveReady(), true);
  process.env.VERCEL = "1";
  publicEnv.NEXT_PUBLIC_TOSS_CLIENT_KEY = fixtureKey("live", "gck");
  serverEnv().TOSS_SECRET_KEY = fixtureKey("live", "gsk");
  const { GET, POST } = await import("../src/app/api/saju-grade/route");
  const { NextRequest } = await import("next/server");
  const fixture = JSON.parse(await readFile(".qa/paywall-fixture.json", "utf8"));
  const input = { sessionId: "3268cf4e-f16b-4aa8-9d13-de498aa051c1", name: "검증", birthDate: "1990-05-15", birthTime: "14:30", timeUnknown: false, gender: "male", calendar: "solar", grade: { ...fixture.grade, daeunYears: fixture.grade.daeunYears ?? [] } };
  const body = { action: "confirm-card", input, orderId: `SG-${input.sessionId}`, amount: 34900, paymentKey: "qa-payment" };
  const origin = "https://qa.example.test";
  const post = (value: unknown, token = input.sessionId, from = origin) => POST(new NextRequest(`${origin}/api/saju-grade`, { method: "POST", headers: { host: "qa.example.test", Origin: from, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(value) }));
  let calls = 0;
  let behavior = "done";
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls++;
    assert.ok(String(url).startsWith("https://api.tosspayments.com/v1/payments/"));
    if (behavior === "repeat" && init?.method === "POST") return Response.json({ code: "ALREADY_PROCESSED_PAYMENT" }, { status: 400 });
    return Response.json({ paymentKey: body.paymentKey, orderId: body.orderId, totalAmount: behavior === "amount" ? 100 : 34900,
      status: behavior === "waiting" ? "WAITING_FOR_DEPOSIT" : "DONE", approvedAt: "2026-12-21T00:00:00Z" });
  };
  try {
    assert.equal((await GET(new NextRequest(`${origin}/api/saju-grade`))).status, 403);
    assert.equal((await post({ action: "result", input })).status, 200);
    assert.equal((await post({ action: "order", input, depositor: "검증", consent: true })).status, 200);
    assert.equal((await post(body, input.sessionId, "https://evil.test")).status, 403);
    assert.equal((await post(body, "missing")).status, 401);
    assert.equal((await post({ ...body, input: { ...input, sessionId: crypto.randomUUID() } })).status, 400);
    assert.equal((await post({ ...body, amount: 100 })).status, 400);
    assert.equal((await post({ ...body, orderId: "SG-other" })).status, 400);
    assert.equal((await post({ ...body, paymentKey: undefined })).status, 400);
    assert.equal(calls, 0);
    const paid = await (await post(body)).json();
    assert.equal(calls, 1, "Vercel must ignore local mock flag and call Toss");
    assert.equal(paid.paid, true); assert.equal(paid.chapters.length, 5);
    behavior = "repeat";
    assert.equal((await (await post(body)).json()).paid, true);
    assert.equal(calls, 3, "already approved payment recovered through GET");
    const status = { action: "status", input, paymentKey: body.paymentKey, orderId: body.orderId };
    assert.equal((await (await post(status)).json()).chapters.length, 5);
    behavior = "amount";
    assert.equal((await post(body)).status, 402);
    assert.equal((await (await post(status)).json()).chapters, null);
    behavior = "waiting";
    assert.equal((await post(body)).status, 402);
    assert.equal((await (await post(status)).json()).chapters, null);
    const large = { action: "result", input, padding: "한".repeat(14000) };
    assert.equal((await post(large)).status, 413);
    console.log("PASS remote: key pairs/modes, Vercel mock guard, origin/auth/input, deterministic order, 40KB bytes, tamper rejection, approval/retry/status, wrong amount/status stay locked; no real network or DB");
  } finally { globalThis.fetch = originalFetch; }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
