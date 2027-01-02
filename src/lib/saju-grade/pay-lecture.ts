// 12/31 형님 「ㄱㄱ」(만들어서 그림으로 먼저) — 사주 등급 결제 화면(/products/saju-grade/pay)의 「강의 순서」 판.
//   지금 판(now): 그림자 → 돈 항아리 → 견본 → 목차 표 → 지금 보는 사람 → 환불 → 후기 → 분석 정보, 아래 바에 처음부터 값.
//   강의 판(lec): 그림자 → 돈 항아리(잇는 한 줄) → 후기 → 흔한 띠별 운세와 비교 → 견본 → 지금 보는 사람 → 환불 → 목차 표 → 분석 정보.
//                아래 바는 값 없이 단추 하나 — 견본을 지나거나 단추를 누르면 그 자리에서 지금 바(값 + 결제수단 넷)로 펼친다.
//                쿠폰·선물을 이미 받은 손님(이미 값을 본 손님)과 결제창에서 돌아온 손님은 처음부터 지금 바.
// 근거: 비즈업 그룹코칭 10/21 사주 페이지 코칭(값은 맨 아래에서만 · 후기 먼저 · 무료 운세와 차이 · 목차는 뒤로) — 강사 의견이고 매출 숫자는 없다.
// 켜는 곳은 PAY_LECTURE_SHARE 숫자 하나(%). 0 = 아무도 안 보낸다(이미 정해진 기기도 지금 판). 값·쿠폰·주문은 두 판이 같다.
// 기록: 시험 중(비율 > 0)인 손님만 funnel_pay(arrive·price_open·order)와 funnel_paylook 에 pv=lec|now 를 싣는다. 꺼져 있으면 기록도 지금과 같다.
export type PayLecView = "lec" | "now";

// 2027-01-01 09:25 형님 「ㄱㄱ 이거 ab테스트 ㄱ」 — 새 손님 절반에게 강의 판을 켠다(반반 시험).
// 2027-01-02 21:40 형님 「ㄱㄱ해봐」 — 새 손님 80%에게 강의 판(50 → 80). 이미 판이 정해진 기기는 본 판 그대로.
/** 강의 판으로 보내는 비율(%). 0 = 꺼짐. 50 = 반반 시험. */
export const PAY_LECTURE_SHARE: number = 80;

/** 이 기기가 본 판(30일 쿠키 대신 저장소 — 결제 화면만 쓴다). 값은 lec·now 두 글자뿐. */
export const PAY_LEC_KEY = "mr_paylec";

export type PayLecPick = {
  view: PayLecView;
  /** 반반 시험 안의 손님인지 — true 일 때만 기록에 pv 를 싣는다(미리보기 주소는 false) */
  test: boolean;
  /** 새로 정했으면 저장할 값 */
  save?: PayLecView;
};

const isView = (v: unknown): v is PayLecView => v === "lec" || v === "now";

/** 어느 판을 그리나. 주소 ?pay=lec|now 는 형님 미리 보기(기록·저장 없음). 그다음 비율 0 이면 모두 지금 판, 아니면 이 기기에 정해 둔 판, 없으면 새로 굴린다. */
export function pickPayLecture({ search, stored, share = PAY_LECTURE_SHARE, roll = Math.random }: {
  search: string; stored?: string | null; share?: number; roll?: () => number;
}): PayLecPick {
  const q = new URLSearchParams(search).get("pay");
  if (isView(q)) return { view: q, test: false };
  if (!(share > 0)) return { view: "now", test: false };
  if (isView(stored)) return { view: stored, test: true };
  const view: PayLecView = roll() * 100 < share ? "lec" : "now";
  return { view, test: true, save: view };
}

/** 브라우저에서 — 주소·저장소를 읽어 고르고, 새로 정했으면 저장한다. */
export function readPayLecture(): PayLecPick {
  let stored: string | null = null;
  try { stored = localStorage.getItem(PAY_LEC_KEY); } catch { /* 저장소가 막히면 매번 새로 굴린다 */ }
  const pick = pickPayLecture({ search: window.location.search, stored });
  if (pick.save) { try { localStorage.setItem(PAY_LEC_KEY, pick.save); } catch { /* noop */ } }
  return pick;
}

/** 기록에 붙일 값 — 시험 밖이면 빈 값(지금 기록 그대로) */
export function payLecTag(pick: PayLecPick | null | undefined): { pv?: PayLecView } {
  return pick?.test ? { pv: pick.view } : {};
}

/** 강의 판 아래 바가 값 없이 시작하는지. 이미 값을 본 손님(쿠폰·선물·머뭇거림 쿠폰이 떴음·결제창에서 돌아옴)은 처음부터 값. */
export function payLecPriceHidden(a: {
  lec: boolean;
  /** 값에 들어간 쿠폰(나갈 때 · 다시 온 손님 · 예전 랜딩 · 가족) */
  couponKind: string | null;
  /** 머뭇거림 쿠폰 창·알약이 떴거나 나가기 창에 할인 값이 보였음 */
  exitShown: boolean;
  /** 다시 온 손님 선물 띠가 살아 있음 */
  revisit: boolean;
  /** 견본을 지났거나 단추를 눌러 펼쳤거나 결제창에서 돌아옴 */
  opened: boolean;
}): boolean {
  return a.lec && !a.couponKind && !a.exitShown && !a.revisit && !a.opened;
}
