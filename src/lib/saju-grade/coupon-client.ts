"use client";

import { useEffect, useState } from "react";
import {
  GRADE_COUPON_KINDS, GRADE_COUPON_KIND_LIST, SAJU_GRADE_PRICE, gradeCouponPrice, type GradeCouponKind,
} from "@/config/saju-grade-checkout";

export const GRADE_COUPON_KEY = "saju-grade-coupon-v1";
export const GRADE_COUPON_EVENT = "saju-grade-coupon-change";
// 종류마다 한 칸. landing 은 예전 키 그대로(이미 받은 손님의 저장값을 계속 읽는다).
const KEY: Record<GradeCouponKind, string> = {
  landing: GRADE_COUPON_KEY, exit: "saju-grade-coupon-exit", revisit: "saju-grade-coupon-revisit", family: "saju-grade-coupon-family",
};

export type StoredGradeCoupon = {
  /** 없으면 landing(예전 저장값). */
  kind?: GradeCouponKind;
  code: string; token: string; amount: number; discount: number; listPrice: number; expiresAt: string; claimedAt: number;
  /** exit 쿠폰만: 시트에서 「쿠폰 쓰기」를 눌렀는가. 누르기 전엔 값에 안 들어가고 결제 버튼 위 알약으로만 남는다(천기문 그대로). */
  applied?: boolean;
  /** family 쿠폰만: 결제 화면에서 「네 재물운도」 세트를 권해도 되는가(재물운을 이미 가진 손님은 없음). */
  ownWealth?: boolean;
  /** family 쿠폰만(12/30): 어느 자리 카드에서 받았나(grade-result-end·grade-result-more …). 주문 때 xsellAt 으로 보내 구매 장부에만 남는다. */
  at?: string;
};

/** 저장된 한 종류의 쿠폰(서버 서명 토큰). 만료·형식이 맞지 않으면 지우고 없는 것으로 본다. */
export function readStoredCoupon(kind: GradeCouponKind): StoredGradeCoupon | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY[kind]);
    if (!raw) return null;
    const data = JSON.parse(raw) as StoredGradeCoupon;
    const def = GRADE_COUPON_KINDS[kind];
    if (!data || (data.kind ?? "landing") !== kind || data.code !== def.code || typeof data.token !== "string"
      || data.amount !== gradeCouponPrice(kind) || data.discount !== def.discount) return null;
    if (typeof data.expiresAt !== "string" || Date.parse(data.expiresAt) <= Date.now()) {
      localStorage.removeItem(KEY[kind]);
      return null;
    }
    return { ...data, kind };
  } catch { return null; }
}

/** 값에 들어가는 쿠폰 — 저장된 것 중 할인이 가장 큰 하나(exit 는 「쿠폰 쓰기」를 누른 뒤에만). */
export function readGradeCoupon(): StoredGradeCoupon | null {
  // 12/31 — 살아 있는 가족 쿠폰(자식 카드에서 받음)이 있으면 언제나 가족 먼저. 남은 나가기·다시 옴 쿠폰과 할인이 같아도(15,000)
  //   받은 시각·폰 시계에 기대지 않고 가족 세트·산 뒤 매출 표시가 붙게. 만료된 가족 쿠폰은 readStoredCoupon 이 지워 여기 안 온다.
  const family = readStoredCoupon("family");
  if (family) return family;
  // 가족 쿠폰이 없는 손님은 예전(종류 차례 · 할인 큰 것) 그대로다.
  let best: StoredGradeCoupon | null = null;
  for (const kind of GRADE_COUPON_KIND_LIST) {
    if (kind === "family") continue;
    const coupon = readStoredCoupon(kind);
    if (!coupon || (kind === "exit" && !coupon.applied)) continue;
    if (!best || coupon.discount > best.discount) best = coupon;
  }
  return best;
}

export function writeStoredCoupon(kind: GradeCouponKind, data: StoredGradeCoupon | null): void {
  try {
    if (data) localStorage.setItem(KEY[kind], JSON.stringify({ ...data, kind }));
    else localStorage.removeItem(KEY[kind]);
  } catch { /* 저장소 차단 시에도 이번 화면의 서버 응답 금액으로 진행 */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(GRADE_COUPON_EVENT));
}

/** 예전 호출 호환 — 랜딩 쿠폰 칸. */
export function writeGradeCoupon(data: StoredGradeCoupon | null): void {
  writeStoredCoupon(data?.kind ?? "landing", data);
}

/**
 * 쿠폰 받기 — 서버에서 서명 토큰을 발급받아 저장한다. expiresAt 은 화면 마감(예: 재방문 선물 마감)이 더 이르면 그쪽으로 줄인다.
 * save:false = 받기만 하고 저장은 부르는 쪽이 정한다(결제 단계 쿠폰은 창을 실제로 띄울 때만 저장 — 천기문 그대로).
 */
export async function claimGradeCoupon(kind: GradeCouponKind = "landing", opts: { until?: number; save?: boolean } = {}): Promise<StoredGradeCoupon> {
  const response = await fetch("/api/saju-grade", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(kind === "landing" ? { action: "coupon" } : { action: "coupon", kind }),
  });
  const data = await response.json().catch(() => ({}));
  const coupon = data?.coupon as Omit<StoredGradeCoupon, "claimedAt"> | undefined;
  if (!response.ok || !coupon?.token) throw new Error(data?.error || "쿠폰을 받지 못했어요. 잠시 후 다시 시도해 주세요.");
  const serverExp = Date.parse(coupon.expiresAt);
  const expiresAt = opts.until && opts.until < serverExp ? new Date(opts.until).toISOString() : coupon.expiresAt;
  const stored: StoredGradeCoupon = { ...coupon, kind, expiresAt, claimedAt: Date.now(), ...(kind === "exit" ? { applied: false } : {}) };
  if (opts.save !== false) writeStoredCoupon(kind, stored);
  return stored;
}

export function useGradeCoupon(): StoredGradeCoupon | null {
  const [coupon, setCoupon] = useState<StoredGradeCoupon | null>(null);
  useEffect(() => {
    const sync = () => setCoupon(readGradeCoupon());
    sync();
    window.addEventListener(GRADE_COUPON_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(GRADE_COUPON_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return coupon;
}

export function couponPrice(coupon: StoredGradeCoupon | null): number {
  return coupon ? coupon.amount : SAJU_GRADE_PRICE;
}
