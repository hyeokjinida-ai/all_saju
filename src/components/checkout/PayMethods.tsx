"use client";

// 결제수단을 **우리가 직접 그린다** — 카카오페이 · 네이버페이 · 토스페이 · 카드·일반결제 4줄 (2026-09-21).
//
// 레퍼런스: 몽연 현월 결제 화면(형님 지정). 같은 토스인데 결제위젯이 아니라 「자체창」을 쓴다 —
//   간편결제 세 줄은 `flowMode:"DIRECT"` + `easyPay` 로 **그 회사 결제창을 바로** 열고,
//   「카드·일반결제」만 토스 통합결제창(`DEFAULT`)을 연다. 공개 번들에서 확인한 구조 그대로다.
//
// 왜 위젯 설정으로 안 되나: 결제위젯의 결제수단 칸은 **토스가 그린다.** 상점관리자에서 순서·노출은
//   바꿔도 모양은 못 바꾼다. 우리가 그리려면 결제위젯 키가 아니라 「API 개별 연동 키」가 필요하고,
//   두 키(ck·sk)가 다 맞을 때만 이 컴포넌트가 쓰인다(결제 페이지 → keys.ts directPayReady). 아니면 TossWidget.
//
// 로고는 **각 사 공식 파일만** 쓴다(내가 그리지 않는다):
//   · 카카오페이 — 파트너센터 결제수단 로고 zip 원본(옐로우 배경 확장형, 「카카오페이」 붙여쓰기, 1순위 배치 권장)
//   · 토스페이   — 토스 브랜드 리소스 센터 TossPay_Logo_Primary_White(어두운 바탕용 공식판)
//   · 네이버페이 — 네이버페이 Developers 「디자인가이드 › 이미지 다운로드」 공식 zip 의
//                  signature/logo_npaygr_large.svg 원본(그린 #00DE5A · 배경 없음). 개발자센터가 우리 도구에서
//                  막혀 있어 형님이 받아 주셨다(2026-09-21). N 글자는 비어 있는 게 원본이다 — 채우지 말 것.
//   · 카드       — 브랜드가 아니라 일반 카드 아이콘(레퍼런스도 같다).

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { toast } from "sonner";
import type { TossPaymentsPayment } from "@tosspayments/tosspayments-sdk";
import { Button } from "@/components/ui/button";
import { loadPayment } from "@/lib/toss/client";
import { track } from "@/lib/analytics";
import { LAST_ORDER_SLUG_KEY } from "./TossWidget";
import { checkoutFailureCode, checkoutFailureMessage, checkoutFailUrl, isCheckoutCancellation, safeCheckoutTrack } from "@/lib/checkout-recovery";
import { formatKRW } from "@/lib/utils";
import { worldOfSlug } from "@/lib/world";

export type PayMethodId = "kakaopay" | "naverpay" | "tosspay" | "card";
type MethodId = PayMethodId;

const METHODS: {
  id: MethodId;
  label: string;
  /** 토스 간편결제 코드 — 있으면 그 회사 창을 바로 연다(DIRECT), null 이면 통합결제창(DEFAULT) */
  easyPay: "KAKAOPAY" | "NAVERPAY" | "TOSSPAY" | null;
  logo: { src: string; w: number; h: number } | null;
}[] = [
  { id: "kakaopay", label: "카카오페이", easyPay: "KAKAOPAY", logo: { src: "/pay/kakaopay.png", w: 58, h: 24 } },
  { id: "naverpay", label: "네이버페이", easyPay: "NAVERPAY", logo: { src: "/pay/naverpay.svg", w: 66, h: 22 } },
  { id: "tosspay", label: "토스페이", easyPay: "TOSSPAY", logo: { src: "/pay/tosspay.png", w: 78, h: 17 } },
  { id: "card", label: "카드 · 일반결제", easyPay: null, logo: null },
];

/** 누른 수단 → 토스 자체창 `card` 옵션. 간편결제 셋은 그 회사 창을 바로(DIRECT), 카드는 통합결제창(DEFAULT). */
export function easyPayCard(methodId: PayMethodId): { flowMode: "DIRECT"; easyPay: "KAKAOPAY" | "NAVERPAY" | "TOSSPAY" } | { flowMode: "DEFAULT" } {
  const easyPay = METHODS.find((candidate) => candidate.id === methodId)?.easyPay;
  return easyPay ? { flowMode: "DIRECT", easyPay } : { flowMode: "DEFAULT" };
}

/**
 * W37(12/22 형님 「간편결제를 좀 더 크게」) — 자체창 큰 버튼 묶음을 쓰는 상품과 그 화면 결.
 * 산군은 SangunPaymentActions(노랑·초록 두 칸) 그대로, 나머지 상품은 지금 동그라미 4줄 그대로.
 */
const EASYPAY_TONE_BY_SLUG: Record<string, EasyPayTone> = {
  "guisin-saju": "ledger",
  "saju-grade-wealth": "gradeDark",
};

type Props = {
  orderId: string;
  amount: number;
  customerKey: string;
  productName: string;
  productSlug?: string | null;
  customerEmail: string | null;
  beforeButton?: React.ReactNode;
  onBeforePay?: () => Promise<boolean>;
  customerMobilePhone?: string | null;
  ctaLabel?: string;
};

export function PayMethods({
  orderId,
  amount,
  customerKey,
  productName,
  productSlug,
  customerEmail,
  beforeButton,
  onBeforePay,
  customerMobilePhone,
  ctaLabel,
}: Props) {
  // 카카오페이가 기본 — 레퍼런스와 같고, 카카오페이 가이드도 1순위 배치를 권한다.
  const [method, setMethod] = useState<MethodId>("kakaopay");
  const [paying, setPaying] = useState(false);
  const sdkRef = useRef<Promise<TossPaymentsPayment> | null>(null);
  const paymentLockRef = useRef(false);
  const referenceLayout = worldOfSlug(productSlug) === "sangun";
  const bigTone = !referenceLayout && productSlug ? EASYPAY_TONE_BY_SLUG[productSlug] : undefined;

  // 대기 화면 테마용 slug — TossWidget 과 같은 약속(success 화면이 읽는다)
  useEffect(() => {
    if (!productSlug) return;
    try {
      sessionStorage.setItem(LAST_ORDER_SLUG_KEY, productSlug);
    } catch {
      /* 저장 불가 환경 — 기본 테마 폴백 */
    }
  }, [productSlug]);

  // SDK 는 화면이 뜨자마자 뒤에서 받아 둔다. 누르는 순간 받기 시작하면 그만큼 창이 늦게 열린다.
  // ⚠ 결제위젯과 달리 **버튼을 SDK 에 묶지 않는다.** 위젯은 다 뜰 때까지 버튼이 잠겼고, 뜨다 실패하면
  //    영영 잠겼다. 여기선 눌렀을 때 아직이면 기다렸다 열고, 실패했으면 그 자리에서 다시 받는다.
  useEffect(() => {
    safeCheckoutTrack(track, "checkout_widget_start", { orderId, variant: "direct", checkout_mode: "direct" });
    const p = loadPayment(customerKey);
    sdkRef.current = p;
    p.then(
      () => safeCheckoutTrack(track, "checkout_widget_ready", { orderId, variant: "direct", checkout_mode: "direct" }),
      (error) => {
        if (sdkRef.current === p) sdkRef.current = null;
        safeCheckoutTrack(track, "checkout_widget_fail", {
          orderId,
          variant: "direct",
          checkout_mode: "direct",
          code: checkoutFailureCode(error),
        });
      },
    );
  }, [customerKey, orderId]);

  async function handlePay(methodId: MethodId) {
    if (paymentLockRef.current) return;
    paymentLockRef.current = true;
    const paymentMethod = METHODS.find((candidate) => candidate.id === methodId) ?? METHODS[0];
    setMethod(paymentMethod.id);
    if (referenceLayout || bigTone) {
      safeCheckoutTrack(track, "checkout_method_select", { orderId, method: paymentMethod.id, checkout_mode: "direct" });
    }
    // 누른 사실 + 무엇으로 누르려 했는지 — 수단별로 어디서 돌아서는지 가르는 자
    safeCheckoutTrack(track, "checkout_pay_click", { orderId, amount, method: paymentMethod.id, ready: !!sdkRef.current, checkout_mode: "direct" });
    setPaying(true);
    let stage = "contact";
    try {
      if (onBeforePay && !(await onBeforePay())) {
        paymentLockRef.current = false;
        setPaying(false);
        return;
      }
      stage = "sdk";
      const payment = await (sdkRef.current ?? (sdkRef.current = loadPayment(customerKey)));
      const origin = window.location.origin;
      stage = "request";
      safeCheckoutTrack(track, "checkout_pay_request", { orderId, method: paymentMethod.id, variant: "direct", checkout_mode: "direct" });
      await payment.requestPayment({
        method: "CARD",
        amount: { currency: "KRW", value: amount },
        orderId,
        orderName: productName,
        successUrl: `${origin}/checkout/success`,
        failUrl: checkoutFailUrl(origin, orderId, "direct"),
        customerEmail: customerEmail ?? undefined,
        customerMobilePhone: customerMobilePhone || undefined,
        card: easyPayCard(paymentMethod.id),
      });
      // 모바일은 여기서 페이지가 넘어간다. PC 는 창이 닫히면 성공 URL 로 넘어간다.
    } catch (err) {
      paymentLockRef.current = false;
      setPaying(false);
      if (stage === "sdk") sdkRef.current = null;
      const code = checkoutFailureCode(err);
      // 손님이 창을 닫은 건 오류가 아니다 — 빨간 토스트를 띄우지 않고 기록만 한다.
      if (isCheckoutCancellation(code)) {
        safeCheckoutTrack(track, "checkout_pay_cancel", { orderId, method: paymentMethod.id, checkout_mode: "direct" });
        return;
      }
      safeCheckoutTrack(track, "checkout_pay_error", { orderId, method: paymentMethod.id, code, stage, checkout_mode: "direct" });
      toast.error(checkoutFailureMessage(code));
    }
  }

  return (
    <div className="space-y-4">
      {!referenceLayout && !bigTone && <fieldset>
        <legend className="mb-1 text-[15px] font-bold text-bone">결제수단</legend>
        <div className="divide-y divide-hairline">
          {METHODS.map((m) => (
            <label key={m.id} className="flex min-h-[54px] cursor-pointer items-center gap-3 py-3">
              <input
                type="radio"
                name="pay-method"
                value={m.id}
                checked={method === m.id}
                onChange={() => {
                  setMethod(m.id);
                  safeCheckoutTrack(track, "checkout_method_select", { orderId, method: m.id, checkout_mode: "direct" });
                }}
                disabled={paying}
                className="h-5 w-5 shrink-0 accent-[var(--gold)]"
              />
              {m.logo && (
                // eslint-disable-next-line @next/next/no-img-element -- 3~11KB 공식 로고, 크기 고정
                <img src={m.logo.src} alt="" width={m.logo.w} height={m.logo.h} className="shrink-0" />
              )}
              {m.id === "card" && <CardIcon />}
              <span className="text-[15px] font-semibold text-bone">{m.label}</span>
            </label>
          ))}
        </div>
      </fieldset>}

      {beforeButton}

      <div>
        {referenceLayout ? (
          <SangunPaymentActions amount={amount} paying={paying} method={method} onPay={handlePay} />
        ) : bigTone ? (
          <EasyPayButtons tone={bigTone} amount={amount} paying={paying} method={method} onPay={handlePay} />
        ) : (
          <Button onClick={() => handlePay(method)} disabled={paying} size="lg" className="w-full">
            {paying ? "결제창 여는 중..." : (ctaLabel ?? "결제하기")}
          </Button>
        )}
        {/* 위젯이 그리던 약관 동의 칸이 사라진 자리. 새 문장을 짓지 않고 레퍼런스 문장을 옮겼다.
            각 결제사 창 안에서 그 회사 약관 동의는 따로 받는다. */}
        <p className="mt-2.5 text-center text-[12px] leading-relaxed text-bone-faint">
          결제 정보를 확인했으며,{" "}
          <Link href="/legal/privacy" target="_blank" className="underline underline-offset-2">
            개인정보처리방침
          </Link>{" "}
          및 결제 진행 필수 동의에 동의합니다.
        </p>
      </div>
    </div>
  );
}

export function SangunPaymentActions({ amount, paying, method, onPay }: {
  amount: number;
  paying: boolean;
  method: MethodId;
  onPay: (methodId: MethodId) => void | Promise<void>;
}) {
  return (
    <div className="space-y-3 font-sans-kr">
      <div className="grid grid-cols-2 gap-3">
        {METHODS.slice(0, 2).map((paymentMethod) => (
          <Button
            key={paymentMethod.id}
            type="button"
            onClick={() => onPay(paymentMethod.id)}
            disabled={paying}
            data-payment-method={paymentMethod.id}
            aria-label={`${paymentMethod.label}로 ${formatKRW(amount)} 결제하기`}
            variant="outline"
            className="h-[60px] w-full justify-center gap-2 rounded-xl border-0 px-3 py-0 font-sans-kr shadow-none transition-[filter] hover:brightness-95 focus-visible:ring-[#E87964] focus-visible:ring-offset-[#111111] disabled:opacity-60"
            style={{
              background: paymentMethod.id === "kakaopay" ? "#FEE500" : "#03C75A",
              color: "#111111",
            }}
          >
            {paying && method === paymentMethod.id ? (
              <span className="text-[12px] font-semibold">결제창 여는 중...</span>
            ) : (
              <>
                {paymentMethod.logo && <Image src={paymentMethod.logo.src} alt="" width={paymentMethod.logo.w} height={paymentMethod.logo.h} className={paymentMethod.id === "naverpay" ? "shrink-0 brightness-0" : "shrink-0"} />}
                <span className="text-[16px] font-bold">결제</span>
              </>
            )}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {METHODS.slice(2).map((paymentMethod) => (
          <Button
            key={paymentMethod.id}
            type="button"
            onClick={() => onPay(paymentMethod.id)}
            disabled={paying}
            data-payment-method={paymentMethod.id}
            aria-label={`${paymentMethod.label}로 ${formatKRW(amount)} 결제하기`}
            variant="outline"
            className="h-11 w-full gap-2 rounded-xl border-[#393939] bg-[#171717] px-3 py-0 font-sans-kr text-[#E5E5E5] shadow-none hover:bg-[#222222] focus-visible:ring-[#E87964] focus-visible:ring-offset-[#111111] disabled:opacity-60"
          >
            {paying && method === paymentMethod.id ? (
              <span className="text-[12px] font-medium">여는 중...</span>
            ) : paymentMethod.logo ? (
              <Image src={paymentMethod.logo.src} alt="" width={paymentMethod.logo.w} height={paymentMethod.logo.h} className="shrink-0" />
            ) : (
              <><CardIcon /><span className="text-[13px] font-medium">카드결제</span></>
            )}
          </Button>
        ))}
      </div>
    </div>
  );
}

export type EasyPayTone = "grade" | "gradeDark" | "ledger";

// 화면 결만 바꾼다. 카카오페이 노란 칸(#FEE500)은 어느 화면에서나 그대로 — 손님 대부분이 카카오톡 인앱에서 카카오페이로 낸다.
const EASYPAY_TONES: Record<EasyPayTone, { font: string; radius: string; sub: string; ring: string; tossText: boolean }> = {
  // 사주 등급 /pay — 밝은 한지(#F4EEE0). 아래 셋은 흰 칸 + 그 화면 카드 테(#D4C4AE).
  // 토스페이 공식 로고(TossPay_Logo_Primary_White)는 흰 글자판이라 밝은 칸에서 안 보인다 → 글자 「토스페이」.
  grade: { font: "font-sans-kr", radius: "rounded-xl", sub: "border-[#D4C4AE] bg-white text-[#1D1812] hover:border-[#D4C4AE] hover:bg-[#FBF8F1]", ring: "focus-visible:ring-[#1B64DA] focus-visible:ring-offset-[#F4EEE0]", tossText: true },
  // 사주 등급 유료 결제 /unlock · 재물운 /checkout — 어두운 바탕 + 금 테(그 화면 하단 바 테 #66542E).
  gradeDark: { font: "font-sans-kr", radius: "rounded-xl", sub: "border-[#66542E] bg-[#17130E] text-[#F7F2E7] hover:border-[#66542E] hover:bg-[#211B13]", ring: "focus-visible:ring-[#E5C16C] focus-visible:ring-offset-[#0D0B09]", tossText: false },
  // 귀신사주 /checkout — 검정 장부: 먹 칸 + 주묵 테(귀신사주 --seal-deep #8E2F22), 글자 주묵 연한 빛(--seal-light #E7A394), 명조, 덜 둥글게.
  ledger: { font: "font-myeongjo", radius: "rounded-md", sub: "border-[#8E2F22] bg-[#120D0B] text-[#E7A394] hover:border-[#B84333] hover:bg-[#1C1310]", ring: "focus-visible:ring-[#E7A394] focus-visible:ring-offset-black", tossText: false },
};

/**
 * W37 — 자체창 큰 버튼 묶음. 맨 위 카카오페이 한 줄 꽉 차게(「34,900원 결제」), 그 아래 네이버페이·토스페이·카드 같은 폭 셋.
 * 누르면 각자 그 회사 창을 바로 연다(easyPayCard). 검사·잠금·기록은 부르는 쪽(onPay)이 지금 하던 대로 한다.
 * 산군 판(SangunPaymentActions)의 수단 목록·공식 로고·카드 아이콘·버튼을 그대로 쓴다 — 배치와 화면 결만 다르다.
 */
export function EasyPayButtons({ tone, amount, paying, method, onPay, disabled = false, priceMark = false }: {
  tone: EasyPayTone;
  amount: number;
  paying: boolean;
  /** 지금 열고 있는 수단 — 그 버튼에만 「여는 중」을 쓴다 */
  method: MethodId | null;
  onPay: (methodId: MethodId) => void | Promise<void>;
  /** 결제 전 확인(동의 등)이 덜 됐을 때 — 지금 버튼이 잠기던 조건 그대로 */
  disabled?: boolean;
  /** W56 — 카카오페이 칸에 data-price-amount(결제 단추 노출 기록 pay_action_view · price_view 가 보는 표지). 귀신사주 결제 시트만 켠다. */
  priceMark?: boolean;
}) {
  const t = EASYPAY_TONES[tone];
  const [kakao, ...rest] = METHODS;
  const off = paying || disabled;
  return (
    <div className={`space-y-1.5 ${t.font}`} data-easypay-buttons={tone}>
      <Button
        type="button"
        onClick={() => onPay(kakao.id)}
        disabled={off}
        data-payment-method={kakao.id}
        data-price-amount={priceMark ? amount : undefined}
        aria-label={`${kakao.label}로 ${formatKRW(amount)} 결제하기`}
        variant="outline"
        className={`h-[56px] w-full justify-center gap-2.5 border-0 px-4 py-0 shadow-none transition-[filter] hover:border-0 hover:brightness-95 disabled:opacity-60 ${t.radius} ${t.font} ${t.ring}`}
        style={{ background: "#FEE500", color: "#191919" }}
      >
        {paying && method === kakao.id ? (
          <span className="text-[15px] font-bold">결제창 여는 중...</span>
        ) : (
          <>
            {kakao.logo && <Image src={kakao.logo.src} alt="" width={kakao.logo.w} height={kakao.logo.h} className="shrink-0" />}
            <span className="text-[17px] font-bold tabular-nums">{formatKRW(amount)} 결제</span>
          </>
        )}
      </Button>
      <div className="grid grid-cols-3 gap-2">
        {rest.map((paymentMethod) => (
          <Button
            key={paymentMethod.id}
            type="button"
            onClick={() => onPay(paymentMethod.id)}
            disabled={off}
            data-payment-method={paymentMethod.id}
            aria-label={`${paymentMethod.label}로 ${formatKRW(amount)} 결제하기`}
            variant="outline"
            className={`h-12 w-full min-w-0 justify-center gap-1.5 border px-2 py-0 shadow-none disabled:opacity-60 ${t.radius} ${t.font} ${t.sub} ${t.ring}`}
          >
            {paying && method === paymentMethod.id ? (
              <span className="text-[12px] font-semibold">여는 중...</span>
            ) : paymentMethod.id === "tosspay" && t.tossText ? (
              <span className="text-[15px] font-bold" style={{ color: "#0064FF" }}>토스페이</span>
            ) : paymentMethod.id === "tosspay" ? (
              <Image src="/pay/tosspay.png" alt="" width={74} height={16} className="shrink-0" />
            ) : paymentMethod.logo ? (
              <Image src={paymentMethod.logo.src} alt="" width={60} height={20} className="shrink-0" />
            ) : (
              <><CardIcon plain /><span className="text-[14px] font-bold">카드</span></>
            )}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** W59 — 고른 수단 하나만 크게(이메일을 적은 뒤 그 창으로 바로 잇는 버튼). form 안 submit 이라 키보드 「이동」으로도 눌린다. */
export function EasyPayContinue({ method, amount, paying }: { method: MethodId; amount: number; paying: boolean }) {
  const picked = METHODS.find((m) => m.id === method)!;
  const [background, color] = { kakaopay: ["#FEE500", "#191919"], naverpay: ["#03C75A", "#FFFFFF"], tosspay: ["#0064FF", "#FFFFFF"], card: ["#2D2A24", "#FFFFFF"] }[method];
  return (
    <Button
      type="submit"
      disabled={paying}
      data-easypay-continue={method}
      variant="outline"
      className="mt-2 h-[54px] w-full justify-center border-0 px-3 py-0 text-[17px] font-bold tabular-nums shadow-none transition-[filter] hover:border-0 hover:brightness-95 disabled:opacity-60 rounded-[14px]"
      style={{ background, color }}
    >
      {paying ? "결제창 여는 중..." : `${method === "card" ? "카드" : picked.label}로 ${formatKRW(amount)} 결제`}
    </Button>
  );
}

/** 일반 카드 아이콘 — 브랜드 로고가 아니다(레퍼런스와 같은 사각형 + 선 하나).
 *  plain = 흰 칸 없이 선만, 글자색 그대로(W37 큰 버튼 묶음 — 어두운 칸에서 흰 칸이 카카오페이보다 튀지 않게). */
function CardIcon({ plain = false }: { plain?: boolean }) {
  if (plain) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="shrink-0">
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <line x1="2" y1="10" x2="22" y2="10" />
      </svg>
    );
  }
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#191919" strokeWidth="2" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <line x1="2" y1="10" x2="22" y2="10" />
      </svg>
    </span>
  );
}
