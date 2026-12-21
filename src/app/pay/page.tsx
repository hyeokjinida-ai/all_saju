import { SajuGradePayAlias } from "@/components/products/SajuGradePayAlias";

export const metadata = { title: "사주 등급 전체 풀이 결제", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

/** 천기문식 `/pay` 주소 — 사주 등급 v11.2 결제 페이지로 연결. */
export default function PayAliasPage() {
  return <SajuGradePayAlias />;
}
