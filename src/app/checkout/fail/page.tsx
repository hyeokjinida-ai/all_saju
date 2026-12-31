"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics";
import { checkoutFailureCode, checkoutFailureMessage, checkoutMode, checkoutRetryPath, isCheckoutCancellation, safeCheckoutTrack } from "@/lib/checkout-recovery";
import { LAST_ORDER_SLUG_KEY } from "@/components/checkout/TossWidget";
import { PAY_RETURN_KEY, gradePayReturn, markPayReturnActed, payBackHref } from "@/lib/saju-grade/pay-return";

export default function CheckoutFailPage() {
  return (
    <Suspense>
      <CheckoutFailInner />
    </Suspense>
  );
}

function CheckoutFailInner() {
  const search = useSearchParams();
  const code = checkoutFailureCode(search.get("code"));
  const retryPath = checkoutRetryPath(search.get("orderId"));
  const orderId = retryPath ? search.get("orderId")! : undefined;
  const mode = checkoutMode(search.get("checkout_mode"));

  useEffect(() => {
    safeCheckoutTrack(track, "checkout_fail_view", { orderId, code, retryAvailable: !!retryPath, checkout_mode: mode });
  }, [code, mode, orderId, retryPath]);

  // 12/31 ② 사주 등급 주문만 — 보던 결제 화면(값·쿠폰은 그 화면이 지금처럼 다시 정한다)으로 돌아가는 단추를 맨 위에.
  // 다른 상품 주문이면 null 이라 이 화면은 예전 그대로다.
  const [gradeBack, setGradeBack] = useState<string | null>(null);
  useEffect(() => {
    const saved = (() => {
      try { return gradePayReturn(sessionStorage.getItem(LAST_ORDER_SLUG_KEY), sessionStorage.getItem(PAY_RETURN_KEY)); }
      catch { return null; } // 저장소가 막히면 예전 화면
    })();
    // 주문번호가 있으면 서버가 앞 주문이 이미 결제됐는지 보고 보낸다(결제됐으면 그 주문 화면 → 결과지, 또 결제하지 않게).
    const back = saved && payBackHref(orderId, saved);
    setGradeBack(back);
    if (!back) return;
    // 뒤로 가기 — 토스의 끝난 결제 화면(「이미 종료된 세션」)으로 가지 않고 보던 결제 화면으로 한 번 보낸다.
    // 한 칸만 건다(결제 화면에서 뒤로 와 이 칸이 다시 열린 때는 또 걸지 않는다) — 가두지 않는다.
    try {
      if (!window.history.state?.__gradeFailBack) window.history.pushState({ ...(window.history.state ?? {}), __gradeFailBack: 1 }, "", window.location.href);
    } catch { return; }
    const onPop = () => { if (!window.history.state?.__gradeFailBack) { markPayReturnActed(); window.location.replace(back); } };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 주문번호는 주소에서 한 번 정해진다
  }, []);

  return (
    <div className="container py-16 max-w-md">
      <Card>
        <CardHeader>
          <CardTitle>{isCheckoutCancellation(code) ? "결제 취소" : "결제 실패"}</CardTitle>
          <CardDescription>{checkoutFailureMessage(code)}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {gradeBack && (
            <a href={gradeBack} className={cn(buttonVariants(), "w-full")} data-grade-pay-back onClick={() => markPayReturnActed()}>
              결제 화면으로 돌아가기
            </a>
          )}
          {retryPath && (
            <Link href={retryPath} className={cn(buttonVariants(gradeBack ? { variant: "outline" } : undefined), "w-full")}>
              같은 주문으로 다시 시도
            </Link>
          )}
          <div className="flex gap-2">
            <Link href="/products" className={cn(buttonVariants({ variant: "outline" }), "flex-1")}>
              상품으로
            </Link>
            <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "flex-1")}>
              홈으로
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
