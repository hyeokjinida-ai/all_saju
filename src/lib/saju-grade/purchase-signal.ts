import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { CTA_COOKIE, readCtaAssignment } from "@/lib/cta-experiment";
import { DETAIL_COOKIE, readDetailAssignment } from "@/lib/detail-experiment";
import { GATE_COOKIE, readGateAssignment } from "@/lib/gate-experiment";
import { attributionCookie, isRecentPurchase, metaAccepted, metaCookie, type PurchaseReceipt } from "@/lib/purchase-event";

// 사주 등급(SG- 주문) 결제 완료 → 메타 구매 신호.
//
// 왜 따로 있나: 사주 등급은 공용 주문 표(orders·purchase_tracking)를 거치지 않고 /api/saju-grade 가
// 토스 승인까지 직접 한다(운영은 서버 저장 없음). 그래서 공용 큐(dispatchPurchases)가 이 결제를 모른다.
// 브라우저 Purchase 와 서버 전송(CAPI)이 **같은 이벤트 ID** 를 쓰게 해서 메타가 한 건으로 합친다.
//
// 지키는 것:
//  - 이벤트 ID 는 주문번호에서 해시로 만든다. 주문번호(SG-<세션>)의 세션 값은 결과 열람 열쇠라
//    메타·자체 분석에 원문을 넘기지 않는다.
//  - 켜는 조건은 공용 큐와 같다(VERCEL_ENV=production · META_CAPI_ENABLED=1 · 토큰·픽셀·버전·시작 시각).
//  - QA 쿠키가 붙은 결제, 매칭 키(fbp·fbc·방문자 id)가 하나도 없는 결제는 보내지 않는다.
//  - 이름·생년월일·이메일·전화·결제 키는 싣지 않는다.

export const GRADE_PURCHASE_SLUG = "saju-grade";

const digest = (orderId: string) => createHash("sha256").update(`saju-grade-purchase:${orderId}`).digest("hex");

/** 브라우저·서버가 함께 쓰는 이벤트 ID. 같은 주문이면 언제 만들어도 같다. */
export function gradePurchaseEventId(orderId: string): string {
  return `sg_${digest(orderId).slice(0, 40)}`;
}

/** 승인된 토스 결제 → 브라우저에 줄 영수증. value 는 토스가 승인한 실제 금액(24,900 또는 34,900). */
export function gradePurchaseReceipt(payment: { orderId: string; totalAmount: number; approvedAt?: string | null }): PurchaseReceipt {
  return {
    eventId: gradePurchaseEventId(payment.orderId),
    // 자체 분석·로컬 저장 키로만 쓰인다 — 원 주문번호 대신 해시 꼬리.
    orderId: `sg-${digest(payment.orderId).slice(40, 56)}`,
    value: payment.totalAmount,
    currency: "KRW",
    slug: GRADE_PURCHASE_SLUG,
    paidAt: payment.approvedAt || new Date().toISOString(),
  };
}

export type GradePurchaseContext = { qa: boolean; fbp?: string; fbc?: string; visitor?: string; ua?: string };

/** 요청 쿠키에서 매칭 정보만 뽑는다(공용 capturePurchaseContext 와 같은 규칙). */
export function gradePurchaseContext(request: Pick<NextRequest, "cookies" | "headers">): GradePurchaseContext {
  const cookie = (name: string) => request.cookies.get(name)?.value;
  const gate = readGateAssignment(cookie(GATE_COOKIE));
  const detail = readDetailAssignment(cookie(DETAIL_COOKIE));
  const cta = readCtaAssignment(cookie(CTA_COOKIE));
  const attribution = attributionCookie(cookie("mr_purchase_context"));
  const ua = request.headers.get("user-agent");
  return {
    qa: gate?.qa === true || detail?.qa === true || cta?.qa === true || attribution.qa === true,
    fbp: metaCookie(cookie("_fbp"), "fbp"),
    fbc: metaCookie(cookie("_fbc"), "fbc"),
    visitor: attribution.visitor,
    ...(ua ? { ua: ua.slice(0, 500) } : {}),
  };
}

/** 메타 서버 이벤트 — 공용 buildMetaEvent 와 같은 모양. 매칭 키가 없으면 null. */
export function buildGradeMetaEvent(receipt: PurchaseReceipt, ctx: GradePurchaseContext) {
  if (!ctx.fbp && !ctx.fbc && !ctx.visitor) return null;
  return {
    event_name: "Purchase",
    event_id: receipt.eventId,
    event_time: Math.floor(Date.parse(receipt.paidAt) / 1000),
    action_source: "website",
    event_source_url: "https://myeongunrok.com/products/saju-grade/unlock",
    user_data: {
      ...(ctx.fbp ? { fbp: ctx.fbp } : {}),
      ...(ctx.fbc ? { fbc: ctx.fbc } : {}),
      ...(ctx.visitor ? { external_id: [createHash("sha256").update(ctx.visitor).digest("hex")] } : {}),
      ...(ctx.ua ? { client_user_agent: ctx.ua } : {}),
    },
    custom_data: {
      value: receipt.value, currency: receipt.currency, content_ids: [GRADE_PURCHASE_SLUG],
      content_type: "product", content_name: GRADE_PURCHASE_SLUG,
    },
  };
}

export type GradeSignalState = "sent" | "disabled" | "unconfigured" | "qa" | "no_match" | "stale" | "failed";

/** 서버 전송 1회. 실패해도 결제 흐름을 막지 않는다(브라우저 Purchase 가 같은 ID 로 따로 간다). */
export async function sendGradePurchase(
  receipt: PurchaseReceipt,
  ctx: GradePurchaseContext,
  deps: { env?: NodeJS.ProcessEnv; fetch?: typeof fetch; now?: number } = {},
): Promise<{ state: GradeSignalState; status?: number }> {
  const env = deps.env ?? process.env;
  // 2026-12-24 멈춤 — 이유와 다시 켜는 법은 purchase-tracking.ts dispatchPurchases.
  if (env.META_CAPI_DIRECT_PURCHASE !== "1") return { state: "disabled" };
  if (env.VERCEL_ENV !== "production" || env.META_CAPI_ENABLED !== "1") return { state: "disabled" };
  const token = env.META_CAPI_ACCESS_TOKEN;
  const pixel = env.NEXT_PUBLIC_META_PIXEL_ID;
  const version = env.META_CAPI_API_VERSION;
  const start = Date.parse(env.META_CAPI_START_AT ?? "");
  if (!token || !/^\d+$/.test(pixel ?? "") || !/^v\d+\.0$/.test(version ?? "") || !Number.isFinite(start)) return { state: "unconfigured" };
  if (ctx.qa) return { state: "qa" };
  if (!isRecentPurchase(receipt.paidAt, deps.now) || Date.parse(receipt.paidAt) < start) return { state: "stale" };
  const event = buildGradeMetaEvent(receipt, ctx);
  if (!event) return { state: "no_match" };
  try {
    const response = await (deps.fetch ?? fetch)(`https://graph.facebook.com/${version}/${pixel}/events`, {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(4000),
      body: JSON.stringify({ data: [event], access_token: token }),
    });
    const body = await response.json().catch(() => null);
    return metaAccepted(response.ok, body) ? { state: "sent" } : { state: "failed", status: response.status };
  } catch {
    return { state: "failed" };
  }
}
