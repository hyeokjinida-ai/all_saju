import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  GRADE_COUPON_KINDS, GUISIN_BUYER_PRICE, SAJU_GRADE_COUPON_CODE, SAJU_GRADE_PRICE, gradeCouponPrice, type GradeCouponKind,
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
  /** 가족 쿠폰만 — 결제 화면에서 「네 재물운도」(세트)를 권해도 되는가. 토큰 속 from 이 있을 때만 참 */
  ownWealth?: boolean;
};

/** from = 가족 쿠폰을 내준 등급 결과지 id(그 손님 본인의 재물운을 세트로 만들 때 쓴다). 재물운을 이미 가진 손님이면 안 넣는다. */
export function issueGradeCoupon(kind: GradeCouponKind = "landing", now = Date.now(), from?: string): GradeCoupon {
  const def = GRADE_COUPON_KINDS[kind];
  const exp = now + def.ttlMs;
  const amount = gradeCouponPrice(kind);
  // landing 은 예전 모양({c,a,exp}) 그대로 — 이미 나간 토큰과 같은 꼴을 유지한다.
  const body = kind === "landing" ? { c: def.code, a: amount, exp } : { k: kind, c: def.code, a: amount, exp, ...(from ? { p: from } : {}) };
  const payload = Buffer.from(JSON.stringify(body)).toString("base64url");
  return {
    kind, code: def.code, discount: def.discount, amount, listPrice: SAJU_GRADE_PRICE,
    token: `${payload}.${sign(payload)}`, expiresAt: new Date(exp).toISOString(),
    ...(from ? { ownWealth: true } : {}),
  };
}

export type VerifiedGradeCoupon = { kind: GradeCouponKind; code: string; discount: number; amount: number; exp: number; from?: string };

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
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { k?: unknown; c?: unknown; a?: unknown; exp?: unknown; p?: unknown };
    const kind: GradeCouponKind | null = data.k === undefined
      ? (data.c === SAJU_GRADE_COUPON_CODE ? "landing" : null)
      : (data.k === "exit" || data.k === "revisit" || data.k === "family" ? data.k : null);
    if (!kind) return null;
    const def = GRADE_COUPON_KINDS[kind];
    const amount = gradeCouponPrice(kind);
    if (data.c !== def.code || data.a !== amount || typeof data.exp !== "number" || data.exp + graceMs <= now) return null;
    return { kind, code: def.code, discount: def.discount, amount, exp: data.exp, ...(kind === "family" && typeof data.p === "string" ? { from: data.p } : {}) };
  } catch {
    return null;
  }
}

/** 주문·상태 요청의 쿠폰 칸 — 토큰 하나 또는 여러 개(할인이 큰 하나만 쓴다). */
export const gradeCouponTokenField = z.union([z.string().max(600), z.array(z.string().max(600)).max(4)]).optional();

export type GradePrice =
  | { ok: true; amount: number; listPrice: number; discount: number; couponApplied: boolean; couponKind: GradeCouponKind | null; from?: string }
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
  return { ok: true, amount: best!.amount, listPrice: SAJU_GRADE_PRICE, discount: best!.discount, couponApplied: true, couponKind: best!.kind, ...(best!.from ? { from: best!.from } : {}) };
}

// ── 이어 팔기: 등급 손님에게만 주는 귀신사주 값(24,900원) ──
// W70(12/27) — 24시간은 **등급을 결제한 때(orders.paid_at)부터** 센다. 예전엔 결과지를 열 때마다 새 24시간을 줘서 「지나면 39,900원」이 일어나지 않았다.
// 결과 화면이 등급 주문의 결제 시각으로 서명해 넘기고, 공용 주문(/api/orders/create)이 귀신사주 상품일 때 다시 본다.
// 결제 시각을 모르거나 이미 지났으면 표를 만들지 않는다(정가). 지난 표·고친 표는 주문에서 정가(39,900원)가 된다. 연장 없음.
const GUISIN_BUYER = "guisin-buyer";
export const GUISIN_BUYER_WINDOW_MS = 24 * 60 * 60 * 1000;

function paidMs(paidAt: string | number | null | undefined): number | null {
  const t = typeof paidAt === "number" ? paidAt : typeof paidAt === "string" && paidAt ? Date.parse(paidAt) : NaN;
  return Number.isFinite(t) ? t : null;
}

export type GuisinBuyerOffer = { token: string; until: string };

/** 등급 결제 시각 → 24,900원 표(끝 = 결제 + 24시간). 결제 시각이 없거나 끝이 지났으면 null — 카드는 39,900원으로 선다. */
export function issueGuisinBuyerToken(paidAt: string | number | null | undefined, now = Date.now()): GuisinBuyerOffer | null {
  const paid = paidMs(paidAt);
  if (paid === null) return null;
  const exp = paid + GUISIN_BUYER_WINDOW_MS;
  if (exp <= now) return null;
  const payload = Buffer.from(JSON.stringify({ b: GUISIN_BUYER, a: GUISIN_BUYER_PRICE, paid, exp })).toString("base64url");
  return { token: `${payload}.${sign(payload)}`, until: new Date(exp).toISOString() };
}
/** 서명·금액·결제 시각·끝(결제 + 24시간, 그 순간부터는 지난 것)이 모두 맞을 때만 참. 예전 꼴(결제 시각 없는 표)은 거짓. */
export function verifyGuisinBuyerToken(token: unknown, now = Date.now()): boolean {
  if (typeof token !== "string" || token.length > 600) return false;
  const [payload, sig, extra] = token.split(".");
  if (!payload || !sig || extra !== undefined) return false;
  const given = Buffer.from(sig, "utf8"), want = Buffer.from(sign(payload), "utf8");
  if (given.length !== want.length || !timingSafeEqual(given, want)) return false;
  try {
    const d = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { b?: unknown; a?: unknown; paid?: unknown; exp?: unknown };
    return d.b === GUISIN_BUYER && d.a === GUISIN_BUYER_PRICE && typeof d.paid === "number" && typeof d.exp === "number"
      && d.exp === d.paid + GUISIN_BUYER_WINDOW_MS && d.exp > now;
  } catch {
    return false;
  }
}
/** 공용 주문의 귀신사주 값 — 맞는 표면 24,900원, 지났거나 고친 표면 정가(39,900원). 회원 할인은 어느 쪽에도 안 얹는다. */
export function guisinBuyerAmount(token: unknown, regular: number, now = Date.now()): number {
  return verifyGuisinBuyerToken(token, now) ? GUISIN_BUYER_PRICE : regular;
}
