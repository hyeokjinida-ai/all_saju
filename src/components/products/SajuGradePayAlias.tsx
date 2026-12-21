"use client";

import { useEffect } from "react";

/** `/pay` 주소를 v11.2 결제 페이지(`/products/saju-grade/pay`)로 해시까지 그대로 넘긴다. */
export function SajuGradePayAlias() {
  useEffect(() => {
    window.location.replace(`/products/saju-grade/pay${window.location.search}${window.location.hash}`);
  }, []);
  return <p style={{ padding: 24, fontSize: 14 }}>결제 페이지로 이동하고 있어요…</p>;
}
