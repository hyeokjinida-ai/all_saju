// W53 이탈 지점 기록 시험 — DB·네트워크 없이.
//  1) 새 사건(funnel_*)은 자체 DB(/api/track)로만 간다: trackOwn 은 fbq·clarity 를 한 번도 안 부른다(메타 표준 이름이어도).
//     이미 있는 track() 의 메타 매핑(grade_lead → Lead 등)은 그대로다.
//  2) 메타로 가는 부르기(track·pageview·trackConfirmedPurchase·sendMeta·fbq) 줄이 W53 직전 운영본(48cf793)과 한 줄도 안 달라졌다(git diff).
//  3) 새 사건에 싣는 값 이름은 정해 둔 것뿐 — 이름·생년월일·시각·성별·이메일 값은 실을 수 없다.
//  4) 무료 결과 지점 표(GRADE_WEBTOON_POINTS)가 실제 웹툰 DOM 순서와 같다(만화 손님·아닌 손님·시 모름 원국).
//  5) /api/track 이 qa 쿠키(mr_qa=1)를 보면 qa=true 로 적는다(코드 확인).
//  6) W55 귀신사주 무료 결과(원조 순서)도 지점 표(GUISIN_POINTS) 열한 곳이 다 있고 DOM 순서와 같다(귀신 열두 종).
//  7) W61 — 새 사건 일곱 · 화면 오류(client_error) · 첫 줄 기록(funnel_hit 인라인)도 fbq·clarity 0. 보기 기록 훅·오류 기록·첫 줄 스크립트의 값 이름도 허용 목록 안.
//     한도를 넘는 값은 통째로 버려지지 않고 잘려 간다(clip=1) · 주소의 결과지·주문 번호는 :id 로 · /api/track 손님(세션) 한도와 버린 건수 기록.
// 사용: ./node_modules/.bin/tsx scripts/test-funnel-tracking.ts
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import Module from "node:module";
import path from "node:path";

process.env.NEXT_PUBLIC_SITE_URL ??= "http://localhost:3000";
process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ??= "placeholder";
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://YOUR_PROJECT.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= "placeholder";
(Module as unknown as { _extensions: Record<string, (m: { exports: unknown }) => void> })._extensions[".css"] = (m) => {
  m.exports = new Proxy({}, { get: (_t, k) => (k === "__esModule" ? false : String(k)) });
};

const SRC = "src";
// 메타 줄 비교 기준 = W53 직전 운영본(48cf793). origin/main 은 이미 W53 A 를 담고 있어 비교가 비게 된다.
const BASE = process.env.W53_BASE ?? "48cf793";
const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap(d => d.isDirectory() ? walk(path.join(dir, d.name)) : /\.(ts|tsx)$/.test(d.name) ? [path.join(dir, d.name)] : []);

async function metaIsolation() {
  // 브라우저 흉내 — 운영 도메인 · 운영 빌드 · 픽셀 켜짐(test-saju-grade-ads.cjs 와 같은 방식)
  const storage = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() }; };
  const g = globalThis as Record<string, unknown>;
  const fbq: unknown[][] = [];
  const clarity: unknown[][] = [];
  const beacons: { url: string; body: string }[] = [];
  g.window = { fbq: (...a: unknown[]) => fbq.push(a), clarity: (...a: unknown[]) => clarity.push(a) };
  g.location = { hostname: "myeongunrok.com", pathname: "/products/saju-grade", search: "?utm_content=G3" };
  g.document = { referrer: "", cookie: "" };
  g.localStorage = storage();
  g.sessionStorage = storage();
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { sendBeacon: (url: string, blob: Blob) => { const rec = { url, body: "" }; beacons.push(rec); void blob.text().then(t => { rec.body = t; }); return true; } } });
  (process.env as Record<string, string>).NODE_ENV = "production";
  process.env.NEXT_PUBLIC_META_PIXEL_ID = "123456789012345";
  delete process.env.NEXT_PUBLIC_VERCEL_ENV;

  const analytics = await import("../src/lib/analytics");
  const ft = await import("../src/lib/funnel-track");
  const names = ["funnel_land", "funnel_start", "funnel_step", "funnel_close", "funnel_submit", "funnel_fail", "funnel_reach", "funnel_leave", "funnel_buy", "funnel_pay",
    // W61
    "funnel_land_leave", "funnel_input_leave", "funnel_block", "funnel_wait", "funnel_dwell", "funnel_paylook", "funnel_after"] as const;
  // 메타 표준 매핑에 있는 이름이라도 trackOwn 은 메타로 안 보낸다
  for (const n of [...names, "purchase", "page_view", "grade_lead", "grade_checkout", "teaser_view"]) analytics.trackOwn(n, { slug: "saju-grade" });
  for (const n of names) ft.funnel(n, "saju-grade", { n: 1 });
  ft.funnelPay("arrive", { found: 1 });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(fbq.length, 0, `trackOwn·funnel 이 fbq 를 불렀다: ${JSON.stringify(fbq)}`);
  assert.equal(clarity.length, 0, `trackOwn·funnel 이 clarity 를 불렀다: ${JSON.stringify(clarity)}`);
  assert.equal(beacons.length, names.length + 5 + names.length + 1, "자체 DB 로는 한 건씩 다 가야 한다");
  for (const b of beacons) {
    assert.equal(b.url, "/api/track");
    const body = JSON.parse(b.body) as { props: Record<string, unknown> };
    assert.equal(body.props.utm, "G3", "광고 꼬리표가 붙어야 한다");
  }
  // 이미 있는 track() 은 그대로 메타로 간다(바뀐 게 없다는 대조군)
  analytics.track("grade_lead", { slug: "saju-grade" });
  analytics.track("grade_checkout", { slug: "saju-grade" });
  analytics.track("pay_view", { slug: "saju-grade" });
  assert.deepEqual(fbq.map(c => c[1]), ["Lead", "InitiateCheckout"], `기존 메타 매핑: ${JSON.stringify(fbq)}`);
  console.log(`✓ 메타 분리: 새 사건 ${names.length}종 + funnel_pay → fbq 0 · clarity 0 · /api/track ${beacons.length}건(광고 꼬리표 붙음) · 기존 track() 은 그대로 Lead·InitiateCheckout`);

  // W61 — 화면 오류 · 첫 줄 기록(인라인 스크립트) · 값 자르기 · 주소 지우기
  const fbqBefore = fbq.length, clarityBefore = clarity.length, nBefore = beacons.length;
  analytics.trackOwn("client_error", { kind: "error", screen: "/results/:id", code: "a1b2c3", src: "page.js", ln: 3 }, "/results/:id");
  const { funnelHitScript } = await import("../src/lib/funnel-hit");
  g.location = { hostname: "myeongunrok.com", pathname: "/products/guisin-saju", search: "?utm_content=K05&fbclid=abc" };
  new Function(funnelHitScript("guisin-saju"))();
  analytics.trackOwn("funnel_paylook", { slug: "guisin-saju", long: "x".repeat(200), ...Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`k${i}`, i])) });
  (g.location as { pathname: string }).pathname = "/results/2b1f8c1e-3c4d-4e5f-8a9b-0c1d2e3f4a5b";
  ft.funnel("funnel_after", "saju-grade", { s: "read", sec: 3 });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(fbq.length, fbqBefore, `W61 기록이 fbq 를 불렀다: ${JSON.stringify(fbq.slice(fbqBefore))}`);
  assert.equal(clarity.length, clarityBefore, "W61 기록이 clarity 를 불렀다");
  const w61 = beacons.slice(nBefore).map(b => JSON.parse(b.body) as { event: string; path: string; props: Record<string, unknown>; sessionId: string });
  assert.deepEqual(w61.map(b => b.event), ["client_error", "funnel_hit", "funnel_paylook", "funnel_after"]);
  assert.equal(w61[0].path, "/results/:id", "오류 기록은 화면 이름으로");
  const hit = w61[1];
  assert.deepEqual(hit.props, { slug: "guisin-saju", fb: 1, utm: "K05" }, "첫 줄: slug·fb·주소의 광고 꼬리표만(fbclid 값은 안 남김) — analytics 의 funnel_land 와 같은 꼬리표");
  ft.funnel("funnel_land", "guisin-saju");
  assert.equal(hit.sessionId, w61[0].sessionId, "첫 줄도 같은 세션 번호(mr_sid)");
  const clipped = w61[2].props;
  assert.ok(Object.keys(clipped).length <= 12 && clipped.clip === 1 && clipped.slug === "guisin-saju" && String(clipped.long).length === 120, `값 자르기: ${JSON.stringify(clipped)}`);
  assert.equal(w61[3].path, "/results/:id", "결과지 번호는 주소에서 지운다");
  await new Promise(r => setTimeout(r, 20));
  assert.equal(JSON.parse(beacons[beacons.length - 1].body).props.utm, "K05", "같은 방문의 funnel_land 도 같은 꼬리표");
  assert.equal(ft.screenPath("/checkout/success"), "/checkout/success");
  assert.equal(ft.screenPath("/checkout/ord_20261224abcdef12"), "/checkout/:id");
  assert.equal(analytics.trackSlotWait(1000), 0, "1분에 보낸 수가 한도 아래면 바로");
  assert.ok(analytics.trackSlotWait(1) > 0, "한도에 닿으면 기다린다");
  console.log("✓ W61: 화면 오류·첫 줄 기록·보기 기록 → fbq 0 · clarity 0 · 첫 줄은 같은 세션 · 12칸·120자 넘으면 잘라서(clip=1) · 결과지 번호는 :id");

  // 12/23 「결제 시작」 — 두 상품 다 결제 화면·시트를 연 순간 한 번. 같은 방문에서 수단을 누르거나 주문이 생겨도 더 안 나간다.
  const ic = () => fbq.filter(c => c[1] === "InitiateCheckout").map(c => (c[2] as { content_ids?: string[] }).content_ids?.[0]);
  analytics.track("grade_checkout", { slug: "saju-grade", method: "kakaopay" });
  assert.deepEqual(ic(), ["saju-grade"], "등급: 수단을 눌러도 두 번째는 안 나간다");
  analytics.track("pay_view", { slug: "guisin-saju", via: "inline" });
  assert.deepEqual(ic(), ["saju-grade"], "귀신: 결제 칸이 보이기만 한 것은 결제 시작이 아니다");
  analytics.track("pay_view", { slug: "guisin-saju", via: "sheet" });
  assert.deepEqual(ic(), ["saju-grade", "guisin-saju"], "귀신: 결제 시트를 열면 한 번");
  analytics.track("pay_view", { slug: "guisin-saju", via: "sheet" });
  analytics.track("begin_checkout", { slug: "guisin-saju", value: 39900, currency: "KRW", orderId: "x" });
  assert.deepEqual(ic(), ["saju-grade", "guisin-saju"], "귀신: 다시 열거나 주문이 생겨도 더 안 나간다");
  analytics.track("begin_checkout", { slug: "sangun-sinjeom", value: 1, currency: "KRW", orderId: "y" });
  analytics.track("begin_checkout", { slug: "sangun-sinjeom", value: 1, currency: "KRW", orderId: "z" });
  assert.equal(ic().length, 4, "다른 상품은 예전 그대로");
  (g.sessionStorage as { clear: () => void }).clear();
  assert.equal(fbq.filter(c => c[1] === "Purchase").length, 0);
  console.log("✓ 결제 시작: 등급·귀신 둘 다 결제 화면을 연 순간 방문당 한 번 · 다른 상품 그대로");
}

function metaCallSitesUnchanged() {
  let diff = "";
  try {
    diff = execFileSync("git", ["diff", "-U0", BASE, "--", SRC], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  } catch (e) {
    console.log(`… git diff 를 못 읽어 메타 줄 대조는 건너뜀 (${(e as Error).message.slice(0, 60)})`);
    return;
  }
  const META = /\b(track|pageview|trackConfirmedPurchase|sendMeta|flushMetaEvents)\(|\bfbq\b|META_STANDARD|metaPurchaseEvent|metaPixelEnabled/;
  // W56 — track("이름") 중 메타 표준 매핑(META_STANDARD)에 없는 이름은 메타로 안 나간다(자체 DB·Clarity 만) → 대조에서 뺀다.
  const analyticsSrc = fs.readFileSync("src/lib/analytics.ts", "utf8");
  const mapStart = analyticsSrc.indexOf("const META_STANDARD");
  const metaNames = new Set([...analyticsSrc.slice(mapStart, analyticsSrc.indexOf("};", mapStart)).matchAll(/^\s*([a-z_]+):/gm)].map(m => m[1]));
  assert.ok(metaNames.has("begin_checkout") && metaNames.has("purchase"), `META_STANDARD 를 못 읽음: ${[...metaNames]}`);
  const ownOnlyTrack = (l: string) => {
    // 한 줄 안 어디에 있든 — 이름이 글자로 적힌 track() 이 모두 메타에 없는 이름이면 안전하다.
    const names = [...l.matchAll(/\btrack\(\s*"([a-z_]+)"/g)].map(m => m[1]);
    if (!names.length || names.some(n => metaNames.has(n))) return false;
    const rest = l.replace(/\btrack\(\s*"[a-z_]+"/g, "");
    return !META.test(rest);
  };
  // 알고 바꾼 메타 줄 — 사건·때가 예전과 같다는 것을 손님 흉내 시험으로 따로 확인한 것만(한 줄당 한 번).
  const KNOWN = [
    // W56 귀신사주 결제 시트 자체창: 결제 페이지로 가던 createOrder 와 같은 begin_checkout(메타 InitiateCheckout) 한 번 — 주문을 만들 때.
    // 창을 닫고 다시 누르면 같은 주문을 다시 써서 한 번 더 나가지 않는다(W56 보고 · pay_sheet.mjs g_meta·g_methods).
    'try { track("begin_checkout", { slug: selected.slug, value: json.amount, currency: "KRW", orderId: json.orderId }); } catch {}',
    // 12/28 명운록 명과학 주문서(MgOrderSheet): 위 줄과 같은 begin_checkout(메타 InitiateCheckout) 한 번 — 주문을 만들 때만.
    // 창을 닫고 다른 수단을 눌러도 입력·묶음이 같으면 같은 주문(orderRef)을 다시 써서 한 번 더 나가지 않는다(d5d7340 · 12/29 고침4 때 대조표에 올림).
    'try { track("begin_checkout", { slug: pack.slug, value: json.amount, currency: "KRW", orderId: json.orderId }); } catch { /* noop */ }',
    // 12/26 이어 팔기: 등급 결과지의 귀신사주 카드 — 재물운 카드와 같은 begin_checkout 한 번(누르는 동안 단추 잠금).
    'track("begin_checkout", { slug: SLUG, value: json.amount, currency: "KRW", orderId: json.orderId });',
    // 12/23 결제 시작을 두 상품 같은 순간·방문당 한 번으로 — 위 metaIsolation 이 실제 나가는 횟수를 본다.
    "const std = conversion?.name ?? META_STANDARD[event];",
    'const std = conversion?.name ?? (guisinSheet ? "InitiateCheckout" : META_STANDARD[event]);',
    // 12/29 사주 등급 짧은 길 — 새 파일이 지금 길과 같은 이름·같은 때(정보 남김·무료 결과·풀이 봄·결제로 감)에 한 번씩 보낸다.
    'track("grade_lead", { slug: "saju-grade" });',
    'track("teaser_view", { slug: "saju-grade" });',
    'track("grade_checkout", { slug: "saju-grade" });',
    'useEffect(() => { if (!viewed.current) { viewed.current = true; track("grade_result_view", { slug: "saju-grade", variant: "short" }); } }, []);',
  ];
  const changed = diff.split("\n").filter(l => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l))
    .map(l => l.slice(1)).filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)) // 주석 줄 제외
    .filter(l => META.test(l.replace(/\/\/.*$/, "")))
    .filter(l => !ownOnlyTrack(l.replace(/\/\/.*$/, "")));
  for (const known of KNOWN) {
    const i = changed.findIndex(l => l.trim() === known);
    if (i >= 0) changed.splice(i, 1);
  }
  // trackOwn 정의 한 줄만 허용(이름이 track 으로 시작하지만 \btrack\( 는 아니다 — 안전망)
  assert.deepEqual(changed, [], `메타로 가는 부르기 줄이 바뀜:\n${changed.join("\n")}`);
  console.log(`✓ 메타로 가는 부르기 줄(track·pageview·trackConfirmedPurchase·sendMeta·fbq·META_STANDARD): ${BASE} 대비 바뀐 줄 0`);
}

function payloadKeys() {
  // method = 누른 결제수단 이름(kakaopay·naverpay·tosspay·card) — funnel-points.ts 의 funnel_pay 값 이름(W56 부터 실제로 씀)
  // way = 어느 길로 왔나(two|old) — 등급 반반 시험
  // W61 — t·st 초 · miss 빈 칸 이름 · tf·ld 화면 뜬 초 · d·d2·d3 지점별 초 · tap·lock 누른 자리 · done 기다림 결과 · kind·screen·src·ln 오류 자리
  const ALLOWED = new Set(["at", "n", "name", "how", "code", "s", "direct", "found", "field", "pts", "deep", "cut", "sec", "last", "pct", "slug", "utm", "fb", "method",
    "t", "st", "miss", "tf", "ld", "d", "d2", "d3", "tap", "lock", "done", "kind", "screen", "src", "ln", "way"]);
  const PII = /\b(birth|email|mail|gender|nickname|phone|calendar|birthDate|birthTime|form\.|guestEmail|saved\.)/;
  let calls = 0;
  for (const file of walk(SRC)) {
    const src = fs.readFileSync(file, "utf8");
    if (/\btrack\(\s*"funnel_/.test(src)) assert.fail(`${file}: funnel_* 를 track() 으로 보냄(메타·Clarity 로 샌다) — funnel()/trackOwn 을 써야 한다`);
    // funnelPay(단계, {값}, "상품") — W56 부터 셋째 자리에 상품이 올 수 있다(귀신사주 결제 시트)
    for (const m of src.matchAll(/\bfunnel(?:Pay)?\(\s*"([a-z_]+)"(?:\s*,\s*"[a-z-]+")?(?:\s*,\s*\{([^}]*)\})?(?:\s*,\s*"[a-z-]+")?\s*\)/g)) {
      calls++;
      const body = m[2] ?? "";
      for (const k of body.matchAll(/([A-Za-z_]+)\s*:/g)) assert.ok(ALLOWED.has(k[1]), `${file}: 허용 안 한 값 이름 ${k[1]} (${m[0]})`);
      // 값 자리의 식(따옴표 글자는 뺀다 — "birth"·"email" 은 막힌 칸 이름이지 값이 아니다)에 입력 값 변수가 들어가면 실패
      assert.ok(!PII.test(body.replace(/"[^"]*"/g, '""')), `${file}: 개인 정보처럼 보이는 값 ${m[0]}`);
    }
  }
  // 깊이 기록 훅이 보내는 값도 같은 규칙
  const hook = fs.readFileSync("src/lib/funnel-track.ts", "utf8");
  assert.ok(!/from "@\/lib\/analytics";/.test(hook.replace(/import \{ trackOwn(, trackSlotWait)? \} from "@\/lib\/analytics";/, "")), "funnel-track 은 analytics 에서 trackOwn(·보낸 수 세기)만 가져온다");
  assert.ok(!/\btrack\(|sendMeta|fbq|clarity/.test(hook.replace(/\/\/.*$/gm, "")), "funnel-track 이 메타·Clarity 를 건드림");
  assert.ok(calls >= 25, `funnel() 부르는 곳 ${calls}`);
  // W61 — 상품 이름이 변수인 부르기(보기 기록 훅 · 입력 시계 · 기다림)와 오류 기록도: 괄호 안 객체의 이름(줄임 꼴 포함)을 다 본다
  const strip = (src: string) => src.replace(/\/\/.*$/gm, "").replace(/`[^`]*`/g, "``").replace(/"[^"\n]*"/g, '""').replace(/'[^'\n]*'/g, "''");
  const bodies = (src: string, name: string) => [...src.matchAll(new RegExp(`(?<!function )\\b${name}\\(`, "g"))].map(m => {
    let depth = 0, i = m.index! + m[0].length - 1;
    for (; i < src.length; i++) { if (src[i] === "(") depth++; else if (src[i] === ")" && --depth === 0) break; }
    return src.slice(m.index!, i + 1);
  });
  let w61Calls = 0;
  for (const [file, name] of [["src/lib/funnel-look.ts", "funnel"], ["src/lib/funnel-track.ts", "funnel"], ["src/components/analytics/ErrorBeacon.tsx", "trackOwn"]] as const) {
    const src = strip(fs.readFileSync(file, "utf8"));
    assert.ok(!/\btrack\(|sendMeta|fbq|clarity|window\.clarity/.test(src), `${file}: 메타·Clarity 를 건드림`);
    for (const body of bodies(src, name)) {
      w61Calls++;
      for (const k of body.matchAll(/[{,]\s*([A-Za-z_][A-Za-z0-9_]*)\s*(?=[:,}])/g)) {
        if (k[1] === "slug" || k[1] === "event") continue; // 둘째·첫째 자리(상품·사건 이름)
        assert.ok(ALLOWED.has(k[1]), `${file}: 허용 안 한 값 이름 ${k[1]} (${body.slice(0, 80)})`);
      }
      assert.ok(!PII.test(body), `${file}: 개인 정보처럼 보이는 값 ${body.slice(0, 80)}`);
    }
  }
  const look = fs.readFileSync("src/lib/funnel-look.ts", "utf8");
  assert.ok(!/@\/lib\/analytics/.test(look), "보기 기록 훅은 analytics 를 직접 안 부른다(funnel() 만)");
  assert.ok(/import \{ trackOwn \} from "@\/lib\/analytics";/.test(fs.readFileSync("src/components/analytics/ErrorBeacon.tsx", "utf8")), "오류 기록은 trackOwn 만");
  const hitSrc = fs.readFileSync("src/lib/funnel-hit.ts", "utf8");
  assert.ok(!/fbq|clarity/.test(hitSrc.replace(/\/\/.*$/gm, "")) && /var p=\{slug:\$\{JSON\.stringify\(slug\)\},fb:q\.has\("fbclid"\)\?1:0\$\{way \? `,way:\$\{JSON\.stringify\(way\)\}` : ""\}\};if\(u\)p\.utm=u;/.test(hitSrc), "첫 줄 스크립트는 slug·fb·utm·way(two 고정 글자) 만 /api/track 으로");
  assert.ok(w61Calls >= 8, `W61 부르는 곳 ${w61Calls}`);
  console.log(`✓ 새 사건 값 이름: 부르는 곳 ${calls}곳 + W61 훅·오류 ${w61Calls}곳 모두 허용 목록 안(지점·순번·초·코드만, 개인 정보 0)`);
}

async function domOrder() {
  const React = await import("react");
  (globalThis as { React?: unknown }).React = React;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { SajuGradeWebtoon } = await import("../src/components/products/SajuGradeWebtoon");
  const { buildSajuGrade } = await import("../src/lib/saju/grade");
  const { buildResultView } = await import("../src/lib/saju/result-view");
  const { ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  const { buildChartRows } = await import("../src/lib/saju/teaser");
  const { GRADE_WEBTOON_POINTS } = await import("../src/lib/funnel-points");
  type Analysis = import("../src/lib/saju/saju-api").SajuAnalysisResponse;
  // manga: 만화 지점이 있어야 하는지(null = 원국 따라 — 확인 안 함). 남자 손님은 만화가 없다.
  const people: { label: string; file: string; gender: "male" | "female"; birthDate: string; birthTime: string | null; manga: boolean | null }[] = [
    { label: "식상78 여(만화)", file: "grade-siksang-1978-analysis.json", gender: "female", birthDate: "1978-08-14", birthTime: null, manga: true },
    { label: "식상78 남", file: "grade-siksang-1978-analysis.json", gender: "male", birthDate: "1978-08-14", birthTime: null, manga: false },
    { label: "15장 원국 여", file: "saju-grade-15jang-analysis.json", gender: "female", birthDate: "1993-04-17", birthTime: "14:20", manga: null },
    { label: "데모 남", file: "grade-demo-analysis.json", gender: "male", birthDate: "1993-04-17", birthTime: "14:20", manga: false },
  ];
  // 선택자 → HTML 안 표지 문자열(마지막 단순 선택자). 「A B」 꼴은 A 다음에 오는 B.
  const markers = (sel: string) => sel.split(",").map(part => part.trim().split(/\s+/).map(s => {
    const m = /\[([a-z-]+)(?:="([^"]*)")?\]/.exec(s);
    assert.ok(m, `표지로 못 바꾸는 선택자 ${s}`);
    return m[2] !== undefined ? `${m[1]}="${m[2]}"` : m[1];
  }));
  const at = (html: string, sel: string) => {
    let best = -1;
    for (const chain of markers(sel)) {
      let from = 0, idx = -1;
      for (const mk of chain) { idx = html.indexOf(mk, from); if (idx < 0) break; from = idx; }
      if (idx >= 0 && (best < 0 || idx < best)) best = idx;
    }
    return best;
  };
  const MUST = ["cut01", "chart", "sipseong", "sinsal", "mind", "knot", "ohaeng", "yongsin", "potential", "blocker", "money", "lock4", "summary", "score", "toc", "end", "reviews"];
  for (const p of people) {
    const analysis = JSON.parse(fs.readFileSync(`scripts/fixtures/${p.file}`, "utf8")) as Analysis;
    const myeongsik = ganjiToMyeongsik(analysis)!;
    const view = buildResultView({ myeongsik, rawAnalysis: analysis, name: "검수", birthDate: p.birthDate, birthTime: p.birthTime, timeUnknown: !p.birthTime,
      gender: p.gender, calendar: "solar", concerns: [], showScores: true, showDaeun: false });
    const grade = buildSajuGrade({ analysis, view, name: "검수", gender: p.gender, birthDate: p.birthDate, birthTime: p.birthTime, calendar: "solar" });
    const html = renderToStaticMarkup(React.createElement(SajuGradeWebtoon, {
      grade: { ...grade, binderFront: "역시" }, name: "검수", birthDate: p.birthDate, gender: p.gender, pillars: view.pillars, chartRows: buildChartRows(analysis),
      person: "검수", onBuyClick: () => {}, ctaLabel: "",
    }));
    const found = GRADE_WEBTOON_POINTS.map(pt => ({ code: pt.code, i: at(html, pt.sel) })).filter(x => x.i >= 0);
    for (const code of MUST) assert.ok(found.some(f => f.code === code), `${p.label}: 지점 ${code} 이 화면에 없음`);
    if (p.manga !== null) assert.equal(found.some(f => f.code === "manga1") && found.some(f => f.code === "manga2"), p.manga, `${p.label}: 만화 지점 있음/없음`);
    for (let k = 1; k < found.length; k++) assert.ok(found[k].i > found[k - 1].i, `${p.label}: ${found[k - 1].code} → ${found[k].code} 순서가 DOM 과 다름`);
    console.log(`✓ DOM 순서 ${p.label}: ${found.map(f => f.code).join(" → ")}`);
  }
}

async function guisinDomOrder() {
  const React = await import("react");
  (globalThis as { React?: unknown }).React = React;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { GuisinSajuTeaser } = await import("../src/components/products/GuisinSajuTeaser");
  const { buildGuisinReading, ghostPublicOf } = await import("../src/lib/saju/guisin");
  const { GUISIN_GHOST_LIST } = await import("../src/lib/saju/guisin-ghosts");
  const { buildResultView } = await import("../src/lib/saju/result-view");
  const { ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  const { GUISIN_POINTS } = await import("../src/lib/funnel-points");
  type Analysis = import("../src/lib/saju/saju-api").SajuAnalysisResponse;
  const analysis = JSON.parse(fs.readFileSync("scripts/fixtures/saju-grade-15jang-analysis.json", "utf8")) as Analysis;
  const input = { name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false, gender: "female" as const, calendar: "solar" as const, concerns: [] as string[] };
  const view = buildResultView({ ...input, myeongsik: ganjiToMyeongsik(analysis)!, rawAnalysis: analysis, showScores: false });
  const base = buildGuisinReading({ ...input, analysis, view, relationship: null });
  // 선택자 → HTML 표지. 「:scope > header」는 결과(article) 바로 아래 첫 header, offer2 는 data-pay-visible 없는 결제 단추.
  const at = (html: string, code: string, sel: string): number => {
    if (code === "top") { const m = /<article[^>]*>(?:<svg[\s\S]*?<\/svg>)?<header/.exec(html); return m ? html.indexOf("<header", m.index) : -1; }
    if (code === "offer2") { const m = /<button(?=[^>]*data-guisin-buy)(?![^>]*data-pay-visible)[^>]*>/.exec(html); return m ? m.index : -1; }
    const m = /\[([a-z-]+)(?:="([^"]*)")?\]/.exec(sel);
    assert.ok(m, `표지로 못 바꾸는 선택자 ${sel}`);
    return html.indexOf(m[2] !== undefined ? `${m[1]}="${m[2]}"` : m[1]);
  };
  for (const g of GUISIN_GHOST_LIST) {
    const reading = { ...base, ghost: ghostPublicOf(g, { young: "", near: "", hasYear: true }) };
    const html = renderToStaticMarkup(React.createElement(GuisinSajuTeaser, { reading, loading: false, name: "검수", gv: "a", price: 39900, compareAtPrice: 500000, payInView: false, pillars: view.pillars } as never));
    const found = GUISIN_POINTS.map((pt) => ({ code: pt.code, i: at(html, pt.code, pt.sel) }));
    for (const f of found) assert.ok(f.i >= 0, `귀신 ${g.id}: 지점 ${f.code} 이 화면에 없음`);
    for (let k = 1; k < found.length; k++) assert.ok(found[k].i > found[k - 1].i, `귀신 ${g.id}: ${found[k - 1].code} → ${found[k].code} 순서가 DOM 과 다름`);
  }
  console.log(`✓ DOM 순서 귀신사주 ${GUISIN_GHOST_LIST.length}종: ${GUISIN_POINTS.map((p) => p.code).join(" → ")}`);
}

function qaCookie() {
  const route = fs.readFileSync("src/app/api/track/route.ts", "utf8");
  assert.ok(/request\.cookies\.get\(FUNNEL_QA_COOKIE\)\?\.value === "1"/.test(route), "/api/track 이 qa 쿠키를 안 본다");
  console.log("✓ /api/track: mr_qa=1 쿠키 → qa=true");
  // W61 C1 — IP 한도는 넉넉히(공유 IP 손님 보호) · 손님(세션)당 60건/분 · 버린 건수는 track_dropped 한 줄(손님 값 없음)
  assert.ok(/const MAX_PER_IP = 600;/.test(route) && /const MAX_PER_SESSION = 60;/.test(route), "한도 값");
  assert.ok(/rateLimited\(`ip:\$\{ip\}`, MAX_PER_IP\)\) return noteDrop\("ip"\)/.test(route) && /return noteDrop\("bad"\)/.test(route) && /MAX_PER_SESSION\)\) return noteDrop\("sess"\)/.test(route), "버릴 때마다 센다");
  assert.ok(/event: "track_dropped", path: null, referrer: null, props: \{ \.\.\.row, qa: false \} as never,\s*visitor_id: null, session_id: null, ua: "server"/.test(route), "버린 건수 줄에는 손님 값이 없다");
  console.log("✓ /api/track: IP 600 · 손님 60건/분 · 버린 건수(ip·sess·bad)를 1분에 한 번 track_dropped 로");
}

async function main() {
  metaCallSitesUnchanged();
  payloadKeys();
  qaCookie();
  await domOrder();
  await guisinDomOrder();
  await metaIsolation();
  console.log("PASS test-funnel-tracking");
}

main().catch(e => { console.error(e); process.exit(1); });
