// 12/31 가족(자식) 쿠폰 · 가족 풀이 — 화면 쿠폰 고르기 · 결제 화면 판단(말투·세트 창) · 주문 표시(서버) · 유료 풀이 말투 · 산 뒤 매출 기록.
// 가족 쿠폰이 남은 나가기 쿠폰에 지지 않는지, 가족 쿠폰이 없는 손님(나가기·다시 옴·랜딩)은 예전과 똑같은지,
// 가족 카드로 안 들어온 본인 풀이가 가족으로 잡히지 않는지, 가족 쿠폰이 만료된 가족 풀이가 본인으로 잡히지 않는지 못 박는다.
// 실행: node --experimental-test-module-mocks --import tsx scripts/test-grade-family-order.mts
import assert from "node:assert/strict";
import { mock } from "node:test";
import path from "node:path";
import { pathToFileURL } from "node:url";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://YOUR_PROJECT.supabase.co";
process.env.SUPABASE_SECRET_KEY = "placeholder";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "placeholder";
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
process.env.NEXT_PUBLIC_SAJU_GRADE_15JANG = "1";
delete process.env.AFTER_BUY_PREVIEW_OFF;
delete process.env.AFTER_BUY_PREVIEW;
globalThis.fetch = (async (input: unknown) => { throw new Error(`시험 중 네트워크 호출 차단: ${String(input)}`); }) as typeof fetch;

let pass = 0;
const ok = (cond: unknown, label: string, extra?: unknown) => {
  assert.ok(cond, `${label}${extra === undefined ? "" : ` — ${JSON.stringify(extra)}`}`);
  pass += 1;
  console.log(`  ✓ ${label}`);
};

// ───────────────────────── 1) 화면 쿠폰 고르기(readGradeCoupon) ─────────────────────────
type Kind = "landing" | "exit" | "revisit" | "family";
const store = new Map<string, string>();
const fakeStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
};
const g = globalThis as unknown as { window?: unknown; localStorage?: unknown };
g.window = { dispatchEvent: () => true };
g.localStorage = fakeStorage;

const { readGradeCoupon, readStoredCoupon } = await import("../src/lib/saju-grade/coupon-client.ts");
const { GRADE_COUPON_KINDS, GRADE_COUPON_KIND_LIST, SAJU_GRADE_PRICE, gradeCouponPrice } = await import("../src/config/saju-grade-checkout.ts");
const KEY: Record<Kind, string> = { landing: "saju-grade-coupon-v1", exit: "saju-grade-coupon-exit", revisit: "saju-grade-coupon-revisit", family: "saju-grade-coupon-family" };
const T0 = Date.now();
function put(kind: Kind, o: { claimedAt?: number; applied?: boolean; expiresAt?: number } = {}) {
  const def = GRADE_COUPON_KINDS[kind];
  store.set(KEY[kind], JSON.stringify({
    kind, code: def.code, token: `token-${kind}`, amount: gradeCouponPrice(kind), discount: def.discount, listPrice: SAJU_GRADE_PRICE,
    expiresAt: new Date(o.expiresAt ?? T0 + 3_600_000).toISOString(), claimedAt: o.claimedAt ?? T0,
    ...(kind === "exit" ? { applied: o.applied ?? true } : {}),
  }));
}
/** main 8f22aa1 의 고르기 그대로(가족 쿠폰 없는 손님 비교용). */
function mainPick() {
  let best: ReturnType<typeof readStoredCoupon> = null;
  for (const kind of GRADE_COUPON_KIND_LIST) {
    const c = readStoredCoupon(kind);
    if (!c || (kind === "exit" && !c.applied)) continue;
    if (!best || c.discount > best.discount) best = c;
  }
  return best;
}
const pick = () => readGradeCoupon()?.kind ?? null;

console.log("1) 화면 쿠폰 고르기");
store.clear(); put("family", { claimedAt: T0 - 60_000 }); put("exit", { claimedAt: T0, applied: true });
ok(pick() === "family", "가족 쿠폰을 먼저 받고 나가기 쿠폰을 나중에 써도(같은 15,000) 가족", pick());
store.clear(); put("exit", { claimedAt: T0 - 60_000, applied: true }); put("family", { claimedAt: T0 });
ok(pick() === "family", "나가기 쿠폰을 쓰고 산 뒤 자식 카드를 누름 → 가족", pick());
store.clear(); put("exit", { claimedAt: T0, applied: true }); put("family", { claimedAt: T0 });
ok(pick() === "family", "받은 시각이 같아도 가족(시각·폰 시계에 안 기댐)", pick());
store.clear(); put("family"); put("revisit"); put("landing");
ok(pick() === "family", "가족 + 다시 옴 + 랜딩 → 가족", pick());
store.clear(); put("family"); put("exit", { applied: false });
ok(pick() === "family", "가족 + 안 쓴 나가기 → 가족", pick());
store.clear(); put("family", { expiresAt: T0 - 1_000 }); put("exit", { applied: true });
ok(pick() === "exit" && !store.has(KEY.family), "만료된 가족 쿠폰은 안 고르고 지운다 → 나가기", { pick: pick(), familyLeft: store.has(KEY.family) });
store.clear(); put("family", { expiresAt: T0 - 1_000 });
ok(pick() === null, "만료된 가족 쿠폰만 → 쿠폰 없음(제값)", pick());

// 가족 쿠폰이 없는 손님 — 랜딩 × 나가기(없음·안 씀·씀) × 다시 옴, 받은 시각도 바꿔 가며 main 과 같은지.
let same = 0;
const combos: string[] = [];
for (const landing of [false, true]) for (const exit of ["none", "open", "applied"] as const) for (const revisit of [false, true]) for (const order of [0, 1]) {
  store.clear();
  if (landing) put("landing", { claimedAt: T0 - (order ? 0 : 30_000) });
  if (exit !== "none") put("exit", { applied: exit === "applied", claimedAt: T0 - (order ? 30_000 : 0) });
  if (revisit) put("revisit", { claimedAt: T0 - 10_000 });
  const mine = readGradeCoupon(), theirs = mainPick();
  assert.equal(mine?.kind ?? null, theirs?.kind ?? null, `가족 쿠폰 없는 손님 고르기 main 과 같음: landing=${landing} exit=${exit} revisit=${revisit}`);
  assert.equal(mine?.amount ?? SAJU_GRADE_PRICE, theirs?.amount ?? SAJU_GRADE_PRICE);
  same += 1; combos.push(`${landing ? "L" : "-"}${exit[0]}${revisit ? "R" : "-"}→${mine?.kind ?? "없음"}`);
}
ok(same === 24, `가족 쿠폰 없는 손님 24가지(랜딩·나가기·다시 옴·받은 차례) 고르기·값이 main 8f22aa1 과 같다`, [...new Set(combos)].join(" "));
store.clear();
delete g.window; delete g.localStorage;

// ───────────────────────── 2) 결제 화면 판단(familyPayOf) — 말투·세트 창·주문 표시 ─────────────────────────
console.log("2) 결제 화면 판단");
const { familyPayOf } = await import("../src/lib/saju-grade/family-visit.ts");
const fv = await import("../src/lib/saju-grade/family-voice.ts");
const kidSaved = { relation: "son" };
let f = familyPayOf({ direct: false, savedFamily: kidSaved, couponKind: "family", ownWealth: true });
ok(f.reading && f.ownSet, "자식 카드로 들어옴 + 가족 쿠폰 + 재물운 아직 → 가족 글 · 세트 창 묻는다", f);
f = familyPayOf({ direct: false, savedFamily: kidSaved, couponKind: "family", ownWealth: false });
ok(f.reading && !f.ownSet, "재물운을 이미 가진 손님 → 가족 글 · 세트 창 없음", f);
f = familyPayOf({ direct: false, savedFamily: kidSaved, couponKind: null, ownWealth: false });
ok(f.reading && !f.ownSet, "가족 쿠폰 만료(쿠폰 없음) 가족 풀이 → 가족 글 그대로 · 세트 없음", f);
f = familyPayOf({ direct: false, savedFamily: kidSaved, couponKind: "exit", ownWealth: false });
ok(f.reading && !f.ownSet, "가족 쿠폰 만료 + 나가기 쿠폰 가족 풀이 → 가족 글 · 세트 없음", f);
f = familyPayOf({ direct: false, savedFamily: undefined, couponKind: "family", ownWealth: true });
ok(!f.reading && !f.ownSet, "가족 카드로 안 들어온 본인 풀이 + 가족 쿠폰 → 본인 글 · 세트 없음(가족으로 안 잡힘)", f);
f = familyPayOf({ direct: true, savedFamily: kidSaved, couponKind: "family", ownWealth: true });
ok(!f.reading && !f.ownSet, "바로결제(direct) → 본인 글 · 세트 없음", f);
for (const kind of ["exit", "revisit", "landing", null] as const) {
  f = familyPayOf({ direct: false, savedFamily: undefined, couponKind: kind, ownWealth: false });
  assert.ok(!f.reading && !f.ownSet, `본인 풀이 ${kind}`);
}
ok(true, "나가기·다시 옴·랜딩·쿠폰 없음 본인 풀이 → 본인 글 · 세트 없음(예전 그대로)");
const kidVoice = fv.familyVoice({ relation: "son", birthDate: "1993-04-17" });
ok(JSON.stringify(fv.gradePayVoice(kidVoice)) !== JSON.stringify(fv.gradePayVoice(null)) && kidVoice.self === "이 아이",
  "가족 풀이 결제 화면 글은 부모가 읽는 말(「이 아이」), 본인 글과 다르다", { self: kidVoice.self, ne: kidVoice.ne });

// ───────────────────────── 3) 주문 표시(서버 /api/saju-grade/order) ─────────────────────────
console.log("3) 주문 표시(서버)");
type Row = Record<string, unknown>;
const inserted: { table: string; row: Row }[] = [];
const captured: unknown[] = [];
const { GRADE_PAID_SLUG } = await import("../src/lib/saju-grade/shared-flow.ts");
const BUYER_RESULT = "00000000-0000-4000-8000-0000000000aa";
const BUYER_ORDER = "buyer-order-uuid";
function fakeService() {
  return {
    from(table: string) {
      let op: "select" | "insert" = "select";
      const eqs: Record<string, unknown> = {};
      const q: Record<string, unknown> = {
        select: () => q, eq: (k: string, v: unknown) => { eqs[k] = v; return q; }, gte: () => q, order: () => q, limit: () => q, is: () => q,
        delete: () => q, update: () => q,
        insert: (row: Row) => { op = "insert"; inserted.push({ table, row }); return q; },
        maybeSingle: async () => {
          if (table === "products") return { data: { id: "prod-grade", slug: GRADE_PAID_SLUG }, error: null };
          // 세트(own) — 가족 쿠폰 토큰에 적힌 산 손님 등급 결과지 → 그 주문(생일 있음)
          if (table === "saju_results" && eqs.id === BUYER_RESULT) return { data: { order_id: BUYER_ORDER, product_slug: GRADE_PAID_SLUG }, error: null };
          if (table === "saju_inputs" && eqs.order_id === BUYER_ORDER) return { data: { birth_date: "1968-08-21" }, error: null };
          return { data: null, error: null };
        },
        single: async () => ({ data: op === "insert" ? { id: `row-${inserted.length}` } : null, error: null }),
        then: (done: (v: unknown) => unknown) => done({ data: null, error: null }),
      };
      return q;
    },
  };
}
const root = process.cwd();
mock.module(pathToFileURL(path.join(root, "src/lib/supabase/server.ts")).href, {
  exports: {
    createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
    createServiceClient: () => fakeService(),
  },
});
mock.module(pathToFileURL(path.join(root, "src/lib/purchase-tracking.ts")).href, {
  exports: { capturePurchaseContext: async (...args: unknown[]) => { captured.push(args[5]); } },
});

const { NextRequest } = await import("next/server");
const { POST } = await import("../src/app/api/saju-grade/order/route.ts");
const { issueGradeCoupon } = await import("../src/lib/saju-grade/coupon.ts");
const { GRADE_FAMILY_TAG, GRADE_WEALTH_ADDON_TAG, isFamilyReading, ownWealthOrder, hasGradeWealthAddon } = await import("../src/lib/saju/grade-wealth-addon.ts");

const input = { name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false, gender: "male", calendar: "solar" };
let n = 0;
async function order(extra: Record<string, unknown>) {
  const before = inserted.length, capBefore = captured.length;
  const res = await POST(new NextRequest("http://localhost:3000/api/saju-grade/order", {
    method: "POST", headers: { "Content-Type": "application/json", origin: "http://localhost:3000", host: "localhost:3000" },
    body: JSON.stringify({ input, email: `qa${++n}@example.com`, ...extra }),
  }));
  const data = await res.json() as { amount?: number; code?: string; addon?: unknown };
  const mine = inserted.slice(before);
  const orderRow = mine.find(i => i.table === "orders")?.row;
  const inputRow = mine.find(i => i.table === "saju_inputs")?.row;
  return {
    status: res.status, amount: data.amount, code: data.code, dbAmount: orderRow?.amount, made: !!orderRow,
    concerns: (inputRow?.concerns ?? null) as string[] | null, xsell: captured.length > capBefore ? captured.at(-1) : "없음",
  };
}
const fam = issueGradeCoupon("family", Date.now(), BUYER_RESULT);
const exit = issueGradeCoupon("exit"), revisit = issueGradeCoupon("revisit"), landing = issueGradeCoupon();
const SON = fv.familyRelationTag("son"), DAUGHTER = fv.familyRelationTag("daughter");

let r = await order({ couponToken: fam.token, family: true, relation: "son", xsellAt: "grade-result-end" });
ok(r.status === 200 && r.amount === 19900 && r.dbAmount === 19900, "자식 카드 → 가족 풀이 결제: 19,900", r);
ok(JSON.stringify(r.concerns) === JSON.stringify([GRADE_FAMILY_TAG, SON]), "주문에 가족 풀이 표시 + 관계(아들)", r.concerns);
ok(JSON.stringify(r.xsell) === JSON.stringify({ xsell: "family", xsellAt: "grade-result-end" }), "구매 장부에 산 뒤 카드 매출(xsell family · 받은 자리)", r.xsell);
const famConcerns = r.concerns;

r = await order({ couponToken: fam.token, family: true, relation: "son", addon: "own", displayedAmount: 29900, xsellAt: "grade-result-more" });
ok(r.status === 200 && r.amount === 29900 && r.dbAmount === 29900, "세트(가족 19,900 + 내 재물운 10,000) 29,900 받음", r);
ok(ownWealthOrder(r.concerns) === BUYER_ORDER && hasGradeWealthAddon(r.concerns) && isFamilyReading(r.concerns) && r.concerns!.includes(SON),
  "세트 주문: 재물운은 산 손님 본인 주문으로 · 가족 표시·관계 그대로", r.concerns);
ok(JSON.stringify(r.xsell) === JSON.stringify({ xsell: "family", xsellAt: "grade-result-more" }), "세트도 산 뒤 카드 매출로 기록", r.xsell);

r = await order({ couponToken: fam.token, relation: "son", xsellAt: "grade-result-end" });
ok(r.status === 200 && r.amount === 19900 && JSON.stringify(r.concerns) === "[]",
  "가족 카드로 안 들어온 본인 풀이 + 가족 쿠폰: 값은 19,900, 가족·관계 표시 안 붙음(관계를 보내도)", r);
ok(JSON.stringify(r.xsell) === JSON.stringify({ xsell: "family", xsellAt: "grade-result-end" }), "  └ 할인은 자식 카드 쿠폰이라 매출 기록은 산 뒤 카드 칸(예전과 같음)", r.xsell);
r = await order({ couponToken: fam.token, addon: "own", displayedAmount: 29900 });
ok(r.status === 409 && r.code === "ADDON_OFF" && !r.made, "본인 풀이 + 가족 쿠폰으로 세트를 보내면 거절(주문 안 생김)", r);

r = await order({ family: true, relation: "daughter" });
ok(r.status === 200 && r.amount === 34900 && JSON.stringify(r.concerns) === JSON.stringify([GRADE_FAMILY_TAG, DAUGHTER]) && r.xsell === undefined,
  "가족 쿠폰 만료된 가족 풀이: 34,900 · 가족 표시·관계(딸)는 붙고 산 뒤 매출 표시는 없음", r);
r = await order({ couponToken: exit.token, family: true, relation: "son" });
ok(r.status === 200 && r.amount === 19900 && isFamilyReading(r.concerns) && r.xsell === undefined, "가족 쿠폰 만료 + 나가기 쿠폰 가족 풀이: 19,900 · 가족 표시", r);
r = await order({ couponToken: exit.token, family: true, addon: "own", displayedAmount: 29900 });
ok(r.status === 409 && !r.made, "가족 쿠폰 없이 세트를 보내면 거절", r);

for (const [label, token, want] of [["쿠폰 없음", undefined, 34900], ["나가기 15,000", exit.token, 19900], ["다시 옴 10,000", revisit.token, 24900],
  ["랜딩 10,000", landing.token, 24900], ["나가기+다시 옴(배열)", [revisit.token, exit.token], 19900]] as const) {
  r = await order(token === undefined ? {} : { couponToken: token });
  assert.ok(r.status === 200 && r.amount === want && r.dbAmount === want && JSON.stringify(r.concerns) === "[]" && r.xsell === undefined, `${label}: ${JSON.stringify(r)}`);
  r = await order({ ...(token === undefined ? {} : { couponToken: token }), addon: "wealth", displayedAmount: want + 9900 });
  // 살 때(pay) 스위치 꺼짐 = 12/26 규칙: 제값 손님만 재물운 묶음(44,800), 쿠폰 손님은 거절.
  if (token === undefined) assert.ok(r.status === 200 && r.amount === 44800 && JSON.stringify(r.concerns) === JSON.stringify([GRADE_WEALTH_ADDON_TAG]) && r.xsell === undefined, `${label} + 재물운 묶음: ${JSON.stringify(r)}`);
  else assert.ok(r.status === 409 && r.code === "ADDON_OFF" && !r.made, `${label} + 재물운 묶음: ${JSON.stringify(r)}`);
}
ok(true, "가족 쿠폰 없는 본인 결제(쿠폰 없음 34,900 · 나가기 19,900 · 다시 옴 24,900 · 랜딩 24,900 · 둘이면 19,900): 값·빈 표시·매출 표시 없음 · 묶음은 제값 손님만 44,800(쿠폰 손님 거절) 그대로");

// ───────────────────────── 4) 유료 풀이 말투(paid/save.ts 와 같은 판정) ─────────────────────────
console.log("4) 유료 풀이 말투");
const voiceOf = (concerns: string[] | null) => isFamilyReading(concerns)
  ? fv.familyVoice({ relation: fv.familyRelationOf(concerns), birthDate: input.birthDate }) : null;
const v = voiceOf(famConcerns);
ok(v && v.relation === "son" && v.kind === "child" && v.self === "이 아이", "가족 풀이 주문 → 유료 풀이는 부모가 읽는 자식 말투(아들 · 「이 아이」)", v);
ok(voiceOf([]) === null, "본인 풀이 주문(가족 쿠폰만 있던 것 포함) → 본인 말투 그대로");
const saveSrc = (await import("node:fs")).readFileSync(path.join(root, "src/lib/saju-grade/paid/save.ts"), "utf8");
ok(/isFamilyReading\(concerns\)\s*\?\s*familyVoice\(\{ relation: familyRelationOf\(concerns\)/.test(saveSrc), "유료 풀이 저장(paid/save.ts)이 같은 판정(isFamilyReading → familyRelationOf)을 쓴다");

console.log(`✓ 가족 쿠폰·가족 풀이 ${pass}개 통과`);
