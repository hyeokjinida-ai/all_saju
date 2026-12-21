import { SajuGradePay } from "@/components/products/SajuGradePay";

export const dynamic = "force-dynamic";
export const metadata = { title: "사주 등급 전체 풀이 결제", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default function SajuGradePayPage() {
  return <SajuGradePay />;
}
