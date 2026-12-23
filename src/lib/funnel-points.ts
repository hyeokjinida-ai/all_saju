// W53 — 이탈 지점 기록의 공용 정의(손님 화면 · /admin/funnel 집계가 같은 표를 쓴다). 서버·브라우저 어디서나 불러도 된다.
//
// 새 사건(전부 자체 DB /api/track → analytics_events 로만 간다. 메타 픽셀·Clarity 로는 안 나간다 — analytics.ts trackOwn):
//   funnel_land    랜딩 도착(입력 창이 아직 안 열린 첫 화면)                     props: slug, fb(1=주소에 fbclid 있음 · 0=없음, 값은 안 남김)
//   funnel_start   랜딩의 시작 단추를 누름                                         props: slug, at(hero|sticky)
//   funnel_step    입력 단계가 열림(같은 창에서 단계마다 한 번)                    props: slug, n(1~), name
//   funnel_close   입력 창을 닫음                                                  props: slug, n(닫을 때 단계), how(x|dim|esc|back)
//   funnel_submit  귀신사주 입력의 마지막 단추(등급은 이미 있는 grade_lead 가 그 자리)  props: slug
//   funnel_fail    계산은 됐는데 무료 결과를 못 그림(이유 코드만 · 통신 실패 등은 이미 있는 teaser_fail)  props: slug, code
//   funnel_reach   무료 결과에서 처음 닿은 지점들(몇 초씩 묶어서 한 건)            props: slug, pts(이번에 새로 닿은 지점 코드,쉼표), deep(제일 깊은 지점), n(그 순번), cut(제일 깊은 컷), sec(본 초)
//   funnel_leave   무료 결과를 보다 화면을 떠남(탭 숨김·페이지 닫힘). 돌아와 더 보면 다시 보낸다  props: slug, how(hide|pagehide), last(화면 가운데 컷), at(화면 가운데 지점), deep, n, cut, sec, pct(제일 깊이 내린 %)
//   funnel_buy     무료 결과(·랜딩)의 결제로 가는 단추를 누름                       props: slug, at(아래 BUY_AT)
//   funnel_pay     등급 결제 화면(/products/saju-grade/pay) · 귀신사주 결제 시트(W56) 안의 단계   props: slug, s(아래 PAY_STEPS), method, code(막힌 까닭·실패 코드), field
// 이름·생년월일·시각·성별·이메일 값은 어떤 사건에도 싣지 않는다 — 지점 이름·순번·초·코드만.

export type FunnelSlug = "saju-grade" | "guisin-saju";

/** /admin/funnel 을 연 브라우저(형님·작업자 휴대폰)를 시험 방문으로 — 값 "1"이면 /api/track 이 그 뒤 사건을 qa=true 로 적는다.
 *  "0"은 「다시 손님으로 세기」를 누른 브라우저(관리 화면을 다시 열어도 자동으로 표시하지 않는다). */
export const FUNNEL_QA_COOKIE = "mr_qa";
export type FunnelPoint = { code: string; label: string; sel: string };

/** 사주 등급 무료 결과(웹툰 v11.2) 지점 — 손님 이야기 순서 = 실제 DOM 순서(scripts/test-funnel-tracking.ts 가 확인).
 *  고르는 표지는 이미 있던 data-* 속성만 쓴다 — 화면에 아무것도 더하지 않는다.
 *  mind 는 만화가 나오는 손님은 「겉 다르고 속 다른」 카드, 그 밖의 손님은 그 자리의 「돌아서는 말 세 줄」이다(만화 두 지점은 만화 손님만). */
export const GRADE_WEBTOON_POINTS: readonly FunnelPoint[] = [
  { code: "cut01", label: "첫 컷", sel: '[data-wt-cut="01"]' },
  { code: "chart", label: "사주팔자 표", sel: '[data-wt-card="chart"]' },
  { code: "rarity", label: "천 명 중 N명", sel: '[data-wt-card="rarity"]' },
  { code: "sipseong", label: "십성", sel: '[data-wt-card="sipseong"]' },
  { code: "sinsal", label: "귀인과 신살", sel: '[data-wt-card="sinsal"]' },
  { code: "mind", label: "겉 다르고 속 다른", sel: '[data-wt-card="mind"], [data-wt-turn]' },
  { code: "manga1", label: "만화 시작", sel: "[data-manga-first]" },
  { code: "manga2", label: "만화 끝", sel: "[data-manga-end]" },
  { code: "knot", label: "매듭 카드", sel: '[data-wt-card="knot"]' },
  { code: "ohaeng", label: "다섯 기운", sel: '[data-wt-card="ohaeng"]' },
  { code: "yongsin", label: "용신", sel: '[data-wt-card="yongsin"]' },
  { code: "potential", label: "잠재력", sel: '[data-wt-card="potential"]' },
  { code: "blocker", label: "막은 사람(컷 52)", sel: '[data-wt-blocker-scene] [data-wt-cut="52"]' },
  { code: "say", label: "말버릇", sel: '[data-wt-blocker="say"]' },
  { code: "money", label: "돈 들어오는 해", sel: "[data-wt-money-year], [data-wt-money-slot]" },
  { code: "lock4", label: "아직 안 푼 네 가지", sel: '[data-wt-card="lock4"]' },
  { code: "summary", label: "총평", sel: '[data-wt-card="summary"]' },
  { code: "score", label: "등급·점수 카드", sel: '[data-wt-card="score"]' },
  { code: "toc", label: "목차", sel: '[data-wt-card="toc"]' },
  { code: "end", label: "마지막 단추", sel: "[data-webtoon-gold-cta]" },
  { code: "reviews", label: "후기", sel: "[data-wt-review]" },
];

/** 귀신사주 무료 결과 지점 — DOM 순서. 뿌리(article[data-guisin-reading]) 기준 선택자. */
export const GUISIN_POINTS: readonly FunnelPoint[] = [
  { code: "top", label: "첫 화면", sel: ":scope > header" },
  { code: "spirit", label: "넋에 박힌 결", sel: '[aria-labelledby="guisin-spirit"]' },
  { code: "bridge", label: "니 탓 아이다", sel: "[data-guisin-bridge]" },
  { code: "ghost", label: "붙은 귀신", sel: "[data-guisin-ghost-slot]" },
  { code: "lock", label: "다섯 갈래 잠금", sel: "[data-guisin-lock]" },
  { code: "name", label: "이름 듣기 단추", sel: "[data-guisin-hook]" },
  { code: "toc", label: "목차", sel: '[aria-labelledby="guisin-toc"]' },
  { code: "offer", label: "첫 결제 칸", sel: "[data-guisin-offer-lead]" },
  { code: "proof", label: "지금 보는 분들", sel: '[data-guisin-sample="proof"]' },
  { code: "reviews", label: "후기", sel: '[data-guisin-sample="reviews"]' },
  { code: "offer2", label: "마지막 결제 칸", sel: "button[data-guisin-buy]:not([data-pay-visible])" },
];

export const FUNNEL_POINTS: Record<FunnelSlug, readonly FunnelPoint[]> = {
  "saju-grade": GRADE_WEBTOON_POINTS,
  "guisin-saju": GUISIN_POINTS,
};

/** 등급 입력 창 네 단계(SajuGradeStepForm) — n 은 1부터 */
export const GRADE_INPUT_STEPS = ["gender", "birth", "time", "name"] as const;
/** 귀신사주 입력(한 화면) — 창이 열린 뒤 칸을 처음 채운 순서가 아니라 화면 순서로 번호를 붙인다 */
export const GUISIN_INPUT_STEPS = ["form", "gender", "rel", "birth", "time"] as const;

/** 결제로 가는 단추 자리 */
export const BUY_AT = ["money", "lock4", "score", "end", "bar", "gift", "landing_bar", "other"] as const;
export type FunnelBuyAt = (typeof BUY_AT)[number];

/** 등급 결제 화면 단계 — 이미 있는 사건(pay_view·grade_checkout·checkout_fail_view·purchase)이 맡는 칸은 다시 보내지 않는다 */
/** W62 — sample_view: 결제 화면 「다른 분 풀이 견본」 한 줄 결론이 화면에 들어옴(at=a|b 시안) · sample_swipe: (나) 세 장에서 2·3장을 봄(n) */
export const PAY_STEPS = ["arrive", "email_focus", "email_ok", "blocked", "order", "order_fail", "return", "sample_view", "sample_swipe"] as const;
export type FunnelPayStep = (typeof PAY_STEPS)[number];
