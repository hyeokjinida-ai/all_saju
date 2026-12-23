"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./SajuGrade.module.css";
import { claimGradeCoupon, useGradeCoupon } from "@/lib/saju-grade/coupon-client";
import { track } from "@/lib/analytics";
import { funnel } from "@/lib/funnel-track";
import { gradeSharedFlowEnabled } from "@/lib/saju-grade/shared-flow";
import { SAJU_GRADE_COUPON_UI } from "@/config/saju-grade-checkout";
import { SajuGradeRevisitGift } from "./SajuGradeHiddenCoupons";

// 스위치(NEXT_PUBLIC_SAJU_GRADE_15JANG=1) 켜짐: /pay?direct=1 — 생년월일 입력 → 공용 주문 → 15장 저장 결과.
// 꺼짐: 지금 그대로(선결제 → 생년월일 → 5장 즉석 풀이).
const DIRECT_CHECKOUT_URL = gradeSharedFlowEnabled() ? "/products/saju-grade/pay?direct=1" : "/products/saju-grade/unlock?direct=1";
const AUTOSHOW_KEY = "saju-grade-coupon-sheet-seen";

/**
 * 사주 등급 랜딩(히어로) 위에 얹는 전환 레이어.
 *  - 진입 시 10,000원 쿠폰 바텀시트(가짜 타이머·가짜 마감 없음)
 *  - 하단 고정 '바로 결제하기' 바: 쿠폰을 받으면 24,900원이 그대로 적용되고,
 *    누르면 무료 결과지를 건너뛰고 선결제 화면(/products/saju-grade/unlock?direct=1)으로 간다.
 *  - SAJU_GRADE_COUPON_UI 가 false 면 통째로 그리지 않는다(천기문 v9 랜딩엔 둘 다 없음, 2026-12-22).
 *  - 숨은 쿠폰 ② 다시 온 손님 선물은 스위치와 상관없이 얹는다(천기문 입구도 같은 봉투·바, W23g).
 */
export function SajuGradeLandingLayer() {
  return <>
    {SAJU_GRADE_COUPON_UI && <SajuGradeCouponLayer />}
    <SajuGradeRevisitGift surface="entry" onPay={goPayFromEntry} />
  </>;
}

/** 입구 선물 바 「결제」 — 이 기기의 마지막 무료 결과가 남아 있으면 그 결과의 /pay, 없으면 생년월일을 받는 바로결제. */
function goPayFromEntry() {
  let latest = "";
  try {
    const id = localStorage.getItem("saju-grade-latest") ?? "";
    if (/^[0-9a-f-]{36}$/i.test(id) && localStorage.getItem(`saju-grade-result:${id}`)) latest = id;
  } catch { /* 저장소가 막히면 바로결제 */ }
  window.location.assign(latest ? `/products/saju-grade/pay#${latest}` : DIRECT_CHECKOUT_URL);
}

function SajuGradeCouponLayer() {
  const coupon = useGradeCoupon();
  const [mounted, setMounted] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [error, setError] = useState("");
  const pendingCheckout = useRef(false);
  const autoOpened = useRef(false);

  useEffect(() => { setMounted(true); }, []);

  const openSheet = useCallback((thenCheckout = false) => {
    pendingCheckout.current = thenCheckout;
    setClaimed(false);
    setError("");
    setSheetOpen(true);
  }, []);

  // 랜딩 진입 시 한 번 자동으로 띄운다. 같은 방문에서 닫았다면 다시 강제로 띄우지 않는다.
  useEffect(() => {
    if (!mounted || coupon || autoOpened.current) return;
    autoOpened.current = true;
    let seen = false;
    try { seen = sessionStorage.getItem(AUTOSHOW_KEY) === "1"; } catch { /* 저장소 차단 시에도 한 번은 띄운다 */ }
    if (seen) return;
    const timer = window.setTimeout(() => {
      try { sessionStorage.setItem(AUTOSHOW_KEY, "1"); } catch { /* noop */ }
      openSheet(false);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [mounted, coupon, openSheet]);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) setSheetOpen(false); };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [sheetOpen, busy]);

  const goDirect = useCallback(() => {
    track("grade_checkout", { slug: "saju-grade" });
    window.location.assign(DIRECT_CHECKOUT_URL);
  }, []);

  const handleBar = useCallback(() => {
    funnel("funnel_buy", "saju-grade", { at: "landing_bar" });
    if (coupon) { goDirect(); return; }
    openSheet(true);
  }, [coupon, goDirect, openSheet]);

  async function handleClaim() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await claimGradeCoupon();
      setClaimed(true);
      const go = pendingCheckout.current;
      pendingCheckout.current = false;
      if (go) {
        goDirect();
        return;
      }
      window.setTimeout(() => setSheetOpen(false), 650);
    } catch (err) {
      setError(err instanceof Error ? err.message : "쿠폰을 받지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  if (!mounted) return null;

  return createPortal(<>
    <aside className={`world-sangun ${styles.directBar}`} aria-label="사주 등급 바로 결제" data-saju-direct-bar data-coupon-applied={coupon ? "1" : "0"}>
      <div className={styles.directBarTop}>
        <span className={`font-brush ${styles.directBarSeal}`} aria-hidden="true">券</span>
        {coupon ? <>
          <span className={styles.directBarChip}>10,000원 쿠폰 적용</span>
          <span className={styles.directBarText}><del>34,900원</del><strong>24,900원</strong></span>
        </> : <>
          <span className={styles.directBarChip}>10,000원 쿠폰</span>
          <span className={styles.directBarText}>받고 <strong>24,900원</strong>에 결제</span>
        </>}
      </div>
      <button type="button" className={styles.directBarBtn} onClick={handleBar} data-grade-direct-pay>
        바로 결제하기 <span aria-hidden="true">→</span>
      </button>
    </aside>

    {sheetOpen && <div className={`world-sangun ${styles.couponLayer}`} data-grade-coupon-layer>
      <div className={styles.couponDim} role="presentation" onClick={() => { if (!busy) setSheetOpen(false); }} />
      <section role="dialog" aria-modal="true" aria-labelledby="grade-coupon-title" className={styles.couponSheet} data-grade-coupon-sheet>
        <button type="button" className={styles.couponClose} aria-label="닫기" disabled={busy}
          onClick={() => { if (!busy) setSheetOpen(false); }}>✕</button>
        <div className={styles.couponSheetHead}>
          <span className={`font-brush ${styles.couponSeal}`} aria-hidden="true">券</span>
          <p className={styles.couponEyebrow}>명운록 · 사주 등급</p>
        </div>
        <h2 id="grade-coupon-title" className={`font-myeongjo ${styles.couponTitle}`}>
          <span className={styles.couponAmount}>10,000원</span>
          <span className={styles.couponKind}>쿠폰</span>
        </h2>
        <div className={styles.couponRule} aria-hidden="true"><span>◆</span></div>
        <p className={styles.couponPriceRow}>
          <span className={styles.couponListLabel}>정가 <del>34,900원</del></span>
          <span className={styles.couponFinalLabel}>쿠폰가 <strong>24,900원</strong></span>
        </p>
        <p className={styles.couponDesc}>사주 등급 전체 풀이에 바로 쓸 수 있어요.</p>
        {claimed ? <p role="status" className={styles.couponDone}>쿠폰 적용 완료 · 이제 24,900원입니다</p> : <>
          <button type="button" className={`${styles.couponBtn} ${busy ? styles.couponBtnBusy : ""}`}
            onClick={() => void handleClaim()} disabled={busy} data-grade-coupon-claim>
            {busy ? "쿠폰 받는 중…" : "쿠폰 받기"}
          </button>
          {error && <p role="alert" className={styles.couponError}>{error}</p>}
          <p className={styles.couponNote}>받은 쿠폰은 이 브라우저에 계속 적용됩니다.</p>
        </>}
      </section>
    </div>}
  </>, document.body);
}
