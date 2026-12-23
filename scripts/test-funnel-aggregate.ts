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
  console.log(`✓ 1,000줄 넘는 표: 2,437줄을 3쪽(첫 쪽 전체 수 → 나머지 나란히)으로 빠짐없이 · 가짜 자료 ${big.events.length.toLocaleString()}줄도 순서 무관 같은 결과`);
}

// ⑧ 한국시간 기간
{
  assert.deepEqual(funnelPeriod("today", NOW), { from: TODAY, to: new Date(NOW).toISOString() });
  assert.deepEqual(funnelPeriod("yesterday", NOW), { from: "2026-12-22T15:00:00.000Z", to: TODAY });
  assert.equal(funnelPeriod("7d", NOW).from, "2026-12-17T15:00:00.000Z");
  console.log("✓ 기간은 한국 자정 기준(오늘·어제·3일·7일)");
}

pageTest().then(() => console.log("PASS test-funnel-aggregate"), e => { console.error(e); process.exit(1); });
