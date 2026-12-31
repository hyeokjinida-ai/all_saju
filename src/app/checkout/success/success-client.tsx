"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { track, trackConfirmedPurchase } from "@/lib/analytics";
import { trackGuisinGhostPaid } from "@/lib/guisin-track";
import { startPurchaseReceiptPolling } from "@/lib/purchase-receipt-poller";
import type { PurchaseReceipt } from "@/lib/purchase-event";
import { PaidEmailBar } from "@/components/checkout/PaidEmailBar";
import { clearPaidReturn, savePaidReturn } from "@/lib/paid-return";
import { EMAIL_LATER_SLUGS } from "@/lib/no-email";
import { PaidWaitScreen } from "@/components/checkout/PaidWaitScreen";
import { GradeAnalyzingScreen } from "@/components/saju-grade/GradeAnalyzingScreen";
import { GRADE_PAID_SLUG } from "@/lib/saju-grade/shared-flow";
import { LAST_ORDER_SLUG_KEY } from "@/components/checkout/TossWidget";
import { worldOfSlug, type World } from "@/lib/world";
import { WealthUpsellCard } from "@/components/products/WealthUpsellCard";
import { WealthOwnedCard } from "@/components/products/WealthOwnedCard";
import { GRADE_WEALTH_SKU } from "@/lib/saju/grade-upsell";
import { useAfterWait } from "@/lib/funnel-look";
import type { WealthUpsellInput } from "@/lib/saju/wealth-order";

/** 사주 등급 대기 화면의 재물운 카드 재료 — 같은 명식과 주문 이메일(회원이면 계정)로 버튼 하나(W13c). */
export type GradeWaitUpsell = { input: WealthUpsellInput; email: string | null; member: boolean };

// 결제 승인·자가복구·전환 전송 — 브라우저에서만 되는 일.
// 화면 껍데기(세계관)와 토스가 준 파라미터는 **서버가 읽어 내려 준다**.
//
// ⚠ 여기서 useSearchParams() 를 부르면 안 된다. 그 훅 하나 때문에 페이지를 <Suspense> 로
//   감싸야 했는데, 서버 컴포넌트 아래에서는 그 경계가 끝내 안 닫혀
//   **이 컴포넌트가 영영 안 뜼다** = 결제 승인 요청이 안 나간다.
//   (2026-09-07 실측: 화면은 대기 중인데 confirm 요청 0건)
//   서버가 어차피 같은 파라미터를 읽으니 props 로 받는 게 짧고 안전하다.
export function SuccessClient({
  world: serverWorld,
  productSlug = null,
  dosa = null,
  customerName = null,
  gradeUpsell = null,
  gradeWealthIncluded = false,
  gradeWealthOwn = false,
  askEmail = false,
  paymentKey,
  orderId,
  amount,
}: {
  world: World | null;
  /** 서버가 주문번호로 읽은 상품 slug — 대기 화면을 고른다(사주 등급·재물운·귀신사주는 전용 화면, W28). */
  productSlug?: string | null;
  /** 사주 등급·재물운 대기 화면의 도사 성별(손님 성별의 반대). */
  dosa?: "m" | "f" | null;
  customerName?: string | null;
  /** 사주 등급 주문일 때만 서버가 채운다 — 대기·완료 화면 아래 재물운 카드. */
  gradeUpsell?: GradeWaitUpsell | null;
  /** W63 재물운까지 같이 산 사주 등급 주문 — 재물운 카드 대신 「재물운 보기」(결제 없이) */
  gradeWealthIncluded?: boolean;
  /** 12/26 세트 — 같이 받은 재물운이 산 손님 것(풀이 주인은 가족) */
  gradeWealthOwn?: boolean;
  /** 이메일을 아직 안 받은 비회원 주문(메일을 보낼 수 있을 때만) — 화면 맨 아래에서 받는다 */
  askEmail?: boolean;
  paymentKey?: string;
  orderId?: string;
  amount?: string;
}) {
  const [state, setState] = useState<"loading" | "ready" | "ok" | "error">("loading");
  const [message, setMessage] = useState("");
  const [resultId, setResultId] = useState<string | null>(null);
  // W63 같이 산 재물운 결과지 id — 승인·자가복구 응답의 also 에서 받는다
  const [wealthId, setWealthId] = useState<string | null>(null);
  const takeAlso = useCallback((also: unknown) => {
    const hit = Array.isArray(also) ? (also as { slug?: string; resultId?: string }[]).find((a) => a?.slug === GRADE_WEALTH_SKU && typeof a.resultId === "string") : null;
    if (hit?.resultId) setWealthId(hit.resultId);
  }, []);
  // 비회원은 마이페이지에 못 들어간다. 결과지가 보류된 채 이 탭을 닫으면 돌아올 길이
  // 완전히 사라진다(메일도 RESEND 미설정이면 안 감) — 돈만 내고 아무것도 못 받는 상태.
  // 그래서 비회원에겐 마이페이지 대신 **이 페이지 주소**를 쥐여 준다.
  // 이 URL 은 paymentKey·orderId 를 들고 있고 confirm 이 멱등이라, 나중에 다시 열면
  // 그때 완성된 결과지로 그대로 들어간다.
  const [isGuest, setIsGuest] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedEmail, setSavedEmail] = useState<string | null>(null);
  // 대기 화면 세계관 — **서버가 준 값이 정본**이다(page.tsx 가 주문번호로 DB 에서 읽는다).
  // 그래야 첫 페인트부터 제 상품 화면이 나간다. 예전엔 이 판정을 여기서만 했는데,
  // useEffect 는 하이드레이션 뒤에야 도니 결제 직후 **2.7초 동안 보라 나경반 + 존댓말**이
  // 떠 있었다(2026-09-07 운영 실측 · 390px · 4G).
  //
  // sessionStorage 는 이제 폴백이다 — 서버 조회가 실패했을 때만 쓴다.
  // (결제 시작점 TossWidget 이 심어 둔다. 시크릿 모드 등에선 읽기가 막혀 null 이 되고,
  //  그때는 기본 화면으로 내려앉아 흐름은 안 깨진다.)
  const [world, setWorld] = useState<World | null>(serverWorld);
  // 상품 slug 도 같은 규칙 — 서버가 준 값이 정본, 서버 조회가 실패했을 때만 sessionStorage(W28: 귀신사주·재물운 대기 화면).
  const [slug, setSlug] = useState<string | null>(productSlug);
  // W61 B5 — 결제 뒤 풀이가 뜨기까지 기다린 초 · 기다리다 떠남(사주 등급·귀신사주만, 자체 DB 전용)
  useAfterWait(productSlug ?? slug, state);
  useEffect(() => {
    if (serverWorld && productSlug) return;
    try {
      const stored = sessionStorage.getItem(LAST_ORDER_SLUG_KEY);
      if (!serverWorld) setWorld(worldOfSlug(stored));
      if (!productSlug && stored) setSlug(stored);
    } catch {
      // 접근 불가 환경 — 기본 화면
    }
  }, [serverWorld, productSlug]);

  // 이 휴대폰에 돌아올 길을 남긴다 — 이메일을 안 적고 창을 닫아도 상품 화면에 다시 오면 이어서 연다(PaidReturnBar).
  useEffect(() => {
    if (!productSlug || !EMAIL_LATER_SLUGS.includes(productSlug) || !paymentKey || !orderId || !amount) return;
    if (state === "error") clearPaidReturn(productSlug);
    else savePaidReturn(productSlug, resultId ? `/results/${resultId}` : `/checkout/success?${new URLSearchParams({ paymentKey, orderId, amount })}`);
  }, [productSlug, paymentKey, orderId, amount, resultId, state]);

  // Browser fallback uses the server receipt's canonical amount and event ID.
  // The server ledger is independent of this tab. Direct CAPI remains separately gated.
  const purchaseSent = useRef(false);
  const sendPurchase = useCallback((purchase: PurchaseReceipt | null | undefined) => {
    if (purchaseSent.current) return true;
    if (!purchase) return false;
    // 귀신사주 무료 결과 끝 A/B(W24) — 결제 완료에 판 값을 붙여 한 번 더 남긴다(주문당 한 번).
    if (purchase.slug === "guisin-saju") trackGuisinGhostPaid(purchase.orderId);
    purchaseSent.current = trackConfirmedPurchase(purchase);
    return purchaseSent.current;
  }, []);

  useEffect(() => {
    const amountNum = Number(amount);
    if (!paymentKey || !orderId || !amountNum) {
      setState("error");
      setMessage("필수 파라미터가 누락되었습니다.");
      return;
    }
    // 결제 보류 시 결과지 생성을 몇 차례 재시도(자가복구) — 사용자가 떠나기 전에
    // 일시적 API/LLM 장애를 흡수한다. 끝내 실패하면 크론/웹훅이 백업으로 마무리.
    // 폴링 창은 **생성 시간보다 넉넉해야** 한다. 예전 6초×4=24초는 gpt-4o-mini(8~19초)
    // 기준이었는데, 루나 11장 결과지는 실측 평균 26초·최대 36초다(15인 배치) — 그대로 두면
    // 정상 생성인데도 "보류" 화면을 보게 된다. 8초×8=64초로 늘려 첫 화면에서 끝내게 한다.
    // (그래도 못 받으면 기존대로 크론·웹훅이 백업)
    const selfHeal = async (oid: string): Promise<boolean> => {
      for (let i = 0; i < 8; i++) {
        await new Promise((r) => setTimeout(r, 8000));
        try {
          const r = await fetch("/api/orders/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: oid, paymentKey }),
          });
          const j = await r.json();
          if (typeof j.guest === "boolean") setIsGuest(j.guest);
          if (j.resultId) {
            takeAlso(j.also);
            setResultId(j.resultId);
            setState("ready");
            return true;
          }
        } catch {
          // 폴링 일시 실패는 무시하고 다음 시도
        }
      }
      return false;
    };

    // Read the receipt during slow result generation. This endpoint never generates
    // another result or approves another payment. A pending deposit returns null.
    const receiptPolling = startPurchaseReceiptPolling({
      read: async () => {
        const response = await fetch("/api/orders/purchase-receipt", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId, paymentKey, purchaseTrackingVersion: 2 }), signal: AbortSignal.timeout(4000),
        });
        return response.ok ? (await response.json()).purchase : null;
      },
      send: sendPurchase,
      onTimeout: (hasReceipt) => track("purchase_tracking_wait", {
        orderId, stage: hasReceipt ? "receipt_ready" : "receipt_unavailable",
      }),
    });
    (async () => {
      try {
        const res = await fetch("/api/orders/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paymentKey, orderId, amount: amountNum, purchaseTrackingVersion: 2 }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "결제 승인 실패");
        receiptPolling.accept(json.purchase);
        const guest = json.guest === true;
        if (guest) setIsGuest(true);
        if (json.resultId) {
          takeAlso(json.also);
          setResultId(json.resultId);
          setState("ready");
          return;
        }
        // 결제는 완료, 결과지는 보류 → 자가복구 폴링
        const healed = await selfHeal(orderId);
        if (!healed) {
          setState("ok");
          setMessage(
            guest
              ? "결제는 완료됐어요. 결과지는 곧 자동으로 완성됩니다 — 아래 주소를 저장해 두셨다가 잠시 후 다시 열어 주세요."
              : "결제는 완료됐어요. 결과지는 곧 자동으로 완성되어 마이페이지에 도착해요. 잠시 후 마이페이지에서 확인해 주세요.",
          );
        }
      } catch (err) {
        setState("error");
        setMessage(err instanceof Error ? err.message : "결제 승인 중 오류가 발생했습니다.");
      }
    })();
    return () => { receiptPolling.stop(); };
  }, [paymentKey, orderId, amount, sendPurchase, takeAlso]);

  // 화면(대기·완료·보류)은 screen() 이 고르고, 이메일 칸은 그 아래 같은 자리에 하나만 둔다 — 화면이 바뀌어도 적던 글이 남는다.
  const screen = () => {
    // ── 대기 화면: 분석 중 — 풀스크린. 방금 산 상품의 세계관을 그대로 이어간다 ──
    const isGrade = productSlug === GRADE_PAID_SLUG;
    // 사주 등급 화면 틀 — 위는 진행 표시(대기) 또는 결과 열기·주소 복사(완료), 그 아래 재물운 카드(W13c).
    // 카드는 두 상태에서 같은 자리(두 번째 칸)에 있어 완료로 바뀌어도 다시 그려지지 않는다(보기 집계 1회).
    // 15장 결과 주소가 나오기 전에는 버튼을 막는다 — 먼저 재물운 결제로 떠난 손님은 15장 주소를 받을 곳이 없다.
    const gradeShell = (top: ReactNode) => (
      <div style={{ minHeight: "100vh", background: "#0F0F12", color: "#F6EDD9" }} data-grade-shell>
        {top}
        {/* W63 재물운까지 같이 산 손님 — 카드 대신 「재물운 보기」. 등급 풀이가 나오기 전엔 「바로 이어서 열려」,
            등급이 열린 뒤 재물운이 아직이면 「지금 이어서 풀고 있어」 → 다 되면 그 자리에서 단추(WealthOwnedLink 가 묻는다). */}
        {gradeWealthIncluded && (
          <div style={{ maxWidth: 390, margin: "0 auto", padding: "4px 20px 48px" }} data-grade-wait-wealth>
            <WealthOwnedCard resultId={state === "ready" ? wealthId : null} gradeResultId={state === "ready" ? resultId : null} waiting={state !== "ready"} placement="grade-wait" own={gradeWealthOwn} />
          </div>
        )}
        {!gradeWealthIncluded && gradeUpsell ? (
          <div style={{ maxWidth: 390, margin: "0 auto", padding: "4px 20px 48px" }} data-grade-wait-upsell>
            {state === "ready" && isGuest && (
              <p style={{ fontSize: 12, lineHeight: "18px", color: "#C9BFA9", textAlign: "center", marginBottom: 4 }} data-copy-first>
                재물운 결제로 넘어가기 전에, 위 결과지 주소를 먼저 복사해 두세요.
              </p>
            )}
            <WealthUpsellCard input={gradeUpsell.input} email={gradeUpsell.email ?? savedEmail} member={gradeUpsell.member} placement="grade-wait"
              holdLabel={state === "ready" ? null : "15장이 완성되면 바로 이어서 볼 수 있어요"} />
          </div>
        ) : null}
      </div>
    );
    if (state === "loading") {
      // 사주 등급 — 도사가 15장 제목을 하나씩 체크하는 대기 화면(생성 실측 54~64초).
      if (isGrade) return gradeShell(<GradeAnalyzingScreen dosa={dosa ?? "m"} name={customerName} />);
      // 그 밖은 상품마다 따로(W28) — 귀신사주는 할매 장부, 재물운은 도사·금, 나머지는 공용 화면.
      return <PaidWaitScreen slug={slug} world={world} dosa={dosa} name={customerName} />;
    }

    // ── 사주 등급 생성 완료 — 결과 주소를 바로 보여 주고 복사 버튼을 준다(비회원은 이 주소가 평생 열쇠) ──
    if (state === "ready" && resultId && isGrade) {
      const resultUrl = typeof window !== "undefined" ? `${window.location.origin}/results/${resultId}` : `/results/${resultId}`;
      return gradeShell(
        <div data-grade-success>
          <div style={{ maxWidth: 390, margin: "0 auto", padding: "56px 20px 28px", textAlign: "center" }}>
            <p style={{ color: "#D4A037", fontSize: 11, letterSpacing: 2.4 }}>— 全 書 · 5 部 15 章 —</p>
            <h1 style={{ fontFamily: "var(--font-serif-kr), serif", fontSize: 24, fontWeight: 700, lineHeight: "34px", marginTop: 10 }}>
              {customerName ? `${customerName}님의 ` : ""}사주 등급 전체 풀이가<br />완성됐어요
            </h1>
            <p style={{ fontSize: 13, color: "#C9BFA9", marginTop: 8 }}>바쁘면 맨 위 세 줄과 ★ 표시한 장만 읽어도 돼요.</p>
            <Link
              href={`/results/${resultId}`}
              style={{ display: "block", marginTop: 24, padding: "16px 0", borderRadius: 12, fontWeight: 700, fontSize: 16,
                background: "linear-gradient(180deg,#F5C76B,#D4A037)", color: "#1B1712" }}
            >
              결과지 바로 보기
            </Link>
            <div style={{ marginTop: 20, padding: 14, borderRadius: 11, background: "#F6EDD9", border: "1px solid #D5AC91", textAlign: "left" }}>
              <p style={{ fontSize: 12, color: "#64543E", fontWeight: 700 }}>내 결과지 주소 · 저장해 두면 언제든 다시 열려요</p>
              <p style={{ marginTop: 6, fontSize: 12, lineHeight: "18px", color: "#2A2219", wordBreak: "break-all" }} data-result-url>{resultUrl}</p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(resultUrl);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  } catch {
                    // 클립보드 차단 환경 — 주소가 위에 그대로 보이므로 흐름은 안 깨진다
                  }
                }}
                style={{ marginTop: 10, width: "100%", padding: "11px 0", borderRadius: 9, border: "1px solid #2A2219", background: "#FFFDF7",
                  color: "#2A2219", fontWeight: 700, fontSize: 14 }}
              >
                {copied ? "복사했어요" : "주소 복사하기"}
              </button>
            </div>
            {/* W13 재물운 업셀 — 이 블록 아래, gradeShell 의 두 번째 칸(대기 화면과 같은 자리)에 붙는다. */}
          </div>
        </div>,
      );
    }

    // ── 생성 완료 ──
    if (state === "ready" && resultId) {
      return (
        <div className="container py-20 max-w-md text-center">
          <p className="font-brush text-gold-soft/60 text-2xl tracking-[0.3em] mb-3">受</p>
          <h1 className="font-myeongjo text-2xl font-semibold text-bone glow-bone leading-snug">
            결과지가
            <br />
            완성되었어요!
          </h1>
          <p className="mt-3 text-sm text-bone-soft">정성껏 풀어드린 내 사주 기록, 지금 확인해보세요.</p>
          <div className="gold-diamond mx-auto mt-6" />
          <div className="mt-7">
            <Link
              href={`/results/${resultId}`}
              className="inline-flex items-center justify-center gap-2 w-full max-w-xs mx-auto py-4 font-bold text-base tracking-[0.1em]"
              style={{
                fontFamily: "var(--font-serif-kr), serif",
                background: "linear-gradient(180deg,#ffffff,#f1eaff)",
                color: "var(--wine-deep)",
                boxShadow: "0 0 24px rgba(150,90,255,0.3)",
              }}
            >
              결과지 확인하기
              <span className="font-brush text-xl">覽</span>
            </Link>
          </div>
        </div>
      );
    }

    // ── 보류/오류 ──
    const guestPending = state === "ok" && isGuest;
    return (
      <div className="container py-16 max-w-md">
        <Card>
          <CardHeader>
            <CardTitle>{state === "error" ? "결제 처리 실패" : "결제 완료"}</CardTitle>
            <CardDescription>{message}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {guestPending && (
              <>
                {/* 비회원의 유일한 귀환 경로 — 주문번호까지 같이 보여 준다(문의할 때 필요) */}
                <div className="rounded-md border border-gold-line p-3">
                  <p className="text-xs text-bone-faint">내 결과지 주소 (저장해 두세요)</p>
                  <p className="mt-1 break-all text-[11px] leading-relaxed text-bone-soft">
                    {typeof window !== "undefined" ? window.location.href : ""}
                  </p>
                  <p className="mt-2 text-[11px] text-bone-faint">
                    주문번호 {orderId}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(window.location.href);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    } catch {
                      // 클립보드 차단 환경 — 주소가 위에 그대로 보이므로 흐름은 안 깨진다
                    }
                  }}
                  className={cn(buttonVariants({ variant: "outline" }), "w-full")}
                >
                  {copied ? "복사했어요" : "주소 복사하기"}
                </button>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className={cn(buttonVariants({ variant: "outline" }), "w-full")}
                >
                  지금 다시 확인하기
                </button>
              </>
            )}
            {!guestPending && (
              <Link
                href={state === "error" ? "/products" : "/mypage/orders"}
                className={cn(buttonVariants({ variant: "outline" }), "w-full")}
              >
                {state === "error" ? "상품으로" : "마이페이지에서 확인"}
              </Link>
            )}
          </CardContent>
        </Card>
      </div>
    );
  };
  return (
    <>
      {screen()}
      {askEmail && state !== "error" && slug && orderId && paymentKey && (
        <PaidEmailBar tone={slug === GRADE_PAID_SLUG ? "grade" : "ledger"} slug={slug} orderId={orderId} paymentKey={paymentKey}
          finished={state === "ready"} onSaved={setSavedEmail} />
      )}
    </>
  );
}
