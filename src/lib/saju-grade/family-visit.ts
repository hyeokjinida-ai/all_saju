// 유료 결과지 끝 「자식 앞길은 언제 트일까?」 카드에서 넘어온 방문 — 주소 끝 for=family 하나로 안다.
// 입력 창을 바로 열고 묻는 말을 가족으로 바꾼다. 계산·무료 풀이·결제 화면은 본인 것과 똑같다.
export const FAMILY_VISIT_URL = "/products/saju-grade?v=webtoon&for=family";
export function isFamilyVisit(): boolean {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).get("for") === "family";
}

/**
 * 12/31 결제 화면 — 이 풀이를 가족 풀이로 볼지, 「내 재물운도」 세트(29,900원)를 물을지.
 * 가족 풀이 = 가족 카드(for=family)로 들어온 무료 풀이(저장된 결과의 family)만. 쿠폰 종류로 정하지 않는다:
 * 가족 쿠폰만 남은 본인 풀이는 본인 글·세트 없음, 가족 쿠폰이 만료된 가족 풀이는 가족 글(세트는 가족 쿠폰이 있어야).
 * 서버(/api/saju-grade/order)도 같은 기준 — family 표시가 있을 때만 주문에 가족 풀이·관계를 남기고 세트를 받는다.
 */
export function familyPayOf(a: { direct: boolean; savedFamily: unknown; couponKind: string | null; ownWealth: boolean }): { reading: boolean; ownSet: boolean } {
  const reading = !a.direct && !!a.savedFamily;
  return { reading, ownSet: reading && a.couponKind === "family" && a.ownWealth };
}
