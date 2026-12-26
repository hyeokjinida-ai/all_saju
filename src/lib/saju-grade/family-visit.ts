// 유료 결과지 끝 「자식 앞길은 언제 트일까?」 카드에서 넘어온 방문 — 주소 끝 for=family 하나로 안다.
// 입력 창을 바로 열고 묻는 말을 가족으로 바꾼다. 계산·무료 풀이·결제 화면은 본인 것과 똑같다.
export const FAMILY_VISIT_URL = "/products/saju-grade?v=webtoon&for=family";
export function isFamilyVisit(): boolean {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).get("for") === "family";
}
