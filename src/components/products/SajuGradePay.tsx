"use client";

import Link from "next/link";
import { type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { TossPaymentsWidgets } from "@tosspayments/tosspayments-sdk";
import type { GradeResultInput } from "@/lib/saju-grade/schema";
import type { SajuGrade } from "@/lib/saju/grade";
import { gradeFillTarget, gradeFocusYear, gradePart2Asks, gradeTocAsk, gradeTocHeadline } from "@/lib/saju/grade-paywall";
import { GRADE_LOCK_HEAD, gradeLockLines } from "@/lib/saju/grade-lock-lines";
import { GradeLockText } from "./GradeLockText";
import { SAJU_GRADE_HIDDEN_COUPONS, SAJU_GRADE_PRICE, type GradeCouponKind } from "@/config/saju-grade-checkout";
import { SAJU_GRADE_WEBTOON_REVIEWS } from "./SajuGradeWebtoonReviews";
import { readGradeCoupon } from "@/lib/saju-grade/coupon-client";
import { track } from "@/lib/analytics";
import { funnelOnce, funnelPay } from "@/lib/funnel-track";
import { gradeSharedFlowEnabled } from "@/lib/saju-grade/shared-flow";
import { LAST_ORDER_SLUG_KEY } from "@/components/checkout/TossWidget";
import { EasyPayLine } from "@/components/checkout/EasyPayLine";
import { EasyPayButtons, EasyPayContinue, easyPayCard, type PayMethodId } from "@/components/checkout/PayMethods";
import { artSrc, dosaFor } from "@/lib/saju-grade/paid/art";
import { PayExitPill, PayExitSheet, PayLeaveSheet, SajuGradeRevisitGift, usePayExitCoupon } from "./SajuGradeHiddenCoupons";
import styles from "./SajuGradePay.module.css";

// 「사주 등급」 v11.2 /pay 결제 페이지 — 피그마 10_사주등급_v11_상페_디자인 › v11.2_결제페이지_pay_390(146:2) 정본.
// 4개 블록(항목별 구성표 · 100% 환불 보장 · 후기/분석 정보/결과 받을 휴대번호 · 결제수단) + 각 블록 하단 금빛 결제 바.
// 결제 버튼은 /api/saju-grade action=order → 토스페이먼츠 결제창(widget/direct) → /products/saju-grade/unlock?tossReturn=1 승인 확인으로 이어진다.
// 스위치(NEXT_PUBLIC_SAJU_GRADE_15JANG=1)가 켜지면: 휴대번호 칸 → 이메일 칸, 결제 버튼 → /api/saju-grade/order(공용 주문)
//   → 토스 결제창 → /checkout/success(공용 승인·구매 신호) → /results/<id>(15장 결과지). 꺼져 있으면 위 흐름 그대로.
// 스위치 켜짐 + ?direct=1(랜딩 하단 「바로 결제하기」): 무료 결과 없이 들어온 손님 — 「분석 정보」 칸이 생년월일 입력 칸이 되고,
//   그 여섯 칸으로 같은 공용 주문을 만든다. 승인은 주문번호로 하니(브라우저 저장소 없이) 카드사·간편결제 앱을 거쳐
//   다른 브라우저로 돌아와도 /checkout/success 가 승인한다.

type SavedResult = {
  name?: string; birthDate: string; birthTime?: string; timeUnknown?: boolean;
  gender?: "male" | "female"; calendar?: "solar" | "lunar"; grade?: SajuGrade;
};
type Snapshot = {
  person?: string; typeName?: string; price?: number; listPrice?: number;
  order?: { id: string; amount: number; status: string; method?: string } | null;
  tossUi?: "direct" | "widget" | null; liveReady?: boolean; mode?: string;
};

const won = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const isUuid = (value: string) => /^[0-9a-f-]{36}$/i.test(value);

function readSaved(id: string): SavedResult | null {
  try {
    const raw = localStorage.getItem(`saju-grade-result:${id}`);
    if (!raw) return null;
    const data = JSON.parse(raw) as SavedResult;
    return data && data.birthDate ? data : null;
  } catch { return null; }
}
function savedInput(id: string, saved: SavedResult | null): GradeResultInput | undefined {
  if (!saved?.grade || !saved.birthDate) return undefined;
  return {
    sessionId: id, name: saved.name ?? "", birthDate: saved.birthDate, birthTime: saved.birthTime ?? "",
    timeUnknown: !!saved.timeUnknown, gender: saved.gender ?? "female", calendar: saved.calendar ?? "solar",
    grade: { ...saved.grade, daeunYears: saved.grade.daeunYears ?? [] },
  };
}
/** 바로결제 폼 → 공용 주문 입력(생년월일 여섯 칸). 빠진 칸이 있으면 undefined. */
function directInput(saved: SavedResult | null) {
  if (!saved?.birthDate || !saved.gender) return undefined;
  const timeUnknown = !!saved.timeUnknown || !/^\d{2}:\d{2}$/.test(saved.birthTime ?? "");
  return {
    name: (saved.name ?? "").trim(), birthDate: saved.birthDate, birthTime: timeUnknown ? "" : saved.birthTime!,
    timeUnknown, gender: saved.gender, calendar: saved.calendar ?? "solar",
  };
}
function fmtBirth(digits: string) {
  return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6, 8)].filter(Boolean).join(".");
}
/** 8자리 → YYYY-MM-DD. 달력에 없는 날·1930년 전·올해 뒤는 "". */
function birthFromDigits(d: string) {
  if (d.length !== 8) return "";
  const y = +d.slice(0, 4), m = +d.slice(4, 6), day = +d.slice(6, 8);
  if (y < 1930 || y > new Date().getFullYear()) return "";
  const dt = new Date(y, m - 1, day);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== day) return "";
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
}
function dateLabel(birthDate?: string) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(birthDate ?? "");
  if (!m) return "";
  return `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일`;
}
function timeLabel(saved: SavedResult | null) {
  if (!saved) return "시간 모름";
  if (saved.timeUnknown || !saved.birthTime) return "시간 모름";
  const [h, m] = saved.birthTime.split(":").map(Number);
  if (Number.isNaN(h)) return "시간 모름";
  const ampm = h < 12 ? "오전" : "오후";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${ampm} ${hour12}시${m ? ` ${m}분` : ""}`;
}

const PAY_METHODS = [
  { id: "naverpay", label: "N pay", badge: "적립 혜택" },
  { id: "kakaopay", label: "pay" },
  { id: "tosspay", label: "toss pay" },
  { id: "card", label: "카드 결제" },
] as const;

export function SajuGradePay({ emailReady = false }: { emailReady?: boolean } = {}) {
  const [ready, setReady] = useState(false);
  const [id, setId] = useState("");
  const [saved, setSaved] = useState<SavedResult | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // W37 — 자체창 큰 버튼: 지금 여는 수단(「여는 중」 표시) + 두 번 누름 잠금(상태 갱신 전 연타도 막는다)
  const [payMethod, setPayMethod] = useState<PayMethodId | null>(null);
  const payLock = useRef(false);
  const [phone, setPhone] = useState("");
  const shared = gradeSharedFlowEnabled();
  const [email, setEmail] = useState("");
  const emailRef = useRef<HTMLInputElement | null>(null);
  const [method, setMethod] = useState<(typeof PAY_METHODS)[number]["id"]>("naverpay");
  const [reviewAt, setReviewAt] = useState(0);
  const [widgetReady, setWidgetReady] = useState(false);
  const widgets = useRef<TossPaymentsWidgets | null>(null);
  // 바로결제(스위치 켜짐 + ?direct=1) — 생년월일을 이 화면에서 받는다.
  const [direct, setDirect] = useState(false);
  const [birthRaw, setBirthRaw] = useState("");
  const birthRef = useRef<HTMLInputElement | null>(null);
  // 천기문 v9 결제 단계처럼: 받을 곳·생일이 비었는데 결제를 누르면 그 칸으로 내려가 칸 아래에 빨간 글로 알린다.
  const [fieldErr, setFieldErr] = useState<{ email?: string; birth?: string }>({});
  // W59 — 이메일 없이 큰 결제 버튼을 누르면 화면을 옮기지 않고 결제 바 안에서 바로 이메일을 받는다(누른 수단을 기억해 그 창으로 잇는다).
  // 12/23 광고 손님이 결제수단을 누르고도 주문이 안 만들어진 채 나갔다 — 예전엔 맨 아래 칸으로 내려가기만 하고 다시 눌러야 했다.
  const [ask, setAsk] = useState<PayMethodId | null>(null);
  const [askHint, setAskHint] = useState<"empty" | "invalid" | null>(null);
  const askRef = useRef<HTMLInputElement | null>(null);
  // 값에 들어간 쿠폰 종류 — 결제 바 할인 줄 글(천기문: 결제 쿠폰은 「…쿠폰 적용」 줄, 재방문 선물은 맨 위 띠만).
  const [couponKind, setCouponKind] = useState<GradeCouponKind | null>(null);
  // W53 — 결제 화면 안 단계(도착 · 이메일 칸 누름 · 제대로 적음 · 막힘 · 주문 · 결제창 복귀 코드). 자체 DB 전용, 이메일 값은 안 보낸다.
  const paySeen = useRef(new Set<string>());
  const emailOk = (value: string) => {
    if (isEmail(value)) funnelOnce(paySeen.current, "email_ok", () => funnelPay("email_ok"));
  };

  const refresh = useCallback(async (resultId: string, input?: GradeResultInput) => {
    const coupon = readGradeCoupon();
    const token = coupon?.token;
    const response = await fetch("/api/saju-grade", {
      method: "POST", cache: "no-store",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${resultId}` },
      body: JSON.stringify({ action: "status", input, couponToken: token }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "결제 정보를 불러오지 못했어요.");
    setSnapshot(data as Snapshot);
    setCouponKind(coupon?.kind ?? (coupon ? "landing" : null));
    return data as Snapshot;
  }, []);

  // 숨은 쿠폰 ① — 무료 결과를 본 손님이 결제 단계에서 머뭇거리면 15,000원 쿠폰(천기문 exp_pay_exit_return 그대로, W23g).
  // 값은 쿠폰을 넣은 뒤 서버(status)가 서명 토큰으로 다시 정한다.
  const exit = usePayExitCoupon({
    enabled: SAJU_GRADE_HIDDEN_COUPONS && ready && !!id && !direct,
    reprice: async () => {
      try { await refresh(id, savedInput(id, saved)); return true; } catch { return false; }
    },
  });
  const { markAction } = exit;
  // 토스 결제수단 칸(iframe)을 누르면 「결제수단을 건드림」으로 본다(천기문 pay_method).
  useEffect(() => {
    const onBlur = () => window.setTimeout(() => {
      const el = document.activeElement;
      if (el?.tagName === "IFRAME" && el.closest("#saju-grade-pay-methods")) markAction("pay_method");
    }, 0);
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, [markAction]);

  useEffect(() => {
    if (gradeSharedFlowEnabled() && new URLSearchParams(window.location.search).get("direct") === "1") {
      // 무료 결과 없이 들어온 손님. 세션 키는 토스 customerKey·쿠폰 값 확인(status)에만 쓴다 — 결과는 공용 주문에 붙는다.
      const sessionId = crypto.randomUUID();
      setDirect(true);
      setId(sessionId);
      funnelPay("arrive", { direct: 1 });
      setSaved({ birthDate: "", birthTime: "", timeUnknown: false, calendar: "solar" });
      try {
        const cachedEmail = localStorage.getItem("saju-grade-pay-email");
        if (cachedEmail) setEmail(cachedEmail);
      } catch { /* noop */ }
      void refresh(sessionId)
        .catch(err => setError(err instanceof Error ? err.message : "결제 정보를 불러오지 못했어요."))
        .finally(() => setReady(true));
      return;
    }
    let resultId = window.location.hash.slice(1);
    if (!isUuid(resultId)) {
      try { resultId = localStorage.getItem("saju-grade-latest") ?? ""; } catch { /* noop */ }
    }
    if (!isUuid(resultId)) { funnelPay("arrive", { found: 0 }); setReady(true); return; }
    funnelPay("arrive", { found: 1 });
    setId(resultId);
    const record = readSaved(resultId);
    setSaved(record);
    try {
      const cachedPhone = localStorage.getItem("saju-grade-pay-phone");
      if (cachedPhone) setPhone(cachedPhone);
      const cachedEmail = localStorage.getItem("saju-grade-pay-email");
      if (cachedEmail) setEmail(cachedEmail);
    } catch { /* noop */ }
    void refresh(resultId, savedInput(resultId, record))
      .then(data => {
        if (data.order?.status === "paid") window.location.assign(`/products/saju-grade/unlock#${resultId}`);
      })
      .catch(err => setError(err instanceof Error ? err.message : "결제 정보를 불러오지 못했어요."))
      .finally(() => setReady(true));
  }, [refresh]);

  // 토스 결제위젯 모드 — 결제수단 목록과 약관을 실제 위젯으로 렌더한다(승인 전 결제창 호출에 필요).
  useEffect(() => {
    if (!id || !snapshot || snapshot.mode === "manual" || !snapshot.liveReady) return;
    if (snapshot.tossUi !== "widget" || snapshot.order?.status === "paid") return;
    let cancelled = false;
    const rendered: { destroy: () => Promise<void> }[] = [];
    setWidgetReady(false);
    void (async () => {
      const { loadWidgets } = await import("@/lib/toss/client");
      const instance = await loadWidgets(id);
      if (cancelled) return;
      await instance.setAmount({ currency: "KRW", value: snapshot.price ?? SAJU_GRADE_PRICE });
      let methods;
      try { methods = await instance.renderPaymentMethods({ selector: "#saju-grade-pay-methods", variantKey: "new" }); }
      catch { if (cancelled) return; methods = await instance.renderPaymentMethods({ selector: "#saju-grade-pay-methods", variantKey: "DEFAULT" }); }
      rendered.push(methods);
      if (cancelled) { await methods.destroy(); return; }
      const agreement = await instance.renderAgreement({ selector: "#saju-grade-pay-agreement", variantKey: "AGREEMENT" });
      rendered.push(agreement);
      if (cancelled) { await agreement.destroy(); return; }
      widgets.current = instance;
      setWidgetReady(true);
    })().catch(() => { if (!cancelled) setError("결제수단을 띄우지 못했어요. 화면을 새로 열어 주세요."); });
    return () => { cancelled = true; widgets.current = null; setWidgetReady(false); for (const view of rendered) void view.destroy().catch(() => {}); };
  }, [id, snapshot]);

  /** 이메일 칸 두 곳(본문 칸 · 결제 바 안 칸)이 같은 값을 쓴다 */
  function changeEmail(raw: string) {
    if (fieldErr.email) setFieldErr({});
    if (askHint) setAskHint(null);
    markAction("phone");
    const value = raw.slice(0, 200);
    setEmail(value);
    try { localStorage.setItem("saju-grade-pay-email", value); } catch { /* noop */ }
  }

  const price = snapshot?.price ?? SAJU_GRADE_PRICE;
  // 정상가 = 34,900(다른 화면과 같은 34,900 → 24,900). grade-upsell 의 compareAtPrice(54,600)는 업셀 카드용이라 여기서 쓰지 않는다.
  const listPrice = SAJU_GRADE_PRICE;
  const displayName = saved?.name?.trim() || snapshot?.person || "";
  const personLabel = displayName ? `${displayName}님` : "고객님";
  const dateText = dateLabel(saved?.birthDate) || dateLabel("");
  const calendarKo = saved?.calendar === "lunar" ? "음력" : "양력";
  // 나가기 창 도사 컷(손을 들어 막는 컷) — 손님 성별의 반대 도사. 뒤로 가기 전에 미리 받아 둔다.
  const leaveArt = artSrc("new:D29", dosaFor(saved?.gender));
  useEffect(() => { new window.Image().src = leaveArt; }, [leaveArt]);
  const genderKo = saved?.gender === "male" ? "남성" : saved?.gender === "female" ? "여성" : "-";
  // W23 — 무료 결과 총평의 잠긴 넷과 같은 손님 말(웹툰 미끼를 받는 말, 유료 15장에 실제로 있는 장만). 머리글도 무료 목차와 같은 꼴.
  // W50 — 무료 카드와 같은 「아직 안 푼 네 가지」(앞은 읽히고 핵심만 가림, 답은 화면에 없다)
  const lockLines = gradeLockLines({ focusYear: gradeFocusYear(), fillTarget: saved?.grade ? gradeFillTarget(saved.grade).target : "" });
  // W30 — 토스 결제(위젯·자체창)에서는 우리가 그린 수단 칸(N pay·pay·toss pay·카드 결제)을 그리지 않는다.
  //   그 칸에서 고른 값은 결제에 쓰이지 않아, 카카오페이를 눌러도 위젯 기본값(계좌이체) 창이 열릴 수 있었다(손님은 수단을 두 번 고른다).
  //   위젯이면 토스 위젯 칸 하나만, 자체창이면(카드 창을 바로 연다) 수단 칸 자체가 없다. 무통장·수동은 그대로.
  const tossPay = !!snapshot?.liveReady && snapshot?.mode !== "manual" && (snapshot?.tossUi === "widget" || snapshot?.tossUi === "direct");
  const widgetPay = tossPay && snapshot?.tossUi === "widget";
  const tocHeadline = gradeTocHeadline(15);
  const part2Asks = gradePart2Asks();

  /** methodId = 자체창 큰 버튼에서 누른 수단(W37). 위젯·무통장은 버튼 하나라 없다. */
  async function payNow(methodId?: PayMethodId) {
    if (busy || !id || payLock.current) return;
    payLock.current = true;
    markAction("pay_button");
    setBusy(true); setError(""); setFieldErr({}); setPayMethod(methodId ?? null);
    // 기존 기록 그대로 + 누른 수단(method)만 더한다. 메타로는 slug·금액만 나간다(analytics sendMeta).
    track("grade_checkout", { slug: "saju-grade", ...(methodId ? { method: methodId } : {}) });
    track("pay_view", { slug: "saju-grade", via: "pay-page", ...(methodId ? { method: methodId } : {}) });
    try {
      if (shared) { await paySharedOrder(methodId); return; }
      const input = savedInput(id, saved);
      const token = readGradeCoupon()?.token;
      const response = await fetch("/api/saju-grade", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${id}` },
        body: JSON.stringify({ action: "order", consent: true, depositor: saved?.name?.trim() || undefined, input, couponToken: token }),
      });
      const data = await response.json();
      if (!response.ok) { funnelPay("order_fail", { code: response.status }); throw new Error(data.error || "결제를 시작하지 못했어요."); }
      funnelPay("order");
      const order = data.order as Snapshot["order"];
      if (!order || order.status === "paid") { window.location.assign(`/products/saju-grade/unlock#${id}`); return; }
      if (order.method === "toss") {
        try { localStorage.setItem("saju-grade-latest", id); } catch { /* noop */ }
        const urls = {
          orderId: order.id, orderName: "명운록 사주 등급 전체 풀이",
          successUrl: `${window.location.origin}/products/saju-grade/unlock?tossReturn=1`,
          failUrl: `${window.location.origin}/products/saju-grade/unlock?tossFailed=1`,
        };
        if (snapshot?.tossUi === "widget") {
          if (!widgets.current || !widgetReady) throw new Error("결제수단을 띄우는 중이에요. 잠깐 뒤에 다시 눌러 주세요.");
          await widgets.current.requestPayment(urls);
          return;
        }
        if (snapshot?.tossUi === "direct") {
          const { loadPayment } = await import("@/lib/toss/client");
          const payment = await loadPayment(id);
          await payment.requestPayment({ method: "CARD", amount: { currency: "KRW", value: order.amount }, ...urls, card: easyPayCard(methodId ?? "card") });
          return;
        }
      }
      // 무통장·수동 모드 등 — 기존 주문 확인 화면으로 이어 준다.
      window.location.assign(`/products/saju-grade/unlock#${id}`);
    } catch (err) {
      // 토스 결제창이 닫히거나 거절되면 SDK 가 코드(USER_CANCEL 등)를 준다 — 코드만 남긴다
      const code = (err as { code?: unknown } | null)?.code;
      if (typeof code === "string") funnelPay("return", { code: code.slice(0, 60), method: methodId });
      setError(err instanceof Error ? err.message : "결제를 시작하지 못했어요. 다시 시도해 주세요.");
    } finally { payLock.current = false; setBusy(false); setPayMethod(null); }
  }

  // 공용 주문 흐름(스위치 켜짐) — 주문은 서버가 쿠폰을 검증해 금액을 정하고, 승인은 /checkout/success 가 한다.
  async function paySharedOrder(methodId?: PayMethodId) {
    const input = direct ? directInput(saved) : savedInput(id, saved);
    if (!input) {
      if (!direct) { funnelPay("order_fail", { code: "no_free_result", method: methodId }); throw new Error("먼저 사주 등급 무료 풀이를 본 뒤 결제해 주세요."); }
      funnelPay("blocked", { field: "birth", method: methodId });
      setAsk(null);
      setFieldErr({ birth: "생년월일과 성별을 적어 주세요." });
      birthRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    const mail = email.trim();
    if (!isEmail(mail)) {
      const why = mail ? "invalid" : "empty"; // 값은 싣지 않는다 — 비었는지·덜 적혔는지만
      funnelPay("blocked", { field: "email", code: why, method: methodId });
      if (methodId) {
        // 처음 빈칸으로 눌렀을 땐 빨간 글 없이 칸만 연다. 이어서 또 비었거나 덜 적혔으면 그때 알린다.
        // flushSync — 누른 그 순간에 칸이 생겨 커서까지 들어가야 아이폰에서도 키보드가 올라온다.
        flushSync(() => { setAsk(methodId); setAskHint(mail || ask ? why : null); });
        askRef.current?.focus({ preventScroll: true });
        return;
      }
      setFieldErr({ email: "결과 링크를 받을 이메일을 적어 주세요." });
      emailRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    emailOk(mail);
    setAsk(null); setAskHint(null);
    if (!snapshot?.liveReady || snapshot.mode === "manual") {
      funnelPay("order_fail", { code: "not_ready", method: methodId });
      throw new Error("카드결제 준비 중이에요. 잠시 후 다시 시도해 주세요.");
    }
    let response: Response;
    try {
      response = await fetch("/api/saju-grade/order", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input, email: mail, couponToken: readGradeCoupon()?.token }),
      });
    } catch {
      funnelPay("order_fail", { code: "network", method: methodId });
      throw new Error("인터넷이 잠깐 끊겼어요. 한 번만 더 눌러 주세요.");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.orderId) {
      funnelPay("order_fail", { code: String(data.code ?? response.status).slice(0, 60), method: methodId });
      throw new Error(data.error || "결제를 시작하지 못했어요. 한 번만 더 눌러 주세요.");
    }
    funnelPay("order", { method: methodId });
    try {
      localStorage.setItem("saju-grade-latest", id);
      sessionStorage.setItem(LAST_ORDER_SLUG_KEY, "saju-grade");
    } catch { /* noop */ }
    const urls = {
      orderId: data.orderId as string, orderName: "명운록 사주 등급 전체 풀이", customerEmail: mail,
      successUrl: `${window.location.origin}/checkout/success`,
      failUrl: `${window.location.origin}/checkout/fail`,
    };
    if (snapshot.tossUi === "widget") {
      if (!widgets.current || !widgetReady) throw new Error("결제수단을 띄우는 중이에요. 잠깐 뒤에 다시 눌러 주세요.");
      if (data.amount !== snapshot.price) await widgets.current.setAmount({ currency: "KRW", value: data.amount });
      await widgets.current.requestPayment(urls);
      return;
    }
    const { loadPayment } = await import("@/lib/toss/client");
    const payment = await loadPayment(id);
    await payment.requestPayment({ method: "CARD", amount: { currency: "KRW", value: data.amount }, ...urls, card: easyPayCard(methodId ?? "card") });
  }

  if (!ready) return <div className={styles.page}><p className={styles.loading}>결제 정보를 확인하고 있어요…</p></div>;
  if (!id) return (
    <div className={styles.page}>
      <div className={styles.emptyCard}>
        <h1 className={`font-myeongjo ${styles.emptyTitle}`}>결제 정보를 찾지 못했어요</h1>
        <p className={styles.emptyLead}>먼저 사주 등급 무료 풀이를 본 뒤 다시 열어 주세요.</p>
        <Link href="/products/saju-grade" className={styles.emptyLink}>사주 등급 확인하러 가기</Link>
      </div>
    </div>
  );

  return (
    <div className={styles.page} data-grade-pay="v11.2">
      {/* 숨은 쿠폰 ② — 다시 온 손님 선물이 살아 있으면 맨 위 붉은 띠(천기문 결제 단계 그대로). */}
      <SajuGradeRevisitGift surface="pay" />
      {/* Screen 1 — 항목별 구성표 */}
      <section className={styles.card} aria-labelledby="pay-s1">
        {/* W35(12/22 형님 「천기문 따라서」) — 무료 잠금 칸 「그래서 언제 풀리는지, 여기부터 잠겨 있어」와 같은 말이 큰 줄(유료 4·15장),
            돈·이직 질문은 그 밑 작은 줄(유료 4장 · 6장 제목 그대로 — grade-paywall.ts gradePart2Asks). 「2부」 같은 우리 말은 큰 줄에 안 쓴다. */}
        <h1 id="pay-s1" className={`font-myeongjo ${styles.heroTitle}`} data-pay-title>그래서 언제 풀리는지,<br />해마다 짚어 드려요</h1>
        <p className={`font-myeongjo ${styles.heroAsk}`} data-pay-ask>{part2Asks[0]}</p>
        <p className={`font-myeongjo ${styles.heroAsk} ${styles.heroAskNext}`} data-pay-ask>{part2Asks[2]}</p>
        <p className={styles.heroSub}>{direct ? "내 사주 그대로 답해 드려요. 아래는 무료 풀이에서 보이는 것과 전체 풀이에서 보실 것이에요." : `${displayName ? `${displayName}님` : "내"} 사주 그대로 답해 드려요. 아래는 지금까지 보신 것과 이어서 열릴 것이에요.`}</p>
        <table className={styles.table}>
          <thead>
            <tr><th>항목</th><th>방금 본 무료</th><th className={styles.thAll}>전체 풀이</th></tr>
          </thead>
          <tbody>
            <tr><td>들어가며</td><td>공개 1장</td><td className={styles.tdAll}>1장 <span className={styles.check}>✓</span></td></tr>
            <tr><td>1부 · 나를 알아보기</td><td>2 / 3장 공개</td><td className={styles.tdAll}>3장 <span className={styles.check}>✓</span></td></tr>
            <tr><td>2부 · 타이밍의 기술</td><td className={styles.muted}>[미공개]</td><td className={styles.tdAll}>3장 <span className={styles.check}>✓</span></td></tr>
            <tr className={styles.rowOpen}>
              <td>3부 · 재물과 직업</td><td className={styles.muted}>[미공개]</td><td className={styles.tdAll}>3장 <span className={styles.check}>✓</span></td>
            </tr>
            <tr className={styles.rowSub}><td colSpan={3}>
              <ol>
                <li>01　{gradeTocAsk("맞는 일과 피해야 할 일")}</li>
                <li>02　{gradeTocAsk("사업이냐 조직이냐 — 어느 쪽이 남는가")}</li>
                <li>03　{gradeTocAsk("돈이 새는 선택과 거래 습관")}</li>
              </ol>
            </td></tr>
            <tr><td>4부 · 관계와 연애</td><td className={styles.muted}>[미공개]</td><td className={styles.tdAll}>3장 <span className={styles.check}>✓</span></td></tr>
            <tr><td>5부 · 실천 전략</td><td className={styles.muted}>[미공개]</td><td className={styles.tdAll}>3장 <span className={styles.check}>✓</span></td></tr>
            <tr className={styles.rowOpen} data-pay-locked>
              <td>{GRADE_LOCK_HEAD}</td><td className={styles.muted}>[미공개]</td><td className={styles.tdAll}>4가지 <span className={styles.check}>✓</span></td>
            </tr>
            <tr className={styles.rowSub}><td colSpan={3}>
              <ol>
                {lockLines.map((line, i) => <li key={line.no} data-pay-lock-line={i + 1}>0{i + 1}　<GradeLockText line={line} /></li>)}
              </ol>
            </td></tr>
          </tbody>
        </table>
        <p className={styles.tableNote}>{tocHeadline} · 한 번 결제로 평생 다시 열어 봐요</p>
      </section>

      {/* Screen 2 — 실시간 열람 + 환불 안내 */}
      <section className={styles.liveRow} aria-label="지금 보는 사람">
        <span className={styles.liveDot} aria-hidden="true" />
        <span className={styles.liveText}>지금 10명이 같은 화면을 보는 중이에요</span>
        <span className={styles.liveTime}>방금 전</span>
      </section>
      <section className={styles.card} aria-labelledby="pay-s2">
        <div className={styles.refundBadge}>환불 100% 약속</div>
        <h2 id="pay-s2" className={`font-myeongjo ${styles.sectionTitle}`}>풀이가 와닿지 않으면,<br />낸 돈 전부 돌려드려요</h2>
        <p className={styles.refundSub}><strong>{personLabel}</strong> 사주 하나로만 쓴 풀이, 받아 보고 정하셔도 늦지 않아요.</p>
        <ol className={styles.refundList}>
          <li>
            <span className={styles.refundNo}>01</span>
            <div><h3>받고 7일 안에는 전액 환불</h3><p>읽고 나서 내 얘기 같지 않으면, 한 푼 남김없이 환불해 드려요.</p></div>
          </li>
          <li>
            <span className={styles.refundNo}>02</span>
            <div><h3>어려운 대목은 몇 번이든 다시 물어보셔도 돼요</h3><p>{personLabel} 사주를 펼쳐 놓고 바로 답해 드려요.</p></div>
          </li>
          <li>
            <span className={styles.refundNo}>03</span>
            <div><h3>카드 할부도 받아요</h3><p>한꺼번에 내기 버거우시면, 몇 달로 나눠 내셔도 괜찮아요.</p></div>
          </li>
        </ol>
      </section>

      {/* Screen 3 — 후기 캐러셀 + 분석 정보 + 결과 받을 휴대번호 */}
      <section className={styles.card} aria-label="이용 후기">
        {reviewAt === 0 ? (
          <>
            <div className={styles.reviewTop}>
              <span className={styles.reviewStars} aria-label="별점 5점 만점에 5점">★★★★★</span>
              <span className={styles.reviewVia}>네이버페이 결제</span>
            </div>
            <blockquote className={styles.reviewQuote}>
              애들 키우면서 진 빚은 지금도 남편만 알아요. 그런데{' '}
              <mark>돈이 새던 해가 그 해 그대로 찍혀 있어서</mark> 한참을 멈춰 있었어요. 이제 갚는 순서부터 정했습니다.
            </blockquote>
            <p className={styles.reviewWho}>정OO · 50대</p>
          </>
        ) : (
          // 2~30번째 = 이용 후기 1~29번(SajuGradeWebtoonReviews.ts) — 긴 글은 pay 줄(두세 줄)로 보여 준다(천기문 결제 단계 후기 길이)
          <ReviewSlide review={SAJU_GRADE_WEBTOON_REVIEWS[reviewAt - 1]} />
        )}
        <div className={styles.carousel} aria-label={`후기 ${reviewAt + 1} / ${REVIEW_COUNT}`}>
          <button type="button" className={styles.carouselBtn} aria-label="이전 후기"
            onClick={() => setReviewAt(i => (i + REVIEW_COUNT - 1) % REVIEW_COUNT)}>‹</button>
          <span>{reviewAt + 1} / {REVIEW_COUNT}</span>
          <button type="button" className={styles.carouselBtn} aria-label="다음 후기"
            onClick={() => setReviewAt(i => (i + 1) % REVIEW_COUNT)}>›</button>
        </div>
      </section>
      <p className={styles.checkNotice}>ⓘ 생일·태어난 시간이 맞는지 결제 전에 한 번 더 봐 주세요.</p>

      {direct ? (
      <section className={styles.card} aria-labelledby="pay-info" data-grade-direct-form>
        <h2 id="pay-info" className={`font-myeongjo ${styles.sectionTitleLeft}`}>분석 정보</h2>
        <p className={styles.phoneLead}>생년월일만 넣으면 바로 5부 15장 전체 풀이를 써 드려요</p>
        <div style={{ display: "grid", gap: 10 }}>
          <input className={styles.phoneInput} placeholder="이름 (선택)" aria-label="이름" maxLength={20} value={saved?.name ?? ""}
            onChange={e => setSaved(cur => ({ ...(cur ?? { birthDate: "" }), name: e.target.value.slice(0, 20) }))} />
          <div style={{ display: "flex", gap: 8 }}>
            {(["female", "male"] as const).map(g => (
              <button key={g} type="button" className={`${styles.methodBtn} ${saved?.gender === g ? styles.methodOn : ""}`} aria-pressed={saved?.gender === g}
                style={{ flex: 1 }} onClick={() => setSaved(cur => ({ ...(cur ?? { birthDate: "" }), gender: g }))}>{g === "female" ? "여성" : "남성"}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input ref={birthRef} className={`${styles.phoneInput} ${fieldErr.birth ? styles.inputErr : ""}`} style={{ flex: 1 }} inputMode="numeric" placeholder="생년월일 8자리 (예: 19900315)" aria-label="생년월일"
              aria-invalid={!!fieldErr.birth} aria-describedby={fieldErr.birth ? "pay-birth-err" : undefined}
              value={fmtBirth(birthRaw)} onChange={e => {
                if (fieldErr.birth) setFieldErr({});
                const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
                setBirthRaw(digits);
                setSaved(cur => ({ ...(cur ?? { birthDate: "" }), birthDate: birthFromDigits(digits) }));
              }} />
            <select className={styles.phoneInput} style={{ width: 92 }} aria-label="양력 음력" value={saved?.calendar ?? "solar"}
              onChange={e => setSaved(cur => ({ ...(cur ?? { birthDate: "" }), calendar: e.target.value === "lunar" ? "lunar" : "solar" }))}>
              <option value="solar">양력</option><option value="lunar">음력</option>
            </select>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input className={styles.phoneInput} style={{ flex: 1 }} type="time" aria-label="태어난 시간" disabled={!!saved?.timeUnknown} value={saved?.birthTime ?? ""}
              onChange={e => setSaved(cur => ({ ...(cur ?? { birthDate: "" }), birthTime: e.target.value.slice(0, 5) }))} />
            <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 14, whiteSpace: "nowrap" }}>
              <input type="checkbox" checked={!!saved?.timeUnknown}
                onChange={e => setSaved(cur => ({ ...(cur ?? { birthDate: "" }), timeUnknown: e.target.checked, birthTime: e.target.checked ? "" : cur?.birthTime ?? "" }))} />
              시간 모름
            </label>
          </div>
        </div>
        {fieldErr.birth && <p id="pay-birth-err" className={styles.fieldErr} data-field-err>{fieldErr.birth}</p>}
      </section>
      ) : (
      <section className={styles.card} aria-labelledby="pay-info">
        <div className={styles.infoHead}>
          <h2 id="pay-info" className={`font-myeongjo ${styles.sectionTitleLeft}`}>분석 정보</h2>
          <Link href="/products/saju-grade" className={styles.editPill} onClick={() => markAction("saju_info")}>✎ 수정</Link>
        </div>
        <dl className={styles.infoList}>
          <div><dt>이름</dt><dd>{displayName || "-"}</dd></div>
          <div><dt>생년월일</dt><dd>{dateText ? `${dateText} (${calendarKo})` : "-"}</dd></div>
          <div><dt>태어난 시간</dt><dd>{timeLabel(saved)}</dd></div>
          <div><dt>성별</dt><dd>{genderKo}</dd></div>
          <div><dt>MBTI</dt><dd>-</dd></div>
        </dl>
      </section>
      )}

      {shared ? (
      <section className={styles.card} aria-labelledby="pay-email">
        {/* 실제로 하는 일만 적는다: 결제 직후 화면에서 결과가 열리고 주소 복사 버튼이 있다(항상).
            메일은 발송 설정이 있을 때만, 15장이 다 채워진 뒤 간다(회원도 여기 적은 주소로). */}
        <h2 id="pay-email" className={`font-myeongjo ${styles.sectionTitleLeft}`}>{emailReady ? "결과를 받을 이메일" : "결제 확인용 이메일"}</h2>
        <p className={styles.phoneLead}>
          {emailReady
            ? "결제 직후 결과가 바로 열리고, 같은 결과 링크를 이 이메일로도 보내드려요"
            : "결제 직후 결과가 바로 열려요. 결과 주소 복사 버튼으로 언제든 다시 열 수 있어요"}
        </p>
        <input ref={emailRef} className={`${styles.phoneInput} ${fieldErr.email ? styles.inputErr : ""}`} type="email" inputMode="email" autoComplete="email" placeholder="you@example.com"
          aria-label="결과를 받을 이메일" aria-invalid={!!fieldErr.email} aria-describedby={fieldErr.email ? "pay-email-err" : undefined} value={email}
          onFocus={() => funnelOnce(paySeen.current, "email_focus", () => funnelPay("email_focus"))} onBlur={() => emailOk(email)} onChange={e => changeEmail(e.target.value)} />
        {fieldErr.email && <p id="pay-email-err" className={styles.fieldErr} data-field-err>{fieldErr.email}</p>}
      </section>
      ) : (
      <section className={styles.card} aria-labelledby="pay-phone">
        <h2 id="pay-phone" className={`font-myeongjo ${styles.sectionTitleLeft}`}>풀이 링크 받을 번호</h2>
        <p className={styles.phoneLead}>평생 언제든 다시 열어 볼 주소를 보내 드려요</p>
        <input className={styles.phoneInput} type="tel" inputMode="numeric" placeholder="010-0000-0000" aria-label="풀이 링크 받을 번호"
          value={phone} onChange={e => {
            markAction("phone");
            const digits = e.target.value.replace(/\D/g, "").slice(0, 11);
            const fmt = digits.length <= 3 ? digits : digits.length <= 7 ? `${digits.slice(0, 3)}-${digits.slice(3)}` : `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
            setPhone(fmt);
            try { localStorage.setItem("saju-grade-pay-phone", fmt); } catch { /* noop */ }
          }} />
      </section>
      )}

      {/* Screen 4 — 결제수단. 토스 결제면 토스 위젯 칸 하나만(제목 「결제수단」 하나), 자체창이면 칸 없음, 무통장·수동은 예전 그대로. */}
      {!(tossPay && !widgetPay) && (
      <section className={styles.card} aria-labelledby="pay-s4" data-grade-pay-methods={widgetPay ? "widget" : "ours"}>
        <h2 id="pay-s4" className={`font-myeongjo ${styles.sectionTitleLeft}`}>결제수단</h2>
        {!tossPay && <>
        <p className={styles.methodTitle}>결제 방법</p>
        <div className={styles.methodGrid} role="group" aria-label="결제 방법 선택">
          {PAY_METHODS.map(m => (
            <button key={m.id} type="button" className={`${styles.methodBtn} ${styles[`method_${m.id}`]} ${method === m.id ? styles.methodOn : ""}`}
              aria-pressed={method === m.id} onClick={() => { markAction("pay_method"); setMethod(m.id); }}>
              {"badge" in m && <span className={styles.methodBadge}>{m.badge}</span>}
              {m.id === "tosspay" ? <span className={styles.tossWord}>toss <b>pay</b></span> : m.id === "kakaopay" ? <span className={styles.kakaoWord}>pay</span> : m.label}
            </button>
          ))}
        </div>
        </>}
        {/* 「pay_method」 행동 기록은 위 iframe blur 감시가 이 칸(#saju-grade-pay-methods) 클릭으로 남긴다. */}
        {widgetPay && (
          <div className={styles.widgetOnly} aria-label="결제수단 선택(토스페이먼츠)">
            <div id="saju-grade-pay-methods" />
            <div id="saju-grade-pay-agreement" />
          </div>
        )}
      </section>
      )}

      {/* 천기문 v9 결제 단계 그대로: 결제 버튼은 화면 맨 아래에 붙은 하나뿐(본문 안 버튼·요약 칸 없음). 쿠폰을 쓴 손님만 버튼 위에 할인 줄. */}
      {/* W37 — 자체창이면 결제 바 약관을 한 줄로 줄이고, 둘째 줄(안전한 결제 · 토스페이먼츠)은 본문 끝으로 내린다(바 높이). */}
      {tossPay && !widgetPay && <p className={styles.safeNote} data-grade-pay-safe>· 안전한 결제 · 토스페이먼츠</p>}
      <PayBar price={price} listPrice={listPrice} couponKind={couponKind} busy={busy} error={error} onPay={() => void payNow()}
        easyLine={widgetPay ? "widget" : false} easyPay={tossPay && !widgetPay} payMethod={payMethod} onPayMethod={m => void payNow(m)}
        ask={ask && <PayAskEmail inputRef={askRef} method={ask} price={price} busy={busy} email={email} hint={askHint} emailReady={emailReady}
          onChange={changeEmail} onBlur={() => emailOk(email)} onSubmit={() => void payNow(ask)} onBack={() => { setAsk(null); setAskHint(null); }}
          onFocus={() => funnelOnce(paySeen.current, "email_focus", () => funnelPay("email_focus"))} />}
        pill={exit.phase === "mini" && exit.coupon ? <PayExitPill coupon={exit.coupon} onOpen={exit.open} /> : null} />
      {exit.leave && (
        <PayLeaveSheet ask={exit.leave} applying={exit.applying} art={leaveArt} onClose={() => exit.stay("close")} onGo={exit.goOut}
          onKeep={() => {
            if (exit.leave?.mode === "keep") { exit.stay("apply"); return; }
            void exit.apply().then(ok => { exit.stay("apply"); if (!ok) setError("쿠폰을 넣지 못했어요. 원래 값으로는 그대로 결제할 수 있어요."); });
          }} />
      )}
      {!exit.leave && exit.phase === "sheet" && exit.coupon && (
        <PayExitSheet coupon={exit.coupon} applying={exit.applying} onClose={exit.close}
          onApply={() => void exit.apply().then(ok => { if (!ok) setError("쿠폰을 넣지 못했어요. 원래 값으로는 그대로 결제할 수 있어요."); })} />
      )}
    </div>
  );
}

// 첫 장(고정 문구) + 웹툰 후기 29건 = 30 — 「1 / 30」 표기 그대로.
const REVIEW_COUNT = Math.min(30, SAJU_GRADE_WEBTOON_REVIEWS.length + 1);

function ReviewSlide({ review }: { review: (typeof SAJU_GRADE_WEBTOON_REVIEWS)[number] }) {
  const stars = `${"★".repeat(Math.round(Number(review.rating) || 5))} ${review.rating}`;
  return (
    <>
      <div className={styles.reviewTop}>
        <span className={styles.reviewStars} aria-label={`별점 5점 만점에 ${review.rating}점`}>{stars}</span>
        <span className={styles.reviewVia}>{review.ilju} · {review.time}</span>
      </div>
      <blockquote className={styles.reviewQuote}>{review.pay ?? review.text}</blockquote>
      <p className={styles.reviewWho}>{review.email}</p>
    </>
  );
}

/** W59 — 결제 바 안 이메일 칸. 적고 노란(누른 수단 색) 버튼이나 키보드 「이동」을 한 번 누르면 고른 결제창으로 이어진다. */
function PayAskEmail({ inputRef, method, price, busy, email, hint, emailReady, onChange, onFocus, onBlur, onSubmit, onBack }: {
  inputRef: RefObject<HTMLInputElement | null>; method: PayMethodId; price: number; busy: boolean; email: string;
  hint: "empty" | "invalid" | null; emailReady: boolean;
  onChange: (value: string) => void; onFocus: () => void; onBlur: () => void; onSubmit: () => void; onBack: () => void;
}) {
  return (
    <form className={styles.ask} noValidate data-grade-pay-ask={method} onSubmit={e => { e.preventDefault(); onSubmit(); }}>
      <div className={styles.askHead}>
        <label htmlFor="grade-ask-email">{emailReady ? "결과 받을 이메일만 적어 주세요" : "이메일만 적어 주세요"}</label>
        <button type="button" onClick={onBack} disabled={busy}>다른 결제수단</button>
      </div>
      <input id="grade-ask-email" ref={inputRef} className={`${styles.phoneInput} ${styles.askInput} ${hint ? styles.inputErr : ""}`}
        type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go"
        placeholder="you@naver.com" aria-invalid={!!hint} aria-describedby={hint ? "grade-ask-err" : undefined}
        value={email} onChange={e => onChange(e.target.value)} onFocus={onFocus} onBlur={onBlur} />
      {hint && <p id="grade-ask-err" role="alert" className={styles.fieldErr} data-grade-ask-hint={hint}>
        {hint === "empty" ? "이메일을 적으면 바로 결제창이 열려요." : "이메일 주소를 끝까지 적어 주세요. 예) you@naver.com"}
      </p>}
      <EasyPayContinue method={method} amount={price} paying={busy} />
    </form>
  );
}

function PayBar({ price, listPrice, couponKind, busy, error, onPay, pill, easyLine = false, easyPay = false, payMethod = null, onPayMethod, ask = null }: {
  price: number; listPrice: number; couponKind: GradeCouponKind | null; busy: boolean; error: string; onPay: () => void; pill?: ReactNode;
  /** W30 — 결제위젯이면 버튼 바로 위에 「카카오페이·네이버페이·토스페이로 3초 결제」(운영 위젯에 켜진 수단만). */
  easyLine?: "widget" | false;
  /** W37 — 자체창이면 파란 버튼 하나 대신 큰 버튼 묶음(카카오페이 한 줄 + 네이버페이·토스페이·카드). 누른 수단 창이 바로 열린다. */
  easyPay?: boolean; payMethod?: PayMethodId | null; onPayMethod?: (methodId: PayMethodId) => void;
  /** W59 — 이메일 없이 눌렀을 때 버튼 묶음 자리에 대신 서는 이메일 칸 */
  ask?: ReactNode;
}) {
  const bar = useRef<HTMLDivElement | null>(null);
  const asking = !!ask;
  // 키보드가 올라와 화면이 낮아져도(360×508 등) 바닥에 붙은 결제 바가 입력칸을 가리지 않게,
  // 바 높이만큼 문서 scroll-padding-bottom 을 준다 — 브라우저가 입력칸을 화면 안으로 굴릴 때 바 위로 올린다.
  // (자체창 큰 버튼 바만 — 위젯·무통장 바는 지금 그대로 둔다)
  useEffect(() => {
    const el = bar.current;
    if (!easyPay || asking || !el || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const apply = () => { root.style.scrollPaddingBottom = `${Math.ceil(el.getBoundingClientRect().height) + 8}px`; };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => { observer.disconnect(); root.style.scrollPaddingBottom = ""; };
  }, [easyPay, asking]);
  // 이메일을 받는 동안 — 키보드가 화면을 덮는 휴대폰(아이폰·요즘 크롬)에서도 칸과 버튼이 키보드 바로 위에 보이게 바를 올린다.
  useEffect(() => {
    const el = bar.current;
    const view = window.visualViewport;
    if (!asking || !el || !view) return;
    let lift = 0;
    const fit = () => {
      const next = Math.max(0, Math.round(lift + el.getBoundingClientRect().bottom - (view.offsetTop + view.height)));
      if (next === lift) return;
      lift = next;
      el.style.transform = lift ? `translateY(-${lift}px)` : "";
    };
    fit();
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    window.addEventListener("scroll", fit, { passive: true });
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
      window.removeEventListener("scroll", fit);
      el.style.transform = "";
    };
  }, [asking]);
  return (
    <div ref={bar} className={`${styles.payBar} ${easyPay ? styles.payBarEasy : ""}`} data-grade-paybar data-grade-paybar-easy={easyPay ? "" : undefined}>
      {!asking && pill}
      {listPrice > price && couponKind !== "revisit" && (
        <div role="status" className={styles.couponRow} data-grade-coupon-row>
          <span><b className={styles.couponOff}>{Math.round(((listPrice - price) / listPrice) * 100)}% 할인</b> 들어갔어요</span>
          <span><s className={styles.couponWas}>{won(listPrice)}</s> <b className={styles.couponOff}>−{won(listPrice - price)}</b></span>
        </div>
      )}
      {error && <p role="alert" className={styles.payErr}>{error}</p>}
      {easyLine && <EasyPayLine tone="grade" />}
      {easyPay && ask ? ask : easyPay && onPayMethod ? (
        <EasyPayButtons tone="grade" amount={price} paying={busy} method={payMethod} onPay={onPayMethod} />
      ) : (
        <button type="button" className={styles.payBtn} disabled={busy} onClick={onPay} data-grade-pay-btn>
          {busy ? "처리 중..." : `${won(price)} 결제하기`}
        </button>
      )}
      {easyPay ? (
        <p className={`${styles.terms} ${styles.termsOne}`}>
          결제 진행 시 <Link href="/legal/privacy" className={styles.termsLink}>개인정보 처리방침</Link> 및 결제 필수 약관에 동의합니다.
        </p>
      ) : (
        <p className={styles.terms}>
          결제 진행 시 <Link href="/legal/privacy" className={styles.termsLink}>개인정보 처리방침</Link> 및 결제 필수 약관에 동의합니다.<br />
          · 안전한 결제 · 토스페이먼츠
        </p>
      )}
    </div>
  );
}
