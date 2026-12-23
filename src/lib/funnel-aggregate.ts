// W53 B — /admin/funnel 집계(순수 함수: DB·Next 없이 시험할 수 있다). 화면과 ?format=json 이 같은 결과를 쓴다.
//
// 사람 = 세션(sessionStorage) 하나. 그 기간에 랜딩 도착(funnel_land)한 세션만 센다.
// 계단은 「가장 깊이 간 곳」 기준 — 뒤 단계에 닿은 사람은 앞 단계도 지난 것으로 센다(빠진 기록·순서 뒤섞임에 흔들리지 않게).
// 시험 방문은 뺀다: 그 세션·방문자의 사건 중 하나라도 qa=true(실험 QA·미리보기 배포·/admin/funnel 을 연 브라우저).
// 광고 클릭 구분(W53 A2): funnel_land.fb 1=주소에 fbclid 있음(광고 클릭) · 0=없음(심사·미리보기로 보임) · 칸 없음=표시 전 기록(구분 못 함).
// 광고 꼬리표(utm_content)는 대소문자를 가린다(G01 등급 ≠ g01 귀신) — 손대지 않고 그대로 쓴다.
import { GRADE_WEBTOON_POINTS, GUISIN_POINTS, type FunnelSlug } from "@/lib/funnel-points";

export type FunnelEventRow = {
  event: string;
  props: Record<string, unknown> | null;
  session_id: string | null;
  visitor_id: string | null;
  created_at: string;
  path?: string | null;
};
export type FunnelPurchaseRow = { context: Record<string, unknown> | null; product_slug: string | null; paid_at: string | null };

export type FunnelPeriodKey = "today" | "yesterday" | "3d" | "7d";
export type FunnelWho = "ad" | "all";
export const FEW = 20; // 이보다 적으면 % 대신 「아직 적음」

/** 집계에 쓰는 사건 이름(DB 에서 이것만 읽는다) */
export const FUNNEL_READ_EVENTS = [
  "funnel_land", "funnel_start", "funnel_step", "funnel_close", "funnel_submit", "funnel_fail", "funnel_reach", "funnel_leave",
  "funnel_buy", "funnel_pay", "teaser_view", "grade_lead", "grade_result_view", "grade_checkout", "pay_view", "purchase",
  "guisin_ghost_pay", "pay_email_focus", "pay_email_valid", "begin_checkout", "checkout_method_select", "checkout_pay_request",
  "pay_leave_ask", "pay_leave_stay", "pay_leave_go",
] as const;

/** 등급 결제 화면 「나가기 창」을 처음 내보낸 때 — 그 전에 온 손님은 「못 봄」으로 세지 않는다(한국 12/23 12:28) */
const LEAVE_SINCE = "2026-12-23T03:28:16";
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
    // W59 — 결제수단을 먼저 누르고 그 자리에서 이메일을 적는다(예전엔 이메일이 앞이라, 이메일 없이 누른 손님도 「적음」으로 세었다)
    { key: "method", label: "결제수단 누름", hit: (e, p) => e.event === "pay_view" && p.via === "pay-page" },
    { key: "email", label: "이메일 칸 누름", hit: (e, p) => e.event === "funnel_pay" && p.s === "email_focus" },
    { key: "email_ok", label: "이메일 제대로 적음", hit: (e, p) => e.event === "funnel_pay" && p.s === "email_ok" },
    { key: "order", label: "주문 만들어짐(결제창 열림)", hit: (e, p) => e.event === "funnel_pay" && p.s === "order" },
    { key: "purchase", label: "구매", hit: isEv("purchase") },
  ],
  "guisin-saju": [
    { key: "land", label: "랜딩 도착", hit: isEv("funnel_land") },
    { key: "start", label: "시작 단추 누름", hit: isEv("funnel_start") },
    // 귀신 입력은 한 장에 칸이 다 있어 아무 순서로나 채운다 — 번호가 아니라 칸 이름으로 본다
    { key: "form", label: "안내 확인 → 입력 칸", hit: (e, p) => e.event === "funnel_step" && p.name === "form" },
    { key: "gender", label: "성별 고름", hit: (e, p) => e.event === "funnel_step" && p.name === "gender" },
    { key: "rel", label: "연애 상태 고름", hit: (e, p) => e.event === "funnel_step" && p.name === "rel" },
    { key: "birth", label: "생일 적음", hit: (e, p) => e.event === "funnel_step" && p.name === "birth" },
    { key: "time", label: "시간 적음", hit: (e, p) => e.event === "funnel_step" && p.name === "time" },
    { key: "submit", label: "마지막 단추 누름(입력 끝)", hit: isEv("funnel_submit") },
    { key: "result", label: "무료 결과 뜸", hit: resultHit },
    ...pointSteps(GUISIN_POINTS),
    { key: "buy", label: "결제 단추 누름", hit: (e, p) => e.event === "guisin_ghost_pay" || (e.event === "pay_view" && p.via === "sheet") },
    { key: "email", label: "이메일 칸 누름", hit: isEv("pay_email_focus") },
    { key: "email_ok", label: "이메일 제대로 적음", hit: isEv("pay_email_valid") },
    { key: "order", label: "주문 만들어짐", hit: isEv("begin_checkout") },
    { key: "method", label: "결제수단 누름", hit: isEv("checkout_method_select") },
    { key: "request", label: "결제창 열림", hit: isEv("checkout_pay_request") },
    { key: "purchase", label: "구매", hit: isEv("purchase") },
  ],
};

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
const PAY_KEYS = ["buy", "pay", "method", "email", "email_ok", "order", "request", "purchase"];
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

export type FunnelStepRow = { key: string; label: string; people: number; keptPct: number | null; few: boolean; left: number | null; biggest: boolean };
export type FunnelAdRow = { tag: string; arrive: number; few: boolean; cols: number[]; worst: { label: string; left: number } | null };
export type FunnelReport = {
  product: FunnelSlug; productLabel: string;
  period: { key: FunnelPeriodKey; label: string; from: string; to: string };
  ad: string | null; who: FunnelWho;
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
  note: string[];
};

type Session = { land: string | null; fb: 0 | 1 | null; utm: string; visitor: string; reached: Set<string>; stops: Map<string, Omit<FunnelPayStop, "people">>; qa: boolean; otherLand: boolean };

export function buildFunnelReport(input: {
  product: FunnelSlug; periodKey: FunnelPeriodKey; ad?: string | null; who?: FunnelWho;
  events: FunnelEventRow[]; purchases?: FunnelPurchaseRow[];
  /** 전체 기록에서 처음 funnel_land 가 들어온 때 · 처음 fb 칸이 붙은 때(없으면 null) */
  startedAt: string | null; fbStartedAt: string | null;
  now?: number;
}): FunnelReport {
  const { product, periodKey } = input;
  const who: FunnelWho = input.who ?? "ad";
  const ad = input.ad || null;
  const period = { key: periodKey, label: PERIOD_LABEL[periodKey], ...funnelPeriod(periodKey, input.now) };
  const steps = FUNNEL_STEPS[product];
  const stepIndex = new Map(steps.map((s, i) => [s.key, i]));

  // ── 세션 모으기 ──
  const sessions = new Map<string, Session>();
  const qaVisitors = new Set<string>();
  const events = [...input.events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const e of events) {
    const sid = e.session_id;
    if (!sid) continue;
    const p = (e.props ?? {}) as Record<string, unknown>;
    let s = sessions.get(sid);
    if (!s) { s = { land: null, fb: null, utm: "", visitor: e.visitor_id ?? "", reached: new Set(), stops: new Map(), qa: false, otherLand: false }; sessions.set(sid, s); }
    if (!s.visitor && e.visitor_id) s.visitor = e.visitor_id;
    if (p.qa === true) { s.qa = true; if (e.visitor_id) qaVisitors.add(e.visitor_id); }
    if (e.path && e.path.startsWith("/dev/")) s.qa = true;
    const slug = str(p.slug);
    if (e.event === "funnel_land") {
      if (slug !== product) { s.otherLand = true; continue; }
      if (!s.land) {
        s.land = e.created_at;
        s.fb = p.fb === 1 || p.fb === "1" ? 1 : p.fb === 0 || p.fb === "0" ? 0 : null;
        s.utm = str(p.utm);
      }
    }
    if (slug && slug !== product) continue; // 다른 상품의 사건(같은 세션에서 두 상품을 본 손님)
    if (!s.utm && str(p.utm)) s.utm = str(p.utm);
    for (const step of steps) if (step.hit(e, p)) s.reached.add(step.key);
    if (e.event.startsWith("pay_leave_")) s.reached.add(e.event);
    if (e.event === "funnel_pay" && p.s === "arrive" && e.created_at >= LEAVE_SINCE) s.reached.add("leave_can");
    const stop = e.event === "funnel_pay" ? payStop(p) : null;
    if (stop) s.stops.set(`${stop.kind}|${stop.code}`, stop);
  }
  // 구매 장부(purchase_tracking): 결제 때 남긴 세션 번호로 잇는다. 시험 표시(qa)·운영 아닌 주문은 뺀다.
  for (const row of input.purchases ?? []) {
    const ctx = (row.context ?? {}) as Record<string, unknown>;
    if (row.product_slug !== product || !row.paid_at || ctx.qa === true || ctx.environment !== "production") continue;
    const s = sessions.get(str(ctx.session));
    if (s) s.reached.add("purchase");
  }

  // ── 거르기 ──
  const fromMs = Date.parse(period.from), toMs = Date.parse(period.to);
  const groups = { adClick: 0, review: 0, unknown: 0, qa: 0 };
  const pool: Session[] = [];
  for (const s of sessions.values()) {
    if (!s.land) continue;
    const t = Date.parse(s.land);
    if (t < fromMs || t >= toMs) continue;
    if (s.qa || (s.visitor && qaVisitors.has(s.visitor))) { groups.qa++; continue; }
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

  const scoped = ad ? pool.filter(s => (s.utm || "(꼬리표 없음)") === ad) : pool;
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
  const leave = product === "saju-grade" && count("leave_can") + count("pay_leave_ask") > 0 ? LEAVE_ROWS : [];
  const pay = {
    did: [...steps.filter(s => PAY_KEYS.includes(s.key)), ...leave].map(s => ({ key: s.key, label: s.label, people: count(s.key) })),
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
    };
  }).sort((a, b) => b.arrive - a.arrive || a.tag.localeCompare(b.tag));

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

  return {
    product, productLabel: PRODUCT_LABEL[product], period, ad, who, status,
    startedAt: input.startedAt, fbStartedAt: input.fbStartedAt,
    headline, subline, total,
    steps: stepRows,
    pay,
    adColumns: cols.map(c => c.label),
    ads,
    adOptions: [...byTag.keys()].sort(),
    groups, note,
  };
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
