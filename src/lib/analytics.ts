// =====================================================
// 분석 이벤트 전송 — 퍼스트파티(자체 DB) + Microsoft Clarity
// =====================================================
// 클라이언트 전용. 이벤트는 /api/track 로 보내 내 Supabase(analytics_events)에 적재하고,
// /admin/analytics 에서 집계해 본다. Clarity(세션 녹화)는 보조로 동일 이벤트를 태깅한다.
//
// ⚠️ 개인정보 금지: 이름·생년월일·시각·성별·이메일 등은 절대 보내지 않는다.
//    단계 번호·상품 slug·금액(value)·통화만 보낸다(퍼널 분석용).

import { captureCampaign } from "@/lib/campaign-attribution";
import { metaPixelEnabled } from "@/lib/meta-pixel";
import { isRecentPurchase, metaPurchaseEvent, type PurchaseReceipt } from "@/lib/purchase-event";

type EventParams = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    clarity?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

// 우리 이벤트 이름 → 메타 표준 이벤트.
// 표준 이벤트여야 메타가 "구매할 사람"을 학습한다 — 커스텀 이름으로 보내면 최적화가 안 걸린다.
// 유입이 100% 메타라 이 매핑이 광고비의 효율을 결정한다.
// 좌변은 **이 코드베이스가 실제로 부르는 이벤트 이름**이다(track 호출부 전수 확인).
// wizard_step 은 단계마다 터져 노이즈라 픽셀로 안 보낸다 — 자체 DB 로만 퍼널을 본다.
const META_STANDARD: Record<string, string> = {
  page_view: "PageView",
  grade_lead: "Lead",
  grade_result_view: "ViewContent",
  grade_checkout: "InitiateCheckout",
  product_view: "ViewContent",       // 게이트를 넘어 상품(목차·가격)을 실제로 본 지점
  teaser_view: "AddToCart",          // 개인화 티저 = 자기 사주를 확인한 지점(구매 의사 최고조)
  begin_checkout: "InitiateCheckout",
  purchase: "Purchase",
};

// 「결제 시작」은 두 상품이 같은 순간(결제 화면·결제 시트를 연 때)에, 한 번 방문에 한 번만 메타로 간다(12/23 형님 「귀신은 왜 1로 찍히지」).
//   전엔 등급은 결제 단추·결제수단에서 두 번, 귀신은 주문이 만들어진 뒤에야 나가 같은 표에서 17 대 1 로 보였다. 자체 DB 기록은 그대로다.
const CHECKOUT_ONCE = new Set(["saju-grade", "guisin-saju"]);
const checkoutSent = new Set<string>(); // 저장소가 막힌 브라우저용
function checkoutAlreadySent(slug: string): boolean {
  try { if (sessionStorage.getItem(`mr_ic_${slug}`)) return true; } catch { /* 아래 메모리로 */ }
  return checkoutSent.has(slug);
}
function markCheckoutSent(slug: string): void {
  checkoutSent.add(slug);
  try { sessionStorage.setItem(`mr_ic_${slug}`, "1"); } catch { /* 저장소 차단 — 메모리만 */ }
}

/** 메타 픽셀로 같은 이벤트를 흘린다. 픽셀이 없으면(로컬·미설정) 조용히 넘어간다. */
function sendMeta(event: string, params: EventParams): boolean {
  if (!metaPixelEnabled()) return false;
  // Grade content is counted when the actual result header enters the viewport.
  if (params.slug === "saju-grade" && ["product_view", "teaser_view", "begin_checkout"].includes(event)) return false;
  const conversion = event === "purchase" ? metaPurchaseEvent(params.slug) : null;
  const guisinSheet = event === "pay_view" && params.slug === "guisin-saju" && params.via === "sheet";
  const std = conversion?.name ?? (guisinSheet ? "InitiateCheckout" : META_STANDARD[event]);
  const method = conversion?.method ?? "track";
  if (!std) return false;
  const once = std === "InitiateCheckout" && typeof params.slug === "string" && CHECKOUT_ONCE.has(params.slug) ? params.slug : null;
  if (once && checkoutAlreadySent(once)) return false;
  if (!window.fbq) {
    // Purchases already have a receipt poller and persistent deduplication.
    if (event !== "purchase" && pendingMeta.length < 30) pendingMeta.push({ event, params: { ...params } });
    return false;
  }
  try {
    // 개인정보는 위 주석대로 애초에 params 에 없다 — 금액·통화만 넘어간다.
    const payload: Record<string, unknown> = {};
    const grade = params.slug === "saju-grade";
    if (grade) Object.assign(payload, { value: 34900, currency: "KRW", content_name: "saju-grade" });
    if (params.value !== undefined && (!grade || event === "purchase")) payload.value = params.value;
    if (params.currency !== undefined) payload.currency = params.currency;
    if (params.slug !== undefined) payload.content_ids = [params.slug];
    if (typeof params.eventId === "string") window.fbq(method, std, payload, { eventID: params.eventId });
    else window.fbq(method, std, payload);
    if (once) markCheckoutSent(once);
    return true;
  } catch {
    return false;
  }
}

const pendingMeta: { event: string; params: EventParams }[] = [];
export function flushMetaEvents(): void {
  for (const item of pendingMeta.splice(0)) sendMeta(item.event, item.params);
}

const VISITOR_KEY = "mr_vid"; // localStorage — 고유 방문자(영속)
const SESSION_KEY = "mr_sid"; // sessionStorage — 방문 1회

/** UUID v4 — randomUUID 가 없는 브라우저에서도 던지지 않는다. 무료 결과 저장·결제 화면도 같이 쓴다. */
export function uid(): string {
  // W61 — randomUUID 가 없는 브라우저(오래된 iOS·인앱, https 아닌 주소)에서는 예외가 나 그 손님 기록이 통째로 빠졌다.
  // 같은 꼴(UUID v4)로 만들어 이어 간다. 있는 브라우저는 예전 그대로.
  try { return crypto.randomUUID(); } catch { /* 아래로 */ }
  const b = new Uint8Array(16);
  try { crypto.getRandomValues(b); } catch { for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256); }
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// 스토리지가 차단된 경우(프라이빗·웹뷰 등) 페이지 수명 동안 유지되는 임시 ID로 폴백.
// 상수("anon")로 폴백하면 서로 다른 방문자가 한 세션으로 뭉쳐 퍼널이 왜곡되므로 금지.
let memVisitor: string | null = null;
let memSession: string | null = null;

function visitorId(): string {
  try {
    let v = localStorage.getItem(VISITOR_KEY);
    if (!v) {
      v = uid();
      localStorage.setItem(VISITOR_KEY, v);
    }
    return v;
  } catch {
    return (memVisitor ??= uid());
  }
}

function sessionId(): string {
  try {
    let s = sessionStorage.getItem(SESSION_KEY);
    if (!s) {
      s = uid();
      sessionStorage.setItem(SESSION_KEY, s);
    }
    return s;
  } catch {
    return (memSession ??= uid());
  }
}

function referrerHost(): string {
  try {
    if (!document.referrer) return "";
    const h = new URL(document.referrer).hostname;
    return h === location.hostname ? "" : h; // 내부 이동은 유입원에서 제외
  } catch {
    return "";
  }
}

// 광고 소재 꼬리표. 광고 링크의 utm_content 를 **첫 진입 때 한 번만** 세션에 새긴다.
//
// 왜 첫 진입만인가: 손님이 사이트 안에서 움직이면 쿼리가 사라진다. 나중 이벤트에
// 빈 값을 덮어쓰면 그 세션이 「직접 유입」으로 둔갑해 소재 판정이 통째로 무너진다.
// 그래서 빈 값이어도 **저장해 둔다** — 「이 세션은 꼬리표가 없다」를 확정짓기 위해.
//
// 메타 픽셀은 소재별 CTR·ROAS 까지만 알려 준다. 「어느 소재로 들어온 사람이
// 위저드 몇 단계에서 빠졌는가」는 이 꼬리표가 있어야 가릅니다(/admin/analytics).
const UTM_KEY = "mr_utm"; // sessionStorage — 이 방문의 utm_content
const UTM_MAX = 60; // /api/track 의 prop 길이 제한(120) 안에서 넘게 잡은 값

function utmFromUrl(): string {
  try {
    return (new URLSearchParams(location.search).get("utm_content") ?? "").slice(0, UTM_MAX);
  } catch {
    return "";
  }
}

function creative(): string {
  if (typeof window === "undefined") return "";
  try {
    const saved = sessionStorage.getItem(UTM_KEY);
    if (saved !== null) return saved;
    const v = utmFromUrl();
    sessionStorage.setItem(UTM_KEY, v);
    return v;
  } catch {
    // 스토리지가 막힌 브라우저(프라이빗·일부 인앱) — 이번 이벤트만 URL 에서 읽는다.
    return utmFromUrl();
  }
}

// W61 C — 이 페이지가 지난 1분 동안 /api/track 으로 보낸 때. 묶어 보내는 기록(무료 결과 지점)이 손님당 1분 20건 안에 들게 기다리는 데 쓴다.
const sentAt: number[] = [];
function sentLastMinute(now = Date.now()): number {
  while (sentAt.length && now - sentAt[0] >= 60_000) sentAt.shift();
  return sentAt.length;
}
/** 지난 1분 보낸 수가 limit 아래로 내려갈 때까지 남은 ms(지금 보내도 되면 0) */
export function trackSlotWait(limit: number, now = Date.now()): number {
  const n = sentLastMinute(now);
  return n < limit ? 0 : Math.max(0, sentAt[n - limit] + 60_000 - now);
}
const PROP_MAX = 12; // /api/track 의 props 개수 한도(넘으면 서버가 통째로 버렸다)
const VALUE_MAX = 120; // 값 길이 한도
/** 한도를 넘는 값은 통째로 버려지지 않게 여기서 잘라 보낸다(잘랐으면 clip=1). 앞쪽 이름(slug 등)을 남긴다. */
function fitProps(props: EventParams): EventParams {
  let clip = false;
  const out: EventParams = {};
  const keys = [...["slug", "utm"].filter(k => k in props), ...Object.keys(props).filter(k => k !== "slug" && k !== "utm")].filter(k => props[k] !== undefined);
  const room = keys.length > PROP_MAX ? PROP_MAX - 1 : PROP_MAX;
  for (const k of keys.slice(0, room)) {
    const v = props[k];
    if (typeof v === "string" && v.length > VALUE_MAX) { out[k] = v.slice(0, VALUE_MAX); clip = true; }
    else out[k] = v;
  }
  if (keys.length > room) clip = true;
  if (clip) out.clip = 1;
  return out;
}

// 이벤트 1건을 자체 수집 엔드포인트로 전송(페이지 이탈에도 살아남도록 beacon 우선).
function send(event: string, params: EventParams, path?: string): void {
  if (typeof window === "undefined") return;
  sentLastMinute();
  sentAt.push(Date.now());
  const cr = captureCampaign().utm_content ?? creative();
  try {
    // First-party attribution survives the external payment round trip. No saju
    // input or contact information is stored here; the server validates fields.
    const attribution = { campaign: captureCampaign(), v: visitorId(), s: sessionId(), u: cr,
      qa: sessionStorage.getItem("mr_cta_qa") === "1" || sessionStorage.getItem("mr_gate_qa") === "1" || sessionStorage.getItem("mr_detail_qa") === "1"
        || ["gate_qa", "detail_qa", "cta_qa", "demo"].some(k => new URLSearchParams(location.search).has(k)) };
    document.cookie = `mr_purchase_context=${encodeURIComponent(JSON.stringify(attribution))}; Path=/; SameSite=Lax; Secure; Max-Age=86400`;
  } catch { /* Storage/cookies may be disabled; event delivery still runs below. */ }
  try {
    const body = JSON.stringify({
      event,
      path: path ?? location.pathname,
      referrer: referrerHost(),
      // 소재 꼬리표를 자체 DB 쪽에만 실는다(메타는 sendMeta 가 따로 보낸다).
      props: fitProps(cr ? { ...params, utm: cr } : params),
      visitorId: visitorId(),
      sessionId: sessionId(),
    });
    if (!navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      });
    }
  } catch {
    /* 분석 실패가 사용자 흐름을 막지 않도록 무시 */
  }
}

// Only a server-verified receipt can use this path. Persist the Pixel marker AFTER
// fbq accepts/queues the call; an unavailable Pixel must not permanently mark it sent.
export function trackConfirmedPurchase(purchase: PurchaseReceipt): boolean {
  if (typeof window === "undefined" || !isRecentPurchase(purchase.paidAt) ||
      location.pathname.startsWith("/dev/") || ["localhost", "127.0.0.1"].includes(location.hostname)) return false;
  const pixelKey = `mr_purchase_${purchase.orderId}`;
  const ownKey = `mr_purchase_own_${purchase.orderId}`;
  const params = { value: purchase.value, currency: purchase.currency, slug: purchase.slug,
    orderId: purchase.orderId, eventId: purchase.eventId };
  try { if (localStorage.getItem(pixelKey)) return true; } catch { /* in-memory caller guard remains */ }
  let ownSent = false;
  try { ownSent = localStorage.getItem(ownKey) === "1"; } catch { /* optional storage */ }
  if (!ownSent) {
    send("purchase", params);
    try { localStorage.setItem(ownKey, "1"); } catch { /* optional storage */ }
  }
  if (!sendMeta("purchase", params)) return false;
  try { localStorage.setItem(pixelKey, "1"); } catch { /* optional storage */ }
  return true;
}

// 커스텀 이벤트(자체 DB + Clarity 태깅).
export function track(event: string, params: EventParams = {}): void {
  if (typeof window !== "undefined" && (location.pathname.startsWith("/dev/") || ["localhost", "127.0.0.1"].includes(location.hostname))) return;
  send(event, params);
  sendMeta(event, params);
  try {
    window.clarity?.("event", event);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined) window.clarity?.("set", k, String(v));
    }
  } catch {
    /* no-op */
  }
}

// 자체 DB 전용 이벤트 — 메타 픽셀·Clarity 로는 아무것도 안 보낸다(W53 이탈 지점 기록).
// 이름이 META_STANDARD 에 있어도 sendMeta 를 부르지 않으니 메타 쪽 종류·횟수는 그대로다.
// path — 주소 대신 남길 화면 이름(W61 오류 기록: 결과지·주문 번호를 주소에서 지운 꼴). 없으면 지금 주소.
export function trackOwn(event: string, params: EventParams = {}, path?: string): void {
  if (typeof window !== "undefined" && (location.pathname.startsWith("/dev/") || ["localhost", "127.0.0.1"].includes(location.hostname))) return;
  send(event, params, path);
}

// 페이지뷰(라우트 변경 시 호출).
export function pageview(path: string): void {
  if (typeof window !== "undefined" && (location.pathname.startsWith("/dev/") || ["localhost", "127.0.0.1"].includes(location.hostname))) return;
  send("page_view", {}, path);
  // SPA 라우팅에서도 메타가 페이지뷰를 세게 한다(스크립트의 초기 1회만으로는 SPA 이동이 안 잡힌다).
  sendMeta("page_view", location.pathname === "/products/saju-grade" ? { slug: "saju-grade" } : {});
}
