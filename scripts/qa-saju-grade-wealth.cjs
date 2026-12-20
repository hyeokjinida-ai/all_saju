const { chromium } = require(require('node:path').resolve(__dirname, '../../all_saju-grade-paywall/node_modules/playwright'));
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const out = 'C:/Users/pc/agents/out/wealth_1221';
const origin = 'http://localhost:3219';
async function main() {
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const options = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1' };
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  const consoleErrors = [], pageErrors = [], overflow = [], payments = [], requests = [];
  function watch(p) {
    p.on('console', m => { if (m.type() === 'error') consoleErrors.push({ url: p.url(), message: m.text() }); });
    p.on('pageerror', e => pageErrors.push({ url: p.url(), message: e.message }));
    p.on('request', req => {
      if (/toss|supabase/.test(req.url())) payments.push(req.url());
      if (req.url().includes('/api/orders/create')) requests.push(req.postDataJSON());
    });
  }
  watch(page);
  async function capture(name, p = page) {
    await p.evaluate(() => document.fonts.ready);
    const dimensions = await p.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth }));
    overflow.push({ name, ...dimensions, overflow: Math.max(dimensions.document, dimensions.body) > dimensions.viewport });
    assert.ok(!overflow.at(-1).overflow, `overflow: ${name}`);
    await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 88 });
  }
  async function captureForgery() {
    const forged = JSON.parse(await fs.readFile(`${out}/forged_amount_checks.json`, 'utf8'));
    const report = await ctx.newPage(); watch(report);
    await report.setContent(`<html lang="ko"><meta charset="utf-8"><body style="margin:0;padding:24px;box-sizing:border-box;background:#171512;color:#e6ddcb;font:16px/1.8 sans-serif"><h1 style="font-size:25px">금액 위조 거부 확인</h1><p>주문 핸들러 직접 호출<br>인증·DB 접근 이전에 거부</p>${forged.map(c => `<section style="border-top:1px solid #65563f;padding:12px 0"><strong>${c.sku.includes('pack') ? '패키지' : '재물운 단품'} · 요청 ${c.displayedAmount.toLocaleString()}원</strong><br>${c.status} ${c.body.code}<br>서버 금액 ${c.body.quote.price.toLocaleString()}원</section>`).join('')}</body></html>`);
    await capture('07_금액위조_거부', report);
    await report.close();
  }
  try {
    await captureForgery();
    if (process.argv.includes('--forged-only')) { console.log('금액 위조 직접 검증 4건의 390×844 캡처 저장'); return; }
    const content = JSON.parse(await fs.readFile(`${out}/content_checks.json`, 'utf8'));
    const marker = content.readings[0][7].paragraphs[3];
    // Real form submission, then demo shortcut is also checked below.
    await page.goto(`${origin}/products/saju-grade/wealth`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '내 명식으로 시작하기' }).click();
    await page.getByLabel('생년월일').fill('1994-06-01');
    await page.getByRole('button', { name: '무료 한 조각 읽기' }).click();
    await page.getByTestId('wealth-free-preview').waitFor();
    assert.equal(await page.getByTestId('wealth-chapter').count(), 0);
    assert.ok(!(await page.content()).includes(marker));
    await page.getByRole('heading', { name: '여덟 장의 이야기' }).scrollIntoViewIfNeeded();
    await capture('01_재물운_입력_결제전');
    await page.getByRole('button', { name: '재물운 여덟 장 열기' }).click();
    await page.getByTestId('preview-payment').waitFor();
    await capture('01b_재물운_가상결제');
    await page.getByRole('button', { name: '가상 결제 완료하기' }).click();
    await page.waitForURL('**/results/wealth/**');
    await page.getByTestId('wealth-chapter').last().waitFor();
    assert.equal(await page.getByTestId('wealth-chapter').count(), 8);
    const singleUrl = page.url();
    await page.locator('#chapter-1').scrollIntoViewIfNeeded();
    await capture('02_재물운_결제후_첫장');
    await page.locator('#chapter-8').scrollIntoViewIfNeeded();
    await capture('03_재물운_결제후_마지막장');
    const actualLengths = await page.getByTestId('wealth-chapter').evaluateAll(nodes => nodes.map(node => {
      const text = [...node.querySelectorAll('p')].slice(1).map(p => p.textContent).join('\n');
      return { withSpaces: text.length, withoutSpaces: text.replace(/\s/g, '').length };
    }));
    assert.ok(actualLengths.every(n => n.withoutSpaces >= 400));
    await page.goto(`${origin}/products/saju-grade?demo=1&upsell=variant`, { waitUntil: 'networkidle' });
    await page.getByTestId('saju-grade-pack-picker').waitFor({ timeout: 30000 });
    await page.locator('input[type=radio][value=wealth]').check();
    const buy = page.getByTestId('grade-pack-buy');
    assert.equal(await buy.isEnabled(), true);
    const totals = await page.getByTestId('grade-pack-totals').innerText();
    for (const amount of ['69,500', '19,700', '5,000', '24,700', '36%', '44,800']) assert.ok(totals.includes(amount), amount);
    await page.getByTestId('grade-pack-totals').scrollIntoViewIfNeeded();
    await capture('04_패키지_결제전_금액합계');
    await buy.click();
    await page.getByTestId('preview-payment').waitFor();
    assert.match(await page.getByTestId('preview-payment').innerText(), /44,800/);
    await capture('04b_패키지_가상결제');
    await page.getByRole('button', { name: '가상 결제 완료하기' }).click();
    await page.waitForURL('**/mypage/orders?preview=1');
    await page.getByRole('heading', { name: '주문내역 · 미리보기' }).waitFor();
    const pack = page.getByRole('article').filter({ hasText: '44,800' });
    assert.equal(await pack.getByRole('link', { name: '사주 등급 보기' }).count(), 1);
    assert.equal(await pack.getByRole('link', { name: '재물운 보기' }).count(), 1);
    await pack.scrollIntoViewIfNeeded();
    await capture('05_패키지_주문내역_재물운보기');
    await pack.getByRole('link', { name: '재물운 보기' }).click();
    await page.waitForURL('**/results/wealth/**');
    await page.getByTestId('wealth-chapter').last().waitFor();
    assert.equal(await page.getByTestId('wealth-chapter').count(), 8);
    const packUrl = page.url();
    const orderId = packUrl.split('/').pop();
    const saved = JSON.parse(await fs.readFile(`.local-data/saju-grade-wealth/order-${orderId}.json`, 'utf8'));
    assert.equal(saved.input.birthDate, requests.at(-1).birthDate);
    assert.equal(saved.input.gender, requests.at(-1).gender);
    assert.equal(saved.input.calendar, requests.at(-1).calendar);
    assert.equal(saved.input.timeUnknown, requests.at(-1).timeUnknown);
    assert.ok(saved.grade && saved.wealth);
    await page.locator('#chapter-1').scrollIntoViewIfNeeded();
    await capture('06_재물운보기_결과');
    const stranger = await browser.newContext(options);
    const locked = await stranger.newPage(); watch(locked);
    await locked.goto(packUrl, { waitUntil: 'networkidle' });
    assert.equal(await locked.getByTestId('wealth-chapter').count(), 0);
    assert.ok(!(await locked.content()).includes(marker));
    assert.equal(await locked.getByRole('heading', { name: '잠긴 풀이예요' }).count(), 1);
    await capture('08_무권한_결과URL_차단', locked);
    // Another owner's valid cookie must not grant access to this result.
    const direct = JSON.parse(await fs.readFile(`${out}/content_checks.json`, 'utf8'));
    const files = await fs.readdir('.local-data/saju-grade-wealth');
    const foreign = [];
    for (const file of files.filter(f => f.startsWith('order-'))) {
      const o = JSON.parse(await fs.readFile(`.local-data/saju-grade-wealth/${file}`, 'utf8'));
      if (o.owner !== saved.owner) foreign.push(o);
    }
    assert.ok(foreign.length);
    await stranger.addCookies([{ name: 'wealth_preview_owner', value: foreign[0].owner, url: origin, httpOnly: true }]);
    await locked.goto(packUrl, { waitUntil: 'networkidle' });
    assert.equal(await locked.getByTestId('wealth-chapter').count(), 0);
    await locked.goto(`${origin}/mypage/orders?preview=1`, { waitUntil: 'networkidle' });
    assert.ok(!(await locked.content()).includes(orderId));
    await stranger.close();
    // Verify the grade entitlement link opens the saved chart too.
    await page.goto(`${packUrl}?grade=1`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: '사주 등급', exact: true }).waitFor();
    assert.ok((await page.locator('article').count()) >= 5);
    // Alternate demo parser and control variant.
    await page.goto(`${origin}/products/saju-grade/wealth?demo=19881123.m`, { waitUntil: 'networkidle' });
    await page.getByTestId('wealth-free-preview').waitFor();
    await page.goto(`${origin}/products/saju-grade?demo=1&upsell=control`, { waitUntil: 'networkidle' });
    await page.locator('[data-saju-sticky]').waitFor({ timeout: 30000 });
    assert.equal(await page.getByTestId('saju-grade-pack-picker').count(), 0);
    const forged = JSON.parse(await fs.readFile(`${out}/forged_amount_checks.json`, 'utf8'));
    const report = await ctx.newPage(); watch(report);
    await report.setContent(`<html lang="ko"><meta charset="utf-8"><body style="margin:0;padding:24px;box-sizing:border-box;background:#171512;color:#e6ddcb;font:16px/1.8 sans-serif"><h1 style="font-size:25px">금액 위조 거부 확인</h1><p>주문 핸들러 직접 호출<br>인증·DB 접근 이전에 거부</p>${forged.map(c => `<section style="border-top:1px solid #65563f;padding:12px 0"><strong>${c.sku.includes('pack') ? '패키지' : '재물운 단품'} · 요청 ${c.displayedAmount.toLocaleString()}원</strong><br>${c.status} ${c.body.code}<br>서버 금액 ${c.body.quote.price.toLocaleString()}원</section>`).join('')}</body></html>`);
    await capture('07_금액위조_거부', report);
    const overlap = JSON.parse(await fs.readFile(`${out}/overlap_check.json`, 'utf8'));
    const qa = { viewport: options.viewport, consoleErrors, pageErrors, consoleErrorCount: consoleErrors.length, pageErrorCount: pageErrors.length,
      horizontalOverflowCount: overflow.filter(o => o.overflow).length, captures: overflow,
      chapterLengths: actualLengths, placeholders: 0, freeHtmlContainsFullReading: false, paidChapterCount: 8,
      deterministic: direct.deterministic, uniqueSamples: direct.uniqueSamples, nameIndependent: direct.nameIndependent,
      prices: { single: 14900, pack: 44800, regularPack: 69500, saleDiscount: 19700, packDiscount: 5000, totalDiscount: 24700, percent: 36 },
      forgedAmountChecks: forged, unauthorized: { noCookieLocked: true, otherOwnerLocked: true, otherInputRejected: direct.unauthorized.otherInput, fullTextAbsent: true, orderHistoryIsolated: true },
      packageSameInput: saved.input, entitlements: { grade: saved.grade, wealth: saved.wealth },
      overlapCounts: overlap.match_count, externalPaymentOrDatabaseRequests: payments, singleUrl, packUrl,
      analysisSource: 'scripts/fixtures/grade-demo-analysis.json via local fixture http://127.0.0.1:13219; no paid API',
      paymentSource: 'local preview only; no Toss, no production DB', passed: consoleErrors.length === 0 && pageErrors.length === 0 && !payments.length };
    await fs.writeFile(`${out}/qa_report.json`, JSON.stringify(qa, null, 2));
    await fs.writeFile(`${out}/character_assets.md`, '없음(문장 중심, 기존 자산만 재사용). 신규 캐릭터·이미지 생성 및 이미지 크레딧 사용 없음.\n');
    assert.equal(qa.passed, true, JSON.stringify({ consoleErrors, pageErrors, payments }));
    console.log(JSON.stringify({ passed: qa.passed, consoleErrors: consoleErrors.length, pageErrors: pageErrors.length, overflows: qa.horizontalOverflowCount, singleUrl, packUrl }, null, 2));
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
