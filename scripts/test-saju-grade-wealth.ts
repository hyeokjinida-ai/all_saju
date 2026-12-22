import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { buildWealthReading, type WealthInput } from '../src/lib/saju/wealth-reading';
import type { SajuAnalysisResponse } from '../src/lib/saju/saju-api';
import { buildResultView } from '../src/lib/saju/result-view';
import { gradeRequestQuote } from '../src/lib/saju/grade-upsell';

export const wealthSamples: WealthInput[] = [
  { birthDate: '1994-06-01', birthTime: null, timeUnknown: true, gender: 'female', calendar: 'solar' },
  { birthDate: '1994-06-01', birthTime: '09:30', timeUnknown: false, gender: 'female', calendar: 'solar' },
  { birthDate: '1988-11-23', birthTime: '14:15', timeUnknown: false, gender: 'male', calendar: 'solar' },
  { birthDate: '1979-03-08', birthTime: null, timeUnknown: true, gender: 'male', calendar: 'lunar' },
  { birthDate: '2001-12-31', birthTime: '23:40', timeUnknown: false, gender: 'female', calendar: 'solar' },
];
async function main() {
  process.env.NEXT_PUBLIC_SITE_URL ||= 'http://localhost:3219';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://YOUR_PROJECT.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||= 'placeholder';
  process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ||= 'placeholder';
  const { ganjiToMyeongsik } = await import('../src/lib/saju/saju-api');
  const analysis: SajuAnalysisResponse = JSON.parse(await readFile('scripts/fixtures/grade-demo-analysis.json', 'utf8'));
  const view = buildResultView({ myeongsik: ganjiToMyeongsik(analysis)!, rawAnalysis: analysis });
  const readings = wealthSamples.map(input => buildWealthReading(input, analysis, view));
  const lengths = readings.map(chapters => chapters.map(ch => {
    const text = ch.paragraphs.join('\n');
    assert.doesNotMatch(text, /준비\s*중|곧\s*나와요|TBD|undefined|NaN|플레이스홀더/i);
    assert.ok(text.replace(/\s/g, '').length >= 400);
    return { withSpaces: text.length, withoutSpaces: text.replace(/\s/g, '').length };
  }));
  assert.ok(lengths.every(ch => ch.reduce((s, n) => s + n.withoutSpaces, 0) >= 4000));
  assert.equal(new Set(readings.map(r => JSON.stringify(r))).size, 5);
  const chapterUniqueCounts = readings[0].map((_, chapter) => {
    const unique = new Set(readings.map(reading => reading[chapter].paragraphs.join('\n'))).size;
    assert.equal(unique, wealthSamples.length, `${chapter + 1}부: 5개 입력의 본문이 모두 달라야 해요`);
    return unique;
  });
  // W26 — 첫 문단은 입력(생년·성별·생일·시각)을 되읽지 않고 바로 돈 이야기로 들어간다. 강약 조사는 받침에 맞춘다.
  for (const reading of readings) {
    const first = reading[0].paragraphs[0];
    assert.match(first, /^돈을 모으고 쓰는 버릇은/);
    assert.doesNotMatch(first, /년생|여성분|남성분|생일은|태어난 시각|양력|음력/);
    assert.doesNotMatch(reading.flatMap(ch => ch.paragraphs).join('\n'), /[각간왕강약]예요|화이라는|간와 /);
  }
  for (const input of wealthSamples) {
    assert.deepEqual(buildWealthReading(input, analysis, view), buildWealthReading(input, analysis, view));
    assert.deepEqual(buildWealthReading({ ...input, name: '이름하나' } as WealthInput, analysis, view), buildWealthReading({ ...input, name: '다른이름' } as WealthInput, analysis, view));
  }
  assert.deepEqual(buildWealthReading(wealthSamples[0], {}, { ...view, pillars: [], ohaeng: [] }).length, 8);
  process.env.NEXT_PUBLIC_SITE_URL ||= 'http://localhost:3219';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://YOUR_PROJECT.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||= 'placeholder';
  process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ||= 'placeholder';
  const { POST } = await import('../src/app/api/orders/create/route');
  const { NextRequest } = await import('next/server');
  const forged = [];
  for (const malformed of [null, {}, { checkoutSku: 'saju-grade-wealth-pack' }]) {
    const response = await POST(new NextRequest('http://localhost:3219/api/orders/create?pkg=wealth', {
      method: 'POST', body: JSON.stringify(malformed), headers: { 'Content-Type': 'application/json' },
    }));
    assert.equal(response.status, 409);
    assert.equal((await response.json()).code, 'PRICE_MISMATCH');
  }
  for (const sku of ['saju-grade-wealth', 'saju-grade-wealth-pack']) {
    const quote = gradeRequestQuote({ sku });
    assert.ok(quote && !quote.conflict);
    assert.equal(quote.regularTotal - quote.saleDiscount - quote.packDiscount, quote.price);
    for (const displayedAmount of [1, 34900]) {
      const response = await POST(new NextRequest('http://localhost:3219/api/orders/create', {
        method: 'POST', body: JSON.stringify({ checkoutSku: sku, displayedAmount }), headers: { 'Content-Type': 'application/json' },
      }));
      const body = await response.json();
      assert.equal(response.status, 409); assert.equal(body.code, 'PRICE_MISMATCH'); assert.equal(body.quote.price, quote.price);
      forged.push({ sku, displayedAmount, status: response.status, body });
    }
  }
  const store = await import('../src/lib/saju/wealth-preview-store');
  const snapshot = { input: wealthSamples[0], analysis, view };
  const order = await store.createPreviewOrder(snapshot, 'saju-grade-wealth-pack', 44800);
  const another = await store.createPreviewOrder({ ...snapshot, input: wealthSamples[2] }, 'saju-grade-wealth', 14900);
  assert.equal(await store.authorizedPreviewOrder(order.id), null);
  assert.equal(await store.authorizedPreviewOrder(order.id, another.owner), null);
  assert.equal(await store.authorizedPreviewOrder(order.id, order.owner, wealthSamples[2]), null);
  assert.ok(await store.authorizedPreviewOrder(order.id, order.owner, wealthSamples[0]));
  assert.equal((await store.listPreviewOrders(order.owner)).length, 1);
  await store.savePreviewChart(snapshot);
  const valid = await POST(new NextRequest('http://localhost:3219/api/orders/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...wealthSamples[0], checkoutSku: 'saju-grade-wealth-pack', displayedAmount: 44800 }) }));
  assert.equal(valid.status, 200);
  const accepted = await valid.json(); assert.equal(accepted.amount, 44800); assert.match(valid.headers.get('set-cookie') || '', /HttpOnly/i);
  // A configured production environment must never create local preview orders.
  const { publicEnv } = await import('../src/lib/env');
  const originalUrl = publicEnv.NEXT_PUBLIC_SUPABASE_URL;
  publicEnv.NEXT_PUBLIC_SUPABASE_URL = 'https://production-example.supabase.co';
  try {
    assert.equal(await store.authorizedPreviewOrder(order.id, order.owner), null);
    assert.deepEqual(await store.listPreviewOrders(order.owner), []);
    const disabled = await POST(new NextRequest('http://localhost:3219/api/orders/create', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...wealthSamples[0], checkoutSku: 'saju-grade-wealth', displayedAmount: 14900 }) }));
    assert.equal(disabled.status, 503);
    assert.equal((await disabled.json()).code, 'CHECKOUT_NOT_CONFIGURED');
  } finally { publicEnv.NEXT_PUBLIC_SUPABASE_URL = originalUrl; }
  const out = 'C:/Users/pc/agents/out/wealth_1221';
  await mkdir(out, { recursive: true });
  await writeFile(`${out}/forged_amount_checks.json`, JSON.stringify(forged, null, 2));
  await writeFile(`${out}/content_checks.json`, JSON.stringify({ lengths, deterministic: true, uniqueSamples: 5, chapterUniqueCounts, nameIndependent: true, placeholders: 0, unauthorized: { missing: true, otherOwner: true, otherInput: true }, readings }, null, 2));
  console.log('재물운 검증 통과', JSON.stringify({ lengths: lengths[0], total: lengths[0].reduce((s, n) => s + n.withoutSpaces, 0), uniqueSamples: 5, forged: forged.length, permissions: true }));
}
void main();
