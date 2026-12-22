// Requires .qa-tools/node_modules/playwright and installed Chrome; never sends to Meta or a database.
const { chromium } = require('../.qa-tools/node_modules/playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'downloads/saju_grade/ads_1221');
const cache = new Map();
function load(file) {
  file = path.resolve(root, file);
  if (cache.has(file)) return cache.get(file).exports;
  const mod = { exports: {} }; cache.set(file, mod);
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', js)(name => {
    if (name.startsWith('.')) return load(path.resolve(path.dirname(file), name + '.ts'));
    if (name.startsWith('@/')) return load('src/' + name.slice(2) + '.ts');
    return require(name);
  }, mod, mod.exports);
  return mod.exports;
}
const view = { brand: {title:'',sub:''}, ilgan: {element:'earth',title:'',type:''},birthLine:'',
  pillars:[{label:'day',isDay:true,gan:{char:'戊',read:'무',element:'earth'},ji:{char:'午',read:'오',element:'fire'}}],ohaeng:[],categories:[] };
const fixture = { ok:true, view, grade:load('src/lib/saju/grade.ts').buildSajuGrade({analysis:{},view,gender:'female'}),
  teaser:{voice:'polite',headline:'QA',coldRead:[],hasPastCheck:false,pastYear:null,judgeInvite:'',chartRows:[],sinsal:[],turningYear:null,partnerFace:null,locked:[],chapters:[],inyeon:null} };
const delay = ms => new Promise(r => setTimeout(r, ms));
async function start(name) {
  const fd = fs.openSync(path.join(root,'.qa-tools/preview-'+name+'.log'),'w');
  const server = spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','3218','-H','127.0.0.1'],{
    cwd:root,windowsHide:true,stdio:['ignore',fd,fd],env:{...process.env,NEXT_DIST_DIR:'.next-'+name,
      NEXT_PUBLIC_SITE_URL:'http://localhost:3218',NEXT_PUBLIC_SUPABASE_URL:'http://your-project.invalid',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'local-build-placeholder',SUPABASE_SECRET_KEY:'local-build-placeholder',
      NEXT_PUBLIC_TOSS_CLIENT_KEY:'local-test-client',TOSS_SECRET_KEY:'local-test-secret',LLM_MODEL:'local-build-only',
      NEXT_PUBLIC_CLARITY_ID:'',NEXT_PUBLIC_META_PIXEL_ID:name==='test-pixel'?'123456789012345':'',META_CAPI_ENABLED:'0'}});
  for(let i=0;i<60;i++){ try{if((await fetch('http://127.0.0.1:3218/products/saju-grade')).ok)return server;}catch{} if(server.exitCode!==null)throw Error('preview exited');await delay(500); }
  server.kill(); throw Error('preview timeout');
}
async function makePage(browser, name) {
  const context = await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,ignoreHTTPSErrors:true,serviceWorkers:'block'});
  await context.addInitScript(() => {
    window.__metaCalls=[];window.__cls=0;window.__lcp=0;
    new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true});
    new PerformanceObserver(list=>{for(const e of list.getEntries())window.__lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});
  });
  let pixelRequests=0, dbRequests=0;
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.hostname==='connect.facebook.net'){
      pixelRequests++;
      return route.fulfill({contentType:'application/javascript',body:`(function(){var q=window.fbq; q.callMethod=function(){window.__metaCalls.push(Array.from(arguments))};(q.queue||[]).forEach(function(a){q.callMethod.apply(q,a)});q.queue=[]})();`});
    }
    if(url.hostname!=='qa.example.test' && url.hostname!=='localhost' && url.hostname!=='127.0.0.1') {
      if(url.hostname.includes('supabase')) dbRequests++;
      return route.abort();
    }
    if(url.pathname==='/api/saju/chart')return route.fulfill({json:fixture});
    if(url.pathname==='/api/track')return route.fulfill({json:{ok:true}});
    if(url.pathname.startsWith('/api/'))return route.fulfill({json:{ok:false},status:503});
    const response=await route.fetch({url:'http://127.0.0.1:3218'+url.pathname+url.search});
    return route.fulfill({response});
  });
  const page=await context.newPage();
  return {context,page,requests:()=>({pixelRequests,dbRequests})};
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const results={method:'Installed Chrome, 390x844, 10 fresh contexts per build after one warmup; external resources blocked, Meta SDK mocked, all DB/payment APIs mocked; local HTTPS route proxy on port 3218. Load/FCP/LCP medians are local comparisons, not live Meta SDK or mobile-network guarantees.', samples:{}};
  let server;
  try{
    for(const name of ['no-pixel','test-pixel']){
      server=await start(name);
      results.samples[name]=[];
      for(let i=0;i<11;i++){
        const run=await makePage(browser,name);
        await run.page.goto('https://qa.example.test:3218/products/saju-grade?utm_source=meta&utm_medium=paid_social&utm_campaign=saju_grade_1221&utm_content=A&utm_term=S1',{waitUntil:'load'});
        await run.page.waitForSelector('[data-grade-hero-cta]');
        await run.page.waitForTimeout(700);
        if(name==='test-pixel')try { await run.page.waitForFunction(()=>window.__metaCalls.some(c=>c[1]==='PageView')); } catch (e) { console.error('PIXEL_DEBUG',run.requests(),await run.page.evaluate(()=>({url:location.href,script:document.getElementById('meta-pixel-init')?.textContent,fbq:typeof window.fbq,queue:window.fbq?.queue,calls:window.__metaCalls}))); throw e; }
        const metrics=await run.page.evaluate(()=>({load:performance.getEntriesByType('navigation')[0].loadEventEnd,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??0,lcp:window.__lcp,cls:window.__cls}));
        if(i)results.samples[name].push(metrics); console.log(name,'sample',i,metrics.load);
        const events=await run.page.evaluate(()=>window.__metaCalls.filter(c=>c[0]==='track'));
        assert.equal(events.filter(c=>c[1]==='PageView').length,name==='test-pixel'?1:0);
        assert.equal(events.some(c=>c[1]==='ViewContent'),false,'landing is not result exposure');
        if(i===1){
          if(name==='test-pixel')await run.page.screenshot({path:path.join(out,'landing-mobile.png')});
          await run.page.locator('[data-grade-hero-cta]').click();
          await run.page.locator('[data-grade-gender="female"]').click();
          await run.page.locator('#grade-year').selectOption('1994');
          await run.page.locator('#grade-month').selectOption('6');
          await run.page.locator('#grade-day').selectOption('15');
          await run.page.locator('[data-grade-step-next]').click();
          await run.page.locator('#grade-time-unknown').check();
          await run.page.locator('[data-grade-step-next]').click();
          if(name==='test-pixel')await run.page.screenshot({path:path.join(out,'form-mobile.png')});
          await run.page.getByRole('button',{name:/무료로 내 사주 등급 보기/}).click();
          await run.page.waitForSelector('[data-saju-grade]');
          await run.page.locator('[data-saju-grade] header').first().scrollIntoViewIfNeeded();
          await run.page.waitForTimeout(300);
          if(name==='test-pixel')await run.page.screenshot({path:path.join(out,'result-mobile.png')});
          await run.page.getByRole('button',{name:/정통 사주 풀이 열기/}).first().click();
          await run.page.waitForTimeout(300);
          const sent=await run.page.evaluate(()=>window.__metaCalls.filter(c=>c[0]==='track'));
          assert.deepEqual(sent.map(c=>c[1]),name==='test-pixel'?['PageView','Lead','ViewContent','InitiateCheckout']:[]);
          assert.equal(JSON.stringify(sent).includes('1994'),false);
          assert.equal(sent.some(c=>c[1]==='Purchase'),false);
          const attribution=await run.context.cookies();
          const saved=JSON.parse(decodeURIComponent(attribution.find(c=>c.name==='mr_purchase_context').value));
          assert.equal(saved.campaign.utm_content,'A');assert.equal(saved.campaign.utm_campaign,'saju_grade_1221');
          assert.equal(run.requests().dbRequests,0);
          results[name]={events:sent,requests:run.requests(),orderCampaign:saved.campaign};
        }
        assert.equal(run.requests().pixelRequests,name==='test-pixel'?1:0);
        await run.context.close();
      }
      server.kill(); await new Promise(r=>server.once('exit',r));server=null;
    }
    // A configured ID still must not load on localhost.
    server=await start('test-pixel');
    const local=await makePage(browser,'test-pixel');
    await local.page.goto('http://localhost:3218/products/saju-grade');await local.page.waitForTimeout(700);
    assert.equal(local.requests().pixelRequests,0);await local.context.close();
    const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
    results.medians={};
    for(const name of Object.keys(results.samples))results.medians[name]=Object.fromEntries(['load','fcp','lcp','cls'].map(k=>[k,median(results.samples[name].map(s=>s[k]))]));
    results.delta=Object.fromEntries(['load','fcp','lcp','cls'].map(k=>[k,results.medians['test-pixel'][k]-results.medians['no-pixel'][k]]));
    fs.writeFileSync(path.join(out,'browser-verification.json'),JSON.stringify(results,null,2));
    assert.ok(results.delta.load<100,'load regression must stay below 100ms');assert.ok(results.delta.cls<0.1,'CLS regression must stay below 0.1');
    console.log('PASS browser flow, event sequence, privacy, cookie attribution, disabled localhost and no-ID gates. Medians/deltas:',results.medians,results.delta);
  }finally{if(server)server.kill();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
