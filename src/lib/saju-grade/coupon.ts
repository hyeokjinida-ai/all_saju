import { createHmac, timingSafeEqual } from "node:crypto";
import {
  SAJU_GRADE_COUPON_CODE, SAJU_GRADE_COUPON_DISCOUNT, SAJU_GRADE_COUPON_PRICE, SAJU_GRADE_PRICE,
} from "@/config/saju-grade-checkout";

// 무상태(DB 없는) 쿠폰: 서버가 서명한 토큰만 24,900원을 허용한다. 서명·금액·만료를 모두 확인하므로
// 클라이언트가 임의 금액(예: 1,000원)을 보내도 결제 검증에서 409로 막힌다.
const TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30일

function secret() {
  return process.env.SAJU_GRADE_COUPON_SECRET || "myeongunrok-saju-grade-coupon-v1";
}
function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export type GradeCoupon = {
  code: string; discount: number; amount: number; listPrice: number; token: string; expiresAt: string;
};

export function issueGradeCoupon(now = Date.now()): GradeCoupon {
  const exp = now + TTL_MS;
  const payload = Buffer.from(JSON.stringify({ c: SAJU_GRADE_COUPON_CODE, a: SAJU_GRADE_COUPON_PRICE, exp })).toString("base64url");
  return {
    code: SAJU_GRADE_COUPON_CODE, discount: SAJU_GRADE_COUPON_DISCOUNT, amount: SAJU_GRADE_COUPON_PRICE,
    listPrice: SAJU_GRADE_PRICE, token: `${payload}.${sign(payload)}`, expiresAt: new Date(exp).toISOString(),
  };
}

export function verifyGradeCoupon(token: unknown, now = Date.now()): boolean {
  if (typeof token !== "string" || token.length < 12 || token.length > 600) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expected = sign(payload);
  const given = Buffer.from(sig, "utf8");
  const want = Buffer.from(expected, "utf8");
  if (given.length !== want.length || !timingSafeEqual(given, want)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { c?: unknown; a?: unknown; exp?: unknown };
    return data.c === SAJU_GRADE_COUPON_CODE && data.a === SAJU_GRADE_COUPON_PRICE && typeof data.exp === "number" && data.exp > now;
  } catch {
    return false;
  }
}

export type GradePrice =
  | { ok: true; amount: number; listPrice: number; discount: number; couponApplied: boolean }
  | { ok: false; error: string };

/** 쿠폰 토큰이 있으면 서명·금액·만료를 검증한다. 없으면 정가. 잘못된 토큰은 조용히 정가로 넘기지 않고 거절한다. */
export function gradePriceFor(couponToken: unknown): GradePrice {
  if (couponToken === undefined || couponToken === null || couponToken === "") {
    return { ok: true, amount: SAJU_GRADE_PRICE, listPrice: SAJU_GRADE_PRICE, discount: 0, couponApplied: false };
  }
  if (!verifyGradeCoupon(couponToken)) return { ok: false, error: "쿠폰이 유효하지 않아요. 쿠폰을 새로 받아 주세요." };
  return { ok: true, amount: SAJU_GRADE_COUPON_PRICE, listPrice: SAJU_GRADE_PRICE, discount: SAJU_GRADE_COUPON_DISCOUNT, couponApplied: true };
}
