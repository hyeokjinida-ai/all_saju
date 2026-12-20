import { SajuGradeCheckout } from "@/components/products/SajuGradeCheckout";
import { REMOTE } from "@/lib/saju-grade/store";
export const dynamic = "force-dynamic";
export const metadata = { title: "사주 전체 풀이 열기", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
export default function UnlockPage() { return <SajuGradeCheckout remote={REMOTE} />; }
