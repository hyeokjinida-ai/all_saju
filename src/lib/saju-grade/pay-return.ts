// 12/31 형님 「고쳐」 ② — 토스 결제창을 닫고(취소·실패) /checkout/fail 로 온 사주 등급 손님을 보던 결제 화면으로 돌려보낸다.
// 결제 단추를 누른 그 탭(sessionStorage)에 「어느 결제 화면이었나」만 적어 둔다. 값·쿠폰은 결제 화면이 지금처럼 다시 정한다
// (저장된 쿠폰 → 서버 status). 다른 상품 주문이면 이 탭의 마지막 주문 상품(last-order-slug)이 달라 null — 실패 화면 그대로.

export const PAY_RETURN_KEY = "saju-grade-pay-return";
const PAY_PATH = "/products/saju-grade/pay";
const SAFE = /^\/products\/saju-grade\/pay(\?direct=1|#[0-9a-f-]{36})?$/i;

/** 무료 결과로 온 결제 화면 = /pay#결과번호, 바로결제 = /pay?direct=1 */
export function payReturnPath(direct: boolean, resultId: string): string {
  return direct || !/^[0-9a-f-]{36}$/i.test(resultId) ? `${PAY_PATH}?direct=1` : `${PAY_PATH}#${resultId}`;
}

/** 실패 화면에서 — 이 탭의 마지막 주문이 사주 등급일 때만 돌아갈 결제 화면. 아니면 null. */
export function gradePayReturn(lastOrderSlug: string | null, saved: string | null): string | null {
  if (lastOrderSlug !== "saju-grade") return null;
  return saved && SAFE.test(saved) ? saved : PAY_PATH;
}

// 실패 화면에서 돌아간 결제 화면은 새로 열린 화면이다. 그 손님은 떠나기 전 결제 단추를 눌렀으니(그래서 토스에 갔다),
// 돌아간 화면도 「결제 단추를 누른 화면」으로 이어 받는다 — 숨은 쿠폰(2분 머묾·다른 앱 갔다 옴은 무언가 누른 손님에겐 안 뜸)
// 판정이 떠나기 전 화면과 같아서, 돌아가기 단추 때문에 할인 받는 사람이 늘지 않는다. 한 번 쓰면 지우고, 2분 지나면 안 쓴다.
export const PAY_RETURN_ACTED_KEY = "saju-grade-pay-return-acted";
const ACTED_MS = 120_000;

/** 실패 화면 — 결제 화면으로 돌려보내기 직전에 */
export function markPayReturnActed(now = Date.now()): void {
  try { sessionStorage.setItem(PAY_RETURN_ACTED_KEY, String(now)); } catch { /* 저장소가 막히면 예전처럼 새 화면 */ }
}

/** 결제 화면 — 열릴 때 한 번. 실패 화면에서 막 돌아온 것이면 true(그리고 지운다). */
export function takePayReturnActed(now = Date.now()): boolean {
  try {
    const at = Number(sessionStorage.getItem(PAY_RETURN_ACTED_KEY));
    sessionStorage.removeItem(PAY_RETURN_ACTED_KEY);
    return at > 0 && now >= at && now - at < ACTED_MS;
  } catch { return false; }
}

// 「결제 화면으로 돌아가기」는 새 주문을 만들 결제 화면으로 간다. 그 전에 앞 주문이 이미 결제됐는지 서버가 본다(/api/saju-grade/pay-back).
// 결제 앱이 승인하고 돌아오는 주소가 다른 브라우저에서 열려 그쪽에서 승인됐는데, 이 브라우저는 취소 화면을 연 경우 —
// 또 결제하지 않게 그 주문 화면(/checkout/주문번호 → 결과지, 「같은 주문으로 다시 시도」와 같은 곳)으로 보낸다.
export const PAY_BACK_ROUTE = "/api/saju-grade/pay-back";
const ORDER_ID = /^ord_[A-Za-z0-9_-]{20}$/;

/** 실패 화면의 돌아가기 주소 — 주문번호가 있으면 서버 확인을 거치고, 없으면 바로 결제 화면. */
export function payBackHref(orderId: string | null | undefined, back: string): string {
  return orderId && ORDER_ID.test(orderId) ? `${PAY_BACK_ROUTE}?orderId=${encodeURIComponent(orderId)}&to=${encodeURIComponent(back)}` : back;
}
