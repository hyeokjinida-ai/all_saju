// W53 B — /admin/funnel 집계(순수 함수: DB·Next 없이 시험할 수 있다). 화면과 ?format=json 이 같은 결과를 쓴다.
//
// 사람 = 세션(sessionStorage) 하나. 그 기간에 랜딩 도착(funnel_land)한 세션만 센다.
// 계단은 「가장 깊이 간 곳」 기준 — 뒤 단계에 닿은 사람은 앞 단계도 지난 것으로 센다(빠진 기록·순서 뒤섞임에 흔들리지 않게).
// 시험 방문은 뺀다: 그 세션·방문자의 사건 중 하나라도 qa=true(실험 QA·미리보기 배포·/admin/funnel 을 연 브라우저).
// 광고 클릭 구분(W53 A2): funnel_land.fb 1=주소에 fbclid 있음(광고 클릭) · 0=없음(심사·미리보기로 보임) · 칸 없음=표시 전 기록(구분 못 함).
// 광고 꼬리표(utm_content)는 대소문자를 가린다(G01 등급 ≠ g01 귀신) — 손대지 않고 그대로 쓴다.
import { FUNNEL_POINTS, GRADE_SHORT_POINTS, GRADE_WEBTOON_POINTS, GUISIN_POINTS, LANDING_POINTS, MG_FUNNEL_SLUG, PAY_LOOK_POINTS, READ_POINTS, type FunnelSlug } from "@/lib/funnel-points";
import { GRADE_WEALTH_SKU } from "@/lib/saju/grade-upsell";
import { isMgPack } from "@/config/myeonggwa";
import { buildXsell, type FunnelXsell } from "@/lib/funnel-xsell";

export type FunnelEventRow = {
  event: string;
  props: Record<string, unknown> | null;
  session_id: string | null;
  visitor_id: string | null;
  created_at: string;
  path?: string | null;
  /** 브라우저 이름표(analytics_events.ua, 300자) — 랜딩 도착 줄에만 붙여 읽는다(funnel-report.ts). 기기·앱 가르기에만 쓴다. */
  ua?: string | null;
};
export type FunnelPurchaseRow = { context: Record<string, unknown> | null; product_slug: string | null; paid_at: string | null;
  /** W63 — 등급 결제 화면에서 재물운을 같이 담아 산 주문(saju_inputs 표시로 채운다 · 모르면 비움) */
  addon?: boolean;
  /** 12/30 — 자식 카드로 산 가족 풀이(saju_inputs 가족 표시로 채운다). 두 길·계단·등급 매출에 안 넣고 「산 뒤 카드」 표에만 센다. */
  family?: boolean;
  /** 받은 돈 */
  amount?: number | null };

export type FunnelPeriodKey = "today" | "yesterday" | "3d" | "7d";
export type FunnelWho = "ad" | "all";
/** 사주 등급 두 길 시험 — two 짧은 길 · old 지금 길(시험에 든 손님만). 시험 밖 손님은 표시가 없다. */
export type FunnelWay = "two" | "old";
/** 1/1 사주 등급 결제 화면 두 판 시험 — lec 강의 판 · now 지금 판(pay-lecture.ts). 시험 중 손님만 funnel_pay(arrive·price_open·order)·funnel_paylook 에 pv 로 남는다. */
export type FunnelPayView = "lec" | "now";
export type FunnelPayViewRow = { key: FunnelPayView; label: string;
  /** 결제 화면에 온 사람(방문자 — 같은 사람이 다시 와도 한 명) */
  arrive: number; method: number; order: number;
  /** 산 사람(두 길 표와 같은 잣대) · 받은 돈(구매 장부 금액) */
  purchase: number; revenue: number;
  /** 매출 ÷ 온 사람(원, 반올림) — 온 사람이 0이면 null */
  perVisitor: number | null;
  /** 이 줄 사람 중 다른 판도 본 사람(처음 본 판으로 셈) */
  mixed: number };
const PAY_VIEW_ROWS: [FunnelPayView, string][] = [["lec", "강의 판(새)"], ["now", "지금 판"]];
export const FEW = 20; // 이보다 적으면 % 대신 「아직 적음」

/** 집계에 쓰는 사건 이름(DB 에서 이것만 읽는다) */
export const FUNNEL_READ_EVENTS = [
  "funnel_land", "funnel_start", "funnel_step", "funnel_close", "funnel_submit", "funnel_fail", "funnel_reach", "funnel_leave",
  "funnel_buy", "funnel_pay", "teaser_view", "grade_lead", "grade_result_view", "grade_checkout", "pay_view", "purchase",
  "guisin_ghost_pay", "begin_checkout", "checkout_method_select", "checkout_pay_request",
  "pay_leave_ask", "pay_leave_stay", "pay_leave_go", "paid_email_saved",
  // W61 A — 모바일은 결제창을 닫으면 /checkout/fail 로 돌아와 이것만 남는다(상품 이름 없음 · 같은 세션)
  "checkout_fail_view",
  // W61 B·C — 뜻은 funnel-points.ts 맨 위. 업셀은 재물운 상품 이름(slug)으로 남아 등급 쪽에서 따로 읽는다.
  "funnel_hit", "funnel_land_leave", "funnel_input_leave", "funnel_block", "funnel_wait", "funnel_dwell", "funnel_paylook", "funnel_after",
  "client_error", "track_dropped", "wealth_upsell_view", "wealth_upsell_click",
  "family_upsell_view", "family_upsell_click", "guisin_xsell_view", "guisin_xsell_click",
  // 12/29 — 명운록 명과학으로 가는 길(등급 결과지 끝 한 줄 · 재물운 결과지 끝 카드). 명과학 이름(slug myeonggwa)으로 남아 등급 쪽 「결제 뒤」에서 placement 별로 센다.
  "mg_upsell_view", "mg_upsell_click",
  // 12/30 — 결과지 끝 「한 줄」 칸(누르면 펼침): 줄이 보임 · 눌러 펼침. 등급 이름(slug saju-grade)에 card·placement 가 실린다(funnel-xsell.ts).
  "after_more_view", "after_more_open",
] as const;

/** 명과학 길 placement → 관리자 화면 이름(표에 없는 placement 도 그 이름 그대로 한 줄 보인다) */
const MG_PLACES: { key: string; label: string; always: boolean }[] = [
  { key: "grade-result-past", label: "등급 결과지 끝 지나온 해 카드", always: true },
  { key: "grade-result-line", label: "등급 결과지 끝 한 줄(옛 결과)", always: false },
  { key: "wealth-result-end", label: "재물운 결과지 끝 카드", always: true },
  { key: "grade-result-end", label: "등급 결과지 끝 카드(고침3 시안)", always: false },
];
export type FunnelMgRow = { key: string; label: string; view: number; click: number };

/** 등급 결제 화면 「나가기 창」을 처음 내보낸 때 — 그 전에 온 손님은 「못 봄」으로 세지 않는다(한국 12/23 12:28) */
const LEAVE_SINCE = "2026-12-23T03:28:16";
/** 재물운 카드가 붙는 세 자리 */
const UPSELL_SPOTS = [["grade-wait", "기다리는 화면"], ["grade-result-mid", "5장 뒤"], ["grade-result-end", "결과지 끝"]] as const;
/** 나가기 창(12/23) — 계단이 아니라 곁가지라 「결제 단계 자세히」에만 붙인다. 창은 뒤로 가기에만 뜨고 X 로 닫으면 못 뜬다. */
const LEAVE_ROWS = [
  { key: "pay_leave_ask", label: "나가려다 붙잡는 창을 봄" },
  { key: "pay_leave_stay", label: "└ 남기로 함" },
  { key: "pay_leave_go", label: "└ 그냥 나감" },
  { key: "leave_unseen", label: "결제 안 했고 붙잡는 창도 못 봄(X로 닫음 등)" },
] as const;

type Ev = FunnelEventRow;
type StepDef = { key: string; label: string; hit: (e: Ev, p: Record<string, unknown>) => boolean };

const str = (v: unknown) => (typeof v === "string" ? v : "");
const ptsOf = (p: Record<string, unknown>) => {
  const out = str(p.pts).split(",").filter(Boolean);
  if (str(p.deep)) out.push(str(p.deep));
  return out;
};
const isEv = (name: string) => (e: Ev) => e.event === name;
const pointSteps = (points: readonly { code: string; label: string }[]): StepDef[] =>
  points.map(pt => ({
    key: `pt:${pt.code}`,
    label: pt.label,
    hit: (e, p) => (e.event === "funnel_reach" || e.event === "funnel_leave") && ptsOf(p).includes(pt.code),
  }));
const resultHit = (e: Ev) => e.event === "teaser_view" || e.event === "funnel_reach" || e.event === "grade_result_view";

/** 상품별 계단 — 순서가 곧 손님이 지나는 순서(무료 결과 지점은 실제 화면 DOM 순서, funnel-points.ts) */
export const FUNNEL_STEPS: Record<FunnelSlug, StepDef[]> = {
  "saju-grade": [
    { key: "land", label: "랜딩 도착", hit: isEv("funnel_land") },
    { key: "start", label: "「등급 확인」 누름", hit: isEv("funnel_start") },
    { key: "birth", label: "성별 고름 → 생일 칸", hit: (e, p) => e.event === "funnel_step" && Number(p.n) >= 2 },
    { key: "time", label: "생일 적음 → 시간 칸", hit: (e, p) => e.event === "funnel_step" && Number(p.n) >= 3 },
    { key: "name", label: "시간 적음 → 이름 칸", hit: (e, p) => e.event === "funnel_step" && Number(p.n) >= 4 },
    { key: "lead", label: "마지막 단추 누름(입력 끝)", hit: isEv("grade_lead") },
    { key: "result", label: "무료 결과 뜸", hit: resultHit },
    ...pointSteps(GRADE_WEBTOON_POINTS),
    { key: "buy", label: "결제 단추 누름", hit: (e, p) => e.event === "funnel_buy" || (e.event === "grade_checkout" && !str(p.method)) },
    { key: "pay", label: "결제 화면 도착", hit: (e, p) => e.event === "funnel_pay" && p.s === "arrive" },
    // 12/23 — 이메일은 결제 뒤에 받는다. 결제 앞 이메일 칸은 없어졌으니 계단에서도 뺐다(옛 기록은 「결제수단 누름」까지로 센다).
    { key: "method", label: "결제수단 누름", hit: (e, p) => e.event === "pay_view" && p.via === "pay-page" },
    { key: "order", label: "주문 만들어짐(결제창 열림)", hit: (e, p) => e.event === "funnel_pay" && p.s === "order" },
    { key: "purchase", label: "구매", hit: isEv("purchase") },
  ],
  "guisin-saju": [
    { key: "land", label: "랜딩 도착", hit: isEv("funnel_land") },
    { key: "start", label: "시작 단추 누름", hit: isEv("funnel_start") },
    // 귀신 입력은 한 장에 칸이 다 있어 아무 순서로나 채운다 — 번호가 아니라 칸 이름으로 본다
    { key: "form", label: "입력 칸 열림", hit: (e, p) => e.event === "funnel_step" && p.name === "form" },
    { key: "gender", label: "성별 고름", hit: (e, p) => e.event === "funnel_step" && p.name === "gender" },
    { key: "rel", label: "연애 상태 고름", hit: (e, p) => e.event === "funnel_step" && p.name === "rel" },
    { key: "birth", label: "생일 적음", hit: (e, p) => e.event === "funnel_step" && p.name === "birth" },
    { key: "time", label: "시간 적음", hit: (e, p) => e.event === "funnel_step" && p.name === "time" },
    { key: "submit", label: "마지막 단추 누름(입력 끝)", hit: isEv("funnel_submit") },
    { key: "result", label: "무료 결과 뜸", hit: resultHit },
    ...pointSteps(GUISIN_POINTS),
    { key: "buy", label: "결제 단추 누름", hit: (e, p) => e.event === "guisin_ghost_pay" || (e.event === "pay_view" && p.via === "sheet") },
    { key: "order", label: "주문 만들어짐", hit: isEv("begin_checkout") },
    { key: "method", label: "결제수단 누름", hit: isEv("checkout_method_select") },
    { key: "request", label: "결제창 열림", hit: isEv("checkout_pay_request") },
    { key: "purchase", label: "구매", hit: isEv("purchase") },
  ],
};

/** 짧은 길만 볼 때 — 무료 결과 지점을 그 화면 것으로 바꾼 계단 */
const SHORT_STEPS: StepDef[] = FUNNEL_STEPS["saju-grade"].flatMap(s =>
  s.key === `pt:${GRADE_WEBTOON_POINTS[0].code}` ? pointSteps(GRADE_SHORT_POINTS) : s.key.startsWith("pt:") ? [] : [s]);
const stepsFor = (product: FunnelSlug, way: FunnelWay | null) => (product === "saju-grade" && way === "two" ? SHORT_STEPS : FUNNEL_STEPS[product]);
const freePoints = (product: FunnelSlug, way: FunnelWay | null) => (product === "saju-grade" && way === "two" ? GRADE_SHORT_POINTS : FUNNEL_POINTS[product]);

/** 두 길을 같이 볼 때 — 짧은 길 손님이 무료 결과를 얼마나 내려갔는지를 같은 비율의 웹툰판 지점으로 옮긴다(끝까지 = 끝까지).
 *  안 옮기면 다 읽은 손님도 「첫 지점에서 나감」으로 잡혀 제일 새는 곳이 틀린다. */
const shortAsWebtoon = (pts: string): string[] => pts.split(",").flatMap(code => {
  const i = GRADE_SHORT_POINTS.findIndex(x => x.code === code);
  return i < 0 ? [] : [`pt:${GRADE_WEBTOON_POINTS[Math.round(((i + 1) / GRADE_SHORT_POINTS.length) * GRADE_WEBTOON_POINTS.length) - 1].code}`];
});

/** 광고별 표의 칸(상품마다 「등급 카드」 자리가 다르다) */
export const FUNNEL_AD_COLUMNS: Record<FunnelSlug, { key: string; label: string }[]> = {
  "saju-grade": [
    { key: "land", label: "도착" }, { key: "lead", label: "입력 끝" }, { key: "result", label: "무료 결과" },
    { key: "pt:score", label: "등급 카드까지 봄" }, { key: "pay", label: "결제 화면" }, { key: "purchase", label: "구매" },
  ],
  "guisin-saju": [
    { key: "land", label: "도착" }, { key: "submit", label: "입력 끝" }, { key: "result", label: "무료 결과" },
    { key: "pt:offer", label: "값 안내까지 봄" }, { key: "buy", label: "결제 화면" }, { key: "purchase", label: "구매" },
  ],
};

export const PRODUCT_LABEL: Record<FunnelSlug, string> = { "saju-grade": "사주 등급", "guisin-saju": "귀신사주" };
export const PERIOD_LABEL: Record<FunnelPeriodKey, string> = { today: "오늘", yesterday: "어제", "3d": "3일", "7d": "7일" };

const DAY = 86_400_000;
const KST = 9 * 3_600_000;
/** 한국시간 기간 [from, to) — 오늘 = 한국 자정부터 지금까지 */
export function funnelPeriod(key: FunnelPeriodKey, now = Date.now()): { from: string; to: string } {
  const todayStart = Math.floor((now + KST) / DAY) * DAY - KST;
  const range: Record<FunnelPeriodKey, [number, number]> = {
    today: [todayStart, now],
    yesterday: [todayStart - DAY, todayStart],
    "3d": [todayStart - 2 * DAY, now],
    "7d": [todayStart - 6 * DAY, now],
  };
  const [a, b] = range[key];
  return { from: new Date(a).toISOString(), to: new Date(b).toISOString() };
}
/** 도착 뒤 결제까지 이어진 사건을 놓치지 않게 기간 끝 뒤로 더 읽는 시간 */
export const FUNNEL_TAIL_MS = 12 * 3_600_000;

export function kstLabel(iso: string): string {
  const d = new Date(new Date(iso).getTime() + KST);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

// ── 결제 단계 자세히(W59) — 계단과 달리 「실제로 그 기록이 있는 사람」만 센다 ──
const PAY_KEYS = ["buy", "pay", "method", "order", "request", "purchase"];
const BLOCKED_LABEL: Record<string, string> = {
  "email:empty": "이메일을 안 적고 누름", "email:invalid": "이메일을 덜 적고 누름", email: "이메일이 없거나 덜 적힘", birth: "생일·성별을 안 적고 누름",
};
const FAIL_LABEL: Record<string, string> = {
  network: "인터넷 끊김", not_ready: "결제 준비가 안 됨", no_free_result: "무료 결과 정보 없음", "400": "입력 정보가 안 맞음",
  "403": "쿠폰·주소 확인 실패", COUPON_INVALID: "쿠폰 확인 실패", PRODUCT_MISSING: "상품 정보 없음", PRICE_CHANGED: "값이 바뀜",
};
const RETURN_LABEL: Record<string, string> = {
  USER_CANCEL: "손님이 창을 닫음", PAY_PROCESS_CANCELED: "손님이 창을 닫음", PAY_PROCESS_ABORTED: "결제 중 멈춤", REJECT_CARD_COMPANY: "카드사 거절",
};
export type FunnelPayStop = { kind: "blocked" | "order_fail" | "return"; code: string; label: string; people: number };
const payStop = (p: Record<string, unknown>): Omit<FunnelPayStop, "people"> | null => {
  const code = str(p.code) || (typeof p.code === "number" ? String(p.code) : "");
  if (p.s === "blocked") {
    const field = str(p.field), key = code ? `${field}:${code}` : field;
    return { kind: "blocked", code: key, label: `못 넘어감 · ${BLOCKED_LABEL[key] ?? BLOCKED_LABEL[field] ?? key}` };
  }
  if (p.s === "order_fail") return { kind: "order_fail", code, label: `주문 실패 · ${FAIL_LABEL[code] ?? `코드 ${code || "없음"}`}` };
  if (p.s === "return") return { kind: "return", code, label: `결제창에서 돌아옴 · ${RETURN_LABEL[code] ?? `코드 ${code || "없음"}`}` };
  return null;
};

// ── W61 A — 이미 DB 에 있는 기록을 더 보이기(무료 결과 본 시간 · 기기·앱 · 다시 온 손님 · 결제창 연 뒤 · 도착 시간대 · 바로 나감) ──
export type FunnelCountRow = { key: string; label: string; people: number };
export type FunnelTableRow = { key: string; label: string; arrive: number; pay: number; purchase: number };
export type FunnelMethodRow = { key: string; label: string; people: number; bought: number };
export type FunnelLook = {
  /** 무료 결과를 보다 떠난 기록(funnel_leave) — 손님당 마지막 한 건 */
  free: { people: number; medianSec: number | null; few: boolean; buckets: FunnelCountRow[];
    /** 결제 단추를 안 누르고 나간 손님 수와 그들이 마지막에 화면 가운데 두고 있던 곳(많은 순) */
    leftPeople: number; lastSeen: FunnelCountRow[] };
  devices: FunnelTableRow[];
  apps: FunnelTableRow[];
  /** 같은 사람(visitor_id) — 이 기간·이 상품 도착 기준 */
  returns: { visitors: number; rows: FunnelCountRow[] };
  /** 결제창을 연 뒤(주문 만들어짐·결제창 요청) · 마지막으로 고른 결제수단별 */
  afterOpen: { rows: FunnelCountRow[]; methods: FunnelMethodRow[] };
  /** 한국시간 3시간 단위 */
  hours: FunnelTableRow[];
  // ── W61 B·C ──
  /** 주소는 열렸는데(funnel_hit) 랜딩이 뜨기 전에 나간 방문 — 도착(total)에 안 들어 있다 */
  hitOnly: number;
  /** funnel_hit 기록이 이 기간에 한 건이라도 있나(없으면 「화면 뜨기 전」 줄을 안 보인다) */
  hitSeen: boolean;
  landing: FunnelLookStage & { loadMedianSec: number | null };
  input: FunnelInputLook;
  /** 무료 결과 지점마다 화면에 보인 초 · 누름(funnel_dwell, 손님당 마지막 한 건) */
  freeDwell: { people: number; dwell: FunnelDwellRow[]; taps: FunnelCountRow[]; locks: FunnelCountRow[] };
  /** 결제칸 보기(funnel_paylook) — left 아래 숫자는 결제수단을 안 누르고 나간 손님만 */
  pay: FunnelLookStage;
  after: { came: number; wait: { people: number; medianSec: number | null; rows: FunnelCountRow[] }; read: FunnelLookStage; upsell: { view: number; click: number }; family: { view: number; click: number }; ghost: { view: number; click: number }; upsellAt: FunnelCountRow[];
    /** 명과학 길 — placement 별 본 사람(화면에 절반 넘게 들어옴)·누른 사람(세션 수) */
    mg: FunnelMgRow[] };
  /** W63 — 결제수단 위 「재물운 같이 보기」 체크 줄: 봄 · 체크 · 체크 풀기 · 묶음 구매(사람 수 · 구매는 구매 장부 기준) */
  addon: { view: number; on: number; off: number; paid: number };
  errors: { total: number; rows: (FunnelCountRow & { count: number })[] };
  drops: { ip: number; sess: number; bad: number; rows: number };
};
export type FunnelDwellRow = { key: string; label: string; people: number; medianSec: number | null;
  /** 이 지점에 닿았는데 화면에 3초도 안 보인 사람(훑고 지나감) */
  skim: number };
export type FunnelLookStage = {
  /** 이 화면 보기 기록이 있는 사람 */
  came: number;
  /** 그중 다음으로 안 가고 나간 사람 — 아래 숫자는 전부 이 사람들 것 */
  left: number;
  medianSec: number | null; few: boolean;
  buckets: FunnelCountRow[];
  /** 지점마다 닿은 사람(어디까지 봤나) */
  reach: FunnelCountRow[];
  /** 떠날 때 화면 가운데 있던 지점 */
  lastSeen: FunnelCountRow[];
  how: FunnelCountRow[];
  dwell: FunnelDwellRow[];
  taps: FunnelCountRow[]; locks: FunnelCountRow[];
};
export type FunnelInputLook = {
  came: number; left: number;
  /** 나간 사람이 입력 창에 쓴 초(탭이 보이는 동안) */
  leftMedianSec: number | null;
  /** 입력을 끝낸 사람이 쓴 초 */
  doneMedianSec: number | null;
  few: boolean;
  /** 나간 사람이 마지막에 있던 단계 */
  lastStep: FunnelCountRow[];
  /** 나간 사람의 빈 칸(칸 이름만) */
  miss: FunnelCountRow[];
  how: FunnelCountRow[];
  /** 막힘(없는 날짜 등) — 사람 수 */
  blocks: FunnelCountRow[];
  /** 마지막 단추 뒤 기다림 — 손님당 마지막 기록 */
  wait: { people: number; medianSec: number | null; left: number; fail: number };
};
export type FunnelStageRow = { key: string; label: string; came: number; left: number; medianSec: number | null; lastSeen: string | null; few: boolean };
/** 결제 화면(칸) 계단 열쇠 — 등급은 결제 화면 도착, 귀신은 결제 시트 열림 */
const PAY_SCREEN_KEY: Record<FunnelSlug, string> = { "saju-grade": "pay", "guisin-saju": "buy" };
const METHOD_LABEL: Record<string, string> = { kakaopay: "카카오페이", naverpay: "네이버페이", tosspay: "토스페이", card: "카드", widget: "수단 표시 없음(토스 위젯·무통장)" };
/** 결제수단 이름이 실리는 사건 — 마지막 것을 그 손님의 수단으로 본다 */
const METHOD_EVENTS = new Set(["funnel_pay", "pay_view", "grade_checkout", "checkout_method_select", "checkout_pay_request"]);
const FREE_BUCKETS = [
  { key: "lt30", label: "30초 미만", max: 30 }, { key: "lt120", label: "30초~2분", max: 120 },
  { key: "lt300", label: "2~5분", max: 300 }, { key: "ge300", label: "5분 이상", max: Infinity },
] as const;

/** ua → 기기. iPadOS 사파리는 Macintosh 로 오므로 PC 로 잡힌다. */
export function deviceOf(ua: string): { key: string; label: string } {
  if (/iPhone|iPad|iPod/i.test(ua)) return { key: "ios", label: "아이폰" };
  if (/Android/i.test(ua)) return { key: "android", label: "안드로이드" };
  if (/Windows|Macintosh|Mac OS X|Linux|CrOS/i.test(ua)) return { key: "pc", label: "PC" };
  return { key: "other", label: ua ? "그 밖" : "기록 없음" };
}
/** ua → 앱. 페이스북 앱은 FBAN/FBAV/FB_IAB 표지, 인스타 앱은 Instagram. */
export function appOf(ua: string): { key: string; label: string } {
  if (/Instagram/i.test(ua)) return { key: "instagram", label: "인스타 앱" };
  if (/FBAN|FBAV|FB_IAB|FBIOS|FB4A/.test(ua)) return { key: "facebook", label: "페이스북 앱" };
  return { key: "other", label: ua ? "그 밖(브라우저·카톡 등)" : "기록 없음" };
}
const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const a = [...xs].sort((x, y) => x - y), m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2);
};
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const KST_DAY = (iso: string) => new Date(Date.parse(iso) + 9 * 3_600_000).toISOString().slice(0, 10);
const KST_HOUR = (iso: string) => new Date(Date.parse(iso) + 9 * 3_600_000).getUTCHours();

export type FunnelStepRow = { key: string; label: string; people: number; keptPct: number | null; few: boolean; left: number | null; biggest: boolean };
export type FunnelAdRow = { tag: string; arrive: number; few: boolean; cols: number[]; worst: { label: string; left: number } | null;
  /** W61 — 도착 뒤 아무 사건도 없이 나간 방문(심사 방문일 수 있음) — arrive 안에 들어 있다 */
  quick: number };
export type FunnelReport = {
  product: FunnelSlug; productLabel: string;
  period: { key: FunnelPeriodKey; label: string; from: string; to: string };
  ad: string | null; who: FunnelWho; way: FunnelWay | null;
  /** 두 길 견주기 — 같은 기간·같은 광고 거르기, 시험에 든 손님만 */
  ways: { key: FunnelWay; label: string; arrive: number; lead: number; result: number; pay: number; method: number; purchase: number; addon: number; revenue: number }[];
  /** 1/1 결제 화면 두 판 견주기 — pv 가 남은 사람만(옛 기록·시험 밖은 안 들어간다). 사람 = 방문자(다시 와도 한 번), 두 판이 다 남은 사람은 처음 본 판으로 세고 그 수를 mixed 에.
   *  계단·광고·두 길 거르기(기간·시험 방문·광고 손님·광고 꼬리표·길)를 그대로 따른다. 사람 수와 합계만(방문자 번호는 안 싣는다). */
  payViews: { rows: FunnelPayViewRow[]; mixed: number };
  /** 12/30 명과학(mg-pack-*) 매출 — 두 길·등급 매출에는 안 들어간다. 이 기간에 결제된 것 전부(광고·길 거르기 없이: 결과지를 며칠 뒤 다시 열어 사는 손님은 랜딩 도착이 없다). 등급 화면에서만 센다. */
  mg: { orders: number; revenue: number };
  /** 12/30 산 뒤 카드 — 자리 × 카드마다 봄·누름·삼(등급 화면), 귀신 화면은 등급 결과지에서 판 것(out)만. 두 길·계단·광고 매출과 따로. */
  xsell: FunnelXsell;
  /** before = 이 기간 전체가 새 기록 시작 전 · partial = 기간 중간부터 셈 · ok */
  status: "before" | "partial" | "ok";
  startedAt: string | null; fbStartedAt: string | null;
  headline: string; subline: string | null;
  total: number;
  steps: FunnelStepRow[];
  /** 결제 단계 실제 기록(사람 수) — did 지나간 칸, stops 막힘·주문 실패·결제창에서 돌아옴(많은 순) */
  pay: { did: { key: string; label: string; people: number }[]; stops: FunnelPayStop[] };
  adColumns: string[];
  ads: FunnelAdRow[];
  adOptions: string[];
  groups: { adClick: number; review: number; unknown: number; qa: number };
  /** W61 — 「바로 나감(심사 방문일 수 있음)」: 도착 뒤 이 상품 사건이 하나도 없는 방문. total 안에 들어 있다(도착 숫자는 그대로). */
  quick: number;
  look: FunnelLook;
  /** W61 D — 맨 위 요약: 단계 · 온 사람 · 나간 사람 · 나간 사람이 본 시간(중앙값) · 마지막에 본 곳 */
  stages: FunnelStageRow[];
  note: string[];
};

type Session = { id: string; land: string | null; famLand: boolean; fb: 0 | 1 | null; way: FunnelWay | null; paid: number; utm: string; visitor: string; reached: Set<string>; stops: Map<string, Omit<FunnelPayStop, "people">>; qa: boolean; otherLand: boolean;
  /** W61 A */
  ua: string; acts: number; freeLeave: Record<string, unknown> | null; method: string; opened: boolean; returned: boolean;
  /** W61 B·C — 손님당 마지막 기록(시간 순으로 도니 덮어쓰면 마지막이 남는다) */
  hit: { at: string; fb: 0 | 1 | null; utm: string } | null; landP: P | null; landLeave: P | null; inputLeave: P | null;
  inputT: number; lastStep: string; blocks: Set<string>; wait: P | null; dwell: P | null; payLook: P | null; afterWait: P | null; read: P | null;
  upView: boolean; upClick: boolean; famView: boolean; famClick: boolean; ghostView: boolean; ghostClick: boolean; upAt: Set<string>; mgView: Set<string>; mgClick: Set<string>; mgPaying: boolean;
  /** W63 체크 줄 */
  addonView: boolean; addonOn: boolean; addonOff: boolean; addonPaid: boolean;
  /** 1/1 결제 화면 두 판 — 이 세션에서 처음 남은 판 · 그 때 · 남은 판 모두 */
  pv: FunnelPayView | null; pvAt: string; pvs: Set<FunnelPayView> };
type P = Record<string, unknown>;
const newSession = (visitor: string, id: string): Session => ({ id, land: null, famLand: false, fb: null, way: null, paid: 0, utm: "", visitor, reached: new Set(), stops: new Map(), qa: false, otherLand: false,
  ua: "", acts: 0, freeLeave: null, method: "", opened: false, returned: false,
  hit: null, landP: null, landLeave: null, inputLeave: null, inputT: 0, lastStep: "", blocks: new Set(), wait: null, dwell: null,
  payLook: null, afterWait: null, read: null, upView: false, upClick: false, famView: false, famClick: false, ghostView: false, ghostClick: false, upAt: new Set(), mgView: new Set(), mgClick: new Set(), mgPaying: false,
  addonView: false, addonOn: false, addonOff: false, addonPaid: false, pv: null, pvAt: "", pvs: new Set() });
/** 손님 흐름이 아닌 사건 — 「바로 나감」 판단에서 뺀다(첫 화면을 보다 나간 기록은 나감 자체다) */
const PASSIVE = new Set(["funnel_land", "funnel_land_leave", "funnel_hit"]);

export function buildFunnelReport(input: {
  product: FunnelSlug; periodKey: FunnelPeriodKey; ad?: string | null; who?: FunnelWho; way?: FunnelWay | null;
  events: FunnelEventRow[]; purchases?: FunnelPurchaseRow[];
  /** 전체 기록에서 처음 funnel_land 가 들어온 때 · 처음 fb 칸이 붙은 때(없으면 null) */
  startedAt: string | null; fbStartedAt: string | null;
  now?: number;
}): FunnelReport {
  const { product, periodKey } = input;
  const who: FunnelWho = input.who ?? "ad";
  const ad = input.ad || null;
  const period = { key: periodKey, label: PERIOD_LABEL[periodKey], ...funnelPeriod(periodKey, input.now) };
  const way = product === "saju-grade" ? input.way ?? null : null;
  const steps = stepsFor(product, way);
  const stepIndex = new Map(steps.map((s, i) => [s.key, i]));

  // ── 세션 모으기 ──
  const sessions = new Map<string, Session>();
  const qaVisitors = new Set<string>();
  const errorRows: Ev[] = [];
  const dropRows: P[] = [];
  const events = [...input.events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const fromMs0 = Date.parse(period.from), toMs0 = Date.parse(period.to);
  const inPeriod = (iso: string) => { const t = Date.parse(iso); return t >= fromMs0 && t < toMs0; };
  for (const e of events) {
    const p = (e.props ?? {}) as Record<string, unknown>;
    // W61 C1 — 서버가 버린 건수(세션 없음) · 화면 오류(상품 없음)는 손님 흐름과 따로 센다
    if (e.event === "track_dropped") { if (inPeriod(e.created_at)) dropRows.push(p); continue; }
    if (e.event === "client_error") { if (p.qa === true && e.visitor_id) qaVisitors.add(e.visitor_id); if (inPeriod(e.created_at)) errorRows.push(e); continue; }
    const sid = e.session_id;
    if (!sid) continue;
    let s = sessions.get(sid);
    if (!s) {
      s = newSession(e.visitor_id ?? "", sid);
      sessions.set(sid, s);
    }
    if (!s.visitor && e.visitor_id) s.visitor = e.visitor_id;
    if (p.qa === true) { s.qa = true; if (e.visitor_id) qaVisitors.add(e.visitor_id); }
    if (e.path && e.path.startsWith("/dev/")) s.qa = true;
    const slug = str(p.slug);
    if (e.event === "funnel_hit") {
      if (slug === product && !s.hit) s.hit = { at: e.created_at, fb: p.fb === 1 || p.fb === "1" ? 1 : p.fb === 0 || p.fb === "0" ? 0 : null, utm: str(p.utm) };
      continue;
    }
    // 12/26 결과지 끝 가족 카드 — 산 손님의 화면이라 계단에는 안 넣고 따로 센다
    if (e.event === "family_upsell_view" || e.event === "family_upsell_click") {
      if (slug === product) { if (e.event === "family_upsell_view") s.famView = true; else s.famClick = true; }
      continue;
    }
    // 12/26 이어 팔기 — 등급 손님에게 권한 귀신사주(slug = 등급 결과지의 상품)
    if (e.event === "guisin_xsell_view" || e.event === "guisin_xsell_click") {
      if (slug === product) { if (e.event === "guisin_xsell_view") s.ghostView = true; else s.ghostClick = true; }
      continue;
    }
    // 재물운 업셀은 재물운 상품 이름으로 남는다 — 등급을 산 손님의 결제 뒤 화면이라 등급 쪽에서 센다
    if (product === "saju-grade" && slug === GRADE_WEALTH_SKU && (e.event === "wealth_upsell_view" || e.event === "wealth_upsell_click")) {
      if (e.event === "wealth_upsell_view") s.upView = true; else s.upClick = true;
      if (str(p.placement)) s.upAt.add(`${str(p.placement)}|${e.event === "wealth_upsell_view" ? "view" : "click"}`);
      continue;
    }
    // 명과학 길도 명과학 이름으로 남는다 — 등급·재물운을 산 손님의 결과지 끝이라 등급 쪽에서 placement 별로 센다(재물운 셈과 따로)
    if (product === "saju-grade" && slug === MG_FUNNEL_SLUG && (e.event === "mg_upsell_view" || e.event === "mg_upsell_click")) {
      (e.event === "mg_upsell_view" ? s.mgView : s.mgClick).add(str(p.placement) || "(none)");
      continue;
    }
    if (e.event === "funnel_land") {
      if (slug !== product) { s.otherLand = true; continue; }
      if (!s.land) {
        s.land = e.created_at;
        // 12/30 — 자식 카드를 눌러 들어온 가족 방문(fam=1)이 이 세션의 첫 도착이면 새 손님이 아니다(아래 거르기에서 뺀다)
        s.famLand = p.fam === 1 || p.fam === "1";
        s.fb = p.fb === 1 || p.fb === "1" ? 1 : p.fb === 0 || p.fb === "0" ? 0 : null;
        s.way = p.way === "two" || p.way === "old" ? p.way : null;
        s.utm = str(p.utm);
        s.ua = e.ua ?? "";
        s.landP = p;
      }
    }
    // 결제창에서 돌아온 기록(checkout_fail_view)엔 상품 이름이 없다 — 바로 앞에 연 결제창이 명과학이면 등급의 「돌아옴」으로 세지 않는다.
    if (e.event === "begin_checkout" || e.event === "funnel_pay") s.mgPaying = slug === MG_FUNNEL_SLUG || isMgPack(slug);
    if (e.event === "checkout_fail_view" && !slug && s.mgPaying) continue;
    if (slug && slug !== product) continue; // 다른 상품의 사건(같은 세션에서 두 상품을 본 손님)
    if (!s.utm && str(p.utm)) s.utm = str(p.utm);
    // ── W61 A ──
    if (!PASSIVE.has(e.event)) s.acts++;
    if (e.event === "funnel_leave") s.freeLeave = p; // 시간 순으로 돌므로 마지막 것이 남는다
    // ── W61 B ──
    const t = num(p.t);
    if (t !== null && ["funnel_step", "funnel_close", "funnel_input_leave", "funnel_wait", "funnel_block"].includes(e.event)) s.inputT = Math.max(s.inputT, t);
    if (e.event === "funnel_step" && str(p.name)) s.lastStep = str(p.name);
    if (e.event === "funnel_land_leave") s.landLeave = p;
    else if (e.event === "funnel_close" || e.event === "funnel_input_leave") s.inputLeave = p; // 닫음(✕·뒤로)·숨김 중 마지막
    else if (e.event === "funnel_block") s.blocks.add(`${str(p.field)}:${str(p.code)}`);
    else if (e.event === "funnel_wait") s.wait = p;
    else if (e.event === "funnel_dwell") s.dwell = p;
    else if (e.event === "funnel_paylook") s.payLook = p;
    else if (e.event === "funnel_after") { if (p.s === "read") s.read = p; else s.afterWait = p; }
    if (METHOD_EVENTS.has(e.event) && str(p.method)) s.method = str(p.method);
    else if (e.event === "pay_view" && p.via === "pay-page" && !s.method) s.method = "widget";
    if ((e.event === "funnel_pay" && p.s === "order") || e.event === "checkout_pay_request") s.opened = true;
    if ((e.event === "funnel_pay" && p.s === "return") || e.event === "checkout_fail_view") s.returned = true;
    for (const step of steps) if (step.hit(e, p)) s.reached.add(step.key);
    if (!way && s.way === "two" && e.event === "funnel_reach") for (const k of shortAsWebtoon(str(p.pts))) s.reached.add(k);
    if (e.event.startsWith("pay_leave_") || e.event === "paid_email_saved") s.reached.add(e.event);
    if (e.event === "funnel_pay" && p.s === "arrive" && e.created_at >= LEAVE_SINCE) s.reached.add("leave_can");
    const stop = e.event === "funnel_pay" ? payStop(p) : e.event === "checkout_fail_view" ? payStop({ s: "return", code: p.code }) : null;
    if (stop) s.stops.set(`${stop.kind}|${stop.code}`, stop);
    // 1/1 결제 화면 두 판(pv) — 계단·다른 숫자에는 안 쓰고 payViews 표에만
    if (product === "saju-grade" && (e.event === "funnel_pay" || e.event === "funnel_paylook") && (p.pv === "lec" || p.pv === "now")) {
      if (!s.pv) { s.pv = p.pv; s.pvAt = e.created_at; }
      s.pvs.add(p.pv);
    }
    if (e.event === "funnel_pay") {
      if (p.s === "addon_view") s.addonView = true;
      else if (p.s === "addon_on") s.addonOn = true;
      else if (p.s === "addon_off") s.addonOff = true;
    }
  }
  // 명과학 매출은 등급과 섞지 않고 따로 — 시험 표시·운영 아닌 주문은 같은 잣대로 뺀다.
  const mg = { orders: 0, revenue: 0 };
  if (product === "saju-grade") for (const row of input.purchases ?? []) {
    const ctx = (row.context ?? {}) as Record<string, unknown>;
    if (!row.product_slug || !isMgPack(row.product_slug) || !row.paid_at || !inPeriod(row.paid_at) || ctx.qa === true || ctx.environment !== "production") continue;
    mg.orders++; mg.revenue += row.amount ?? 0;
  }
  // 구매 장부(purchase_tracking): 결제 때 남긴 세션 번호로 잇는다. 시험 표시(qa)·운영 아닌 주문은 뺀다.
  // 12/30 — 산 뒤 카드로 판 주문(가족 풀이·결과지에서 권한 귀신사주 등, context.xsell)은 잇지 않는다: 두 길·광고 매출과 따로 xsell 표에서 센다.
  for (const row of input.purchases ?? []) {
    const ctx = (row.context ?? {}) as Record<string, unknown>;
    if (row.product_slug !== product || !row.paid_at || ctx.qa === true || ctx.environment !== "production") continue;
    if (row.family || (typeof ctx.xsell === "string" && ctx.xsell)) continue;
    const s = sessions.get(str(ctx.session));
    if (s) { s.reached.add("purchase"); s.paid += row.amount ?? 0; if (row.addon) s.addonPaid = true; }
  }

  // ── 거르기 ──
  const fromMs = Date.parse(period.from), toMs = Date.parse(period.to);
  const groups = { adClick: 0, review: 0, unknown: 0, qa: 0 };
  const pool: Session[] = [];
  let famVisits = 0;
  for (const s of sessions.values()) {
    if (!s.land) continue;
    const t = Date.parse(s.land);
    if (t < fromMs || t >= toMs) continue;
    if (s.qa || (s.visitor && qaVisitors.has(s.visitor))) { groups.qa++; continue; }
    if (s.famLand) { famVisits++; continue; }
    if (s.fb === 1) groups.adClick++; else if (s.fb === 0) groups.review++; else groups.unknown++;
    if (who === "ad" && s.fb !== 1) continue;
    pool.push(s);
  }

  const deepest = (s: Session) => {
    let d = 0;
    for (const k of s.reached) d = Math.max(d, stepIndex.get(k) ?? 0);
    return d;
  };
  const staircase = (list: Session[]) => {
    const deep = list.map(deepest);
    const people = steps.map((_, i) => deep.filter(d => d >= i).length);
    return people;
  };
  const worstOf = (people: number[]) => {
    let best = -1, left = 0;
    for (let i = 0; i < people.length - 1; i++) {
      const l = people[i] - people[i + 1];
      if (l > left) { left = l; best = i; }
    }
    return best < 0 ? null : { i: best, left };
  };

  const byAd = ad ? pool.filter(s => (s.utm || "(꼬리표 없음)") === ad) : pool;
  const scoped = way ? byAd.filter(s => s.way === way) : byAd;
  const ways = product !== "saju-grade" ? [] : (["old", "two"] as const).map(key => {
    const list = byAd.filter(s => s.way === key);
    const upTo = (k: string) => list.filter(s => deepest(s) >= (stepIndex.get(k) ?? Infinity)).length;
    return { key, label: key === "two" ? "짧은 길" : "지금 길", arrive: list.length, lead: upTo("lead"), result: upTo("result"), pay: upTo("pay"),
      method: upTo("method"), purchase: list.filter(s => s.reached.has("purchase")).length, addon: list.filter(s => s.addonPaid).length,
      revenue: list.reduce((n, s) => n + s.paid, 0) };
  }).filter(w => w.arrive > 0);
  const payViews = buildPayViews(scoped, deepest, stepIndex);
  const people = staircase(scoped);
  const total = people[0] ?? 0;
  const worst = worstOf(people);
  const stepRows: FunnelStepRow[] = steps.map((s, i) => ({
    key: s.key, label: s.label, people: people[i],
    keptPct: i === 0 ? null : people[i - 1] > 0 ? Math.round((people[i] / people[i - 1]) * 100) : null,
    few: i === 0 ? people[0] < FEW : people[i - 1] < FEW,
    left: i < steps.length - 1 ? people[i] - people[i + 1] : null,
    biggest: worst?.i === i,
  }));

  // ── 결제 단계 자세히 ──
  const stopRows = new Map<string, FunnelPayStop>();
  for (const s of scoped) for (const [k, stop] of s.stops) {
    const row = stopRows.get(k);
    if (row) row.people++; else stopRows.set(k, { ...stop, people: 1 });
  }
  for (const s of scoped) if (s.reached.has("leave_can") && !s.reached.has("pay_leave_ask") && !s.reached.has("purchase")) s.reached.add("leave_unseen");
  const count = (key: string) => scoped.filter(x => x.reached.has(key)).length;
  // 귀신 쪽지는 ✕ 로 닫아도 뜨므로 「못 봄」 줄이 없다
  const leave = product === "saju-grade" ? (count("leave_can") + count("pay_leave_ask") > 0 ? LEAVE_ROWS : [])
    : count("pay_leave_ask") > 0 ? LEAVE_ROWS.slice(0, 3) : [];
  const mailed = count("paid_email_saved") > 0 ? [{ key: "paid_email_saved", label: "결제 뒤 이메일 남김" }] : [];
  const pay = {
    did: [...steps.filter(s => PAY_KEYS.includes(s.key)), ...leave, ...mailed].map(s => ({ key: s.key, label: s.label, people: count(s.key) })),
    stops: [...stopRows.values()].sort((a, b) => b.people - a.people || a.label.localeCompare(b.label)),
  };

  // ── 광고별 ──
  const byTag = new Map<string, Session[]>();
  for (const s of pool) {
    const tag = s.utm || "(꼬리표 없음)";
    byTag.set(tag, [...(byTag.get(tag) ?? []), s]);
  }
  const cols = FUNNEL_AD_COLUMNS[product];
  const ads: FunnelAdRow[] = [...byTag.entries()].map(([tag, list]) => {
    const pp = staircase(list);
    const w = worstOf(pp);
    return {
      tag, arrive: pp[0], few: pp[0] < FEW,
      cols: cols.map(c => pp[stepIndex.get(c.key) ?? 0]),
      worst: w ? { label: steps[w.i + 1].label, left: w.left } : null,
      quick: list.filter(isQuick).length,
    };
  }).sort((a, b) => b.arrive - a.arrive || a.tag.localeCompare(b.tag));

  // ── W61 A — 더 보이기 ──
  const look = buildLook({ product, scoped, sessions, qaVisitors, fromMs, toMs, deepest, stepIndex, who, ad, errorRows, dropRows, way });
  const stages = buildStages(product, scoped, look, deepest, stepIndex);

  // ── 기록 시작 전·표시 전 ──
  const startedMs = input.startedAt ? Date.parse(input.startedAt) : null;
  const status: FunnelReport["status"] = startedMs === null || toMs <= startedMs ? "before" : fromMs < startedMs ? "partial" : "ok";
  const note: string[] = [];
  if (status === "partial" && input.startedAt) note.push(`${kstLabel(input.startedAt)}(한국시간)부터 센 숫자예요. 그 전은 새 기록 시작 전.`);
  const fbMs = input.fbStartedAt ? Date.parse(input.fbStartedAt) : null;
  if (who === "ad" && status !== "before" && (fbMs === null || fbMs > fromMs)) {
    note.push(fbMs === null
      ? "광고 클릭 표시(fbclid)가 아직 안 들어왔어요. 그 전 손님은 「구분 못 함」 — 「전체」로 보세요."
      : `광고 클릭 표시는 ${kstLabel(input.fbStartedAt!)}부터예요. 그 전 손님은 「구분 못 함」으로 빠져 있어요.`);
  }

  let headline: string;
  let subline: string | null = null;
  if (status === "before") {
    headline = "새 기록 시작 전이에요";
    subline = input.startedAt ? `이탈 기록은 ${kstLabel(input.startedAt)}(한국시간)부터 있어요.` : "아직 이탈 기록이 한 건도 없어요.";
  } else if (total === 0) {
    headline = `이 기간엔 ${who === "ad" ? "광고를 눌러 온 손님이" : "손님이"} 아직 없어요`;
  } else if (!worst) {
    headline = `${total}명 모두 끝까지 갔어요`;
  } else {
    headline = `${total}명 중 ${worst.left}명이 〈${steps[worst.i + 1].label}〉 전에 나갔어요`;
    if (total < FEW) subline = `아직 적음 — ${FEW}명은 넘어야 어디서 나가는지 믿을 만해요.`;
  }

  const xsell = buildXsell({
    product, events, purchases: input.purchases ?? [], inPeriod, famVisits,
    isQa: e => { const s = e.session_id ? sessions.get(e.session_id) : undefined; return !!s?.qa || (!!e.visitor_id && qaVisitors.has(e.visitor_id)) || !!e.path?.startsWith("/dev/"); },
  });

  return {
    product, productLabel: PRODUCT_LABEL[product], period, ad, who, way, ways, payViews, mg, xsell, status,
    startedAt: input.startedAt, fbStartedAt: input.fbStartedAt,
    headline, subline, total,
    steps: stepRows,
    pay,
    adColumns: cols.map(c => c.label),
    ads,
    adOptions: [...byTag.keys()].sort(),
    groups, quick: scoped.filter(isQuick).length, look, stages, note,
  };
}

/** 1/1 결제 화면 두 판 — pv 가 남은 세션을 방문자(없으면 세션)로 묶어 한 사람으로 센다. 처음 본 판 = pv 가 처음 남은 때가 가장 이른 세션의 판.
 *  결제수단 누름·주문은 계단과 같은 「가장 깊이 간 곳」, 구매는 두 길 표와 같은 잣대(구매 장부를 세션 번호로 이은 것 + 브라우저 구매 기록, 겹치면 한 번), 매출은 구매 장부 금액. pv 가 없는 세션(옛 기록)은 안 넣는다. */
function buildPayViews(scoped: Session[], deepest: (s: Session) => number, stepIndex: Map<string, number>): FunnelReport["payViews"] {
  const byPerson = new Map<string, Session[]>();
  for (const s of scoped) {
    if (!s.pv) continue;
    const k = s.visitor ? `v:${s.visitor}` : `s:${s.id}`;
    byPerson.set(k, [...(byPerson.get(k) ?? []), s]);
  }
  if (!byPerson.size) return { rows: [], mixed: 0 };
  const at = (k: string) => stepIndex.get(k) ?? Infinity;
  const rows: FunnelPayViewRow[] = PAY_VIEW_ROWS.map(([key, label]) => ({ key, label, arrive: 0, method: 0, order: 0, purchase: 0, revenue: 0, perVisitor: null, mixed: 0 }));
  let mixed = 0;
  for (const list of byPerson.values()) {
    const first = list.reduce((a, b) => (b.pvAt < a.pvAt ? b : a));
    const row = rows.find(r => r.key === first.pv)!;
    row.arrive++;
    if (new Set(list.flatMap(s => [...s.pvs])).size > 1) { row.mixed++; mixed++; }
    if (list.some(s => deepest(s) >= at("method"))) row.method++;
    if (list.some(s => deepest(s) >= at("order"))) row.order++;
    if (list.some(s => s.reached.has("purchase"))) row.purchase++;
    row.revenue += list.reduce((n, s) => n + s.paid, 0);
  }
  for (const r of rows) r.perVisitor = r.arrive > 0 ? Math.round(r.revenue / r.arrive) : null;
  return { rows, mixed };
}

/** 명과학 길 placement 별 — 지금 쓰는 두 곳은 0명이어도 줄을 보이고, 그 밖의 placement 는 기록이 있을 때만 */
function mgRows(scoped: Session[]): FunnelMgRow[] {
  const seen = new Set<string>();
  for (const s of scoped) { for (const k of s.mgView) seen.add(k); for (const k of s.mgClick) seen.add(k); }
  const keys = [...MG_PLACES.filter(x => x.always || seen.has(x.key)).map(x => x.key), ...[...seen].filter(k => !MG_PLACES.some(x => x.key === k)).sort()];
  return keys.map(key => ({
    key, label: MG_PLACES.find(x => x.key === key)?.label ?? (key === "(none)" ? "곳 표시 없음" : key),
    view: scoped.filter(s => s.mgView.has(key)).length,
    click: scoped.filter(s => s.mgClick.has(key)).length,
  }));
}

/** 「바로 나감(심사 방문일 수 있음)」 — 랜딩 도착 뒤 이 상품 사건이 하나도 없다.
 *  W61 — 첫 화면 보기 기록이 있으면 3초 넘게 본 방문은 뺀다(읽다 나간 진짜 손님). */
const QUICK_SEC = 3;
const isQuick = (s: Session) => s.acts === 0 && !((num(s.landLeave?.sec) ?? 0) > QUICK_SEC);

function buildLook({ product, scoped, sessions, qaVisitors, fromMs, toMs, deepest, stepIndex, who, ad, errorRows, dropRows, way }: {
  product: FunnelSlug; scoped: Session[]; sessions: Map<string, Session>; qaVisitors: Set<string>; fromMs: number; toMs: number;
  deepest: (s: Session) => number; stepIndex: Map<string, number>; who: FunnelWho; ad: string | null; errorRows: Ev[]; dropRows: P[]; way: FunnelWay | null;
}): FunnelLook {
  const payAt = stepIndex.get(PAY_SCREEN_KEY[product]) ?? Infinity;
  const buyAt = stepIndex.get("buy") ?? Infinity;
  const bought = (s: Session) => s.reached.has("purchase");
  const table = (keyOf: (s: Session) => { key: string; label: string }, order: string[]): FunnelTableRow[] => {
    const rows = new Map<string, FunnelTableRow>();
    for (const s of scoped) {
      const k = keyOf(s);
      const row = rows.get(k.key) ?? { key: k.key, label: k.label, arrive: 0, pay: 0, purchase: 0 };
      row.arrive++;
      if (deepest(s) >= payAt) row.pay++;
      if (bought(s)) row.purchase++;
      rows.set(k.key, row);
    }
    return [...rows.values()].sort((a, b) => (order.indexOf(a.key) + 1 || 99) - (order.indexOf(b.key) + 1 || 99) || b.arrive - a.arrive);
  };

  // 무료 결과 본 시간 · 마지막 본 곳 — 손님당 마지막 funnel_leave 한 건
  const labels = new Map([...FUNNEL_POINTS[product], ...freePoints(product, way)].map(p => [p.code, p.label]));
  const leavers = scoped.filter(s => s.freeLeave);
  const secs = leavers.map(s => Math.max(0, num(s.freeLeave!.sec) ?? 0));
  const buckets = FREE_BUCKETS.map((b, i) => ({ key: b.key, label: b.label,
    people: secs.filter(x => x < b.max && (i === 0 || x >= FREE_BUCKETS[i - 1].max)).length }));
  const left = leavers.filter(s => deepest(s) < buyAt && !bought(s));
  const seen = new Map<string, FunnelCountRow>();
  for (const s of left) {
    const at = str(s.freeLeave!.at);
    const key = at || "(top)";
    const row = seen.get(key) ?? { key, label: at ? labels.get(at) ?? at : "첫 지점 전(맨 위)", people: 0 };
    row.people++;
    seen.set(key, row);
  }

  // 같은 사람 다시 옴 — 이 기간 이 상품에 도착한 같은 방문자(visitor_id)의 세션을 모두 본다(광고 클릭 여부 무관, 시험 방문 뺌)
  const byVisitor = new Map<string, Session[]>();
  for (const s of sessions.values()) {
    if (!s.land || !s.visitor || s.qa || qaVisitors.has(s.visitor)) continue;
    const t = Date.parse(s.land);
    if (t < fromMs || t >= toMs) continue;
    byVisitor.set(s.visitor, [...(byVisitor.get(s.visitor) ?? []), s]);
  }
  const visitors = [...new Set(scoped.map(s => s.visitor).filter(Boolean))].map(v => (byVisitor.get(v) ?? []).sort((a, b) => a.land!.localeCompare(b.land!)));
  const visits = visitors.map(list => list.length);
  const returns = {
    visitors: visitors.length,
    rows: [
      { key: "once", label: "한 번 옴", people: visits.filter(n => n <= 1).length },
      { key: "twice", label: "두 번 옴", people: visits.filter(n => n === 2).length },
      { key: "more", label: "세 번 넘게 옴", people: visits.filter(n => n >= 3).length },
      { key: "days", label: "다른 날 다시 옴", people: visitors.filter(list => new Set(list.map(s => KST_DAY(s.land!))).size >= 2).length },
      { key: "back_buy", label: "다시 와서 산 사람(첫 방문엔 안 삼)", people: visitors.filter(list => list.length >= 2 && !bought(list[0]) && list.slice(1).some(bought)).length },
    ],
  };

  // 결제창을 연 뒤 — 주문 만들어짐(funnel_pay order)·결제창 요청(checkout_pay_request) 기준
  const opened = scoped.filter(s => s.opened);
  const methods = new Map<string, FunnelMethodRow>();
  for (const s of scoped) {
    if (!s.method) continue;
    const row = methods.get(s.method) ?? { key: s.method, label: METHOD_LABEL[s.method] ?? s.method, people: 0, bought: 0 };
    row.people++;
    if (bought(s)) row.bought++;
    methods.set(s.method, row);
  }
  const methodOrder = ["kakaopay", "naverpay", "tosspay", "card", "widget"];

  return {
    free: { people: leavers.length, medianSec: median(secs), few: leavers.length < FEW, buckets, leftPeople: left.length,
      lastSeen: [...seen.values()].sort((a, b) => b.people - a.people || a.label.localeCompare(b.label)) },
    devices: table(s => deviceOf(s.ua), ["ios", "android", "pc", "other"]),
    apps: table(s => appOf(s.ua), ["instagram", "facebook", "other"]),
    returns,
    afterOpen: {
      rows: [
        { key: "opened", label: "결제창을 염(주문 만들어짐)", people: opened.length },
        { key: "bought", label: "└ 삼", people: opened.filter(bought).length },
        { key: "returned", label: "└ 안 사고 돌아옴(창 닫음·실패)", people: opened.filter(s => !bought(s) && s.returned).length },
        { key: "gone", label: "└ 돌아오지도 사지도 않음", people: opened.filter(s => !bought(s) && !s.returned).length },
      ],
      methods: [...methods.values()].sort((a, b) => (methodOrder.indexOf(a.key) + 1 || 99) - (methodOrder.indexOf(b.key) + 1 || 99)),
    },
    hours: table(s => {
      const h = Math.floor(KST_HOUR(s.land!) / 3) * 3;
      return { key: `h${String(h).padStart(2, "0")}`, label: `${h}~${h + 3}시` };
    }, Array.from({ length: 8 }, (_, i) => `h${String(i * 3).padStart(2, "0")}`)),
    ...buildW61({ product, scoped, sessions, qaVisitors, fromMs, toMs, deepest, stepIndex, who, ad, errorRows, dropRows, bought, way }),
  };
}

// ── W61 B·C — 새 기록(첫 화면·입력·무료 결과 초·결제칸·결제 뒤·오류·버린 건수) ──
type Bucket = { key: string; label: string; max: number };
const LOOK_BUCKETS: readonly Bucket[] = [
  { key: "lt3", label: "3초 미만", max: 3 }, { key: "lt10", label: "3~10초", max: 10 },
  { key: "lt30", label: "10~30초", max: 30 }, { key: "ge30", label: "30초 이상", max: Infinity },
];
const bucketRows = (secs: number[], bs: readonly Bucket[]): FunnelCountRow[] => bs.map((b, i) => ({ key: b.key, label: b.label,
  people: secs.filter(x => x < b.max && (i === 0 || x >= bs[i - 1].max)).length }));
const HOW_LABEL: Record<string, string> = {
  start: "시작 단추 누름", close: "닫음(✕·바깥·Esc)", back: "뒤로 가기", pay: "결제수단 누름", nav: "다른 화면으로 넘어감",
  hide: "탭 숨김(앱 전환·화면 꺼짐)", pagehide: "페이지 닫음", x: "✕ 누름", dim: "바깥 누름", esc: "Esc", fail: "결과 못 받음(오류)",
};
const FIELD_LABEL: Record<string, string> = {
  gender: "성별", rel: "연애 상태", birth: "생년월일", cal: "양력·음력", year: "태어난 해", month: "태어난 달", day: "태어난 날", hour: "태어난 시간",
};
const BLOCK_CODE_LABEL: Record<string, string> = { invalid: "없는 날짜" };
const WAIT_LABEL: Record<string, string> = { ready: "풀이가 뜸", pending: "아직 만드는 중(나중에 받음)", error: "오류", left: "기다리다 나감" };
/** 「코드:수,코드:수」 묶음(여러 칸으로 나뉘어 올 수 있다) → 코드별 수 */
export function unpackPairs(p: P | null | undefined, names: readonly string[]): Map<string, number> {
  const out = new Map<string, number>();
  if (!p) return out;
  for (const n of names) for (const item of str(p[n]).split(",")) {
    const i = item.lastIndexOf(":");
    if (i <= 0) continue;
    const v = Number(item.slice(i + 1));
    if (Number.isFinite(v)) out.set(item.slice(0, i), (out.get(item.slice(0, i)) ?? 0) + v);
  }
  return out;
}
const countRows = (keys: string[], labelOf: (k: string) => string): FunnelCountRow[] => {
  const m = new Map<string, FunnelCountRow>();
  for (const k of keys) { const r = m.get(k) ?? { key: k, label: labelOf(k), people: 0 }; r.people++; m.set(k, r); }
  return [...m.values()].sort((a, b) => b.people - a.people || a.label.localeCompare(b.label));
};
/** 자리마다 누른 사람 수(한 사람이 여러 번 눌러도 한 명) */
const placeRows = (recs: P[], name: string, labelOf: (k: string) => string) =>
  countRows(recs.flatMap(p => [...unpackPairs(p, [name]).entries()].filter(([, n]) => n > 0).map(([k]) => k)), labelOf);
const ptsList = (p: P) => str(p.pts).split(",").filter(Boolean);
const medianTenth = (xs: (number | null)[]) => {
  const v = median(xs.filter((x): x is number => x !== null).map(x => Math.round(x * 10)));
  return v === null ? null : v / 10;
};
type Rec = { s: Session; p: P };

/** 지점마다 화면에 보인 초 — 1초 넘게 보인 사람의 중앙값 · 닿았는데 3초도 안 보인 사람(훑음) */
function dwellRows(recs: Rec[], points: readonly { code: string; label: string }[], names: readonly string[], reached: (r: Rec, code: string) => boolean): FunnelDwellRow[] {
  const maps = recs.map(r => unpackPairs(r.p, names));
  return points.map(pt => {
    const secs = maps.map(m => m.get(pt.code) ?? 0);
    const seen = secs.filter(x => x >= 1);
    return { key: pt.code, label: pt.label, people: seen.length, medianSec: median(seen),
      skim: recs.filter((r, i) => reached(r, pt.code) && secs[i] < 3).length };
  }).filter(r => r.people > 0 || r.skim > 0);
}

/** 한 화면 보기 기록(손님당 마지막 한 건) → 나간 사람의 본 시간 · 어디까지 · 마지막 가운데 · 떠난 방법 · 지점별 초 · 누름 */
function lookStage(recs: Rec[], isLeft: (s: Session) => boolean, points: readonly { code: string; label: string }[], buckets: readonly Bucket[]): FunnelLookStage {
  const labels = new Map(points.map(p => [p.code, p.label]));
  const labelOf = (k: string) => labels.get(k) ?? k;
  const left = recs.filter(r => isLeft(r.s));
  const secs = left.map(r => Math.max(0, num(r.p.sec) ?? 0));
  return {
    came: recs.length, left: left.length, medianSec: median(secs), few: left.length < FEW,
    buckets: bucketRows(secs, buckets),
    reach: points.map(pt => ({ key: pt.code, label: pt.label, people: left.filter(r => ptsList(r.p).includes(pt.code)).length })).filter(r => r.people > 0),
    lastSeen: countRows(left.map(r => str(r.p.at) || "(top)"), k => (k === "(top)" ? "첫 지점 전(맨 위)" : labelOf(k))),
    how: countRows(left.map(r => str(r.p.how) || "(none)"), k => HOW_LABEL[k] ?? (k === "(none)" ? "기록 없음" : k)),
    dwell: dwellRows(left, points, ["d", "d2", "d3"], (r, code) => ptsList(r.p).includes(code)),
    taps: placeRows(left.map(r => r.p), "tap", k => (k === "top" ? "맨 위" : labelOf(k))),
    locks: placeRows(left.map(r => r.p), "lock", k => (k === "top" ? "맨 위" : labelOf(k))),
  };
}

/** 등급은 결제수단을 누르면 pay_view(pay-page), 귀신 자체창은 주문(begin_checkout)이 먼저 생긴다 */
const METHOD_KEY: Record<FunnelSlug, string> = { "saju-grade": "method", "guisin-saju": "order" };

function buildW61({ product, scoped, sessions, qaVisitors, fromMs, toMs, deepest, stepIndex, who, ad, errorRows, dropRows, bought, way }: {
  product: FunnelSlug; scoped: Session[]; sessions: Map<string, Session>; qaVisitors: Set<string>; fromMs: number; toMs: number;
  deepest: (s: Session) => number; stepIndex: Map<string, number>; who: FunnelWho; ad: string | null; errorRows: Ev[]; dropRows: P[]; way: FunnelWay | null;
  bought: (s: Session) => boolean;
}): Pick<FunnelLook, "hitOnly" | "hitSeen" | "landing" | "input" | "freeDwell" | "pay" | "after" | "addon" | "errors" | "drops"> {
  const at = (k: string) => stepIndex.get(k) ?? Infinity;
  const steps = stepsFor(product, way);
  const isQaS = (s: Session) => s.qa || (!!s.visitor && qaVisitors.has(s.visitor));
  const inP = (iso: string) => { const t = Date.parse(iso); return t >= fromMs && t < toMs; };

  // 주소 열림 → 화면 뜨기 전 나감
  const hits = [...sessions.values()].filter(s => s.hit && inP(s.hit.at) && !isQaS(s) && !s.otherLand);
  const hitOnly = hits.filter(s => !s.land && (who !== "ad" || s.hit!.fb === 1) && (!ad || (s.hit!.utm || "(꼬리표 없음)") === ad)).length;

  // 첫 화면
  const landRecs = scoped.filter(s => s.landLeave).map(s => ({ s, p: s.landLeave! }));
  const landing = {
    ...lookStage(landRecs, s => !s.reached.has("start") && s.landLeave?.how !== "start", LANDING_POINTS[product], LOOK_BUCKETS),
    // 화면이 다 떠서 움직이기까지 초(funnel_land.ld, 소수 한 자리)
    loadMedianSec: medianTenth(scoped.map(s => num(s.landP?.ld))),
  };

  // 입력
  const came = scoped.filter(s => s.reached.has("start") || deepest(s) >= at("start"));
  const resultAt = at("result");
  const inLeft = came.filter(s => deepest(s) < resultAt);
  const inDone = came.filter(s => deepest(s) >= resultAt);
  const waits = came.filter(s => s.wait);
  const input: FunnelInputLook = {
    came: came.length, left: inLeft.length,
    leftMedianSec: median(inLeft.map(s => s.inputT).filter(t => t > 0)),
    doneMedianSec: median(inDone.map(s => s.inputT).filter(t => t > 0)),
    few: came.length < FEW,
    lastStep: countRows(inLeft.map(s => steps[deepest(s)]?.key ?? "land"), k => steps.find(x => x.key === k)?.label ?? k),
    miss: countRows(inLeft.flatMap(s => str(s.inputLeave?.miss).split(",").filter(Boolean)), k => FIELD_LABEL[k] ?? k),
    how: countRows(inLeft.map(s => str(s.inputLeave?.how) || "(none)"), k => HOW_LABEL[k] ?? (k === "(none)" ? "기록 없음(옛 기록 등)" : k)),
    blocks: countRows(came.flatMap(s => [...s.blocks]), k => {
      const [field, code] = k.split(":");
      return `${FIELD_LABEL[field] ?? field} · ${BLOCK_CODE_LABEL[code] ?? code}`;
    }),
    wait: {
      people: waits.length,
      medianSec: median(waits.filter(s => Number(s.wait!.done) === 1).map(s => num(s.wait!.sec) ?? 0)),
      left: waits.filter(s => Number(s.wait!.done) === 0 && (s.wait!.how === "hide" || s.wait!.how === "pagehide")).length,
      fail: waits.filter(s => Number(s.wait!.done) === 0 && s.wait!.how === "fail").length,
    },
  };

  // 무료 결과 지점마다 초
  const dwellRecs = scoped.filter(s => s.dwell).map(s => ({ s, p: s.dwell! }));
  const freeLabels = new Map(freePoints(product, way).map(p => [p.code, p.label]));
  const freeDwell = {
    people: dwellRecs.length,
    dwell: dwellRows(dwellRecs, freePoints(product, way), ["d", "d2", "d3"], (r, code) => r.s.reached.has(`pt:${code}`)),
    taps: placeRows(dwellRecs.map(r => r.p), "tap", k => (k === "top" ? "맨 위" : freeLabels.get(k) ?? k)),
    locks: placeRows(dwellRecs.map(r => r.p), "lock", k => (k === "top" ? "맨 위" : freeLabels.get(k) ?? k)),
  };

  // 결제칸 — 결제수단을 안 누르고 나간 사람만
  const pressed = (s: Session) => deepest(s) >= at(METHOD_KEY[product]) || s.payLook?.how === "pay";
  const payRecs = scoped.filter(s => s.payLook).map(s => ({ s, p: s.payLook! }));
  const pay = lookStage(payRecs, s => !pressed(s) && !bought(s), PAY_LOOK_POINTS[product], LOOK_BUCKETS);

  // 결제 뒤 — 기다림 · 유료 결과지 읽기 · 재물운 업셀
  const waitRecs = scoped.filter(s => s.afterWait);
  const readRecs = scoped.filter(s => s.read).map(s => ({ s, p: s.read! }));
  const { fixed } = READ_POINTS[product];
  const chapterCodes = [...new Set(readRecs.flatMap(r => [...ptsList(r.p), ...unpackPairs(r.p, ["d", "d2", "d3"]).keys(), str(r.p.at)])
    .filter(c => /^ch\d+$/.test(c)))].sort((a, b) => Number(a.slice(2)) - Number(b.slice(2)));
  const readPoints = [...fixed.map(f => ({ code: f.code, label: f.label })), ...chapterCodes.map(c => ({ code: c, label: `${c.slice(2)}장` }))];
  const after = {
    came: scoped.filter(bought).length,
    wait: {
      people: waitRecs.length,
      medianSec: median(waitRecs.filter(s => s.afterWait!.done === "ready").map(s => num(s.afterWait!.sec) ?? 0)),
      rows: countRows(waitRecs.map(s => str(s.afterWait!.done) || "(none)"), k => WAIT_LABEL[k] ?? k),
    },
    read: lookStage(readRecs, () => true, readPoints, FREE_BUCKETS),
    upsell: { view: scoped.filter(s => s.upView).length, click: scoped.filter(s => s.upClick).length },
    family: { view: scoped.filter(s => s.famView).length, click: scoped.filter(s => s.famClick).length },
    mg: product === "saju-grade" ? mgRows(scoped) : [],
    ghost: { view: scoped.filter(s => s.ghostView).length, click: scoped.filter(s => s.ghostClick).length },
    upsellAt: UPSELL_SPOTS.flatMap(([key, label]) => (["view", "click"] as const).map(k => ({ key: `${key}-${k}`, label: `${label} ${k === "view" ? "봄" : "누름"}`, people: scoped.filter(s => s.upAt.has(`${key}|${k}`)).length }))),
  };

  // 화면 오류(사이트 전체 · 시험 방문 뺌) — 화면 · 종류 · 파일:줄
  const errs = errorRows.filter(e => (e.props ?? {}).qa !== true && !(e.visitor_id && qaVisitors.has(e.visitor_id)));
  const errMap = new Map<string, FunnelCountRow & { count: number; sids: Set<string> }>();
  for (const e of errs) {
    const p = (e.props ?? {}) as P;
    const key = `${str(p.screen) || e.path || "?"}|${str(p.kind)}|${str(p.code)}`;
    const src = str(p.src);
    const row = errMap.get(key) ?? { key, label: `${str(p.screen) || e.path || "?"} · ${str(p.kind) || "error"}${src ? ` · ${src}${num(p.ln) ? `:${num(p.ln)}` : ""}` : ""}`, people: 0, count: 0, sids: new Set<string>() };
    row.count++;
    row.sids.add(e.session_id ?? `row${row.count}`);
    row.people = row.sids.size;
    errMap.set(key, row);
  }
  const errors = { total: errs.length,
    rows: [...errMap.values()].sort((a, b) => b.people - a.people || b.count - a.count).slice(0, 10).map(({ sids: _sids, ...r }) => r) };

  const drops = { ip: 0, sess: 0, bad: 0, rows: dropRows.length };
  for (const p of dropRows) { drops.ip += num(p.ip) ?? 0; drops.sess += num(p.sess) ?? 0; drops.bad += num(p.bad) ?? 0; }

  const addon = {
    view: scoped.filter(s => s.addonView).length, on: scoped.filter(s => s.addonOn).length,
    off: scoped.filter(s => s.addonOff).length, paid: scoped.filter(s => s.addonPaid).length,
  };

  return { hitOnly, hitSeen: hits.length > 0, landing, input, freeDwell, pay, after, addon, errors, drops };
}

/** W61 D — 맨 위 요약표. 나간 사람 = 그 단계까지 왔는데 다음 단계로 안 간 사람. 본 시간은 나간 사람 것의 중앙값. */
function buildStages(product: FunnelSlug, scoped: Session[], look: FunnelLook, deepest: (s: Session) => number, stepIndex: Map<string, number>): FunnelStageRow[] {
  const at = (k: string) => stepIndex.get(k) ?? Infinity;
  const reached = (k: string) => scoped.filter(s => deepest(s) >= at(k)).length;
  const top = (rows: FunnelCountRow[]) => (rows[0] ? `${rows[0].label} (${rows[0].people}명)` : null);
  const total = scoped.length;
  const start = reached("start"), result = reached("result"), buy = reached("buy"), payScreen = reached(PAY_SCREEN_KEY[product]);
  const bought = scoped.filter(s => s.reached.has("purchase")).length;
  const freeLeftSecs = scoped.filter(s => deepest(s) >= at("result") && deepest(s) < at("buy") && !s.reached.has("purchase") && s.freeLeave)
    .map(s => Math.max(0, num(s.freeLeave!.sec) ?? 0));
  const row = (key: string, label: string, came: number, left: number, medianSec: number | null, lastSeen: string | null): FunnelStageRow =>
    ({ key, label, came, left: Math.max(0, left), medianSec, lastSeen, few: came < FEW });
  const rows: FunnelStageRow[] = [];
  if (look.hitSeen) rows.push(row("open", "주소 열림 → 첫 화면 뜸", total + look.hitOnly, look.hitOnly, null, null));
  rows.push(row("landing", "첫 화면", total, total - start, look.landing.medianSec, top(look.landing.lastSeen)));
  rows.push(row("input", "입력", start, start - result, look.input.leftMedianSec, top(look.input.lastStep)));
  rows.push(row("free", "무료 결과", result, result - buy, median(freeLeftSecs), top(look.free.lastSeen)));
  // 등급은 결제 단추 → 결제 화면이 따로라 그 사이에 나간 사람을 한 줄 더
  if (PAY_SCREEN_KEY[product] !== "buy") rows.push(row("to_pay", "결제 단추 → 결제 화면 뜸", buy, buy - payScreen, null, null));
  rows.push(row("pay", "결제칸", payScreen, payScreen - bought, look.pay.medianSec, top(look.pay.lastSeen)));
  rows.push(row("after", "결제 뒤", bought, look.after.wait.rows.find(r => r.key === "left")?.people ?? 0, look.after.wait.medianSec, top(look.after.read.lastSeen)));
  return rows;
}

/**
 * 1,000줄 상한을 넘는 표를 끝까지 읽는다(Supabase 는 한 번에 1,000줄까지만 준다).
 * 첫 쪽에서 전체 줄 수를 받아 나머지 쪽을 몇 개씩 나란히 읽는다. maxRows 를 넘으면 capped=true.
 */
export async function readAllPages<T>(
  page: (from: number, to: number, withCount: boolean) => Promise<{ rows: T[]; count: number | null }>,
  { size = 1000, parallel = 6, maxRows = 300_000 }: { size?: number; parallel?: number; maxRows?: number } = {},
): Promise<{ rows: T[]; capped: boolean }> {
  const first = await page(0, size - 1, true);
  const rows = [...first.rows];
  if (first.rows.length < size) return { rows, capped: false };
  if (first.count !== null) {
    const want = Math.min(first.count, maxRows);
    const offsets: number[] = [];
    for (let off = size; off < want; off += size) offsets.push(off);
    for (let i = 0; i < offsets.length; i += parallel) {
      const chunk = await Promise.all(offsets.slice(i, i + parallel).map(off => page(off, off + size - 1, false)));
      for (const c of chunk) rows.push(...c.rows);
    }
    return { rows, capped: first.count > maxRows };
  }
  // 전체 수를 못 받으면 빈 쪽이 나올 때까지 차례로
  for (let off = size; off < maxRows; off += size) {
    const next = await page(off, off + size - 1, false);
    rows.push(...next.rows);
    if (next.rows.length < size) return { rows, capped: false };
  }
  return { rows, capped: true };
}
