// 같이 사기 · 산 뒤 「한 번 더」 스위치(12/30, feat/after-buy). 형님 「업셀링 크로스셀링 잘 하게 세팅좀해봐」(12/30 19:45).
//
//   pay       1번 — 살 때 재물운 +9,900원. 결제 단추를 누른 다음 한 번 묻는 창(짧은 길에 있던 그 창)을 두 길 모두,
//             할인 손님(첫 화면·머뭇거림·다시 옴 쿠폰)에게도 띄운다: 34,900→44,800 · 24,900→34,800 · 19,900→29,800.
//             가족 쿠폰(자식 카드) 결제는 예전 그대로 「내 재물운」 세트(29,900원)만. 끄면 3b444af 그대로(짧은 길 · 제값 손님만).
//             ★ 지금 꺼 둠(12/30 지니사주): 1/1 아침까지 두 길 시험이 돌아서 결제 화면은 15b7a7b 사이트와 같아야 한다.
//             두 길을 정한 뒤 이 값만 true 로 바꿔 따로 올린다.
//   gradeEnd  2번 — 유료 사주 등급 결과지 끝: 재물운 카드(지금 그대로) 다음에 큰 카드 하나 + 나머지는 한 줄짜리 작은 칸(누르면 펼침).
//   wealthEnd 3번 — 재물운 결과지 끝(바닥글 다음)에도 같은 규칙으로 큰 카드 하나. 권하는 사주는 산 사람 본인 것.
//             gradeEnd·wealthEnd 를 끄면 그 자리에는 산 뒤 카드(자식·명과학·귀신)를 하나도 안 그린다.
//   family    자식·가족 19,900원(내 재물운까지 세트 29,900원). 끄면 카드·가족 쿠폰을 안 내주고 서버도 세트를 안 받는다
//             (이미 받아 둔 가족 쿠폰의 19,900원 등급만은 쿠폰 만료까지 통한다).
//   guisin    귀신사주 24,900원(결제 뒤 24시간, 지나면 39,900원). 끄면 카드를 안 그리고, 서버도 24,900원 주문을 안 받는다.
//   myeonggwa 명과학 한 권 30,000원. 판매 스위치(src/lib/mg-sale.ts MG_SALE_ON)와 운영 DB 0020 까지 켜져야 보인다 — 그래서 지금은 꺼 둔다.
//
// 큰 카드 고르기: 산 사람(풀이 주인)이 만 45세 이상이면 자식 → 귀신 → 명과학, 45세 미만이면 귀신 → 자식 → 명과학 차례로
// 「켜져 있고 아직 안 산 첫 번째」가 크게. 가족 풀이(풀이 주인이 자식·식구)는 자식 카드(「다른 식구는」)만.
// 나이는 서버에서만 세고 주소·기록·주문 표시에 안 싣는다.
export const AFTER_BUY_ON: Readonly<Record<"pay" | "gradeEnd" | "wealthEnd" | "family" | "guisin" | "myeonggwa", boolean>> = {
  pay: false,
  gradeEnd: true,
  wealthEnd: true,
  family: true,
  guisin: true,
  myeonggwa: false,
};
export type AfterBuyKey = keyof typeof AFTER_BUY_ON;
export type AfterBuyCard = "family" | "guisin" | "myeonggwa";

/** 서버에서 부른다. 시험·로컬에서만 env 로 바꿔 본다 — AFTER_BUY_PREVIEW=myeonggwa,…(켬) · AFTER_BUY_PREVIEW_OFF=family,…(끔), all 은 전부.
 *  Vercel 에서는 env 가 안 통한다(mg-sale.ts 와 같은 규칙). 결제 화면(브라우저)은 env 없이 AFTER_BUY_ON.pay 를 그대로 읽는다. */
export function afterBuyOn(key: AfterBuyKey): boolean {
  if (process.env.VERCEL) return AFTER_BUY_ON[key];
  const list = (v: string | undefined) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const off = list(process.env.AFTER_BUY_PREVIEW_OFF), on = list(process.env.AFTER_BUY_PREVIEW);
  if (off.includes("all") || off.includes(key)) return false;
  if (on.includes("all") || on.includes(key)) return true;
  return AFTER_BUY_ON[key];
}

/** 큰 카드를 가르는 나이(만). 메타 12/23~30 산 사람 45건 중 32건이 45세 이상. */
export const AFTER_BUY_OLDER_FROM = 45;

/** 만 나이(한국 날짜 기준). 생일 칸이 이상하면 null. 음력 생일은 저장된 날짜 그대로 센다(경계에서 한 달쯤 어긋날 수 있다). 서버에서만 쓴다. */
export function afterBuyAge(birthDate: string | null | undefined, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(birthDate ?? "");
  if (!m) return null;
  const kst = new Date(now.getTime() + 9 * 3_600_000);
  const y = kst.getUTCFullYear(), mo = kst.getUTCMonth() + 1, d = kst.getUTCDate();
  const by = +m[1], bm = +m[2], bd = +m[3];
  if (by < 1900 || by > y) return null;
  return y - by - (mo < bm || (mo === bm && d < bd) ? 1 : 0);
}

/** 큰 카드 차례 — 앞에서부터 「켜져 있고 아직 안 산」 첫 카드가 크게, 나머지는 작은 줄. 나이를 모르면 45세 이상 쪽(산 사람 10명 중 7명). */
export function afterBuyOrder(age: number | null): AfterBuyCard[] {
  return age !== null && age < AFTER_BUY_OLDER_FROM ? ["guisin", "family", "myeonggwa"] : ["family", "guisin", "myeonggwa"];
}

/** 카드 자리 이름 — 기록(placement)·주문 표시(xsellAt)에 이 값만 쓴다(그 밖의 값은 서버가 버린다). */
export const XSELL_PLACES = ["grade-result-end", "grade-result-more", "grade-result-mid", "grade-wait", "wealth-result-end", "wealth-result-more"] as const;
/** 정해진 자리 이름이면 그대로, 아니면 undefined — 주문 라우트가 모르는 값 때문에 주문을 거절하지 않게(표시만 빠진다). */
export const xsellPlaceOf = (v: unknown): XsellPlace | undefined =>
  typeof v === "string" && (XSELL_PLACES as readonly string[]).includes(v) ? v as XsellPlace : undefined;
export type XsellPlace = (typeof XSELL_PLACES)[number];
export const afterBuyPlace = (at: "grade" | "wealth", slot: "big" | "more"): XsellPlace => `${at}-result-${slot === "big" ? "end" : "more"}`;
