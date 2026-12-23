"use client";

import { useEffect, useState } from "react";
import { readPaidReturn } from "@/lib/paid-return";

/** 이 휴대폰으로 산 풀이가 있으면 상품 화면 맨 위에 뜨는 한 줄 — 누르면 그 풀이가 열린다. */
export function PaidReturnBar({ slug }: { slug: "saju-grade" | "guisin-saju" }) {
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => { setHref(readPaidReturn(slug)); }, [slug]);
  if (!href) return null;
  const guisin = slug === "guisin-saju";
  return (
    <a href={href} data-paid-return style={{ display: "block", position: "relative", zIndex: 30, padding: "13px 16px", textAlign: "center", fontSize: 15, fontWeight: 700,
      lineHeight: 1.4, background: guisin ? "#5E1A12" : "#E9C46A", color: guisin ? "#F1E9D8" : "#1C1712" }}>
      {guisin ? "결제한 풀이가 있습니더 · 이어서 보기 →" : "결제한 풀이가 있어요 · 이어서 보기 →"}
    </a>
  );
}
