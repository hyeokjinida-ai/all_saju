const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const mod = { exports: {} }; cache.set(file, mod);
  const js = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  new Function('require', 'module', 'exports', js)(name => name === '@/lib/supabase/server' ? { createServiceClient() { throw Error('DB forbidden in tests'); } } : name.startsWith('@/') ? load('src/' + name.slice(2) + '.ts') : require(name), mod, mod.exports);
  return mod.exports;
}
const storage = () => { const map = new Map(); return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), clear: () => map.clear() }; };
global.window = {};
global.location = { hostname: 'qa.example.test', pathname: '/products/saju-grade', search: '' };
global.document = { referrer: '', cookie: '' };
global.localStorage = storage(); global.sessionStorage = storage();
Object.defineProperty(global, 'navigator', { value: { sendBeacon: () => true }, configurable: true });
process.env.NODE_ENV = 'production'; process.env.NEXT_PUBLIC_META_PIXEL_ID = '123456789012345';
delete process.env.NEXT_PUBLIC_VERCEL_ENV;
const analytics = load('src/lib/analytics.ts');
const campaign = load('src/lib/campaign-attribution.ts');
const rules = load('src/lib/purchase-event.ts');
const calls = []; window.fbq = (...args) => calls.push(args);
for (const [env, value] of [['NEXT_PUBLIC_META_PIXEL_ID', ''], ['NEXT_PUBLIC_META_PIXEL_ID', 'bad-id'], ['NODE_ENV', 'development'], ['NEXT_PUBLIC_VERCEL_ENV', 'preview']]) {
  const before = process.env[env]; process.env[env] = value;
  analytics.track('grade_lead', { slug: 'saju-grade' });
  if (before === undefined) delete process.env[env]; else process.env[env] = before;
}
for (const hostname of ['localhost', '127.0.0.1', '[::1]']) {
  location.hostname = hostname; analytics.track('grade_lead', { slug: 'saju-grade' });
}
location.hostname = 'qa.example.test';
for (const query of ['?demo=1', '?gate_qa=1', '?detail_qa=1', '?cta_qa=1']) {
  location.search = query; analytics.track('grade_lead', { slug: 'saju-grade' });
}
location.search = ''; sessionStorage.setItem('mr_gate_qa', '1');
analytics.track('grade_lead', { slug: 'saju-grade' }); sessionStorage.clear();
assert.equal(calls.length, 0, 'all disabled environments must remain silent even with an existing fbq');
delete window.fbq;
analytics.pageview('/products/saju-grade'); analytics.track('grade_lead', { slug: 'saju-grade' });
window.fbq = (...args) => calls.push(args); analytics.flushMetaEvents(); analytics.flushMetaEvents();
analytics.track('grade_result_view', { slug: 'saju-grade', birthDate: '2000-01-01', name: 'NEVER_SEND' });
analytics.track('grade_checkout', { slug: 'saju-grade' });
for (const event of ['product_view', 'teaser_view', 'begin_checkout']) analytics.track(event, { slug: 'saju-grade' });
assert.deepEqual(calls.map(c => c[1]), ['PageView', 'Lead', 'ViewContent', 'InitiateCheckout']);
for (const call of calls) assert.deepEqual(call[2], { value: 34900, currency: 'KRW', content_name: 'saju-grade', content_ids: ['saju-grade'] });
assert.equal(JSON.stringify(calls).includes('NEVER_SEND'), false);
location.search = '?utm_source=meta&utm_campaign=saju_grade_1221&utm_content=A&birthDate=2000-01-01';
assert.equal(campaign.captureCampaign().utm_content, 'A');
location.search = ''; assert.equal(campaign.captureCampaign().utm_content, 'A', 'internal navigation preserves campaign');
analytics.track('grade_checkout', { slug: 'saju-grade' });
const raw = document.cookie.split(';')[0].slice('mr_purchase_context='.length);
assert.deepEqual(rules.attributionCookie(raw).campaign, { utm_source: 'meta', utm_campaign: 'saju_grade_1221', utm_content: 'A' });
assert.equal(JSON.stringify(rules.attributionCookie(raw)).includes('birthDate'), false);
location.search = '?utm_source=meta&utm_campaign=saju_grade_1221&utm_content=B';
assert.equal(campaign.captureCampaign().utm_content, 'B', 'latest tagged landing is attributed as a coherent campaign');
assert.deepEqual(campaign.sanitizeCampaign({ utm_source: 'x'.repeat(81), utm_content: '<script>', birthDate: '2000' }), {});
location.pathname = '/checkout/success'; location.search = '';
const purchase = { eventId: 'stable-order-event', orderId: 'order-qa-1', value: 34900, currency: 'KRW', slug: 'saju-grade', paidAt: new Date().toISOString() };
delete window.fbq; assert.equal(analytics.trackConfirmedPurchase(purchase), false);
window.fbq = (...args) => calls.push(args); analytics.flushMetaEvents();
const count = calls.length; assert.equal(analytics.trackConfirmedPurchase(purchase), true); analytics.trackConfirmedPurchase(purchase);
assert.equal(calls.length, count + 1, 'receipt retries must not enqueue duplicate purchases');
assert.equal(calls.at(-1)[1], 'Purchase'); assert.deepEqual(calls.at(-1)[3], { eventID: purchase.eventId });
assert.equal(calls.at(-1)[2].content_name, 'saju-grade');
assert.equal(analytics.trackConfirmedPurchase({ ...purchase, orderId: 'old', paidAt: '2000-01-01' }), false);
// Coupon purchase (SG- flow) must report the real charged amount, not the list price default.
location.pathname = '/products/saju-grade/unlock';
const coupon = { ...purchase, eventId: 'sg_coupon_event', orderId: 'sg-coupon-1', value: 24900 };
assert.equal(analytics.trackConfirmedPurchase(coupon), true);
assert.equal(calls.at(-1)[1], 'Purchase'); assert.equal(calls.at(-1)[2].value, 24900);
assert.deepEqual(calls.at(-1)[2].content_ids, ['saju-grade']); assert.deepEqual(calls.at(-1)[3], { eventID: 'sg_coupon_event' });
location.pathname = '/checkout/success';
console.log('PASS saju ads: environment gates, queued order and no duplicates, five standard events, allowlisted payload, full UTM persistence/cookie validation, receipt-only Purchase deduplication');

(async () => {
  const tracking = load('src/lib/purchase-tracking.ts');
  const rows = [];
  const service = { from(table) {
    assert.equal(table, 'purchase_tracking');
    return { upsert(row) { rows.push(row); return { abortSignal() { return Promise.resolve({ error: null }); } }; } };
  } };
  const request = { cookies: { get: key => key === 'mr_purchase_context' ? { value: raw } : undefined }, headers: { get: () => null } };
  await tracking.capturePurchaseContext(service, request, 'order-attribution-test', false, { id: 'order-attribution-test', order_id: 'public-test', status: 'pending' });
  assert.equal(rows[0].order_id, 'order-attribution-test');
  assert.equal(rows[0].context.campaign.utm_content, 'A');
  assert.equal(rows[0].context.campaign.utm_source, 'meta');
  const capi = tracking.buildMetaEvent({ ...rows[0], event_id: 'stable-event', product_slug: 'saju-grade', amount: 34900, paid_at: new Date().toISOString() });
  assert.equal(capi.custom_data.content_name, 'saju-grade');
  assert.deepEqual(capi.custom_data.content_ids, ['saju-grade']);
  assert.equal(JSON.stringify(capi).includes('birthDate'), false);
  console.log('PASS mocked server order attribution persistence and grade CAPI payload; no database or network used');
})().catch(e => { console.error(e); process.exitCode = 1; });
