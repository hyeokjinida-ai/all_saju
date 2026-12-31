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
// W61 — 처음부터 끝까지 빈 곳(역시 자체 DB 전용):
//   funnel_hit        랜딩 HTML 이 읽히자마자(화면 그리기 전 · 인라인 한 줄) — funnel_land 가 없으면 「화면이 다 뜨기 전에 나감」  props: slug, fb, utm
//   funnel_land       (위) + ld(화면이 다 뜬 때까지 초, 소수 한 자리) · tf(첫 응답까지 초)
//   funnel_land_leave 첫 화면을 떠남(시작 단추·탭 숨김·닫힘)        props: slug, how, sec, pct, pts, at, d, tap  ← 아래 「보기 기록」 꼴
//   funnel_step       (위) + t(입력 창을 연 뒤 초 — 이 단계가 열린 때)
//   funnel_close      (위) + t · st · miss(아래 funnel_input_leave 와 같은 뜻)
//   funnel_input_leave 입력 창을 보다 떠남(닫기·탭 숨김)             props: slug, how, n(그 단계), t(연 뒤 초), st(그 단계에서 초), miss(빈 칸 이름,쉼표)
//   funnel_block      잘못 넣어 막힌 칸(값은 안 실음)                 props: slug, field, code
//   funnel_wait       마지막 단추 뒤 기다림 — 결과가 뜸(done=1) 또는 기다리다 떠남·못 받음(done=0, how=hide|pagehide|fail)  props: slug, sec, done, how, t(입력에 쓴 초)
//   funnel_dwell      무료 결과 지점마다 화면에 보인 초 · 단추 아닌 곳/잠긴 칸 누름  props: slug, d, d2, d3(지점:초,…), tap, lock(지점:번,…), sec
//   funnel_paylook    결제칸(귀신 결제 시트 · 등급 결제 화면)을 떠남  props: slug, how, sec, pct, pts, at, d, tap
//   funnel_after      결제 뒤 — s=wait(풀이가 뜨기까지 · done=ready|pending|error|left · sec · how) · s=read(결과지를 읽다 떠남 · 보기 기록 꼴)
//   client_error      잡히지 않은 오류·그림 못 불러옴     props: kind(js|promise|img), screen(주소 꼴 — 번호·토큰은 :id), code(이름:짧은 해시), src(파일 이름), ln
// 「보기 기록」 꼴: sec(탭이 보이는 동안 본 초) · pct(제일 깊이 내린 %) · pts(닿은 지점 코드,쉼표) · at(떠날 때 화면 가운데 지점)
//   · d(지점:보인 초,…) · tap(단추 아닌 곳을 누른 지점:번,…) · lock(잠긴 칸을 누른 지점:번,…) · how(start|close|back|pay|nav|hide|pagehide)
//   how=pay 는 결제수단을 누름 — 결제창으로 넘어가는 동안의 숨김·닫힘은 「나감」으로 안 보낸다(결제창에서 돌아오면 다시 센다).
// 모든 자체 기록: 칸이 12개·값이 120자를 넘으면 서버가 통째로 버리던 것을 이제 보내기 전에 잘라 clip=1 을 붙인다(analytics.ts).
// track_dropped(서버가 남김) — /api/track 이 1분 동안 버린 건수  props: ip(IP 한도) · sess(손님 한도) · bad(모양 틀림) · win(초)
//   한 화면에서 숨겼다 돌아와 더 보면 같은 사건을 최신 값으로 다시 보낸다 — 집계는 손님당 마지막 한 건.
// 이름·생년월일·시각·성별·이메일 값은 어떤 사건에도 싣지 않는다 — 지점 이름·순번·초·코드만.

export type FunnelSlug = "saju-grade" | "guisin-saju";

/** 12/28 명과학(/products/myeonggwa) — 같은 자체 기록에 상품 이름 하나만 더한다. /admin/funnel 표(FunnelSlug)에는 넣지 않아
 *  사주 등급·귀신사주 집계는 그대로다. 이 상품 기록은 analytics_events 에서 props.slug = "myeonggwa" 로 센다:
 *   방문 funnel_land · 단추 funnel_start(at=top|bar|pack) · 입력 창 funnel_step(n=1) · 막힌 칸 funnel_block(field) · 닫음 funnel_close
 *   · 결제 단계 funnel_pay(s=order|order_fail|return, method) — 구매는 이미 있는 purchase(slug = 묶음 slug, mg-pack-*). */
export const MG_FUNNEL_SLUG = "myeonggwa" as const;
/** 기록만 보내는 상품 이름(funnel · funnelPay). 집계 표·지점 표는 FunnelSlug 그대로. */
export type FunnelTrackSlug = FunnelSlug | typeof MG_FUNNEL_SLUG;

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

/** 사주 등급 짧은 길(/products/saju-grade/two) 무료 결과 지점 — 화면 순서. 코드는 웹툰판과 겹치지 않게 s_ 로 시작한다. */
export const GRADE_SHORT_POINTS: readonly FunnelPoint[] = [
  { code: "s_past", label: "지나온 해 맞히기", sel: '[data-short-scene="past"]' },
  { code: "s_why", label: "왜 남들보다 뒤처지지", sel: '[data-short-scene="why"]' },
  { code: "s_fix", label: "빨간 줄 세 개", sel: '[data-short-scene="fix"]' },
  { code: "s_flow", label: "운 곡선", sel: '[data-short-scene="flow"]' },
  { code: "s_end", label: "마지막 단추", sel: '[data-short-buy="end"]' },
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

/** W61 — 「보기 기록」 지점. prev=true 면 고른 것 바로 앞 형제(표지 없는 줄을 화면에 아무것도 더하지 않고 고르려고). */
export type LookPoint = FunnelPoint & { prev?: true };

/** 첫 화면(랜딩) — 화면 순서. cta 에 닿았으면 「시작 단추를 봄」 */
export const LANDING_POINTS: Record<FunnelSlug, readonly LookPoint[]> = {
  "saju-grade": [
    { code: "hero", label: "첫 화면 위", sel: "#grade-hero" },
    { code: "cta", label: "시작 단추", sel: "[data-grade-hero-cta]" },
    { code: "live", label: "지금 보는 분들", sel: "[data-grade-live]" },
    { code: "foot", label: "맨 아래", sel: "footer" },
  ],
  "guisin-saju": [
    { code: "hero", label: "첫 화면 위", sel: "#guisin-hero" },
    { code: "cta", label: "시작 단추", sel: "[data-guisin-hero-cta]" },
    { code: "five", label: "다섯 갈래", sel: '[aria-labelledby="guisin-five"]' },
    { code: "open", label: "무료·열면 보이는 것", sel: '[aria-labelledby="guisin-open"]' },
    { code: "faq", label: "궁금한 점", sel: '[aria-labelledby="guisin-faq"]' },
    { code: "foot", label: "맨 아래", sel: "footer" },
  ],
};

/** 결제칸 — 귀신은 결제 시트(#pay-sheet), 등급은 결제 화면([data-grade-pay]). 표에 그리는 순서.
 *  등급 결제 바(가격·간편결제 단추)는 화면 아래에 붙어 있어 들어오자마자 보인다. */
export const PAY_LOOK_POINTS: Record<FunnelSlug, readonly LookPoint[]> = {
  "guisin-saju": [
    { code: "locks", label: "가린 세 줄(이름·붙은 날·부리는 법)", sel: "[data-guisin-pay-locks]" },
    { code: "what", label: "받는 것(총 10편 52장 줄)", sel: "[data-guisin-pay-price]", prev: true },
    { code: "price", label: "가격", sel: "[data-guisin-pay-price], [data-price-amount]" },
    { code: "email", label: "이메일 칸", sel: 'input[type="email"]' },
    { code: "method", label: "결제수단(카카오페이 큰 단추)", sel: '[data-payment-method="kakaopay"], [data-payment-method]' },
    { code: "end", label: "마지막 단추(네이버·토스·카드 줄)", sel: '[data-payment-method="card"]' },
  ],
  "saju-grade": [
    { code: "price", label: "가격(아래 붙은 결제 바)", sel: "[data-grade-paybar]" },
    { code: "gap", label: "맨 위 「아까 가린 네 가지」", sel: "[data-pay-gap]" },
    { code: "open", label: "맨 위 「막은 사람 말버릇」 열린 칸", sel: "[data-pay-open]" },
    { code: "short", label: "짧은 길 첫 칸(그림자 + 방금 가린 넷)", sel: "[data-pay-short]" },
    { code: "tier", label: "그림자 「용일까 호랑이일까」", sel: "[data-pay-tier]" },
    { code: "rest", label: "남은 셋 두루마리", sel: "[data-pay-rest]" },
    { code: "mine", label: "손님 풀이 한 장(10장)", sel: "[data-pay-mine]" },
    { code: "hook", label: "첫 그림(돈 새는 해)", sel: "[data-pay-hook]" },
    { code: "sample", label: "풀이 견본(세 장 넘기기)", sel: "[data-pay-sample]" },
    { code: "compare", label: "흔한 무료 운세와 비교(강의 판만)", sel: "[data-pay-compare]" },
    { code: "what", label: "받는 것(항목별 구성표)", sel: 'section[aria-labelledby="pay-s1"]' },
    { code: "refund", label: "환불 약속", sel: 'section[aria-labelledby="pay-s2"]' },
    { code: "review", label: "후기", sel: 'section[aria-label="이용 후기"]' },
    { code: "info", label: "분석 정보(바로결제는 생일 칸)", sel: 'section[aria-labelledby="pay-info"]' },
    { code: "email", label: "이메일·번호 칸", sel: 'input[type="email"], section[aria-labelledby="pay-phone"]' },
    { code: "method", label: "결제수단", sel: "[data-grade-pay-methods], [data-grade-paybar] [data-easypay-buttons]" },
    { code: "end", label: "맨 아래(마지막 단추)", sel: "[data-grade-pay-safe], #saju-grade-pay-agreement, [data-grade-pay-btn]" },
  ],
};

/** 유료 결과지 읽기 — 장마다(ch1…). 앞쪽 고정 칸 + 장 번호 속성으로 찾은 장들. */
export const READ_POINTS: Record<FunnelSlug, { fixed: readonly LookPoint[]; chapterAttr: string }> = {
  "saju-grade": { fixed: [
    { code: "skim", label: "바쁘면 여기만", sel: "[data-skim]" },
    { code: "intro", label: "들어가며", sel: "#intro" },
    { code: "toc", label: "목차", sel: "[data-toc]" },
    { code: "letter", label: "편지", sel: "#letter" },
  ], chapterAttr: "data-chapter" },
  "guisin-saju": { fixed: [], chapterAttr: "data-guisin-chapter" },
};

/** 잠긴 칸·가린 글자 — 여기를 누르면 「잠긴 칸 누름」으로 따로 센다 */
export const LOCK_SEL = "[data-lock-mask], [data-wt-knot-locked], [data-wt-lock-line], [data-wt-card=\"lock4\"], [data-guisin-lock], [data-guisin-name-mask], [data-pay-locked], [data-pay-lock-line]";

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
/** W63 — addon_view: 결제 단추를 누른 다음 「돈 들어오는 달도 찍어 줄까?」 창이 뜸(짧은 길) · addon_on/addon_off: 「같이 볼래」/「이것만 볼래」. 주문(order)에는 묶음이면 addon=1 */
/** 12/31 — price_open: 강의 판(pay-lecture.ts)에서 값 없이 시작한 아래 바가 값과 결제수단으로 펼쳐짐(how=scroll 견본을 지남 · tap 단추를 누름). 시험 중엔 pv=lec|now 를 arrive·price_open·order 에 싣는다 */
export const PAY_STEPS = ["arrive", "email_focus", "email_ok", "blocked", "order", "order_fail", "return", "sample_view", "sample_swipe", "addon_view", "addon_on", "addon_off", "price_open"] as const;
export type FunnelPayStep = (typeof PAY_STEPS)[number];
