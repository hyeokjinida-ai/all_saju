// 사주 등급 결제를 공용 주문 흐름(orders → /checkout/success → /api/orders/confirm → /results/<id>)으로 보내는 스위치.
// 기본은 꺼짐 — 꺼져 있으면 지금(SG- 주문 · /products/saju-grade/unlock · 5장 즉석 풀이)과 100% 같다.
//
// 켜는 법: env NEXT_PUBLIC_SAJU_GRADE_15JANG=1 → 다시 배포(NEXT_PUBLIC_ 값은 빌드 때 화면 코드에 박힌다).
//   서버(주문 API)와 화면(/pay 이메일 칸·15장 문구)이 같은 값 하나를 본다 — 둘이 어긋날 수 없게.
//   먼저 products 에 saju-grade 행이 있어야 한다(supabase/migrations/0017_saju_grade_paid_product.sql).
// 공개 값이라 브라우저에서 보이지만 켜짐/꺼짐 표시일 뿐이다(키·금액이 아니다).
export function gradeSharedFlowEnabled(): boolean {
  return process.env.NEXT_PUBLIC_SAJU_GRADE_15JANG === "1";
}

/** 공용 주문 흐름에서 쓰는 상품 slug — products 행·saju_results.product_slug·구매 신호 content_ids 가 모두 이 값. */
export const GRADE_PAID_SLUG = "saju-grade";
