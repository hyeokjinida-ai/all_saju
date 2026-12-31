"use client";

import { useEffect, useState } from "react";

// 「사주 등급」 무료 결과지 판 — 12/31 형님 「고쳐」 ⑤: 기본 = 웹툰 말풍선형(v9).
// 옛 v6 그래프·카드형(control)은 주소에 `?v=control`(v6·a·default)이 있을 때만. 쿠키로 붙잡지 않는다 —
// 예전에 ?v=control 주소를 한 번 연 손님이 180일 동안 옛 결과에 묶이지 않게(쿠키 saju_grade_rv 는 이제 읽지 않는다).
export type GradeResultVariant = "control" | "webtoon";
export const GRADE_RESULT_VARIANT_COOKIE = "saju_grade_rv";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 180; // 180일

function normalizeVariant(raw: string | null | undefined): GradeResultVariant | null {
  const value = (raw ?? "").trim().toLowerCase();
  if (["webtoon", "webtoon-v9", "v9", "b"].includes(value)) return "webtoon";
  if (["control", "v6", "a", "default"].includes(value)) return "control";
  return null;
}

export function writeGradeResultVariantCookie(variant: GradeResultVariant): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${GRADE_RESULT_VARIANT_COOKIE}=${variant}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  } catch {
    /* 저장소가 막혀도 이번 화면은 URL 값으로 그린다 */
  }
}

/** 주소에 `?v=control` 이 있을 때만 옛 v6, 그 밖(없음·webtoon·모르는 값·쿠키)은 웹툰. */
export function resolveGradeResultVariant(): GradeResultVariant {
  if (typeof window === "undefined") return "webtoon";
  try {
    return normalizeVariant(new URLSearchParams(window.location.search).get("v")) === "control" ? "control" : "webtoon";
  } catch {
    return "webtoon";
  }
}

/** 브라우저에서는 첫 렌더부터 URL로 판을 가른다. 예전엔 첫 렌더를 control로 그렸다가 바꿔서,
 *  웹툰 손님에게도 v6 그림·글꼴이 한 번 요청돼 1컷과 대역을 다퉜다(W11b). 서버 렌더에서는 webtoon.
 *  이 훅을 쓰는 SajuGradeUnlockEntry는 결과가 준비된 뒤 브라우저에서만 그려지므로 수화 불일치가 없다. */
export function useGradeResultVariant(): GradeResultVariant {
  const [variant, setVariant] = useState<GradeResultVariant>(() => resolveGradeResultVariant());
  useEffect(() => {
    setVariant(resolveGradeResultVariant());
  }, []);
  return variant;
}
