// 사주 등급 결제 완료 → 메타 구매 신호(브라우저 Purchase + 서버 전송, 같은 이벤트 ID) 시험.
// 실행: node node_modules/tsx/dist/cli.mjs scripts/test-saju-grade-purchase-signal.ts
// 네트워크·DB 를 쓰지 않는다(fetch 는 가짜로 바꿔 끼운다).
import assert from "node:assert/strict";
import {
  buildGradeMetaEvent,
  gradePurchaseContext,
  gradePurchaseEventId,
  gradePurchaseReceipt,
  sendGradePurchase,
} from "../src/lib/saju-grade/purchase-signal";

const session = "3f2b8a4e-9c1d-4e7f-8a2b-1c3d5e7f9a0b";
const orderId = `SG-${session}`;
const now = Date.now();
const approvedAt = new Date(now - 30_000).toISOString();

// 1. 이벤트 ID — 같은 주문이면 같고, 세션 값(결과 열람 열쇠)이 새지 않는다.
const id1 = gradePurchaseEventId(orderId);
assert.equal(id1, gradePurchaseEventId(orderId));
assert.notEqual(id1, gradePurchaseEventId(`SG-${session.replace("3f", "4f")}`));
assert.match(id1, /^sg_[0-9a-f]{40}$/);
assert.ok(!id1.includes(session) && !id1.includes(session.slice(0, 8)));

// 2. 영수증 — 금액은 토스가 승인한 실제 금액(쿠폰 24,900 / 정가 34,900)
for (const amount of [24900, 34900]) {
  const r = gradePurchaseReceipt({ orderId, totalAmount: amount, approvedAt });
  assert.equal(r.value, amount);
  assert.equal(r.currency, "KRW");
  assert.equal(r.slug, "saju-grade");
  assert.equal(r.eventId, id1);
  assert.equal(r.paidAt, approvedAt);
  assert.ok(!r.orderId.includes(session), "자체 분석용 주문 키에도 세션 값이 없어야 한다");
}
const receipt = gradePurchaseReceipt({ orderId, totalAmount: 24900, approvedAt });

// 3. 매칭 정보 — 쿠키에서만, 개인정보 없이
const visitor = "0b8f3c1e-2d4a-4b6c-8e0f-1a2b3c4d5e6f";
const fbp = "fb.1.1734800000000.123456789";
const ctxCookie = encodeURIComponent(JSON.stringify({ v: visitor, s: visitor, u: "ad1" }));
const fakeRequest = (cookies: Record<string, string>, ua = "Mozilla/5.0 test") => ({
  cookies: { get: (k: string) => (k in cookies ? { name: k, value: cookies[k] } : undefined) },
  headers: { get: (k: string) => (k.toLowerCase() === "user-agent" ? ua : null) },
}) as unknown as Parameters<typeof gradePurchaseContext>[0];
const ctx = gradePurchaseContext(fakeRequest({ _fbp: fbp, mr_purchase_context: ctxCookie }));
assert.deepEqual({ qa: ctx.qa, fbp: ctx.fbp, visitor: ctx.visitor }, { qa: false, fbp, visitor });
const qaCtx = gradePurchaseContext(fakeRequest({ _fbp: fbp, mr_purchase_context: encodeURIComponent(JSON.stringify({ v: visitor, qa: true })) }));
assert.equal(qaCtx.qa, true);
assert.equal(gradePurchaseContext(fakeRequest({ _fbp: "garbage" })).fbp, undefined);

// 4. 서버 이벤트 모양 — 공용 buildMetaEvent 와 같은 칸, 같은 ID
const event = buildGradeMetaEvent(receipt, ctx)!;
assert.equal(event.event_name, "Purchase");
assert.equal(event.event_id, receipt.eventId);
assert.equal(event.custom_data.value, 24900);
assert.deepEqual(event.custom_data.content_ids, ["saju-grade"]);
assert.equal(event.custom_data.currency, "KRW");
assert.equal(event.user_data.fbp, fbp);
assert.match(event.user_data.external_id![0], /^[0-9a-f]{64}$/);
assert.ok(!JSON.stringify(event).includes(session), "서버 이벤트에 세션 값이 없어야 한다");
assert.equal(buildGradeMetaEvent(receipt, { qa: false }), null, "매칭 키가 없으면 보내지 않는다");

// 5. 보내기 — 켜는 조건·QA·매칭·기간
const prodEnv = {
  VERCEL_ENV: "production", META_CAPI_ENABLED: "1", META_CAPI_DIRECT_PURCHASE: "1", META_CAPI_ACCESS_TOKEN: "test-token",
  NEXT_PUBLIC_META_PIXEL_ID: "1234567890", META_CAPI_API_VERSION: "v21.0", META_CAPI_START_AT: new Date(now - 86_400_000).toISOString(),
} as unknown as NodeJS.ProcessEnv;
const calls: { url: string; body: { data: unknown[]; access_token: string } }[] = [];
const okFetch = (async (url: string, init: RequestInit) => {
  calls.push({ url, body: JSON.parse(String(init.body)) });
  return new Response(JSON.stringify({ events_received: 1 }), { status: 200 });
}) as unknown as typeof fetch;
const badFetch = (async () => new Response(JSON.stringify({ error: { message: "x" } }), { status: 400 })) as unknown as typeof fetch;

(async () => {
  assert.equal((await sendGradePurchase(receipt, ctx, { env: { ...prodEnv, VERCEL_ENV: "preview" }, fetch: okFetch, now })).state, "disabled");
  assert.equal((await sendGradePurchase(receipt, ctx, { env: { ...prodEnv, META_CAPI_ENABLED: "0" }, fetch: okFetch, now })).state, "disabled");
  assert.equal((await sendGradePurchase(receipt, ctx, { env: { ...prodEnv, META_CAPI_DIRECT_PURCHASE: undefined }, fetch: okFetch, now })).state, "disabled", "기본은 멈춤");
  assert.equal((await sendGradePurchase(receipt, ctx, { env: { ...prodEnv, META_CAPI_ACCESS_TOKEN: "" }, fetch: okFetch, now })).state, "unconfigured");
  assert.equal((await sendGradePurchase(receipt, qaCtx, { env: prodEnv, fetch: okFetch, now })).state, "qa");
  assert.equal((await sendGradePurchase(receipt, { qa: false }, { env: prodEnv, fetch: okFetch, now })).state, "no_match");
  const old = gradePurchaseReceipt({ orderId, totalAmount: 24900, approvedAt: new Date(now - 3 * 86_400_000).toISOString() });
  assert.equal((await sendGradePurchase(old, ctx, { env: prodEnv, fetch: okFetch, now })).state, "stale");
  assert.equal(calls.length, 0, "막힌 경우엔 한 번도 보내지 않는다");

  assert.equal((await sendGradePurchase(receipt, ctx, { env: prodEnv, fetch: okFetch, now })).state, "sent");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://graph.facebook.com/v21.0/1234567890/events");
  const sent = calls[0].body.data[0] as ReturnType<typeof buildGradeMetaEvent> & object;
  assert.equal(sent.event_id, receipt.eventId, "서버와 브라우저가 같은 이벤트 ID");
  assert.equal(sent.custom_data.value, 24900);
  assert.equal((await sendGradePurchase(receipt, ctx, { env: prodEnv, fetch: badFetch, now })).state, "failed");

  console.log("PASS saju-grade purchase signal: stable hashed event ID, real amount, cookie-only matching, QA/env/stale gates, server event = browser event ID");
})().catch((e) => { console.error(e); process.exit(1); });
