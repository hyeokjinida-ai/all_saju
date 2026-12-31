// 12/31 ① 무료 결과 다시 보기 — 저장 이름이 「결제 단추를 누른 손님」 표시와 갈리고, 할인 받는 사람이 지금과 똑같은지 못 박는다.
// 실행: node node_modules/tsx/dist/cli.mjs scripts/test-grade-free-keep.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

class Mem {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  keys() { return [...this.m.keys()]; }
}
const local = new Mem();
const session = new Mem();
const g = globalThis as Record<string, unknown>;
g.window = { location: { search: "?v=webtoon" }, dispatchEvent: () => true };
g.localStorage = local;
g.sessionStorage = session;
const setSearch = (q: string) => { (g.window as { location: { search: string } }).location.search = q; };

const K = await import("../src/lib/saju-grade/free-keep");
const RV = await import("../src/lib/saju-grade/revisit-offer");
const { writeStoredCoupon, readStoredCoupon } = await import("../src/lib/saju-grade/coupon-client");
const { GRADE_COUPON_KINDS, gradeCouponPrice } = await import("../src/config/saju-grade-checkout");

const MIN = 60 * 1000;
const H = 60 * MIN;
const form = { name: "시험", birthDate: "1974-05-17", birthTime: "09:30", timeUnknown: false, gender: "female" as const, calendar: "solar" as const };
const grade = { tier: 3, daeunYears: [] };

// ── 1. 저장 이름이 결제 단추 표시와 다르다 ─────────────────────────────
const PAY_MARKS = ["saju-grade-latest"];
const PAY_PREFIX = "saju-grade-result:";
const OTHER = ["saju-grade-rv", "saju-grade-rv-g", "saju-grade-coupon-v1", "saju-grade-coupon-exit", "saju-grade-coupon-revisit",
  "saju-grade-coupon-family", "saju-grade-exit-left", "saju-grade-coupon-sheet-seen", "myeongunrok:order-wizard-draft"];
for (const key of [K.FREE_KEEP_KEY, K.FREE_DRAFT_KEY]) {
  assert.ok(!PAY_MARKS.includes(key) && !key.startsWith(PAY_PREFIX) && !OTHER.includes(key), `저장 이름 겹침: ${key}`);
}

// 무료 결과를 두고 입력을 적어도 결제 단추 표시·쿠폰·다시 옴 기록은 하나도 안 생긴다
local.clear(); session.clear();
K.saveFreeDraft(form);
K.saveFreeKeep({ form, grade, pillars: [], chartRows: [] });
K.markFreeKeepY(1234);
assert.deepEqual(local.keys(), [K.FREE_KEEP_KEY], "localStorage 에는 무료 결과 한 칸만");
assert.deepEqual(session.keys(), [], "결과가 뜨면 적던 입력은 지운다");
assert.equal(local.getItem("saju-grade-latest"), null);
assert.ok(!local.keys().some(k => k.startsWith(PAY_PREFIX)));

// 코드에서도: 새 저장은 결제 단추 표시를 읽지도 쓰지도 않고, 결제 길을 고르는 곳은 새 저장을 모른다
const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
for (const p of ["lib/saju-grade/free-keep.ts", "components/products/SajuGradeFunnel.tsx"]) {
  const code = src(p).split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  assert.ok(!code.includes("saju-grade-latest") && !code.includes(PAY_PREFIX), `${p} 가 결제 단추 표시를 건드림`);
}
for (const p of ["components/products/SajuGradeLandingLayer.tsx", "components/products/SajuGradePay.tsx", "app/products/saju-grade/result/page.tsx",
  "components/products/SajuGradeHiddenCoupons.tsx", "lib/saju-grade/revisit-offer.ts", "lib/saju-grade/coupon-client.ts", "app/api/saju-grade/order/route.ts"]) {
  assert.ok(!src(p).includes("free-keep"), `${p} 가 새 저장을 읽음 — 할인·결제 길이 바뀔 수 있다`);
}
// 결제 단추 표시는 여전히 결제 단추(openUnlock)에서만 쓴다
const unlock = src("components/products/SajuGradeUnlockEntry.tsx");
assert.equal((unlock.match(/localStorage\.setItem\(/g) ?? []).length, 2);
assert.ok(unlock.indexOf("localStorage.setItem(`saju-grade-result:") > unlock.indexOf("async function openUnlock"));

// ── 2. 다시 온 손님 선물(24,900원) — 누가 언제 받는지 지금과 똑같다 ─────────
// 지금: 결과를 본 뒤 다시 열면 랜딩(입구 선물, 결과 표시 안 함). 고친 뒤: 6시간 안이면 남은 결과(결과 선물, 결과 표시 함).
// 두 길에서 다시 옴 기록과 선물 판정이 똑같아야 한다.
type Step = { at: number };
function run(visits: Step[], mode: "now" | "fixed", exit = false) {
  local.clear(); session.clear();
  if (exit) {
    writeStoredCoupon("exit", { kind: "exit", code: GRADE_COUPON_KINDS.exit.code, token: "t", amount: gradeCouponPrice("exit"), discount: GRADE_COUPON_KINDS.exit.discount, listPrice: 34900, expiresAt: new Date(Date.now() + 3 * H).toISOString(), claimedAt: 0 });
    assert.ok(readStoredCoupon("exit"), "나가기 쿠폰을 쥔 기기(선물 제외) 경우도 본다");
  }
  const t0 = visits[0].at;
  // 첫 방문: 무료 결과를 처음 봄(두 길 같음)
  RV.markGradeResultSeen(t0);
  const out = [JSON.stringify(RV.enterRevisit(t0))];
  K.saveFreeKeep({ form, grade, pillars: [], chartRows: [] }, t0);
  for (const v of visits.slice(1)) {
    const restored = mode === "fixed" && !!K.readFreeKeep(v.at);
    if (restored) RV.markGradeResultSeen(v.at); // 결과 선물은 markResult — 이미 본 시각이 있으면 그대로
    out.push(JSON.stringify(RV.enterRevisit(v.at)));
    out.push(JSON.stringify(RV.readRevisitState()));
  }
  return out;
}
const T = Date.now();
const plans: number[][] = [
  [0, 5 * MIN], [0, 29 * MIN], [0, 31 * MIN], [0, 2 * H], [0, 3 * H + MIN], [0, 5 * H + 59 * MIN], [0, 6 * H + MIN], [0, 26 * H],
  [0, 40 * MIN, 50 * MIN, 2 * H], [0, 31 * MIN, 3 * H + 40 * MIN, 4 * H + 20 * MIN], [0, 10 * MIN, 20 * MIN, 30 * MIN, 45 * MIN],
];
for (const plan of plans) for (const exit of [false, true]) {
  const visits = plan.map(d => ({ at: T + d }));
  assert.deepEqual(run(visits, "fixed", exit), run(visits, "now", exit), `다시 온 손님 판정이 달라짐: ${plan.map(d => Math.round(d / MIN))}분 exit=${exit}`);
}

// 판정이 실제로 갈리는 경우가 들어 있다(31분 뒤 = 선물, 5분 뒤 = 없음, 나가기 쿠폰 = 없음)
assert.match(run([{ at: T }, { at: T + 31 * MIN }], "fixed").at(-2)!, /"kind":"active"/);
assert.match(run([{ at: T }, { at: T + 5 * MIN }], "fixed").at(-2)!, /"kind":"none"/);
assert.match(run([{ at: T }, { at: T + 31 * MIN }], "fixed", true).at(-2)!, /"kind":"none"/);

// ── 3. 짧게만 둔다 · 가족 풀이와 안 섞인다 ─────────────────────────────
local.clear(); session.clear();
K.saveFreeKeep({ form, grade, pillars: [], chartRows: [] }, T);
assert.ok(K.readFreeKeep(T + 6 * H - MIN), "6시간 안은 다시 보인다");
assert.equal(K.readFreeKeep(T + 6 * H + MIN), null, "6시간 넘으면 안 보인다");
assert.equal(local.getItem(K.FREE_KEEP_KEY), null, "지난 것은 지운다");
assert.ok(K.FREE_KEEP_MS < 24 * H);
K.saveFreeDraft(form, T);
assert.ok(K.readFreeDraft(T + 29 * MIN));
assert.equal(K.readFreeDraft(T + 31 * MIN), null);
// 가족 카드(for=family)는 두지도 꺼내지도 않는다
local.clear(); session.clear();
K.saveFreeKeep({ form, grade, pillars: [], chartRows: [] }, T);
setSearch("?v=webtoon&for=family");
assert.equal(K.readFreeKeep(T + MIN), null, "가족 방문엔 본인 결과를 안 꺼낸다");
assert.equal(K.pickFreeRestore(T + MIN), null);
local.clear();
K.saveFreeKeep({ form, grade, pillars: [], chartRows: [] }, T);
K.saveFreeDraft(form, T);
assert.deepEqual(local.keys(), [], "가족 풀이는 저장하지 않는다");
assert.deepEqual(session.keys(), []);
setSearch("?v=webtoon");

// ── 4. 무엇을 다시 그릴지 ─────────────────────────────────────────
local.clear(); session.clear();
assert.equal(K.pickFreeRestore(T), null, "처음 온 손님은 랜딩 그대로");
K.saveFreeKeep({ form, grade, pillars: [], chartRows: [] }, T);
assert.equal(K.pickFreeRestore(T + MIN)?.kind, "result");
K.saveFreeDraft({ ...form, name: "", birthDate: "" }, T + 2 * MIN); // 다른 생일로 새로 적는 중
assert.equal(K.pickFreeRestore(T + 3 * MIN)?.kind, "draft", "더 나중에 적던 입력이 먼저");
K.clearFreeDraft();
assert.equal(K.pickFreeRestore(T + 3 * MIN)?.kind, "result");
// 보던 자리를 적어도 남겨 둔 시각은 그대로(6시간이 안 늘어난다)
K.markFreeKeepY(777);
const kept = K.readFreeKeep(T + 4 * MIN)!;
assert.equal(kept.y, 777);
assert.equal(kept.at, T);
// 손상·바꿔 친 값은 버린다
local.setItem(K.FREE_KEEP_KEY, JSON.stringify({ v: 1, at: T, form: { ...form, birthDate: "1974/05/17" }, grade }));
assert.equal(K.readFreeKeep(T + MIN), null);
local.setItem(K.FREE_KEEP_KEY, "{");
assert.equal(K.readFreeKeep(T + MIN), null);
// 입력 이어 열기 — 채운 데까지 건너뛴다
assert.equal(K.draftStartStep({ ...form, gender: "" }), 1);
assert.equal(K.draftStartStep({ ...form, birthDate: "" }), 2);
assert.equal(K.draftStartStep({ ...form, birthTime: "" }), 3);
assert.equal(K.draftStartStep({ ...form, birthTime: "", timeUnknown: true }), 4);
assert.equal(K.draftStartStep(form), 4);

// ── 5. 다시 그린 결과는 기록·픽셀을 다시 안 보낸다(표시) ─────────────────
K.setKeptView(true);
assert.equal(K.isKeptView(), true);
K.setKeptView(false);
const teaser = src("components/products/SajuGradeTeaser.tsx");
assert.match(teaser, /if \(kept \|\| loading \|\| !grade/, "grade_result_view(메타 ViewContent)는 다시 그린 결과에서 안 나간다");
assert.match(teaser, /useFunnelDepth\(articleRef, \{ slug: "saju-grade", on: !kept/);
const wizard = src("components/saju/SajuWizard.tsx");
assert.match(wizard, /quietStep\.current\) \{ quietStep\.current = false; return; \}/, "wizard_step 을 다시 안 센다");
assert.match(wizard, /const quietStep = useRef\(!!kept\);/, "적던 입력을 다시 열 때도 wizard_step 을 다시 안 센다");
// 다시 그린 결과는 사주 조회(loadTeaser → /api/saju/chart · teaser_view · grade_lead)를 부르지 않는다: 상태를 남은 값으로 시작한다
assert.match(wizard, /useState\(\(\) => \(keptResult \? total - 1 : 0\)\)/);

console.log("test-grade-free-keep: ok");
