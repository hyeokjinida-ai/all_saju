"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { TossPaymentsWidgets } from "@tosspayments/tosspayments-sdk";
import type { GradeResultInput } from "@/lib/saju-grade/schema";
import type { SajuGrade } from "@/lib/saju/grade";
import { businessInfo } from "@/config/site";
import {
  SAJU_GRADE_PRICE, GRADE_CHAPTERS,
} from "@/config/saju-grade-checkout";
import { readGradeCoupon, useGradeCoupon } from "@/lib/saju-grade/coupon-client";
import type { GradeOrder } from "@/lib/saju-grade/store";
import { track, trackConfirmedPurchase } from "@/lib/analytics";
import { funnelPay } from "@/lib/funnel-track";
import type { PurchaseReceipt } from "@/lib/purchase-event";
import { startPurchaseReceiptPolling } from "@/lib/purchase-receipt-poller";
import { SajuGradeDirectBirthForm } from "./SajuGradeDirectBirthForm";
import { gradeSharedFlowEnabled } from "@/lib/saju-grade/shared-flow";
import { WealthUpsellCard } from "./WealthUpsellCard";
import { EasyPayLine } from "@/components/checkout/EasyPayLine";
import { EasyPayButtons, easyPayCard, type PayMethodId } from "@/components/checkout/PayMethods";
import styles from "./SajuGradeCheckout.module.css";

type Snapshot = {
  person: string; typeName: string; mode: "manual" | "live"; liveReady: boolean;
  tossUi: "direct" | "widget" | null;
  order: Pick<GradeOrder, "id" | "amount" | "depositor" | "status" | "createdAt" | "method" | "confirmedAt"> | null;
  bank: { bank: string; account: string; holder: string; ready: boolean };
  chapters: { title: string; paragraphs: string[] }[] | null;
  price: number; listPrice: number; discount: number; couponApplied: boolean;
  /** 서버가 토스 승인을 확인한 결제의 영수증 — 브라우저 Purchase 를 서버 전송과 같은 이벤트 ID 로 낸다 */
  purchase?: PurchaseReceipt | null;
};
type SavedResult = {
  name?: string; birthDate: string; birthTime?: string; timeUnknown?: boolean;
  gender: "male" | "female"; calendar: "solar" | "lunar"; grade: SajuGrade;
};
type Receipt = { paymentKey?: string; orderId?: string; couponToken?: string | null };
type DirectMarker = { createdAt: number; couponToken?: string | null; completedAt?: number };

const won = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;
const isUuid = (value: string) => /^[0-9a-f-]{36}$/i.test(value);
function parseJson<T>(raw: string | null, fallback: T): T {
  try { return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
function savedResultInput(resultId: string): GradeResultInput | undefined {
  const record = parseJson<SavedResult | null>(localStorage.getItem(`saju-grade-result:${resultId}`), null);
  if (!record?.grade || !record.birthDate) return undefined;
  return {
    sessionId: resultId, name: record.name ?? "", birthDate: record.birthDate, birthTime: record.birthTime ?? "",
    timeUnknown: !!record.timeUnknown, gender: record.gender, calendar: record.calendar,
    grade: { ...record.grade, daeunYears: record.grade.daeunYears ?? [] },
  };
}
function readMarker(resultId: string): DirectMarker | null {
  return parseJson<DirectMarker | null>(localStorage.getItem(`saju-grade-direct:${resultId}`), null);
}
function writeMarker(resultId: string, patch: Partial<DirectMarker>) {
  const current = readMarker(resultId) ?? { createdAt: Date.now() };
  localStorage.setItem(`saju-grade-direct:${resultId}`, JSON.stringify({ ...current, ...patch }));
}
function readReceipt(resultId: string): Receipt {
  return parseJson<Receipt>(localStorage.getItem(`saju-grade-payment:${resultId}`), {});
}

// 메타 구매 신호(브라우저 쪽). 픽셀이 아직 안 떴으면 잠깐 다시 시도한다.
// 같은 주문은 trackConfirmedPurchase 가 저장소 표시로 한 번만 낸다(새로고침·재방문 중복 방지).
let purchasePoller: ReturnType<typeof startPurchaseReceiptPolling> | null = null;
let latestPurchase: PurchaseReceipt | null = null;
function deliverPurchase(receipt?: PurchaseReceipt | null) {
  if (!receipt) return;
  latestPurchase = receipt;
  purchasePoller ??= startPurchaseReceiptPolling({
    read: async () => latestPurchase, send: trackConfirmedPurchase, intervalMs: 1500, maxMs: 60_000,
  });
  purchasePoller.accept(receipt);
}

export function SajuGradeCheckout({ remote = false }: { remote?: boolean }) {
  const widgets = useRef<TossPaymentsWidgets | null>(null);
  const [widgetReady, setWidgetReady] = useState(false);
  const [id, setId] = useState("");
  const [direct, setDirect] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // W37 — 자체창 큰 버튼: 지금 여는 수단 + 두 번 누름 잠금(상태 갱신 전 연타도 막는다)
  const [payMethod, setPayMethod] = useState<PayMethodId | null>(null);
  const payLock = useRef(false);
  const stickyRef = useRef<HTMLElement>(null);
  const [depositor, setDepositor] = useState("");
  const [consent, setConsent] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // 스위치 켜짐 + 옛 /unlock#<id>(바로결제 아님): 서버 상태를 본 뒤 /pay 로 옮길지 정하는 동안 결제 칸을 그리지 않는다.
  const [moving, setMoving] = useState(false);
  const depositorRef = useRef("");
  const coupon = useGradeCoupon();

  function resolveCouponToken(resultId: string): string | undefined {
    const marker = readMarker(resultId);
    return readReceipt(resultId).couponToken || marker?.couponToken || undefined;
  }
  function currentCouponToken(resultId: string): string | undefined {
    return resolveCouponToken(resultId) || readGradeCoupon()?.token || undefined;
  }

  const refresh = useCallback(async (resultId: string, opts: { input?: GradeResultInput; couponToken?: string; receipt?: Receipt } = {}) => {
    const receipt = opts.receipt ?? readReceipt(resultId);
    const input = opts.input ?? savedResultInput(resultId);
    const token = opts.couponToken ?? (resolveCouponToken(resultId) || readGradeCoupon()?.token || undefined);
    const response = await fetch("/api/saju-grade", {
      method: "POST", cache: "no-store",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${resultId}` },
      body: JSON.stringify({
        action: "status", input, depositor: depositorRef.current || input?.name || undefined,
        ...(receipt.paymentKey ? { paymentKey: receipt.paymentKey, orderId: receipt.orderId } : {}),
        couponToken: token,
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "상태를 확인하지 못했어요.");
    setSnapshot(data as Snapshot);
    deliverPurchase((data as Snapshot).purchase);
    // 선결제 세션의 기본 표시 이름("고객")은 주문자명 입력칸에 채우지 않는다.
    const personName = data.person && data.person !== "고객" ? data.person : "";
    if (personName) {
      setDepositor(previous => previous || personName);
      if (!depositorRef.current) depositorRef.current = personName;
    }
    setError("");
    return data as Snapshot;
  }, []);

  /** methodId = 자체창 큰 버튼에서 누른 수단(W37). 위젯은 버튼 하나라 없다. */
  async function payCard(resultId: string, order: NonNullable<Snapshot["order"]>, methodId?: PayMethodId) {
    try { localStorage.setItem("saju-grade-latest", resultId); } catch {
      throw new Error("결제 후 주문을 복구하려면 브라우저 저장소를 허용해 주세요.");
    }
    const urls = {
      orderId: order.id, orderName: "명운록 사주 등급 전체 풀이",
      successUrl: `${window.location.origin}/products/saju-grade/unlock?tossReturn=1`,
      failUrl: `${window.location.origin}/products/saju-grade/unlock?tossFailed=1`,
    };
    if (snapshot?.tossUi === "widget") {
      if (!widgets.current || !widgetReady) throw new Error("결제수단을 띄우는 중이에요. 잠깐 뒤에 눌러 주세요.");
      await widgets.current.requestPayment(urls);
      return;
    }
    if (snapshot?.tossUi !== "direct") throw new Error("결제 화면을 열지 못했어요. 잠시 뒤에 다시 눌러 주세요.");
    const { loadPayment } = await import("@/lib/toss/client");
    const payment = await loadPayment(resultId);
    await payment.requestPayment({ method: "CARD", amount: { currency: "KRW", value: order.amount }, ...urls, card: easyPayCard(methodId ?? "card") });
  }

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    let resultId = window.location.hash.slice(1);
    const directParam = query.get("direct") === "1";
    // 스위치 켜짐: 옛 바로결제 주소(광고·북마크)로 들어와도 15장 공용 흐름(/pay?direct=1)으로 보낸다.
    // 단 이 브라우저에 「이미 결제했는데 생년월일을 아직 안 넣은」 옛 선결제 세션이 있으면 여기서 마저 끝낸다.
    if (gradeSharedFlowEnabled() && directParam && !isUuid(resultId) && !query.get("tossReturn") && !query.get("tossFailed")) {
      let paidPending = false;
      try {
        const latest = localStorage.getItem("saju-grade-latest") ?? "";
        const marker = isUuid(latest) ? readMarker(latest) : null;
        paidPending = !!marker && !marker.completedAt && !!readReceipt(latest).paymentKey;
      } catch { /* 저장소 차단 — 새 흐름으로 */ }
      if (!paidPending) { window.location.replace("/products/saju-grade/pay?direct=1"); return; }
    }
    if (directParam && !isUuid(resultId)) {
      let resume = "";
      try {
        const latest = localStorage.getItem("saju-grade-latest") ?? "";
        const marker = isUuid(latest) ? readMarker(latest) : null;
        // 결제 중이거나 생년월일 입력 전인 선결제 세션이 있으면 이어서 진행한다.
        if (isUuid(latest) && marker && !marker.completedAt) resume = latest;
      } catch { /* 저장소 차단 시 새 세션으로 시작 */ }
      resultId = resume || crypto.randomUUID();
    } else if (!isUuid(resultId)) {
      try { resultId = localStorage.getItem("saju-grade-latest") ?? ""; } catch { /* noop */ }
    }
    if (!isUuid(resultId)) {
      setError(directParam ? "결제 정보를 확인해 주세요." : "저장된 무료 결과가 없어요. 먼저 사주 등급을 확인해 주세요.");
      return;
    }
    let isDirect = directParam;
    try {
      const marker = readMarker(resultId);
      if (marker) isDirect = true;
      if (isDirect) {
        if (!marker) writeMarker(resultId, { createdAt: Date.now(), couponToken: readGradeCoupon()?.token ?? null });
        else if (!marker.couponToken && readGradeCoupon()?.token) writeMarker(resultId, { couponToken: readGradeCoupon()?.token ?? null });
        localStorage.setItem("saju-grade-latest", resultId);
      }
    } catch { /* 저장소 차단 시 현재 화면 상태로만 진행 */ }
    setDirect(isDirect);
    setId(resultId);

    let input: GradeResultInput | undefined;
    try { input = savedResultInput(resultId); } catch { /* noop */ }
    if (!isDirect && !input) {
      setError("이 브라우저에 저장된 무료 결과가 없어요. 먼저 무료 결과를 확인해 주세요.");
      return;
    }
    const receipt = readReceipt(resultId);
    const token = receipt.couponToken || readMarker(resultId)?.couponToken || readGradeCoupon()?.token || undefined;
    if (query.get("tossReturn") === "1") {
      setBusy(true);
      if (isDirect && token) {
        try { writeMarker(resultId, { couponToken: token }); } catch { /* noop */ }
      }
      void fetch("/api/saju-grade", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${resultId}` },
        body: JSON.stringify({
          action: "confirm-card", paymentKey: query.get("paymentKey"), orderId: query.get("orderId"),
          amount: Number(query.get("amount")), input, depositor: input?.name || undefined, couponToken: token,
        }),
      }).then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        deliverPurchase(data.purchase as PurchaseReceipt | null | undefined);
        try {
          localStorage.setItem(`saju-grade-payment:${resultId}`, JSON.stringify({
            paymentKey: query.get("paymentKey"), orderId: query.get("orderId"), couponToken: token ?? null,
          }));
        } catch { /* noop */ }
        window.history.replaceState(null, "", `${window.location.pathname}#${resultId}`);
        await refresh(resultId, { input, receipt: { paymentKey: query.get("paymentKey") ?? undefined, orderId: query.get("orderId") ?? undefined, couponToken: token ?? null }, couponToken: token });
      }).catch(err => setError(`${err.message} 승인 확인이 끝나지 않았습니다. 결제창을 다시 열지 말고 이 주소를 보관한 뒤 새로고침하거나 고객센터로 문의해 주세요.`))
        .finally(() => { setBusy(false); setConfirming(false); });
      setConfirming(true);
    } else {
      window.history.replaceState(null, "", `${window.location.pathname}#${resultId}`);
      // 스위치 켜짐: v6판 무료 결과의 옛 결제 주소(/unlock#<id>)로 와도 15장 공용 결제(/pay#<id>)로 보낸다(W13c).
      // 이 결과로 옛 결제를 이미 했거나 진행 중이면(이 브라우저 영수증 · 서버 주문 paid·입금 확인 대기 · 수동 모드) 여기서 5장 흐름을 그대로 잇는다.
      // /pay 는 서버 주문이 paid 면 다시 /unlock 으로 보내므로, 판정은 같은 서버 상태(status)로 해서 둘이 서로 돌리지 않게 한다.
      const moveToPay = gradeSharedFlowEnabled() && !isDirect && !query.get("tossFailed") && !receipt.paymentKey;
      if (moveToPay) setMoving(true);
      void refresh(resultId, { input, couponToken: token }).then(snap => {
        if (moveToPay) {
          const status = snap.order?.status;
          if (snap.mode === "live" && (!status || status === "awaiting")) {
            window.location.replace(`/products/saju-grade/pay#${resultId}`);
            return;
          }
          setMoving(false);
        }
        if (query.get("tossFailed")) {
          funnelPay("return", { code: (query.get("code") ?? "unknown").slice(0, 60) }); // W53 — 결제창 복귀(코드만)
          setError("결제가 취소되었거나 승인되지 않았어요. 다시 시도할 수 있습니다.");
        }
      }).catch(err => { setMoving(false); setError(err.message); });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!id || !snapshot || snapshot.mode !== "live" || !snapshot.liveReady || snapshot.tossUi !== "widget" || snapshot.order?.status === "paid") return;
    let cancelled = false;
    const rendered: { destroy: () => Promise<void> }[] = [];
    setWidgetReady(false);
    void (async () => {
      const { loadWidgets } = await import("@/lib/toss/client");
      const instance = await loadWidgets(id);
      if (cancelled) return;
      // 서버가 검증한 금액(쿠폰 적용 시 24,900원 / 정가 34,900원)만 위젯에 세팅한다.
      await instance.setAmount({ currency: "KRW", value: snapshot.price ?? SAJU_GRADE_PRICE });
      let methods;
      try { methods = await instance.renderPaymentMethods({ selector: "#saju-grade-payment-methods", variantKey: "new" }); }
      catch { if (cancelled) return; methods = await instance.renderPaymentMethods({ selector: "#saju-grade-payment-methods", variantKey: "DEFAULT" }); }
      rendered.push(methods);
      if (cancelled) { await methods.destroy(); return; }
      const agreement = await instance.renderAgreement({ selector: "#saju-grade-agreement", variantKey: "AGREEMENT" });
      rendered.push(agreement);
      if (cancelled) { await agreement.destroy(); return; }
      widgets.current = instance; setWidgetReady(true);
    })().catch(() => { if (!cancelled) setError("결제수단을 띄우지 못했어요. 화면을 새로 열어 주세요."); });
    return () => { cancelled = true; widgets.current = null; setWidgetReady(false); for (const view of rendered) void view.destroy().catch(() => {}); };
  }, [id, snapshot?.mode, snapshot?.liveReady, snapshot?.tossUi, snapshot?.order?.status === "paid", snapshot?.price]);

  useEffect(() => {
    if (remote || !id || !snapshot?.order || snapshot.order.status === "paid") return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh(id).catch(err => setError(err.message));
    }, 10000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, snapshot?.order?.status, snapshot?.order?.method]);

  async function act(action: "order" | "deposit", methodId?: PayMethodId) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const input = direct ? undefined : savedResultInput(id);
      const token = currentCouponToken(id);
      if (action === "order" && direct) {
        try { writeMarker(id, { couponToken: token ?? null }); } catch { /* noop */ }
      }
      const response = await fetch("/api/saju-grade", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${id}` },
        body: JSON.stringify({
          action, consent, depositor: depositor.trim() || undefined, input, couponToken: token,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      try { localStorage.setItem(`saju-grade-order:${id}`, JSON.stringify(data.order)); } catch { /* noop */ }
      if (action === "order" && data.order.method === "toss" && data.order.status !== "paid") {
        setSnapshot(previous => previous ? {
          ...previous, order: data.order,
          ...(typeof data.price === "number" ? { price: data.price, listPrice: data.listPrice ?? previous.listPrice, discount: data.discount ?? previous.discount, couponApplied: data.couponApplied ?? previous.couponApplied } : {}),
        } : previous);
        await payCard(id, data.order, methodId);
        return;
      }
      await refresh(id);
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "주문 처리에 실패했어요. 다시 시도해 주세요.");
    } finally { setBusy(false); }
  }

  const order = snapshot?.order;
  const paid = order?.status === "paid";
  const reported = order?.status === "deposit_reported";
  const live = snapshot?.mode === "live";
  // W30 — 결제위젯이면 카카오페이·네이버페이·토스페이도 되므로 「카드결제」라 부르지 않는다(버튼 위 간편결제 줄과 맞춘다).
  // W37 — 자체창(direct)도 이제 카카오페이·네이버페이·토스페이·카드를 큰 버튼으로 바로 연다(easyPay).
  //   카드 창만 열던 때 쓰던 「카드결제」 말은 거두고 위젯과 같은 말을 쓴다. 무통장은 손대지 않는다.
  const easyPay = live && snapshot?.tossUi === "direct";
  const payWord = "결제";
  const tossPaid = "토스페이먼츠 결제";
  const price = snapshot?.price ?? (coupon ? coupon.amount : SAJU_GRADE_PRICE);
  const listPrice = snapshot?.listPrice ?? SAJU_GRADE_PRICE;
  const couponApplied = snapshot?.couponApplied ?? !!coupon;
  const ready = live
    ? snapshot?.liveReady && snapshot?.tossUi !== null && (snapshot?.tossUi !== "widget" || widgetReady)
    : snapshot?.bank.ready;
  const directPayStage = !paid && direct && !order;
  const birthStage = paid && direct && !snapshot?.chapters;
  const receipt = id ? readReceipt(id) : {};
  // W37 — 자체창 큰 버튼은 토스 주문(또는 주문 전)일 때만. 무통장 주문·입금 확인 대기는 지금 버튼 그대로.
  const easyPayButtons = easyPay && !reported && (!order || order.method === "toss");
  // W37 — 고정 바가 커졌으니(약 160px) 문서 끝(사이트 푸터의 사업자 정보)과 입력칸이 그 밑에 깔리지 않게
  //   바 높이만큼 body 아래 여백·스크롤 여백을 준다. 큰 버튼일 때만 — 위젯·무통장 화면은 그대로.
  const stickyEasy = easyPayButtons && !paid;
  useEffect(() => {
    const bar = stickyRef.current;
    if (!stickyEasy || !bar || typeof ResizeObserver === "undefined") return;
    const body = document.body.style, root = document.documentElement.style;
    const before = { pad: body.paddingBottom, scroll: root.scrollPaddingBottom };
    const fit = () => { body.paddingBottom = `${bar.offsetHeight}px`; root.scrollPaddingBottom = `${bar.offsetHeight + 8}px`; };
    const observer = new ResizeObserver(fit);
    observer.observe(bar); fit();
    return () => { observer.disconnect(); body.paddingBottom = before.pad; root.scrollPaddingBottom = before.scroll; };
  }, [stickyEasy]);

  /** W37 — 큰 버튼 하나를 눌렀을 때: 토스 주문이 있으면 그 주문으로, 없으면 주문부터(act). 연타는 payLock 으로 한 번만. */
  async function payEasy(methodId: PayMethodId) {
    if (busy || payLock.current) return;
    payLock.current = true;
    setPayMethod(methodId);
    // 누른 수단 기록 — 자체 DB 로만 간다(메타 표준 이벤트가 아니다). 이 화면엔 결제 누름 기록이 없어 새로 둔다.
    track("checkout_pay_click", { slug: "saju-grade", via: "unlock", method: methodId });
    try {
      if (order?.method === "toss") {
        setBusy(true);
        await payCard(id, order, methodId).catch(err => setError(err.message)).finally(() => setBusy(false));
      } else {
        await act("order", methodId);
      }
    } finally { payLock.current = false; setPayMethod(null); }
  }
  const navHref = direct ? "/products/saju-grade" : `/products/saju-grade/result${id ? `#${id}` : ""}`;

  return <div className={styles.page} data-grade-checkout={direct ? "direct" : "free"} data-grade-price={price}
    data-grade-coupon={couponApplied ? "applied" : "none"} data-grade-phase={!snapshot || moving ? "loading" : birthStage ? "birth" : paid ? "paid" : "pay"}>
    <nav className={styles.nav}><Link href={navHref}>{direct ? "‹ 사주 등급" : "‹ 무료 결과"}</Link><span>명운록 · 정통 사주</span></nav>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {!snapshot || moving ? <div className={styles.card}>
      <h1 className={styles.title}>{error ? "결제 정보를 확인해 주세요" : "불러오고 있어요"}</h1>
      {confirming && <p className={styles.lead}>{payWord} 승인을 확인하고 있어요…</p>}
      <Link href="/products/saju-grade" className={`${styles.button} mt-6`}>사주 등급으로 돌아가기</Link>
    </div> : birthStage && order ? <>
      <span className={styles.status}>결제 완료 · 생년월일 입력 대기</span>
      <h1 className={`font-myeongjo ${styles.title}`}>결제가 끝났어요.<br />이제 생년월일시만</h1>
      <p className={styles.lead}>주문번호 {order.id}<br />확인 금액 {won(order.amount)} · {order.method === "toss" ? tossPaid : "무통장 입금"}{order.confirmedAt ? ` · 승인 ${new Date(order.confirmedAt).toLocaleString("ko-KR")}` : ""}</p>
      <SajuGradeDirectBirthForm
        sessionId={id}
        couponToken={currentCouponToken(id)}
        paymentKey={receipt.paymentKey ?? ""}
        orderId={order.id}
        depositor={depositor || undefined}
        onDone={next => {
          try { writeMarker(id, { completedAt: Date.now() }); } catch { /* noop */ }
          setSnapshot(next as Snapshot);
          setError("");
          window.scrollTo({ top: 0, behavior: "instant" });
        }} />
      <footer className={styles.business}>
        <p>{businessInfo.companyName} · 대표 {businessInfo.representative}<br />사업자등록번호 {businessInfo.businessNumber}<br />통신판매업 신고 {businessInfo.mailOrderNumber}<br />{businessInfo.address}</p>
        <p className="mt-3">고객센터 <a href={`mailto:${businessInfo.email}`}>{businessInfo.email}</a><br /><a href={`tel:${businessInfo.phone}`}>{businessInfo.phone}</a></p>
      </footer>
    </> : <>
      <p className={styles.kicker}>命運錄 · {snapshot.typeName || "사주 등급 전체 풀이"}</p>
      {paid ? <>
        <span className={styles.status}>{order.method === "toss" ? `${payWord} 승인 완료` : "입금 확인 완료"} · 전체 풀이 해금</span>
        <h1 className={`font-myeongjo ${styles.title}`}>{snapshot.person}님의<br />다섯 장을 엽니다</h1>
        <p className={styles.lead}>주문번호 {order.id}<br />확인 금액 {won(order.amount)} · {order.method === "toss" ? tossPaid : "무통장 입금"}{couponApplied ? ` (10,000원 쿠폰 · 정가 ${won(listPrice)})` : ""}</p>
        {order.confirmedAt && <p className={styles.lead}>승인 상태: 완료 · 승인 시각 {new Date(order.confirmedAt).toLocaleString("ko-KR")}</p>}
        {snapshot.chapters?.map((chapter, index) => <section className={`${styles.card} ${styles.paper}`} key={chapter.title}>
          <p>第 {index + 1} 章</p><h2 className="font-myeongjo">{chapter.title}</h2>
          {chapter.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        </section>)}
        {/* 재물운 업셀 — 같은 명식(이 브라우저에 저장된 무료 결과 입력)으로 한 번 눌러 결제창까지 */}
        {snapshot.chapters && <WealthUpsellCard input={(() => { try { return savedResultInput(id); } catch { return undefined; } })()} placement="grade-paid" />}
        <p className={styles.smallNotice}>이 결과지는 사주 원국의 지표를 토대로 쓴 참고용 풀이입니다.</p>
      </> : order?.method === "toss" ? <>
        <span className={styles.status}>주문번호 발급 · 결제 승인 전</span>
        <h1 className={`font-myeongjo ${styles.title}`}>{payWord}를<br />진행해 주세요</h1>
        <p className={styles.lead}>주문번호 {order.id}<br />{won(order.amount)} · 결제 승인 확인 전까지 전체 풀이 잠금</p>
      </> : order ? <>
        <span className={styles.status}>{reported ? "주문 접수 완료 · 입금 확인 대기" : "주문번호 발급 · 입금 전"}</span>
        <h1 className={`font-myeongjo ${styles.title}`}>{reported ? <>입금 확인을<br />기다리고 있어요</> : <>아래 계좌로<br />입금해 주세요</>}</h1>
        <p className={styles.lead}>{reported ? "입금했다고 알려주신 주문을 접수했어요. 실제 입금 확인 전까지 유료 다섯 장은 잠겨 있습니다." : "아직 결제가 완료되지 않았어요. 아래 금액과 입금자명을 확인한 후 송금해 주세요."}</p>
        <section className={styles.card}><h2>무통장 입금 안내</h2>
          <dl className={styles.detail}>
            <div><dt>주문번호</dt><dd data-order-id>{order.id}</dd></div>
            <div><dt>입금 금액</dt><dd>{won(order.amount)}</dd></div>
            <div><dt>은행 / 계좌번호</dt><dd>{snapshot.bank.ready ? `${snapshot.bank.bank} ${snapshot.bank.account}` : "계좌 준비 중 · 아직 송금하지 마세요"}</dd></div>
            <div><dt>예금주</dt><dd>{snapshot.bank.holder || "확인 중"}</dd></div>
            <div><dt>입금자명</dt><dd>{order.depositor}</dd></div>
          </dl>
          <p>입금자명이 다르거나 금액을 잘못 보내셨다면 주문번호와 함께 고객센터로 문의해 주세요.</p>
        </section>
        <div className={styles.notice}>이 화면은 카드결제 승인 화면이 아닙니다. 주문 접수나 ‘입금했어요’ 버튼만으로 결제 완료·해금 처리되지 않습니다.</div>
        <section className={styles.card}><h2>입금 후에는 이렇게 진행돼요</h2>
          <ol><li>주문 금액과 입금자명으로 송금</li><li>‘입금했어요’로 확인 요청</li><li>관리자의 실제 입금 확인 후 이 페이지에서 해금</li></ol>
          <p>확인 전까지 잠금 유지 · 10초마다 상태 확인<br />아래 버튼으로 언제든 다시 확인할 수 있어요.</p>
          <button className={`${styles.button} ${styles.secondary}`} disabled={busy} onClick={() => {
            setBusy(true); void refresh(id).catch(err => setError(err.message)).finally(() => setBusy(false));
          }}>입금 확인 상태 새로고침</button>
          <button className={`${styles.button} ${styles.secondary}`} onClick={() => {
            void navigator.clipboard?.writeText(window.location.href).then(() => setError("주문 확인 주소를 복사했어요. 주소를 가진 분은 이 결과에 접근할 수 있으니 안전하게 보관해 주세요.")).catch(() => setError("주소창의 링크를 직접 저장해 주세요."));
          }}>주문 확인 주소 복사</button>
        </section>
      </> : directPayStage ? <>
        <h1 className={`font-myeongjo ${styles.title}`}>먼저 결제하고<br />생년월일은 나중에</h1>
        <p className={styles.lead}>결제가 끝나면 생년월일시만 넣으면 됩니다.<br />만세력으로 사주를 계산해 유료 결과지 다섯 장을 바로 열어 드립니다.</p>
        <section className={styles.card}><h2 className="font-myeongjo">결제하면 바로 열리는 다섯 장</h2>
          <ol className={styles.chapters}>{GRADE_CHAPTERS.map(([title, description], index) => <li key={title}><strong>0{index + 1} · {title}</strong><span>{description}</span></li>)}</ol>
          <p>다섯 장 모두 결제 뒤 입력하는 생년월일시로 계산한 원국을 바탕으로 씁니다.</p>
        </section>
        <section className={styles.card}><h2>가격과 제공 방식</h2>
          {couponApplied && <p className={styles.couponLine} data-grade-coupon-line><span>{won(listPrice - price)} 쿠폰 사용 중</span><del>{won(listPrice)}</del><strong>{won(price)}</strong></p>}
          <div className={styles.price}>{won(price)}</div><p>부가세 포함 · 1회 구매 · 정기 결제 없음<br />{live ? "결제 승인 후 결과지 다섯 장을 바로 엽니다." : "결제 확인 후 결과지 다섯 장을 엽니다."}</p>
          <label className={styles.label} htmlFor="grade-depositor">{live ? "주문자명" : "입금자명"} <span className={styles.optional}>(선택)</span><input className={styles.input} id="grade-depositor" autoComplete="name" maxLength={60} placeholder="비워도 됩니다" value={depositor} onChange={e => { setDepositor(e.target.value); depositorRef.current = e.target.value; }} /></label>
          <label className={styles.consent}><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /><span>상품 내용, {live ? payWord : "무통장 입금"} 방식, <Link href="/legal/refund-policy" className="underline" target="_blank">환불정책</Link>을 확인했으며, 결제 확인 후 콘텐츠 제공에 동의합니다.</span></label>
          {!live && !ready && <p className={styles.notice}>입금 계좌를 준비하고 있습니다. 지금은 주문을 접수하거나 입금을 받을 수 없어요. 고객센터로 문의해 주세요.</p>}
        </section>
        <section className={styles.card}><h2>환불과 문의</h2><p>구매·이용 가능일로부터 7일 이내 청약철회를 요청할 수 있습니다. 디지털 콘텐츠 제공 개시 후에는 제한될 수 있으며, 이중 결제·서비스 미제공은 고객센터로 문의해 주세요.</p><p>결제 완료 전에는 유료 콘텐츠가 제공되지 않습니다. 정확한 적용 범위와 처리 일정은 <Link href="/legal/refund-policy" className="underline">환불정책 전문</Link>에서 확인하세요.</p></section>
      </> : <>
        <h1 className={`font-myeongjo ${styles.title}`}>{snapshot.person}님의 사주,<br />그다음 다섯 장</h1>
        <p className={styles.lead}>무료로 확인한 유형에서 한 걸음 더.<br />돈·일·관계의 선택을 구체적인 실천으로 이어갑니다. 생년월일을 다시 입력하지 않아도 됩니다.</p>
        <section className={styles.card}><h2 className="font-myeongjo">결제 완료 즉시 열리는 것</h2>
          <ol className={styles.chapters}>{GRADE_CHAPTERS.map(([title, description], index) => <li key={title}><strong>0{index + 1} · {title}</strong><span>{description}</span></li>)}</ol>
          <p>다섯 장 모두 무료로 확인한 원국을 바탕으로 이어 씁니다.</p>
        </section>
        <section className={styles.card}><h2>잠금 전과 후</h2>
          <table className={styles.compare}><thead><tr><th>내용</th><th>무료 결과</th><th>결제 완료 후</th></tr></thead><tbody>
            <tr><td>유형·원국·잠재력</td><td>공개</td><td>그대로 보관</td></tr>
            <tr><td>다섯 장의 풀이</td><td>잠금</td><td>전체 열람</td></tr>
            <tr><td>상황별 실천 방법</td><td>미리보기</td><td>장별 안내</td></tr>
          </tbody></table>
        </section>
        <section className={styles.card}><h2>가격과 제공 방식</h2>
          {couponApplied && <p className={styles.couponLine} data-grade-coupon-line><span>{won(listPrice - price)} 쿠폰 사용 중</span><del>{won(listPrice)}</del><strong>{won(price)}</strong></p>}
          <div className={styles.price}>{won(price)}</div><p>부가세 포함 · 1회 구매 · 정기 결제 없음<br />{live ? "결제 승인 후 현재 결과의 다섯 장을 바로 열람합니다." : "결제 확인 후 현재 결과의 다섯 장을 열람합니다."}</p>
          <label className={styles.label} htmlFor="grade-depositor">{live ? "주문자명" : "입금자명"}<input className={styles.input} id="grade-depositor" autoComplete="name" maxLength={60} value={depositor} onChange={e => { setDepositor(e.target.value); depositorRef.current = e.target.value; }} /></label>
          <label className={styles.consent}><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /><span>상품 내용, {live ? payWord : "무통장 입금"} 방식, <Link href="/legal/refund-policy" className="underline" target="_blank">환불정책</Link>을 확인했으며, 결제 확인 후 콘텐츠 제공에 동의합니다.</span></label>
          {!live && !ready && <p className={styles.notice}>입금 계좌를 준비하고 있습니다. 지금은 주문을 접수하거나 입금을 받을 수 없어요. 고객센터로 문의해 주세요.</p>}
        </section>
        <section className={styles.card}><h2>환불과 문의</h2><p>구매·이용 가능일로부터 7일 이내 청약철회를 요청할 수 있습니다. 디지털 콘텐츠 제공 개시 후에는 제한될 수 있으며, 이중 결제·서비스 미제공은 고객센터로 문의해 주세요.</p><p>결제 완료 전에는 유료 콘텐츠가 제공되지 않습니다. 정확한 적용 범위와 처리 일정은 <Link href="/legal/refund-policy" className="underline">환불정책 전문</Link>에서 확인하세요.</p></section>
      </>}
      {!paid && live && snapshot.tossUi === "widget" && <section className={styles.card} aria-label="결제수단과 약관" data-grade-widget>
        <h2>결제수단 선택</h2><div id="saju-grade-payment-methods" /><div id="saju-grade-agreement" />
      </section>}
      <footer className={styles.business}>
        <p>{businessInfo.companyName} · 대표 {businessInfo.representative}<br />사업자등록번호 {businessInfo.businessNumber}<br />통신판매업 신고 {businessInfo.mailOrderNumber}<br />{businessInfo.address}</p>
        <p className="mt-3">고객센터 <a href={`mailto:${businessInfo.email}`}>{businessInfo.email}</a><br /><a href={`tel:${businessInfo.phone}`}>{businessInfo.phone}</a></p>
        <p className="mt-3">구매 전 공정거래위원회 조회에서 등록 내용과 판매자 신원을 직접 확인해 주세요.</p>
        <div className={styles.links}><a href="https://www.ftc.go.kr/bizCommPop.do?wrkr_no=2711302065" target="_blank" rel="noreferrer">공정위 사업자 정보 확인 ↗</a><Link href="/legal/terms">이용약관</Link><Link href="/legal/privacy">개인정보처리방침</Link><Link href="/legal/refund-policy">환불정책</Link></div>
      </footer>
      {!paid && <aside ref={stickyRef} className={styles.sticky} aria-label="결제 진행">
        <p>{order ? "결제 확인 전까지 전체 풀이 잠금 유지" : live ? `${won(price)} · 결제 확인 후 바로 해금` : `${won(price)} · 무통장 입금 · 확인 후 해금`}</p>
        {/* W30 — 결제위젯 모드일 때만, 버튼 바로 위 한 줄(운영 위젯에 켜진 간편결제만) */}
        {live && snapshot.tossUi === "widget" && !reported && <EasyPayLine tone="gradeDark" />}
        {/* W37 — 자체창이면 버튼 하나 대신 큰 버튼 묶음. 잠기는 조건(준비·동의·주문자명)은 아래 버튼과 같다. */}
        {easyPayButtons ? <EasyPayButtons tone="gradeDark" amount={order?.amount ?? price} paying={busy} method={payMethod}
          disabled={!ready || (!order && (!consent || (!direct && !depositor.trim())))} onPay={methodId => void payEasy(methodId)} />
        : order?.method === "toss" ? <button className={styles.button} disabled={busy || !ready} onClick={() => {
          setBusy(true); void payCard(id, order).catch(err => setError(err.message)).finally(() => setBusy(false));
        }}>{busy ? "확인 중…" : "결제하기"}</button> : reported ? <button className={styles.button} disabled={busy} onClick={() => {
          setBusy(true); void refresh(id).catch(err => setError(err.message)).finally(() => setBusy(false));
        }}>{busy ? "확인 중…" : "입금 확인 상태 조회"}</button> : <button className={styles.button} data-grade-order-button
          disabled={busy || !ready || (!order && (!consent || (!direct && !depositor.trim())))}
          onClick={() => void act(order ? "deposit" : "order")}>
          {busy ? "처리 중…" : order ? "입금했어요 · 확인 요청" : live ? `${direct ? `${won(price)} ` : ""}결제하기` : "무통장 입금으로 주문하기"}
        </button>}
      </aside>}
    </>}
  </div>;
}
