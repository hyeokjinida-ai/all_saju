import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  GRADE_COUPON_KINDS, SAJU_GRADE_COUPON_CODE, SAJU_GRADE_PRICE, gradeCouponPrice, type GradeCouponKind,
} from "@/config/saju-grade-checkout";

// 무상태(DB 없는) 쿠폰: 서버가 서명한 토큰만 할인값을 허용한다. 서명·종류·금액·만료를 모두 확인하므로
// 클라이언트가 임의 금액(예: 1,000원)을 보내거나 토큰 속 금액을 바꿔도 주문·결제 검증에서 막힌다.
// 종류(GRADE_COUPON_KINDS): landing 10,000원·30일(예전 토큰 {c,a,exp} 그대로 통함) · exit 15,000원·3시간 · revisit 10,000원·3시간 · family 15,000원·30일(유료 결과지에서만 발급).

function secret() {
  return process.env.SAJU_GRADE_COUPON_SECRET || "myeongunrok-saju-grade-coupon-v1";
}
function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export type GradeCoupon = {
  kind: GradeCouponKind; code: string; discount: number; amount: number; listPrice: number; token: string; expiresAt: string;
};

export function issueGradeCoupon(kind: GradeCouponKind = "landing", now = Date.now()): GradeCoupon {
  const def = GRADE_COUPON_KINDS[kind];
  const exp = now + def.ttlMs;
  const amount = gradeCouponPrice(kind);
  // landing 은 예전 모양({c,a,exp}) 그대로 — 이미 나간 토큰과 같은 꼴을 유지한다.
  const body = kind === "landing" ? { c: def.code, a: amount, exp } : { k: kind, c: def.code, a: amount, exp };
  const payload = Buffer.from(JSON.stringify(body)).toString("base64url");
  return {
    kind, code: def.code, discount: def.discount, amount, listPrice: SAJU_GRADE_PRICE,
    token: `${payload}.${sign(payload)}`, expiresAt: new Date(exp).toISOString(),
  };
}

export type VerifiedGradeCoupon = { kind: GradeCouponKind; code: string; discount: number; amount: number; exp: number };

/** 서명·종류·금액·만료가 모두 맞으면 쿠폰 내용, 아니면 null. graceMs = 결제창에 머문 사이 만료된 토큰을 승인 단계에서만 봐주는 여유. */
export function verifyGradeCoupon(token: unknown, now = Date.now(), graceMs = 0): VerifiedGradeCoupon | null {
  if (typeof token !== "string" || token.length < 12 || token.length > 600) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const given = Buffer.from(sig, "utf8");
  const want = Buffer.from(sign(payload), "utf8");
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { k?: unknown; c?: unknown; a?: unknown; exp?: unknown };
    const kind: GradeCouponKind | null = data.k === undefined
      ? (data.c === SAJU_GRADE_COUPON_CODE ? "landing" : null)
      : (data.k === "exit" || data.k === "revisit" || data.k === "family" ? data.k : null);
    if (!kind) return null;
    const def = GRADE_COUPON_KINDS[kind];
    const amount = gradeCouponPrice(kind);
    if (data.c !== def.code || data.a !== amount || typeof data.exp !== "number" || data.exp + graceMs <= now) return null;
    return { kind, code: def.code, discount: def.discount, amount, exp: data.exp };
  } catch {
    return null;
  }
}

/** 주문·상태 요청의 쿠폰 칸 — 토큰 하나 또는 여러 개(할인이 큰 하나만 쓴다). */
export const gradeCouponTokenField = z.union([z.string().max(600), z.array(z.string().max(600)).max(4)]).optional();

export type GradePrice =
  | { ok: true; amount: number; listPrice: number; discount: number; couponApplied: boolean; couponKind: GradeCouponKind | null }
  | { ok: false; error: string };

/**
 * 쿠폰 토큰(하나 또는 여러 개)이 있으면 서명·종류·금액·만료를 검증해 할인이 가장 큰 하나로 값을 정한다. 없으면 정가.
 * 잘못된 토큰이 하나라도 있으면 조용히 정가로 넘기지 않고 거절한다(위조·변조 차단).
 */
export function gradePriceFor(couponToken: unknown, opts: { now?: number; graceMs?: number } = {}): GradePrice {
  const tokens = (Array.isArray(couponToken) ? couponToken : [couponToken]).filter(t => t !== undefined && t !== null && t !== "");
  if (!tokens.length) {
    return { ok: true, amount: SAJU_GRADE_PRICE, listPrice: SAJU_GRADE_PRICE, discount: 0, couponApplied: false, couponKind: null };
  }
  let best: VerifiedGradeCoupon | null = null;
  for (const token of tokens) {
    const coupon = verifyGradeCoupon(token, opts.now, opts.graceMs);
    if (!coupon) return { ok: false, error: "쿠폰이 유효하지 않아요. 쿠폰을 새로 받아 주세요." };
    if (!best || coupon.discount > best.discount) best = coupon;
  }
  return { ok: true, amount: best!.amount, listPrice: SAJU_GRADE_PRICE, discount: best!.discount, couponApplied: true, couponKind: best!.kind };
}
