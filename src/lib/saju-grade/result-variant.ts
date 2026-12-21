"use client";

import { useEffect, useState } from "react";

// 「사주 등급」 무료 결과지 A/B 판 — 기본은 기존 v6 그래프·카드형(control),
// `?v=webtoon`(또는 `?v=v9`)으로 들어오면 웹툰 말풍선형(v9)으로 열고 쿠키에 고정한다.
export type GradeResultVariant = "control" | "webtoon";
export const GRADE_RESULT_VARIANT_COOKIE = "saju_grade_rv";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 180; // 180일

function normalizeVariant(raw: string | null | undefined): GradeResultVariant | null {
  const value = (raw ?? "").trim().toLowerCase();
  if (["webtoon", "webtoon-v9", "v9", "b"].includes(value)) return "webtoon";
  if (["control", "v6", "a", "default"].includes(value)) return "control";
  return null;
}

function readVariantCookie(): string {
  if (typeof document === "undefined") return "";
  try {
    const found = document.cookie.split("; ").find((item) => item.startsWith(`${GRADE_RESULT_VARIANT_COOKIE}=`));
    return found ? decodeURIComponent(found.slice(GRADE_RESULT_VARIANT_COOKIE.length + 1)) : "";
  } catch {
    return "";
  }
}

export function writeGradeResultVariantCookie(variant: GradeResultVariant): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${GRADE_RESULT_VARIANT_COOKIE}=${variant}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  } catch {
    /* 저장소가 막혀도 이번 화면은 URL 값으로 그린다 */
  }
}

/** URL의 `?v=`가 쿠키보다 먼저다. `?v=webtoon`은 쿠키로 고정하고, `?v=control`은 기본(v6)으로 돌린다. */
export function resolveGradeResultVariant(): GradeResultVariant {
  if (typeof window === "undefined") return "control";
  try {
    const fromUrl = normalizeVariant(new URLSearchParams(window.location.search).get("v"));
    if (fromUrl) {
      writeGradeResultVariantCookie(fromUrl);
      return fromUrl;
    }
    return normalizeVariant(readVariantCookie()) ?? "control";
  } catch {
    return "control";
  }
}

/** 브라우저에서는 첫 렌더부터 URL·쿠키로 판을 가른다. 예전엔 첫 렌더를 control로 그렸다가 바꿔서,
 *  웹툰 손님에게도 v6 그림·글꼴이 한 번 요청돼 1컷과 대역을 다퉜다(W11b). 서버 렌더에서는 control.
 *  이 훅을 쓰는 SajuGradeUnlockEntry는 결과가 준비된 뒤 브라우저에서만 그려지므로 수화 불일치가 없다. */
export function useGradeResultVariant(): GradeResultVariant {
  const [variant, setVariant] = useState<GradeResultVariant>(() => resolveGradeResultVariant());
  useEffect(() => {
    setVariant(resolveGradeResultVariant());
  }, []);
  return variant;
}
