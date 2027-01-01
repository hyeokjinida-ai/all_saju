// W53 B — /admin/funnel 집계 시험(손으로 만든 사건 묶음). 실행: ./node_modules/.bin/tsx scripts/test-funnel-aggregate.ts
// 중복 · 돌아옴 · 꼬리표 없음 · 1,000줄 넘는 경우 · 시험 방문 · 광고 클릭 구분 · 대소문자 · 기록 시작 전 · 구매 장부 잇기
import assert from "node:assert/strict";
import { buildFunnelReport, readAllPages, funnelPeriod, FEW, type FunnelEventRow, type FunnelPurchaseRow } from "../src/lib/funnel-aggregate";
import { demoFunnelData } from "../src/lib/funnel-demo";
import { GRADE_WEBTOON_POINTS } from "../src/lib/funnel-points";

// 2026-12-24 15:00 한국시간 = 06:00Z
const NOW = Date.parse("2026-12-24T06:00:00.000Z");
const TODAY = "2026-12-23T15:00:00.000Z"; // 한국 12/24 00:00
const at = (min: number) => new Date(Date.parse(TODAY) + min * 60_000).toISOString(); // 오늘 자정 + 분
const STARTED = "2026-12-23T00:27:00.000Z";

let seq = 0;
function visit(o: { sid?: string; vid?: string; slug?: string; utm?: string; fb?: 0 | 1 | null; qa?: boolean; t?: number; upto: string[] }): FunnelEventRow[] {
  const sid = o.sid ?? `s${++seq}`, slug = o.slug ?? "saju-grade";
  let t = o.t ?? 60;
  const out: FunnelEventRow[] = [];
  const push = (event: string, props: Record<string, unknown>) => {
    out.push({ event, props: { slug, ...props, ...(o.utm ? { utm: o.utm } : {}), ...(o.qa ? { qa: true } : {}) }, session_id: sid, visitor_id: o.vid ?? `v-${sid}`, created_at: at(t), path: `/products/${slug}` });
    t += 1;
  };
  for (const step of o.upto) {
    if (step === "land") push("funnel_land", o.fb === null || o.fb === undefined ? {} : { fb: o.fb });
    else if (step === "start") push("funnel_start", { at: "hero" });
    else if (step.startsWith("n")) push("funnel_step", { n: Number(step.slice(1)), name: "x" });
    else if (step === "lead") push("grade_lead", {});
    else if (step === "result") push("teaser_view", {});
    else if (step.startsWith("pt:")) push("funnel_reach", { pts: step.slice(3), deep: step.slice(3), n: 1, sec: 3 });
    else if (step === "pay") push("funnel_pay", { s: "arrive", found: 1 });
    else if (step === "purchase") push("purchase", { value: 34900 });
    else throw new Error(step);
  }
  return out;
}
const report = (events: FunnelEventRow[], extra: Partial<Parameters<typeof buildFunnelReport>[0]> = {}) =>
  buildFunnelReport({ product: "saju-grade", periodKey: "today", events, startedAt: STARTED, fbStartedAt: STARTED, now: NOW, ...extra });
const people = (r: ReturnType<typeof report>, key: string) => r.steps.find(s => s.key === key)!.people;

// ① 중복 · 돌아옴: 같은 세션이 같은 사건을 두 번, 나갔다 돌아와 더 깊이 → 한 사람, 가장 깊은 곳
{
  const a = visit({ sid: "dup", utm: "G3", fb: 1, upto: ["land", "start", "n2", "n2", "n3"] });
  const back = visit({ sid: "dup", utm: "G3", fb: 1, t: 200, upto: ["land", "n4", "lead", "result"] });
  const r = report([...a, ...a, ...back]);
  assert.equal(r.total, 1, "중복·돌아옴이어도 한 사람");
  assert.equal(people(r, "result"), 1, "돌아와서 간 곳까지 센다");
  assert.equal(people(r, "pt:cut01"), 0);
  console.log("✓ 중복·돌아옴: 한 세션 = 한 사람, 돌아와 더 간 곳(무료 결과)까지");
}

// ② 꼬리표 없음 · 대소문자 · 다른 상품
{
  const ev = [
    ...visit({ utm: "G01", fb: 1, upto: ["land", "start"] }),
    ...visit({ utm: "g01", fb: 1, upto: ["land"] }), // 등급 랜딩에 g01 이 달려 와도 G01 과 다른 줄
    ...visit({ fb: 1, upto: ["land", "start", "n2"] }),
    ...visit({ slug: "guisin-saju", utm: "g01", fb: 1, upto: ["land"] }), // 귀신 손님은 등급 표에 안 섞임
  ];
  const r = report(ev);
  assert.equal(r.total, 3);
  assert.deepEqual(r.adOptions, ["(꼬리표 없음)", "G01", "g01"]);
  const g = report(ev, { product: "guisin-saju" });
  assert.equal(g.total, 1);
  assert.deepEqual(g.adOptions, ["g01"]);
  assert.equal(report(ev, { ad: "(꼬리표 없음)" }).total, 1);
  console.log("✓ 꼬리표 없음은 「(꼬리표 없음)」 한 줄 · G01 ≠ g01 · 귀신 손님은 등급 표에 안 섞임");
}

// ③ 시험 방문(qa) · 같은 방문자의 다른 세션도 · 광고 클릭 구분
{
  const ev = [
    ...visit({ fb: 1, upto: ["land", "start"] }),
    ...visit({ fb: 1, qa: true, upto: ["land", "start", "n2"] }),
    ...visit({ vid: "boss", fb: 1, upto: ["land"] }),
    ...visit({ vid: "boss", fb: 1, qa: true, upto: ["land"] }), // 형님 폰: /admin/funnel 을 연 뒤 qa → 같은 폰의 앞 방문도 뺀다
    ...visit({ fb: 0, upto: ["land"] }), // 심사·미리보기로 보임
    ...visit({ fb: null, upto: ["land"] }), // fbclid 표시 전 기록
  ];
  const r = report(ev);
  assert.deepEqual(r.groups, { adClick: 1, review: 1, unknown: 1, qa: 3 });
  assert.equal(r.total, 1, "기본 보기 = 광고 클릭 손님만");
  assert.equal(report(ev, { who: "all" }).total, 3, "전체 보기 = 시험 방문만 빼고");
  console.log("✓ 시험 방문 3(세션 qa·같은 방문자) 뺌 · 광고 클릭 1 / 심사·미리보기 1 / 구분 못 함 1 · 기본 보기는 광고 클릭만");
}

// ④ 계단 · 제일 크게 빠진 곳 · 한 문장 · 「아직 적음」
{
  const ev: FunnelEventRow[] = [];
  // 95명 입력 끝까지 · 그중 36명이 〈만화 시작〉 전에 나감 · 59명은 끝까지 가서 구매 · 5명은 도착만
  const head = ["land", "start", "n2", "n3", "n4", "lead", "result"];
  const pts = GRADE_WEBTOON_POINTS.map(p => `pt:${p.code}`);
  const beforeManga = pts.slice(0, pts.indexOf("pt:manga1"));
  for (let i = 0; i < 100; i++) {
    const upto = i >= 95 ? ["land"] : i < 59 ? [...head, ...pts, "pay", "purchase"] : [...head, ...beforeManga];
    ev.push(...visit({ utm: i % 2 ? "G3" : "G1o", fb: 1, upto }));
  }
  const r = report(ev);
  assert.equal(r.total, 100);
  const worst = r.steps.find(s => s.biggest)!;
  const next = r.steps[r.steps.indexOf(worst) + 1];
  assert.equal(next.key, "pt:manga1");
  assert.equal(worst.left, 36);
  assert.equal(r.headline, "100명 중 36명이 〈만화 시작〉 전에 나갔어요");
  assert.equal(people(r, "purchase"), 59);
  // 계단은 아래로 갈수록 늘지 않는다
  for (let i = 1; i < r.steps.length; i++) assert.ok(r.steps[i].people <= r.steps[i - 1].people);
  // 앞 칸이 20명보다 적으면 % 대신 「아직 적음」
  assert.equal(r.steps.find(s => s.key === "pt:manga1")!.few, false);
  const small = report(visit({ fb: 1, upto: ["land", "start"] }));
  assert.equal(small.steps[1].few, true);
  assert.match(small.subline ?? "", /아직 적음/);
  // 광고별 표: 칸 6개 + 제일 많이 나간 곳
  const g3 = r.ads.find(a => a.tag === "G3")!;
  assert.equal(g3.cols.length, 6);
  assert.equal(g3.cols[0], 50);
  assert.equal(g3.few, false);
  assert.equal(g3.worst?.label, "만화 시작");
  console.log(`✓ 계단·한 문장: 「${r.headline}」 · 광고별 G3 도착 ${g3.cols[0]} → 제일 많이 나간 곳 〈${g3.worst?.label}〉 · 20명 미만 칸은 아직 적음`);
}

// ⑤ 기록 시작 전 · 기간 중간부터
{
  const ev = visit({ fb: 1, upto: ["land"] });
  const before = report(ev, { periodKey: "yesterday", startedAt: at(30), fbStartedAt: at(30) });
  assert.equal(before.status, "before");
  assert.equal(before.headline, "새 기록 시작 전이에요");
  const none = report([], { startedAt: null, fbStartedAt: null });
  assert.equal(none.status, "before");
  const partial = report(ev, { periodKey: "3d", startedAt: at(30), fbStartedAt: at(30) });
  assert.equal(partial.status, "partial");
  assert.ok(partial.note.some(n => n.includes("새 기록 시작 전")));
  assert.ok(partial.note.some(n => n.includes("광고 클릭 표시는")));
  console.log("✓ 기록 붙이기 전 날짜는 「새 기록 시작 전」(0명 아님) · 기간 중간부터면 언제부터 셌는지 한 줄");
}

// ⑥ 구매: 장부(purchase_tracking)의 세션 번호로 잇기 · 시험 결제(qa)·운영 아님 빼기
{
  const ev = [
    ...visit({ sid: "buyer", fb: 1, upto: ["land", "start", "n2", "n3", "n4", "lead", "result", "pay"] }),
    ...visit({ sid: "tester", fb: 1, upto: ["land", "start", "n2", "n3", "n4", "lead", "result", "pay"] }),
    ...visit({ sid: "own", fb: 1, upto: ["land", "start", "n2", "n3", "n4", "lead", "result", "pay", "purchase"] }),
  ];
  const purchases: FunnelPurchaseRow[] = [
    { context: { session: "buyer", environment: "production" }, product_slug: "saju-grade", paid_at: at(120) },
    { context: { session: "tester", environment: "production", qa: true }, product_slug: "saju-grade", paid_at: at(120) },
    { context: { session: "tester", environment: "preview" }, product_slug: "saju-grade", paid_at: at(121) },
    { context: { session: "buyer", environment: "production" }, product_slug: "guisin-saju", paid_at: at(122) },
  ];
  const r = report(ev, { purchases });
  assert.equal(people(r, "purchase"), 2, "장부로 이은 1 + 브라우저 구매 기록 1, 시험 결제·미리보기 주문 뺌");
  console.log("✓ 구매 = 장부 세션 잇기 + 브라우저 구매 기록(겹치면 한 번) · 시험(qa)·운영 아닌 주문 뺌");
}

// ⑥-2 결제 단계 자세히(W59): 막힘·주문 실패·돌아옴은 실제 기록만, 같은 사람이 여러 번 눌러도 한 명
{
  const base = visit({ sid: "stuck", utm: "G01", fb: 1, upto: ["land", "start", "n2", "n3", "n4", "lead", "result", "pay"] });
  const row = (sid: string, event: string, props: Record<string, unknown>): FunnelEventRow => ({ event, props: { slug: "saju-grade", ...props }, session_id: sid, visitor_id: `v-${sid}`, created_at: at(100), path: "/products/saju-grade/pay" });
  const ev = [
    ...base, row("stuck", "pay_view", { via: "pay-page", method: "kakaopay" }),
    row("stuck", "funnel_pay", { s: "blocked", field: "email" }), row("stuck", "funnel_pay", { s: "blocked", field: "email" }),
    ...visit({ sid: "failed", utm: "G3", fb: 1, upto: ["land", "result", "pay"] }),
    row("failed", "funnel_pay", { s: "blocked", field: "email", code: "empty" }), row("failed", "funnel_pay", { s: "email_ok" }), row("failed", "funnel_pay", { s: "order_fail", code: 400 }),
    ...visit({ sid: "closed", utm: "G3", fb: 1, upto: ["land", "result", "pay"] }),
    row("closed", "funnel_pay", { s: "order" }), row("closed", "funnel_pay", { s: "return", code: "USER_CANCEL" }),
  ];
  const r = report(ev);
  const did = Object.fromEntries(r.pay.did.map(d => [d.key, d.people]));
  assert.deepEqual([did.pay, did.method, did.email_ok, did.order], [3, 1, undefined, 1], JSON.stringify(did));
  assert.deepEqual(r.pay.stops.map(s => `${s.kind}|${s.code}|${s.people}`).sort(), ["blocked|email:empty|1", "blocked|email|1", "order_fail|400|1", "return|USER_CANCEL|1"].sort());
  assert.equal(people(report(ev, { ad: "G01" }), "order"), 0, "이메일 칸이 있던 때 거기서 멈춘 손님은 주문까지 간 것으로 세지 않는다");
  assert.deepEqual(report(ev, { ad: "G01" }).pay.stops.map(s => s.people), [1], "광고별로도 갈린다");
  console.log("✓ 결제 단계 자세히: 막힘(칸)·주문 실패(코드)·돌아옴(코드)을 실제 사람 수로, 옛 이메일 칸에서 멈춘 손님은 주문에 안 셈");
}

// ⑥-3 나가기 창: 본 사람·남은 사람·나간 사람·못 본 사람. 창이 생기기 전 손님과 산 손님은 「못 봄」에 안 센다
{
  const row = (sid: string, event: string, props: Record<string, unknown> = {}, when = at(100)): FunnelEventRow => ({ event, props, session_id: sid, visitor_id: `v-${sid}`, created_at: when, path: "/products/saju-grade/pay" });
  const came = (sid: string, when?: string) => [...visit({ sid, utm: "G01", fb: 1, upto: ["land", "result"] }), row(sid, "funnel_pay", { slug: "saju-grade", s: "arrive" }, when)];
  const ev = [
    ...came("stay"), row("stay", "pay_leave_ask", { mode: "offer" }), row("stay", "pay_leave_stay", { how: "apply" }),
    ...came("go"), row("go", "pay_leave_ask", { mode: "offer" }), row("go", "pay_leave_go", { mode: "offer" }),
    ...came("closed-x"), ...came("bought"), row("bought", "purchase", { slug: "saju-grade" }),
    ...came("early", "2026-12-23T03:00:00.000Z"),
    ...visit({ sid: "free-only", utm: "G01", fb: 1, upto: ["land", "result"] }),
  ];
  const did = Object.fromEntries(report(ev).pay.did.map(d => [d.key, d.people]));
  assert.deepEqual([did.pay_leave_ask, did.pay_leave_stay, did.pay_leave_go, did.leave_unseen], [2, 1, 1, 1], JSON.stringify(did));
  assert.ok(!report(came("early", "2026-12-23T03:00:00.000Z")).pay.did.some(d => d.key === "leave_unseen"), "창이 생기기 전 손님만 있으면 줄을 안 그린다");
  console.log("✓ 나가기 창: 봄 2(남음 1·나감 1)·못 봄 1, 산 손님과 창이 생기기 전 손님은 뺌");
}

// ⑥-4 W61 A — 이미 있는 기록 더 보이기: 무료 결과 본 시간 · 기기·앱 · 다시 온 손님 · 결제창 연 뒤 · 도착 시간대 · 바로 나감
{
  const row = (sid: string, event: string, props: Record<string, unknown> = {}, min = 100, extra: Partial<FunnelEventRow> = {}): FunnelEventRow =>
    ({ event, props: { slug: "saju-grade", ...props }, session_id: sid, visitor_id: `v-${sid}`, created_at: at(min), path: "/products/saju-grade", ...extra });
  const IG = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 356.0.0.24.110";
  const FB = "Mozilla/5.0 (Linux; Android 13; SM-A536N; wv) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.52.82;]";
  const PC = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";
  const land = (sid: string, ua: string, min = 60, vid?: string) => {
    const ev = visit({ sid, vid, fb: 1, t: min, upto: ["land"] });
    ev[0].ua = ua;
    return ev;
  };
  const ev = [
    // 무료 결과를 보다 떠남: 10초(사주표) · 45초(돈 들어오는 해) · 200초 → 다시 와서 400초(마지막 것만) · 결제 단추 누른 손님 20초(마지막 본 곳에서 뺌)
    ...land("f1", IG), row("f1", "teaser_view"), row("f1", "funnel_leave", { how: "hide", at: "chart", sec: 10, pct: 12 }),
    ...land("f2", IG), row("f2", "teaser_view"), row("f2", "funnel_leave", { how: "hide", at: "money", sec: 45, pct: 60 }),
    ...land("f3", FB), row("f3", "teaser_view"), row("f3", "funnel_leave", { how: "hide", at: "lock4", sec: 200 }, 100),
    row("f3", "funnel_leave", { how: "pagehide", at: "money", sec: 400 }, 140),
    ...land("f4", PC), row("f4", "teaser_view"), row("f4", "funnel_buy", { at: "score" }), row("f4", "funnel_leave", { how: "hide", at: "score", sec: 20 }),
    // 결제창: 산 사람 · 창 닫고 돌아옴(PC 기록) · 모바일 실패 화면으로 돌아옴 · 돌아오지도 사지도 않음
    ...land("o1", IG), row("o1", "funnel_pay", { s: "arrive" }), row("o1", "pay_view", { via: "pay-page", method: "kakaopay" }), row("o1", "funnel_pay", { s: "order", method: "kakaopay" }), row("o1", "purchase", { value: 34900 }),
    ...land("o2", IG), row("o2", "funnel_pay", { s: "arrive" }), row("o2", "pay_view", { via: "pay-page", method: "naverpay" }), row("o2", "funnel_pay", { s: "order", method: "naverpay" }), row("o2", "funnel_pay", { s: "return", code: "USER_CANCEL", method: "naverpay" }),
    ...land("o3", FB), row("o3", "funnel_pay", { s: "arrive" }), row("o3", "pay_view", { via: "pay-page", method: "kakaopay" }), row("o3", "funnel_pay", { s: "order", method: "kakaopay" }), row("o3", "checkout_fail_view", { code: "PAY_PROCESS_CANCELED", checkout_mode: "direct" }, 120, { props: { code: "PAY_PROCESS_CANCELED", checkout_mode: "direct" } }),
    ...land("o4", PC), row("o4", "funnel_pay", { s: "arrive" }), row("o4", "pay_view", { via: "pay-page", method: "card" }), row("o4", "funnel_pay", { s: "order", method: "card" }),
    // 바로 나감: 도착만 둘(하나는 다른 광고) · 같은 사람이 어제(기간 밖)·오늘 두 번 — 두 번째에 삼
    ...land("q1", PC, 61), ...visit({ sid: "q2", utm: "G20", fb: 1, t: 62, upto: ["land"] }),
    ...land("r1", IG, -600, "same"), ...visit({ sid: "r2", vid: "same", fb: 1, t: 300, upto: ["land", "result", "pay", "purchase"] }),
  ];
  const r = report(ev, { periodKey: "3d" }); // r1 은 어제(12/23 14시) · r2 는 오늘 5시
  const f = r.look.free;
  assert.equal(f.people, 4, "무료 결과를 보다 떠난 손님 넷(f3 은 한 명)");
  assert.equal(f.medianSec, Math.round((20 + 45) / 2), "가운데값 = 10·20·45·400 의 가운데");
  assert.deepEqual(f.buckets.map(b => b.people), [2, 1, 0, 1], "30초 미만 2 · 30초~2분 1 · 2~5분 0 · 5분 이상 1(f3 마지막 400초)");
  assert.equal(f.leftPeople, 3, "결제 단추를 누른 f4 는 뺀다");
  assert.deepEqual(f.lastSeen.map(x => `${x.label}:${x.people}`), ["돈 들어오는 해:2", "사주팔자 표:1"], "f3 은 마지막 기록(돈 들어오는 해)");
  const dev = Object.fromEntries(r.look.devices.map(d => [d.key, `${d.arrive}/${d.pay}/${d.purchase}`]));
  assert.deepEqual(dev, { ios: "5/2/1", android: "2/1/0", pc: "3/1/0", other: "2/1/1" }, JSON.stringify(dev));
  assert.deepEqual(r.look.devices.map(d => d.key), ["ios", "android", "pc", "other"]);
  const app = Object.fromEntries(r.look.apps.map(d => [d.key, d.arrive]));
  assert.deepEqual(app, { instagram: 5, facebook: 2, other: 5 }, JSON.stringify(app));
  const after = Object.fromEntries(r.look.afterOpen.rows.map(x => [x.key, x.people]));
  assert.deepEqual(after, { opened: 4, bought: 1, returned: 2, gone: 1 }, JSON.stringify(after));
  assert.deepEqual(r.look.afterOpen.methods.map(m => `${m.key}:${m.people}/${m.bought}`), ["kakaopay:2/1", "naverpay:1/0", "card:1/0"]);
  assert.ok(r.pay.stops.some(s => s.kind === "return" && s.code === "PAY_PROCESS_CANCELED"), "모바일 실패 화면도 「결제창에서 돌아옴」으로");
  const ret = Object.fromEntries(r.look.returns.rows.map(x => [x.key, x.people]));
  assert.equal(r.look.returns.visitors, 11);
  assert.deepEqual([ret.once, ret.twice, ret.more, ret.days, ret.back_buy], [10, 1, 0, 1, 1], JSON.stringify(ret));
  const hours = Object.fromEntries(r.look.hours.map(h => [h.label, h.arrive]));
  assert.deepEqual(hours, { "0~3시": 10, "3~6시": 1, "12~15시": 1 }, JSON.stringify(hours));
  assert.equal(r.quick, 3, "도착만 한 q1·q2·r1");
  assert.equal(r.total, 12, "도착 숫자는 그대로");
  assert.equal(r.ads.find(a => a.tag === "G20")?.quick, 1, "광고별로도 같은 수");
  console.log(`✓ W61 A: 무료 결과 본 시간 가운데값 ${f.medianSec}초·구간·마지막 본 곳 · 기기 ${r.look.devices.length}·앱 ${r.look.apps.length} · 다시 와서 산 1 · 결제창 연 뒤 돌아오지도 사지도 않음 1(모바일 실패 화면은 돌아옴) · 바로 나감 ${r.quick}(광고별 같은 수)`);
}

// ⑥-5 W61 B·C·D — 새 기록: 화면 뜨기 전 나감 · 첫 화면 · 입력(빈 칸·막힘·기다림) · 무료 결과 지점별 초 · 결제칸(수단 안 누른 사람만) · 결제 뒤 · 오류 · 버린 건수 · 맨 위 요약표
{
  const row = (sid: string, event: string, props: Record<string, unknown> = {}, min = 100, extra: Partial<FunnelEventRow> = {}): FunnelEventRow =>
    ({ event, props: { slug: "saju-grade", utm: "G3", ...props }, session_id: sid, visitor_id: `v-${sid}`, created_at: at(min), path: "/products/saju-grade", ...extra });
  let m = 100;
  const go = (sid: string, list: [string, Record<string, unknown>?][]) => list.map(([e, p]) => row(sid, e, p ?? {}, m++));
  // 입력을 끝내고 무료 결과까지 온 손님의 앞부분
  const IN: [string, Record<string, unknown>?][] = [["funnel_land", { fb: 1 }], ["funnel_start", { at: "hero" }], ["funnel_step", { n: 2, name: "birth" }],
    ["funnel_step", { n: 3, name: "time" }], ["funnel_step", { n: 4, name: "name" }], ["grade_lead"], ["teaser_view"]];
  const ev: FunnelEventRow[] = [
    // 주소만 열림(첫 화면 전에 나감) · 첫 화면 2초 보고 나감(바로 나감) · 20초 보고 뒤로
    ...go("h1", [["funnel_hit", { fb: 1 }]]),
    ...go("L1", [["funnel_hit", { fb: 1 }], ["funnel_land", { fb: 1, ld: 1.5, tf: 0.4 }], ["funnel_land_leave", { how: "hide", sec: 2, pct: 30, pts: "hero", at: "hero" }]]),
    ...go("L2", [["funnel_hit", { fb: 1 }], ["funnel_land", { fb: 1, ld: 2.5, tf: 0.6 }], ["funnel_land_leave", { how: "back", sec: 20, pct: 100, pts: "hero,cta,live", at: "live", d: "hero:12,cta:5,live:3", tap: "hero:2" }]]),
    // 입력: 생일 칸에서 숨김(빈 칸 연·월·일) · 성별 칸에서 ✕
    ...go("I1", [["funnel_land", { fb: 1 }], ["funnel_land_leave", { how: "start", sec: 5, pts: "hero,cta", at: "cta" }], ["funnel_start", { at: "hero" }], ["funnel_step", { n: 1, name: "gender", t: 0 }],
      ["funnel_step", { n: 2, name: "birth", t: 8 }], ["funnel_input_leave", { how: "hide", n: 2, t: 30, st: 22, miss: "year,month,day" }]]),
    ...go("I2", [["funnel_land", { fb: 1 }], ["funnel_start", { at: "hero" }], ["funnel_step", { n: 1, name: "gender", t: 0 }], ["funnel_close", { n: 1, how: "x", t: 4, st: 4, miss: "gender" }]]),
    // 무료 결과까지 · 지점별 초 · 결제 단추 없이 떠남
    ...go("R1", [...IN, ["funnel_wait", { sec: 4, done: 1, t: 40 }], ["funnel_reach", { pts: "cut01", deep: "cut01" }], ["funnel_reach", { pts: "chart", deep: "chart" }],
      ["funnel_dwell", { how: "hide", sec: 60, d: "cut01:10,chart:2", tap: "cut01:1", lock: "chart:2" }], ["funnel_leave", { how: "hide", at: "chart", pts: "cut01,chart", sec: 70 }]]),
    // 결제칸: 뒤로(12초) · 수단 누르고 삼 · 2초 보고 숨김
    ...go("P1", [...IN, ["funnel_buy", { at: "score" }], ["funnel_pay", { s: "arrive", found: 1 }], ["funnel_paylook", { how: "back", sec: 12, pct: 40, pts: "price,hook,what", at: "what", d: "price:12,hook:6,what:4" }]]),
    ...go("P2", [...IN, ["funnel_buy", { at: "score" }], ["funnel_pay", { s: "arrive", found: 1 }], ["pay_view", { via: "pay-page", method: "kakaopay" }],
      ["funnel_paylook", { how: "pay", sec: 25, pts: "price,hook,what,method", at: "method" }], ["funnel_pay", { s: "order", method: "kakaopay" }], ["purchase", { value: 34900 }],
      ["funnel_after", { s: "wait", sec: 50, done: "ready" }], ["funnel_after", { s: "read", how: "hide", sec: 300, pts: "skim,ch1,ch2", at: "ch2", d: "ch1:100,ch2:40" }],
      ["wealth_upsell_view", { slug: "saju-grade-wealth", placement: "grade-wait" }], ["wealth_upsell_click", { slug: "saju-grade-wealth", placement: "grade-wait" }]]),
    ...go("P3", [...IN, ["funnel_buy", { at: "score" }], ["funnel_pay", { s: "arrive", found: 1 }], ["funnel_paylook", { how: "hide", sec: 2, pts: "price", at: "price" }]]),
    // 12/29 명과학 길 — 산 손님 P2 가 등급 결과지 끝 한 줄을 보고 누름 · 재물운 결과지 끝 카드는 보기만 · 랜딩 없는 M9 는 안 셈
    row("P2", "mg_upsell_view", { slug: "myeonggwa", placement: "grade-result-past" }, 300),
    row("P2", "mg_upsell_click", { slug: "myeonggwa", placement: "grade-result-past" }, 301),
    row("P2", "mg_upsell_view", { slug: "myeonggwa", placement: "wealth-result-end" }, 302),
    row("M9", "mg_upsell_view", { slug: "myeonggwa", placement: "wealth-result-end" }, 303),
    // 오류(사이트 전체): 두 손님 같은 곳 · 시험 방문 하나는 뺌 · 버린 건수(어제 것은 기간 밖)
    row("R1", "client_error", { slug: undefined, kind: "img", screen: "/products/saju-grade", code: "a1b2c3", src: "hero.webp", ln: 0 }, 400),
    row("P1", "client_error", { slug: undefined, kind: "img", screen: "/products/saju-grade", code: "a1b2c3", src: "hero.webp", ln: 0 }, 401),
    row("Q", "client_error", { slug: undefined, kind: "error", screen: "/checkout/success", code: "zz", qa: true }, 402),
    { event: "track_dropped", props: { ip: 0, sess: 5, bad: 1, win: 60, qa: false }, session_id: null, visitor_id: null, created_at: at(500) },
    { event: "track_dropped", props: { ip: 9, sess: 9, bad: 9, win: 60, qa: false }, session_id: null, visitor_id: null, created_at: at(-100) },
  ];
  const r = report(ev);
  const L = r.look;
  assert.equal(r.total, 8, "도착 숫자는 funnel_land 그대로(주소만 열린 h1 은 안 들어감)");
  assert.equal(L.hitOnly, 1); assert.equal(L.hitSeen, true);
  assert.equal(r.quick, 1, "첫 화면 2초 L1 만 바로 나감 — 20초 본 L2 는 진짜 손님으로 본다");
  assert.deepEqual([L.landing.came, L.landing.left, L.landing.medianSec], [3, 2, 11], "시작 누른 I1 은 나감에서 뺌");
  assert.deepEqual(L.landing.buckets.map(b => b.people), [1, 0, 1, 0]);
  assert.deepEqual(L.landing.reach.map(x => `${x.key}:${x.people}`), ["hero:2", "cta:1", "live:1"]);
  assert.deepEqual(L.landing.how.map(x => x.key).sort(), ["back", "hide"]);
  assert.deepEqual(L.landing.dwell.find(d => d.key === "hero"), { key: "hero", label: "첫 화면 위", people: 1, medianSec: 12, skim: 1 }, "L1 은 첫 화면 위를 3초도 안 봄");
  assert.deepEqual(L.landing.taps.map(x => `${x.key}:${x.people}`), ["hero:1"]);
  assert.equal(L.landing.loadMedianSec, 2, "화면 뜬 시간 1.5·2.5 의 가운데");
  const I = L.input;
  assert.deepEqual([I.came, I.left, I.leftMedianSec, I.doneMedianSec], [6, 2, 17, 40], JSON.stringify(I));
  assert.deepEqual(I.lastStep.map(x => x.key).sort(), ["birth", "start"]);
  assert.deepEqual(I.miss.map(x => x.key).sort(), ["day", "gender", "month", "year"]);
  assert.deepEqual(I.how.map(x => x.key).sort(), ["hide", "x"]);
  assert.deepEqual(I.wait, { people: 1, medianSec: 4, left: 0, fail: 0 });
  assert.equal(L.freeDwell.people, 1);
  assert.deepEqual(L.freeDwell.dwell.map(d => `${d.key}:${d.people}/${d.medianSec}/${d.skim}`), ["cut01:1/10/0", "chart:1/2/1"]);
  assert.deepEqual([L.freeDwell.taps.map(x => x.key), L.freeDwell.locks.map(x => x.key)], [["cut01"], ["chart"]]);
  assert.deepEqual([L.pay.came, L.pay.left, L.pay.medianSec], [3, 2, 7], "수단을 누른 P2 는 결제칸 나감에서 뺌");
  assert.deepEqual(L.pay.buckets.map(b => b.people), [1, 0, 1, 0], "3초 미만 1 · 3~10초 0 · 10~30초 1 · 30초 이상 0");
  assert.deepEqual(L.pay.reach.map(x => `${x.key}:${x.people}`), ["price:2", "hook:1", "what:1"]);
  assert.deepEqual(L.pay.lastSeen.map(x => x.key).sort(), ["price", "what"]);
  assert.ok(!L.pay.reach.some(x => x.key === "method"), "수단 누른 손님 기록은 안 섞임");
  assert.equal(L.after.came, 1);
  assert.deepEqual([L.after.wait.people, L.after.wait.medianSec, L.after.wait.rows.map(x => x.key).join()], [1, 50, "ready"]);
  assert.deepEqual([L.after.read.came, L.after.read.medianSec, L.after.read.lastSeen[0]?.label], [1, 300, "2장"]);
  assert.deepEqual(L.after.read.reach.map(x => x.key), ["skim", "ch1", "ch2"]);
  assert.deepEqual(L.after.upsell, { view: 1, click: 1 }, "재물운 상품 이름으로 남은 업셀도 등급 쪽에서 센다");
  assert.deepEqual(L.after.mg.map(m => `${m.key}:${m.view}/${m.click}`), ["grade-result-past:1/1", "wealth-result-end:1/0"], "명과학 길은 placement 별로 · 재물운 셈과 따로 · 랜딩 없는 세션은 안 셈");
  assert.equal(L.errors.total, 2, "시험 방문 오류는 뺌");
  assert.deepEqual([L.errors.rows[0].people, L.errors.rows[0].count], [2, 2]);
  assert.deepEqual(L.drops, { ip: 0, sess: 5, bad: 1, rows: 1 }, "기간 밖 버린 건수는 안 셈");
  const st = Object.fromEntries(r.stages.map(x => [x.key, `${x.came}/${x.left}/${x.medianSec ?? "-"}`]));
  assert.deepEqual(st, { open: "9/1/-", landing: "8/2/11", input: "6/2/17", free: "4/1/70", to_pay: "3/0/-", pay: "3/2/7", after: "1/0/50" }, JSON.stringify(st));
  assert.ok(r.stages.every(x => x.few), "20명 아래는 모두 「아직 적음」");
  assert.equal(r.stages.find(x => x.key === "after")?.lastSeen, "2장 (1명)");
  assert.ok(JSON.parse(JSON.stringify(r)).stages.length === 7, "?format=json 도 같은 요약표");
  // 귀신: 막힘(없는 날짜) · 결제 시트를 닫음 · 요약표엔 「결제 단추 → 결제 화면」 줄이 없다(시트가 바로 열림)
  const g = (sid: string, event: string, props: Record<string, unknown> = {}, min = 100): FunnelEventRow =>
    ({ event, props: { slug: "guisin-saju", ...props }, session_id: sid, visitor_id: `v-${sid}`, created_at: at(min), path: "/products/guisin-saju" });
  const gr = buildFunnelReport({ product: "guisin-saju", periodKey: "today", startedAt: STARTED, fbStartedAt: STARTED, now: NOW, events: [
    g("G1", "funnel_land", { fb: 1 }, 100), g("G1", "funnel_start", {}, 101), g("G1", "funnel_step", { n: 1, name: "form", t: 0 }, 102),
    g("G1", "funnel_block", { field: "birth", code: "invalid", t: 9 }, 103), g("G1", "funnel_input_leave", { how: "pagehide", n: 3, t: 15, st: 6, miss: "birth" }, 104),
    g("G2", "funnel_land", { fb: 1 }, 110), g("G2", "funnel_start", {}, 111), g("G2", "funnel_submit", {}, 112), g("G2", "teaser_view", {}, 113),
    g("G2", "pay_view", { via: "sheet" }, 114), g("G2", "funnel_paylook", { how: "close", sec: 9, pts: "what,price,method", at: "price" }, 115),
  ] });
  assert.deepEqual(gr.look.input.blocks.map(b => `${b.label}:${b.people}`), ["생년월일 · 없는 날짜:1"]);
  assert.deepEqual([gr.look.pay.left, gr.look.pay.how[0]?.key], [1, "close"]);
  assert.ok(!gr.stages.some(x => x.key === "to_pay"));
  assert.deepEqual(gr.look.after.mg, [], "명과학 길은 등급 쪽에서만");
  console.log(`✓ W61 B·C·D: 화면 뜨기 전 ${L.hitOnly} · 첫 화면 나감 ${L.landing.left}(가운데 ${L.landing.medianSec}초) · 입력 나감 ${I.left}(빈 칸·방법) · 지점별 초·훑음 · 결제칸 수단 안 누르고 나감 ${L.pay.left}(구간 3초·10초·30초) · 결제 뒤 기다림·읽기·업셀 · 오류 ${L.errors.total} · 버린 건수 · 요약표 ${r.stages.length}줄(JSON 같음)`);
}

// ⑦ 1,000줄 넘는 표: 쪽 나눠 끝까지(첫 쪽 전체 수 → 나머지 나란히), 전체 수 없을 때도
async function pageTest() {
  const all = Array.from({ length: 2_437 }, (_, i) => i);
  const calls: string[] = [];
  const page = async (a: number, b: number, withCount: boolean) => {
    calls.push(`${a}-${b}${withCount ? "#" : ""}`);
    return { rows: all.slice(a, b + 1), count: withCount ? all.length : null };
  };
  const got = await readAllPages(page);
  assert.equal(got.rows.length, 2_437);
  assert.deepEqual(got.rows, all);
  assert.equal(got.capped, false);
  assert.deepEqual(calls, ["0-999#", "1000-1999", "2000-2999"]);
  const noCount = await readAllPages(async (a, b) => ({ rows: all.slice(a, b + 1), count: null }));
  assert.equal(noCount.rows.length, 2_437);
  const exact = await readAllPages(async (a, b, w) => ({ rows: all.slice(0, 1000).slice(a, b + 1), count: w ? 1000 : null }));
  assert.equal(exact.rows.length, 1000, "딱 1,000줄도 빠짐없이");
  const capped = await readAllPages(page, { maxRows: 1500 });
  assert.equal(capped.capped, true);
  // 1,000줄 넘는 사건 묶음도 집계가 같다
  const big = demoFunnelData("saju-grade", NOW);
  assert.ok(big.events.length > 10_000);
  const r = buildFunnelReport({ product: "saju-grade", periodKey: "7d", events: big.events, purchases: big.purchases, startedAt: big.startedAt, fbStartedAt: big.fbStartedAt, now: NOW });
  const shuffled = buildFunnelReport({ product: "saju-grade", periodKey: "7d", events: [...big.events].reverse(), purchases: big.purchases, startedAt: big.startedAt, fbStartedAt: big.fbStartedAt, now: NOW });
  assert.deepEqual(shuffled.steps, r.steps, "읽는 순서가 달라도 같은 계단");
  assert.ok(r.look.pay.came > 0 && r.look.landing.came > 0 && r.look.after.read.came > 0 && r.look.hitOnly > 0 && r.stages.length === 7, "가짜 자료에도 W61 기록이 보인다");
  assert.deepEqual(r.look.after.mg.map(m => m.key), ["grade-result-past", "wealth-result-end"]);
  assert.ok(r.look.after.mg.every(m => m.view > 0) && r.look.after.mg.some(m => m.click > 0), "가짜 자료에도 명과학 길 숫자가 보인다");
  assert.deepEqual(shuffled.look.after.mg, r.look.after.mg, "명과학 길도 순서 무관");
  console.log(`✓ 1,000줄 넘는 표: 2,437줄을 3쪽(첫 쪽 전체 수 → 나머지 나란히)으로 빠짐없이 · 가짜 자료 ${big.events.length.toLocaleString()}줄도 순서 무관 같은 결과`);
}

// ⑧ 한국시간 기간
{
  assert.deepEqual(funnelPeriod("today", NOW), { from: TODAY, to: new Date(NOW).toISOString() });
  assert.deepEqual(funnelPeriod("yesterday", NOW), { from: "2026-12-22T15:00:00.000Z", to: TODAY });
  assert.equal(funnelPeriod("7d", NOW).from, "2026-12-17T15:00:00.000Z");
  console.log("✓ 기간은 한국 자정 기준(오늘·어제·3일·7일)");
}

// ⑨ W63 결제수단 위 「재물운 같이 보기」 체크 줄 — 봄 · 체크 · 체크 풀기 · 묶음 구매(구매 장부 + 주문 표시)
{
  const addon = (sid: string, steps: string[]) => {
    const base = visit({ sid, fb: 1, upto: ["land", "pay"] });
    steps.forEach((s, i) => base.push({ event: "funnel_pay", props: { slug: "saju-grade", s, ...(s === "order" ? { addon: 1, method: "kakaopay" } : {}) },
      session_id: sid, visitor_id: `v-${sid}`, created_at: at(80 + i), path: "/products/saju-grade/pay" }));
    return base;
  };
  const events = [...addon("a1", ["addon_view", "addon_on", "order"]), ...addon("a2", ["addon_view", "addon_on", "addon_off"]), ...addon("a3", ["addon_view", "addon_view"]),
    ...visit({ sid: "a4", fb: 1, upto: ["land", "pay"] })];
  const purchase = (sid: string, isAddon?: boolean) => ({ context: { session: sid, environment: "production" }, product_slug: "saju-grade", paid_at: at(90), ...(isAddon === undefined ? {} : { addon: isAddon }) });
  const r = report(events, { purchases: [purchase("a1", true), purchase("a4", false)] });
  assert.deepEqual(r.look.addon, { view: 3, on: 2, off: 1, paid: 1 }, "봄 3 · 체크 2 · 풀기 1 · 묶음 구매 1(등급만 산 a4 는 안 셈)");
  assert.deepEqual(report(events).look.addon.paid, 0, "구매 장부가 없으면 묶음 구매 0");
  console.log("✓ W63 재물운 같이 담기: 체크 줄 봄 3 · 체크 2 · 체크 풀기 1 · 묶음 구매 1(구매 장부 표시)");
}

// ⑩ 1/1 결제 화면 두 판(pv=lec|now) — 사람 = 방문자(다시 와도 한 번) · 두 판 다 본 사람은 처음 본 판 · 구매는 구매 장부 · 옛 기록(pv 없음)은 안 넣음 · 다른 숫자는 그대로
{
  // 한 세션: 도착 → 결제 화면(pv) → (결제수단 누름) → (주문) — 시간은 오늘 자정 + t분부터 1분씩
  const pvVisit = (o: { sid: string; vid: string; pv?: "lec" | "now"; fb?: 0 | 1; qa?: boolean; t: number; method?: boolean; order?: boolean; look?: boolean; day?: number }) => {
    const out: FunnelEventRow[] = [];
    let t = o.t;
    const push = (event: string, props: Record<string, unknown>) => {
      out.push({ event, props: { slug: "saju-grade", ...props, ...(o.qa ? { qa: true } : {}) }, session_id: o.sid, visitor_id: o.vid, created_at: at(t + (o.day ?? 0) * 1440), path: "/products/saju-grade/pay" });
      t += 1;
    };
    const tag = o.pv ? { pv: o.pv } : {};
    push("funnel_land", { fb: o.fb ?? 1 });
    push("funnel_pay", { s: "arrive", found: 1, ...tag });
    if (o.look) push("funnel_paylook", { how: "hide", sec: 12, ...tag });
    if (o.method) { push("funnel_pay", { s: "price_open", how: "tap", ...tag }); push("pay_view", { via: "pay-page", method: "kakaopay" }); }
    if (o.order) push("funnel_pay", { s: "order", method: "kakaopay", ...tag });
    return out;
  };
  const events = [
    ...pvVisit({ sid: "l1a", vid: "L1", pv: "lec", t: 100, method: true, order: true }),
    ...pvVisit({ sid: "l1b", vid: "L1", pv: "lec", t: 400 }), // 같은 사람이 다시 옴 → 한 명
    ...pvVisit({ sid: "l2", vid: "L2", pv: "lec", t: 110, look: true }),
    ...pvVisit({ sid: "n1", vid: "N1", pv: "now", t: 120, method: true, order: true }),
    ...pvVisit({ sid: "n2", vid: "N2", pv: "now", t: 130 }),
    ...pvVisit({ sid: "m1a", vid: "M1", pv: "now", t: 140 }), // 지금 판을 먼저 봄
    ...pvVisit({ sid: "m1b", vid: "M1", pv: "lec", t: 300, method: true, order: true }), // 저장소가 막혀 다음엔 강의 판 → 지금 판으로 셈
    ...pvVisit({ sid: "o1", vid: "O1", t: 150, method: true, order: true }), // 옛 기록(pv 없음) — 표에 안 들어간다
    ...pvVisit({ sid: "q1", vid: "Q1", pv: "lec", t: 160, qa: true, method: true, order: true }), // 시험 표시
    ...pvVisit({ sid: "f1", vid: "F1", pv: "now", t: 170, fb: 0 }), // 광고 클릭 표시 없음
    ...pvVisit({ sid: "y1", vid: "Y1", pv: "lec", t: 200, day: -1, method: true, order: true }), // 어제 온 손님
  ];
  const paid = (sid: string, amount: number, extra: Record<string, unknown> = {}) => ({ context: { session: sid, environment: "production", ...extra }, product_slug: "saju-grade", paid_at: at(500), amount });
  const purchases: FunnelPurchaseRow[] = [paid("l1a", 34900), paid("n1", 19900), paid("m1b", 34900), paid("o1", 34900), paid("q1", 34900, { qa: true }), paid("y1", 34900)];
  const r = report(events, { purchases });
  const row = (rr: ReturnType<typeof report>, k: string) => rr.payViews.rows.find(x => x.key === k)!;
  assert.deepEqual(r.payViews.rows.map(x => x.key), ["lec", "now"]);
  assert.deepEqual(row(r, "lec"), { key: "lec", label: "강의 판(새)", arrive: 2, method: 1, order: 1, purchase: 1, revenue: 34900, perVisitor: 17450, mixed: 0 }, "L1(두 번 옴 → 한 명) · L2");
  assert.deepEqual(row(r, "now"), { key: "now", label: "지금 판", arrive: 3, method: 2, order: 2, purchase: 2, revenue: 54800, perVisitor: 18267, mixed: 1 }, "N1 · N2 · M1(처음 본 지금 판으로, 산 것도 여기)");
  assert.equal(r.payViews.mixed, 1, "두 판 다 본 사람 따로");
  // 광고 손님만 보기 · 전체 방문
  const all = report(events, { purchases, who: "all" });
  assert.equal(row(all, "now").arrive, 4, "전체 방문이면 광고 표시 없는 F1 도 든다");
  assert.equal(row(all, "lec").arrive, 2, "시험 표시(qa)는 전체로 봐도 빠진다");
  // 기간 — 어제 온 Y1 은 어제로만
  const yday = report(events, { purchases, periodKey: "yesterday" });
  assert.deepEqual(row(yday, "lec"), { key: "lec", label: "강의 판(새)", arrive: 1, method: 1, order: 1, purchase: 1, revenue: 34900, perVisitor: 34900, mixed: 0 });
  assert.deepEqual(row(yday, "now"), { key: "now", label: "지금 판", arrive: 0, method: 0, order: 0, purchase: 0, revenue: 0, perVisitor: null, mixed: 0 });
  // 광고 꼬리표 거르기도 그대로 — 꼬리표 없는 손님뿐이라 다른 꼬리표면 빈 표
  assert.deepEqual(report(events, { purchases, ad: "G3" }).payViews, { rows: [], mixed: 0 });
  // 판 표시가 하나도 없으면(꺼짐·옛 기록) 표 없음 · 귀신 화면엔 없음
  const strip = (ev: FunnelEventRow[]) => ev.map(e => { const { pv: _pv, ...rest } = (e.props ?? {}) as Record<string, unknown>; return { ...e, props: rest }; });
  const off = report(strip(events), { purchases });
  assert.deepEqual(off.payViews, { rows: [], mixed: 0 });
  assert.deepEqual(report(events, { purchases, product: "guisin-saju" }).payViews, { rows: [], mixed: 0 });
  // 다른 숫자는 하나도 안 바뀐다 — pv 를 지운 기록과 payViews 말고 전부 같다
  const { payViews: _a, ...withPv } = r; const { payViews: _b, ...withoutPv } = off;
  assert.deepEqual(withPv, withoutPv, "pv 가 있어도 계단·결제 단계·광고·두 길·더 보기 숫자 그대로");
  for (const who of ["ad", "all"] as const) {
    const { payViews: _c, ...x } = report(events, { purchases, who }); const { payViews: _d, ...y } = report(strip(events), { purchases, who });
    assert.deepEqual(x, y);
  }
  // API 답에는 사람 수와 합계만(방문자·세션 번호는 안 실린다)
  const json = JSON.stringify(r.payViews);
  for (const id of ["L1", "L2", "N1", "N2", "M1", "l1a", "m1b"]) assert.ok(!json.includes(`"${id}"`), `방문자 번호 ${id} 가 답에 실렸다`);
  console.log("✓ 결제 화면 두 판: 강의 판 2명(다시 온 사람 한 번) · 지금 판 3명(두 판 다 본 1명은 처음 본 판) · 구매 장부 매출·방문자당 · 광고 손님·기간·시험 표시 거르기 · 옛 기록 안 넣음 · 다른 숫자 그대로");
}

pageTest().then(() => console.log("PASS test-funnel-aggregate"), e => { console.error(e); process.exit(1); });
