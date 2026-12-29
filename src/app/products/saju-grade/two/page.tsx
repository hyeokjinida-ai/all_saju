// 사주 등급 짧은 길 — 광고 「같은 날 태어난 두 사람」을 그대로 받는 첫 화면. 지금 랜딩(/products/saju-grade)은 건드리지 않는다.
// 손님은 이 주소를 직접 보지 않는다: middleware 가 광고 손님 일부에게 /products/saju-grade 주소 그대로 이 화면을 그려 준다(way.ts).
import type { Metadata } from "next";
import { ProductViewBeacon } from "@/components/analytics/ProductViewBeacon";
import { PaidReturnBar } from "@/components/checkout/PaidReturnBar";
import { GradeShortFunnel } from "@/components/products/GradeShortFunnel";
import { funnelHitScript } from "@/lib/funnel-hit";

export const metadata: Metadata = { title: "같은 날 태어났는데 왜 나만 이렇게 살지?", robots: { index: false, follow: false } };

export default function GradeShortPage() {
  return <>
    <ProductViewBeacon slug="saju-grade" />
    <script dangerouslySetInnerHTML={{ __html: funnelHitScript("saju-grade", "two") }} />
    <PaidReturnBar slug="saju-grade" />
    <GradeShortFunnel />
  </>;
}
