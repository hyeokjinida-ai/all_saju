// 산 뒤 「한 번 더」 카드 스위치(12/30, feat/after-buy) — 유료 사주 등급 결과지 끝 한 구역.
//
// 차례: 재물운(아직 안 산 분만) → 자식·가족 → 명과학 → 귀신사주. 이미 산 것은 안 보인다.
// 재물운 카드는 지금 운영 그대로 늘 나온다(이 파일과 상관없다). 나머지 셋은 카드마다 따로 켠다.
// 기본은 모두 꺼짐 — 이대로 올리면 결과지 끝은 지금 사이트와 같다.
//
//   family    자식·가족 사주 19,900원(내 재물운까지 세트 29,900원). 끄면 카드·가족 쿠폰을 안 내주고 서버도 세트 29,900원을 안 받는다
//             (이미 받아 둔 가족 쿠폰의 19,900원 등급만은 쿠폰 만료까지 통한다).
//   myeonggwa 명과학 한 권 30,000원. 판매 스위치(src/lib/mg-sale.ts MG_SALE_ON)와 운영 DB 0020 까지 켜져 있어야 보인다.
//             재물운 결과지 끝 명과학 큰 카드도 이 스위치를 따른다.
//   guisin    귀신사주 24,900원(등급 결제 뒤 24시간, 지나면 39,900원). 끄면 카드를 안 그리고, 서버도 24,900원 주문을 안 받는다.
export const AFTER_BUY_ON: Readonly<Record<"family" | "myeonggwa" | "guisin", boolean>> = {
  family: false,
  myeonggwa: false,
  guisin: false,
};
export type AfterBuyCard = keyof typeof AFTER_BUY_ON;

/** 서버에서만 부른다. 시험·로컬에서만 AFTER_BUY_PREVIEW=family,myeonggwa,guisin(또는 all)로 켜 본다 — Vercel 에서는 안 통한다(mg-sale.ts 와 같은 규칙). */
export function afterBuyOn(card: AfterBuyCard): boolean {
  if (AFTER_BUY_ON[card]) return true;
  if (process.env.VERCEL) return false;
  const picked = (process.env.AFTER_BUY_PREVIEW ?? "").split(",").map((s) => s.trim());
  return picked.includes("all") || picked.includes(card);
}
