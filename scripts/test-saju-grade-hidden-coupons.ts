import { readFileSync } from "node:fs";
// W23g 숨은 쿠폰 — 서버 값 결정 시험(결제·DB 없음).
// 실행: node node_modules/tsx/dist/cli.mjs scripts/test-saju-grade-hidden-coupons.ts
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { gradePriceFor, issueGradeCoupon, verifyGradeCoupon } from "../src/lib/saju-grade/coupon";

const H = 60 * 60 * 1000;
const amount = (t: unknown, opts?: { now?: number; graceMs?: number }) => {
  const p = gradePriceFor(t, opts);
  return p.ok ? p.amount : `거절:${p.error}`;
};

// 1. 쿠폰 없음 = 정가
assert.equal(amount(undefined), 34900);
assert.equal(amount(""), 34900);
assert.equal(amount([]), 34900);

// 2. 종류별 값 — 서버가 토큰 종류로만 정한다
const landing = issueGradeCoupon();
const exit = issueGradeCoupon("exit");
const revisit = issueGradeCoupon("revisit");
assert.equal(amount(landing.token), 24900);
assert.equal(amount(exit.token), 19900);
assert.equal(amount(revisit.token), 24900);
assert.equal(exit.discount, 15000);
assert.equal(revisit.discount, 10000);
const kindOf = (t: string) => { const p = gradePriceFor(t); return p.ok ? p.couponKind : null; };
assert.equal(kindOf(exit.token), "exit");
assert.equal(kindOf(revisit.token), "revisit");
assert.equal(kindOf(landing.token), "landing");

// 3. 이미 나간 예전 10,000원 토큰({c,a,exp}, 30일)은 그대로 통한다
const sign = (payload: string) => createHmac("sha256", process.env.SAJU_GRADE_COUPON_SECRET || "myeongunrok-saju-grade-coupon-v1").update(payload).digest("base64url");
const oldPayload = Buffer.from(JSON.stringify({ c: "MYEONGUNROK10000", a: 24900, exp: Date.now() + 29 * 24 * H })).toString("base64url");
assert.equal(amount(`${oldPayload}.${sign(oldPayload)}`), 24900, "예전 토큰");
assert.ok(Date.parse(landing.expiresAt) - Date.now() > 29 * 24 * H, "랜딩 쿠폰은 30일");

// 4. 만료 3시간(천기문 그대로)
const now = Date.now();
const e3 = issueGradeCoupon("exit", now);
assert.equal(Date.parse(e3.expiresAt) - now, 3 * H);
assert.ok(verifyGradeCoupon(e3.token, now + 3 * H - 1000));
assert.equal(verifyGradeCoupon(e3.token, now + 3 * H + 1000), null, "3시간 지나면 거절");
assert.equal(amount(e3.token, { now: now + 3 * H + 1000 }), "거절:쿠폰이 유효하지 않아요. 쿠폰을 새로 받아 주세요.");
// 승인·조회 단계만 1시간 여유(결제창에 머문 사이 만료)
assert.equal(amount(e3.token, { now: now + 3 * H + 30 * 60 * 1000, graceMs: H }), 19900);
assert.equal(typeof amount(e3.token, { now: now + 4 * H + 1000, graceMs: H }), "string");
const r3 = issueGradeCoupon("revisit", now);
assert.equal(Date.parse(r3.expiresAt) - now, 3 * H);

// 5. 둘 다 있으면 할인이 큰 하나만(겹쳐 깎지 않는다)
assert.equal(amount([revisit.token, exit.token]), 19900);
assert.equal(amount([exit.token, landing.token]), 19900);
assert.equal(amount([landing.token, revisit.token]), 24900);

// 6. 위조·변조 거절
const [payload, sig] = exit.token.split(".");
const body = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
const forge = (o: object) => `${Buffer.from(JSON.stringify(o)).toString("base64url")}.${sig}`;
assert.equal(typeof amount(forge({ ...body, a: 1000 })), "string", "금액 바꿈");
assert.equal(typeof amount(forge({ ...body, k: "revisit" })), "string", "종류 바꿈");
assert.equal(typeof amount(forge({ ...body, exp: body.exp + 10 * H })), "string", "만료 늘림");
assert.equal(typeof amount(`${payload}.${sig.slice(0, -2)}xx`), "string", "서명 바꿈");
assert.equal(typeof amount("forged"), "string");
// 서명까지 맞춰도 표에 없는 값·종류는 거절(서버 표가 기준)
const selfSigned = (o: object) => { const p = Buffer.from(JSON.stringify(o)).toString("base64url"); return `${p}.${sign(p)}`; };
assert.equal(typeof amount(selfSigned({ k: "exit", c: "MYEONGUNROK-PAY15000", a: 9900, exp: now + H })), "string", "표에 없는 값");
assert.equal(typeof amount(selfSigned({ k: "vip", c: "MYEONGUNROK-PAY15000", a: 19900, exp: now + H })), "string", "표에 없는 종류");
// 진짜와 가짜를 섞어 보내도 거절(조용히 정가·할인으로 넘기지 않는다)
assert.equal(typeof amount([exit.token, "forged"]), "string");
assert.equal(typeof amount([revisit.token, forge({ ...body, a: 1000 })]), "string");

// 7. 가족 값(12/26) — 유료 결과지에서만 내주는 19,900원·30일. 쿠폰 받기 API 로는 못 받는다(그 목록에 없음).
const family = issueGradeCoupon("family");
assert.equal(amount(family.token), 19900);
assert.equal(kindOf(family.token), "family");
assert.equal(typeof amount(selfSigned({ k: "family", c: "MYEONGUNROK-FAMILY15000", a: 9900, exp: now + H })), "string", "가족 쿠폰 값 바꿈");
// W75 — 다른 풀이 손님 「내 등급」 쿠폰(guest)은 이번에 안 옮겼다 → 서명이 맞아도 표에 없는 종류로 거절
assert.equal(typeof amount(selfSigned({ k: "guest", c: "MYEONGUNROK-GUEST15000", a: 19900, exp: now + H })), "string", "안 옮긴 guest 쿠폰은 거절");
const api = readFileSync("src/app/api/saju-grade/route.ts", "utf8").match(/action: z\.literal\("coupon"\), kind: z\.enum\(\[(.*?)\]\)/)?.[1] ?? "";
assert.ok(api.includes("exit") && !api.includes("family") && !api.includes("guest"), "가족 쿠폰은 API 로 안 내준다");

console.log("✓ 숨은 쿠폰 서버 값: 없음 34,900 · 머뭇거림 19,900 · 다시 옴 24,900 · 예전 토큰 24,900 · 3시간 만료(승인만 1시간 여유) · 둘이면 큰 할인 하나 · 위조·변조·섞기 거절");
