import { SajuGradePay } from "@/components/products/SajuGradePay";
import { isEmailConfigured } from "@/lib/email";

export const dynamic = "force-dynamic";
export const metadata = { title: "사주 등급 전체 풀이 결제", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default function SajuGradePayPage() {
  // 결과 링크 메일은 비회원·회원 모두 여기 적은 주소로 간다(generate-result → sendResultEmail, 다 채워진 뒤).
  // Resend 키와 보내는 주소(EMAIL_FROM)가 둘 다 있어야 손님에게 실제로 닿는다 — 기본 보내는 주소(onboarding@resend.dev)는
  // Resend 계정 주인에게만 간다. 둘 중 하나라도 없으면 /pay 는 「메일로 보내드려요」를 약속하지 않는다.
  const emailReady = isEmailConfigured() && !!process.env.EMAIL_FROM;
  return <SajuGradePay emailReady={emailReady} />;
}
