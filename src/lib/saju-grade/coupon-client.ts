"use client";

import { useEffect, useState } from "react";
import {
  SAJU_GRADE_COUPON_CODE, SAJU_GRADE_COUPON_DISCOUNT, SAJU_GRADE_COUPON_PRICE, SAJU_GRADE_PRICE,
} from "@/config/saju-grade-checkout";

export const GRADE_COUPON_KEY = "saju-grade-coupon-v1";
export const GRADE_COUPON_EVENT = "saju-grade-coupon-change";

export type StoredGradeCoupon = {
  code: string; token: string; amount: number; discount: number; listPrice: number; expiresAt: string; claimedAt: number;
};

/** 브라우저에 저장된 쿠폰(서버 서명 토큰). 만료·형식이 맞지 않으면 없는 것으로 본다. */
export function readGradeCoupon(): StoredGradeCoupon | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(GRADE_COUPON_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as StoredGradeCoupon;
    if (!data || data.code !== SAJU_GRADE_COUPON_CODE || typeof data.token !== "string"
      || data.amount !== SAJU_GRADE_COUPON_PRICE || data.discount !== SAJU_GRADE_COUPON_DISCOUNT) return null;
    if (typeof data.expiresAt === "string" && Date.parse(data.expiresAt) <= Date.now()) {
      localStorage.removeItem(GRADE_COUPON_KEY);
      return null;
    }
    return data;
  } catch { return null; }
}

export function writeGradeCoupon(data: StoredGradeCoupon | null): void {
  try {
    if (data) localStorage.setItem(GRADE_COUPON_KEY, JSON.stringify(data));
    else localStorage.removeItem(GRADE_COUPON_KEY);
  } catch { /* 저장소 차단 시에도 이번 화면의 서버 응답 금액으로 진행 */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(GRADE_COUPON_EVENT));
}

/** "쿠폰 받기" — 서버에서 서명 토큰을 발급받아 저장한다. */
export async function claimGradeCoupon(): Promise<StoredGradeCoupon> {
  const response = await fetch("/api/saju-grade", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "coupon" }),
  });
  const data = await response.json().catch(() => ({}));
  const coupon = data?.coupon as Omit<StoredGradeCoupon, "claimedAt"> | undefined;
  if (!response.ok || !coupon?.token) throw new Error(data?.error || "쿠폰을 받지 못했어요. 잠시 후 다시 시도해 주세요.");
  const stored: StoredGradeCoupon = { ...coupon, claimedAt: Date.now() };
  writeGradeCoupon(stored);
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
  return coupon ? SAJU_GRADE_COUPON_PRICE : SAJU_GRADE_PRICE;
}
