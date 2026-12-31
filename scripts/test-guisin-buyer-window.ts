// W70 귀신사주 24,900원 = 등급을 결제한 때부터 24시간 — 서버 값 결정 시험(결제·DB 없음).
// 다섯 가지: 24시간 전 / 정확히 24시간 / 지난 뒤 / 고친 표 / 결제 시각 없음.
// 실행: node node_modules/tsx/dist/cli.mjs scripts/test-guisin-buyer-window.ts
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { GUISIN_BUYER_WINDOW_MS, guisinBuyerAmount, issueGuisinBuyerToken, verifyGuisinBuyerToken } from "../src/lib/saju-grade/coupon";
import { GUISIN_BUYER_PRICE } from "../src/config/saju-grade-checkout";

const H = 60 * 60 * 1000;
const REGULAR = 39_900;
const PAID = Date.parse("2026-12-27T10:00:00+09:00"); // 등급 결제 확정 시각(토스 approvedAt 꼴)
const END = PAID + 24 * H;
assert.equal(GUISIN_BUYER_WINDOW_MS, 24 * H);
assert.equal(GUISIN_BUYER_PRICE, 24_900, "값은 바꾸지 않는다");

// 결과지를 결제 1시간 뒤에 연 손님이 받은 표
const opened = issueGuisinBuyerToken("2026-12-27T10:00:00+09:00", PAID + H);
assert.ok(opened, "결제 1시간 뒤 결과지를 열면 표가 나온다");
assert.equal(opened!.until, new Date(END).toISOString(), "끝 = 결제 + 24시간(여는 때가 아님)");

// 다시 열어도 끝은 그대로(연장 없음) — 23시간 뒤에 열어도 같은 끝
const reopened = issueGuisinBuyerToken(PAID, PAID + 23 * H);
assert.equal(reopened!.until, opened!.until, "다시 열어도 새 24시간이 생기지 않는다");

// 1. 24시간 전(1ms 남음) = 24,900원
assert.equal(verifyGuisinBuyerToken(opened!.token, END - 1), true);
assert.equal(guisinBuyerAmount(opened!.token, REGULAR, END - 1), 24_900, "24시간 전");
assert.ok(issueGuisinBuyerToken(PAID, END - 1), "끝 1ms 전에 열면 아직 표가 나온다");

// 2. 정확히 24시간 = 지난 것(39,900원) · 그 순간 열면 표가 없다
assert.equal(verifyGuisinBuyerToken(opened!.token, END), false);
assert.equal(guisinBuyerAmount(opened!.token, REGULAR, END), REGULAR, "정확히 24시간");
assert.equal(issueGuisinBuyerToken(PAID, END), null, "정확히 24시간에 열면 표 없음 → 카드는 39,900원");

// 3. 지난 뒤 = 39,900원 · 표 없음
assert.equal(guisinBuyerAmount(opened!.token, REGULAR, END + 60 * H), REGULAR, "지난 뒤");
assert.equal(issueGuisinBuyerToken(PAID, PAID + 25 * H), null, "25시간 뒤에 열면 표 없음");
assert.equal(issueGuisinBuyerToken(PAID, PAID + 30 * 24 * H), null, "한 달 뒤에 열어도 표 없음");

// 4. 고친 표 = 39,900원(24시간 안이어도)
const [payload, sig] = opened!.token.split(".");
const body = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>;
const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const tampered = [
  `${payload}.xxxx`,                                                                  // 서명 바꿈
  `${enc({ ...body, exp: (body.exp as number) + 24 * H, paid: (body.paid as number) + 24 * H })}.${sig}`, // 끝을 하루 미룸(서명 그대로)
  `${enc({ ...body, a: 9_900 })}.${sig}`,                                             // 값 바꿈
  `${payload}.${sig}.x`,                                                              // 꼬리 덧붙임
  "", "nope", 12345, null,
];
for (const t of tampered) assert.equal(guisinBuyerAmount(t, REGULAR, PAID + 2 * H), REGULAR, `고친 표: ${String(t).slice(0, 24)}`);
// 서명 비밀을 아는 사람이 끝만 늘린 표(끝 ≠ 결제 + 24시간)도 받지 않는다
const secret = process.env.SAJU_GRADE_COUPON_SECRET || "myeongunrok-saju-grade-coupon-v1";
const signed = (o: unknown) => { const p = enc(o); return `${p}.${createHmac("sha256", secret).update(p).digest("base64url")}`; };
assert.equal(guisinBuyerAmount(signed({ ...body, exp: (body.exp as number) + H }), REGULAR, PAID + 2 * H), REGULAR, "끝 ≠ 결제 + 24시간");
// 예전 꼴(결제 시각 없이 열 때마다 24시간) 표는 더 안 통한다
assert.equal(guisinBuyerAmount(signed({ b: "guisin-buyer", a: 24_900, exp: PAID + 20 * H }), REGULAR, PAID + 2 * H), REGULAR, "예전 꼴 표");
// 같은 꼴로 새로 서명하면 통한다(위 거절이 서명 탓이 아님을 확인)
assert.equal(guisinBuyerAmount(signed(body), REGULAR, PAID + 2 * H), 24_900);

// 5. 결제 시각 없음 = 할인 없음(표를 안 만든다)
for (const none of [null, undefined, "", "결제 전", Number.NaN]) {
  assert.equal(issueGuisinBuyerToken(none as string | null | undefined, PAID), null, `결제 시각 없음: ${String(none)}`);
}

console.log("__GUISIN_WINDOW_OK__ 다섯 가지(24시간 전·정확히 24시간·지난 뒤·고친 표·결제 시각 없음) 통과");
