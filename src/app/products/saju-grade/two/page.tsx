// 사주 등급 짧은 길 — 광고 「같은 날 태어난 두 사람」을 그대로 받는 첫 화면. 지금 랜딩(/products/saju-grade)은 건드리지 않는다.
import type { Metadata } from "next";
import { GradeShortFunnel } from "@/components/products/GradeShortFunnel";

export const metadata: Metadata = { title: "같은 날 태어났는데 왜 나만 이렇게 살지?", robots: { index: false, follow: false } };

export default function GradeShortPage() {
  return <GradeShortFunnel />;
}
