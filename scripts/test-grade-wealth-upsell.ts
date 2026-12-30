// 재물운 사주(saju-grade-wealth) 업셀 — 운영 결제 흐름 전체를 가짜 Supabase·가짜 토스로 검사한다.
//
//   주문 생성(/api/orders/create) → 결제창 금액 → 승인(/api/orders/confirm) → saju_results 저장
//   → /results/<id> 열람(실제 페이지 함수를 그려 본다) → 구매 신호(서버 영수증·CAPI 본문·브라우저 픽셀)
//   + 출시 브랜치: 사주 등급 15장 결과지(/results/<id>) 편지 끝 업셀 카드 = 입력칸 없이 버튼 하나
//   + 결제 대기 화면(/checkout/success): 사주 등급 주문만 진행 표시 아래 카드(15장 전엔 버튼 잠금)
//
// 네트워크: Supabase(PostgREST)·토스 승인·메타 CAPI 는 이 파일 안의 가짜가 받는다. 그 밖의 주소로 나가는
//          요청(만세력 API·LLM·메일 등)은 전부 막고 실패로 센다. 운영 DB·실결제·AI 호출 0회.
// 실행:   node node_modules/tsx/dist/cli.mjs scripts/test-grade-wealth-upsell.ts
//         --serve 54399 를 붙이면 검사가 끝난 뒤 같은 가짜 DB 를 HTTP 로 띄워 둔다(next dev 를 붙여 화면 캡처용).
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import http from "node:http";
import Module from "node:module";
import * as ReactNS from "react";

// ── 0. 실행 환경 — 모듈을 읽기 전에 정해야 env.ts 가 이 값으로 굳는다 ─────────────────────────────
const SERVE_PORT = (() => {
  const i = process.argv.indexOf("--serve");
  return i > 0 ? Number(process.argv[i + 1]) : 0;
})();
const SUPABASE = SERVE_PORT ? `http://127.0.0.1:${SERVE_PORT}` : "https://w13-fake.supabase.test";
Object.assign(process.env, {
  NEXT_PUBLIC_SITE_URL: "https://myeongunrok.com",
  NEXT_PUBLIC_SUPABASE_URL: SUPABASE,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fake-publishable",
  NEXT_PUBLIC_TOSS_CLIENT_KEY: "test_ck_fake",
  SUPABASE_SECRET_KEY: "fake-secret",
  TOSS_SECRET_KEY: "test_sk_fake",
  SAJU_API_URL: "https://saju-api.invalid/analyze", // 캐시가 맞으면 안 부른다 — 부르면 아래 차단에 걸려 실패
  SAJU_API_KEY: "fake",
  LLM_MODEL: "must-not-be-called",
  VERCEL_ENV: "production", // 구매 영수증·CAPI 는 운영 환경에서만 나간다
  META_CAPI_ENABLED: "1",
  META_CAPI_DIRECT_PURCHASE: "1",
  META_CAPI_ACCESS_TOKEN: "fake-capi-token",
  META_CAPI_API_VERSION: "v21.0",
  META_CAPI_START_AT: new Date(Date.now() - 3600_000).toISOString(),
  NEXT_PUBLIC_META_PIXEL_ID: "123456789012345",
  MG_SALE_PREVIEW: "1", // 명과학 스위치 켠 상태로 본다 — 끈 상태·상품 행 없는 상태는 아래 「스위치」 검사
  AFTER_BUY_PREVIEW: "myeonggwa", // W75 산 뒤 명과학 카드 스위치(src/config/after-buy.ts, 운영 기본 꺼짐)도 켠 채로 — 끈 상태는 아래 「스위치」 검사
  // W76 — 자식·귀신은 운영 기본이 켜짐이라, 명과학 카드만 보는 이 시험에서는 꺼 둔다(켜진 상태는 test-grade-wealth-bundle · test-after-buy-xsell)
  AFTER_BUY_PREVIEW_OFF: "family,guisin",
});
for (const key of ["RESEND_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "DEEPSEEK_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY", "TOSS_API_SECRET_KEY"]) {
  delete process.env[key];
}
// 페이지 모듈을 Node 에서 그리려면: CSS 모듈은 클래스 이름 그대로, JSX(classic)는 전역 React 로.
(Module as unknown as { _extensions: Record<string, (m: { exports: unknown }) => void> })._extensions[".css"] = (m) => {
  m.exports = new Proxy({}, { get: (_t, k) => (k === "__esModule" ? false : String(k)) });
};
(globalThis as unknown as { React: typeof ReactNS }).React = ReactNS;
// Next 서버가 부팅 때 까는 전역 — 없으면 요청 범위(work/after 저장소)를 못 만든다.
(globalThis as unknown as { AsyncLocalStorage: typeof AsyncLocalStorage }).AsyncLocalStorage = AsyncLocalStorage;

// ── 1. 가짜 PostgREST — supabase-js 가 실제로 보내는 HTTP 를 받아 메모리 표에 읽고 쓴다 ──────────────
type Row = Record<string, unknown>;
const PRIMARY_KEY: Record<string, string> = { purchase_tracking: "order_id", saju_analysis_cache: "birth_key" };
const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function splitTop(raw: string): string[] {
  const out: string[] = [];
  let depth = 0, quoted = false, cur = "";
  for (const ch of raw) {
    if (ch === '"') quoted = !quoted;
    if (!quoted && ch === "(") depth++;
    if (!quoted && ch === ")") depth--;
    if (!quoted && depth === 0 && ch === ",") { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  if (cur) out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}
const unquote = (s: string) => (s.startsWith('"') && s.endsWith('"') ? s.slice(1, -1) : s);
function compare(col: string, value: unknown, raw: string): number {
  if (col.endsWith("_at")) {
    const a = Date.parse(String(value)), b = Date.parse(raw);
    if (Number.isFinite(a) && Number.isFinite(b)) return a - b;
  }
  if (typeof value === "number") return value - Number(raw);
  const s = String(value);
  return s === raw ? 0 : s < raw ? -1 : 1;
}
function test(row: Row, col: string, expr: string): boolean {
  let negate = false;
  if (expr.startsWith("not.")) { negate = true; expr = expr.slice(4); }
  const dot = expr.indexOf(".");
  const op = expr.slice(0, dot), raw = expr.slice(dot + 1);
  const v = row[col];
  let r: boolean;
  switch (op) {
    case "eq": r = v != null && compare(col, v, raw) === 0; break;
    case "neq": r = v != null && compare(col, v, raw) !== 0; break;
    case "gt": r = v != null && compare(col, v, raw) > 0; break;
    case "gte": r = v != null && compare(col, v, raw) >= 0; break;
    case "lt": r = v != null && compare(col, v, raw) < 0; break;
    case "lte": r = v != null && compare(col, v, raw) <= 0; break;
    case "is": r = raw === "null" ? v == null : String(v) === raw; break;
    case "in": r = v != null && splitTop(raw.replace(/^\(|\)$/g, "")).map(unquote).some((x) => compare(col, v, x) === 0); break;
    default: throw new Error(`가짜 PostgREST: 모르는 연산자 ${op}`);
  }
  return negate ? !r : r;
}
type Filter = (row: Row) => boolean;
function filtersOf(params: URLSearchParams): Filter[] {
  const out: Filter[] = [];
  for (const [key, value] of params) {
    if (RESERVED.has(key)) continue;
    if (key === "or") {
      const parts = splitTop(value.replace(/^\(|\)$/g, "")).map((p) => {
        const dot = p.indexOf(".");
        return { col: p.slice(0, dot), expr: p.slice(dot + 1) };
      });
      out.push((row) => parts.some((p) => test(row, p.col, p.expr)));
    } else {
      out.push((row) => test(row, key, value));
    }
  }
  return out;
}
function project(row: Row, select: string | null): Row {
  if (!select || select === "*") return { ...row };
  const out: Row = {};
  for (const item of splitTop(select)) {
    if (item === "*") { Object.assign(out, row); continue; }
    const [alias, col] = item.includes(":") ? item.split(":") : [item, item];
    out[alias] = row[col] ?? null;
  }
  return out;
}
function normalize(raw: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(raw)) {
    out[k] = k.endsWith("_at") && typeof v === "string" && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : v;
  }
  return out;
}

class FakePostgrest {
  tables = new Map<string, Row[]>();
  log: string[] = [];
  table(name: string): Row[] {
    if (!this.tables.has(name)) this.tables.set(name, []);
    return this.tables.get(name)!;
  }
  withDefaults(name: string, raw: Row): Row {
    const now = new Date().toISOString();
    const base: Row = PRIMARY_KEY[name] ? {} : { id: randomUUID(), created_at: now };
    if (name === "orders") Object.assign(base, { status: "pending", paid_at: null, toss_payment_key: null, user_id: null, guest_email: null, exclude_from_pnl: false, refunded_amount: 0 });
    if (name === "purchase_tracking") Object.assign(base, { event_id: randomUUID(), context: {}, browser_dedup: false, amount: null, product_slug: null, paid_at: null, recorded_at: now, state: "checkout", attempts: 0, next_attempt_at: now, lease_token: null, lease_until: null, sent_at: null, last_error: null });
    return { ...base, ...normalize(raw) };
  }
  /** 0001·0010 의 orders_user_or_guest 제약 */
  violates(name: string, row: Row) {
    if (name === "orders" && row.user_id == null && row.guest_email == null) {
      return { code: "23514", message: 'new row violates check constraint "orders_user_or_guest"' };
    }
    return null;
  }
  /** 0015 record_paid_purchase 트리거 — paid 로 바뀌는 순간 장부 행을 만들거나 채운다 */
  afterWrite(name: string, before: Row | null, after: Row) {
    if (name !== "orders" || after.status !== "paid" || before?.status === "paid") return;
    const slug = this.table("products").find((p) => p.id === after.product_id)?.slug ?? null;
    const ledger = this.table("purchase_tracking");
    const existing = ledger.find((r) => r.order_id === after.id);
    if (!existing) {
      ledger.push(this.withDefaults("purchase_tracking", { order_id: after.id, public_order_id: after.order_id, amount: after.amount,
        product_slug: slug, paid_at: after.paid_at, state: "suppressed", last_error: "missing_checkout_context" }));
      return;
    }
    if (existing.paid_at != null) return;
    const ctx = (existing.context ?? {}) as Row;
    const excluded = !!after.exclude_from_pnl, qa = String(ctx.qa ?? "false") === "true";
    const nonProduction = ctx.environment !== "production", noPaidAt = after.paid_at == null;
    Object.assign(existing, {
      amount: after.amount, product_slug: slug, paid_at: after.paid_at,
      state: excluded || qa || nonProduction || noPaidAt ? "suppressed" : "pending",
      last_error: excluded ? "excluded_order" : qa ? "qa_order" : nonProduction ? "nonproduction_or_missing_context" : noPaidAt ? "missing_paid_at" : null,
    });
  }
  async handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/rest/v1/")) return json({ message: "not found" }, 404);
    const name = decodeURIComponent(url.pathname.slice("/rest/v1/".length));
    const method = req.method.toUpperCase();
    this.log.push(`${method} ${name}`);
    const prefer = req.headers.get("prefer") ?? "";
    const wantsObject = (req.headers.get("accept") ?? "").includes("vnd.pgrst.object");
    const select = url.searchParams.get("select");
    const rows = this.table(name);
    const filters = filtersOf(url.searchParams);
    const matches = (row: Row) => filters.every((f) => f(row));
    let out: Row[] = [];
    let status = 200;

    if (method === "GET" || method === "HEAD") {
      out = rows.filter(matches);
      for (const part of [...splitTop(url.searchParams.get("order") ?? "")].reverse()) {
        const [col, dir] = part.split(".");
        out.sort((a, b) => {
          const x = a[col], y = b[col];
          if (x == null && y == null) return 0;
          if (x == null) return 1;
          if (y == null) return -1;
          const c = compare(col, x, String(y));
          return dir === "desc" ? -c : c;
        });
      }
      const offset = Number(url.searchParams.get("offset") ?? 0);
      const limit = url.searchParams.get("limit");
      out = out.slice(offset, limit == null ? undefined : offset + Number(limit));
    } else if (method === "POST") {
      const body = (await req.json()) as Row | Row[];
      const list = Array.isArray(body) ? body : [body];
      const resolution = prefer.match(/resolution=(merge|ignore)-duplicates/)?.[1];
      const keys = (url.searchParams.get("on_conflict") ?? PRIMARY_KEY[name] ?? "id").split(",").map((s) => s.trim());
      for (const raw of list) {
        const row = this.withDefaults(name, raw);
        const broken = this.violates(name, row);
        if (broken) return json(broken, 400);
        const existing = rows.find((r) => keys.every((k) => r[k] != null && String(r[k]) === String(row[k])));
        if (existing) {
          if (resolution === "ignore") continue;
          if (resolution !== "merge") return json({ code: "23505", message: "duplicate key value violates unique constraint" }, 409);
          const before = { ...existing };
          Object.assign(existing, normalize(raw));
          this.afterWrite(name, before, existing);
          out.push(existing);
        } else {
          rows.push(row);
          this.afterWrite(name, null, row);
          out.push(row);
        }
      }
      status = 201;
    } else if (method === "PATCH") {
      const patch = normalize((await req.json()) as Row);
      for (const row of rows.filter(matches)) {
        const before = { ...row };
        Object.assign(row, patch);
        this.afterWrite(name, before, row);
        out.push(row);
      }
    } else if (method === "DELETE") {
      out = rows.filter(matches);
      this.tables.set(name, rows.filter((r) => !matches(r)));
    } else {
      return json({ message: `method ${method}` }, 405);
    }

    const represent = method === "GET" || method === "HEAD" || prefer.includes("return=representation");
    if (!represent) return new Response(null, { status: status === 201 ? 201 : 204 });
    const data = out.map((r) => project(r, select));
    if (wantsObject) {
      if (data.length !== 1) {
        return json({ code: "PGRST116", details: `Results contain ${data.length} rows`, hint: null, message: "JSON object requested, multiple (or no) rows returned" }, 406);
      }
      return method === "HEAD" ? new Response(null, { status }) : json(data[0], status);
    }
    return method === "HEAD" ? new Response(null, { status }) : json(data, status);
  }
}

// ── 2. 가짜 토스·메타 + 네트워크 차단 ────────────────────────────────────────────────────────────
const db = new FakePostgrest();
const tossCalls: { paymentKey: string; orderId: string; amount: number; auth: string | null }[] = [];
const capiBodies: { data: Row[]; access_token: string }[] = [];
const blocked: string[] = [];
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const req = input instanceof Request && !init ? input : new Request(input, init);
  const url = new URL(req.url);
  if (url.origin === new URL(SUPABASE).origin) return db.handle(req);
  if (url.href === "https://api.tosspayments.com/v1/payments/confirm") {
    const body = (await req.json()) as { paymentKey: string; orderId: string; amount: number };
    tossCalls.push({ ...body, auth: req.headers.get("authorization") });
    return json({ paymentKey: body.paymentKey, orderId: body.orderId, totalAmount: body.amount, status: "DONE",
      approvedAt: new Date().toISOString(), method: "카드", easyPay: null });
  }
  if (url.hostname === "graph.facebook.com") {
    capiBodies.push((await req.json()) as { data: Row[]; access_token: string });
    return json({ events_received: 1, fbtrace_id: "fake" });
  }
  blocked.push(`${req.method} ${url.host}${url.pathname}`);
  throw new Error(`외부 네트워크 차단: ${url.host}`);
}) as typeof fetch;

// Next 라우트·페이지를 요청 범위 안에서 부른다(cookies()·after() 가 요청 밖이면 던진다).
async function inRequest<T>(route: string, run: () => Promise<T>): Promise<T> {
  const { workAsyncStorage } = await import("next/dist/server/app-render/work-async-storage.external.js");
  const tasks: unknown[] = [];
  const store = { route, forceStatic: true, dynamicShouldError: false, afterContext: { after: (task: unknown) => { tasks.push(task); } } };
  const result = await workAsyncStorage.run(store as never, run);
  for (const task of tasks) await (typeof task === "function" ? (task as () => Promise<unknown>)() : task);
  return result;
}

// ── 3. 검사 ──────────────────────────────────────────────────────────────────────────────────
const checks: { name: string; pass: boolean; detail?: string }[] = [];
function check(name: string, pass: boolean, detail?: unknown) {
  checks.push({ name, pass, ...(detail === undefined ? {} : { detail: typeof detail === "string" ? detail : JSON.stringify(detail) }) });
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${!pass && detail !== undefined ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
}
const BAD_TEXT = /undefined|NaN|\[object Object\]|null(?![가-힣])/;
const FBP = "fb.1.1766300000000.1234567890";
const EMAIL = "wealth-buyer@example.com";
const BUYER = { name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false, gender: "female" as const, calendar: "solar" as const };
const WEALTH_PRODUCT = "5f0c2d6a-1e1b-4d8e-9a43-1d7b0b8f9e01";

async function main() {
  const { NextRequest } = await import("next/server");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  const { birthCacheKey } = await import("../src/lib/saju/analysis-cache");
  const { countPendingChapters, hasRealInterpretation } = await import("../src/lib/saju/chapters");
  const { gradeRequestQuote, GRADE_WEALTH_SKU } = await import("../src/lib/saju/grade-upsell");
  const { wealthOrderBody } = await import("../src/lib/saju/wealth-order");
  const W = await import("../src/lib/saju/wealth-result");
  const { buildMetaEvent } = await import("../src/lib/purchase-tracking");
  const createRoute = await import("../src/app/api/orders/create/route");
  const confirmRoute = await import("../src/app/api/orders/confirm/route");
  const resultPage = (await import("../src/app/results/[resultId]/page")).default;
  type Analysis = import("../src/lib/saju/saju-api").SajuAnalysisResponse;

  const full = JSON.parse(await readFile("scripts/fixtures/wealth-full-analysis.json", "utf8")) as Analysis;
  const demo = JSON.parse(await readFile("scripts/fixtures/grade-demo-analysis.json", "utf8")) as Analysis;

  // 3-1. 글 자체 — 8부·한 줄 결론 8개·숫자 카드 8장, 자리표시·빈 값 없음, 저장 형식 왕복
  const input = W.wealthInputFromRow({ name: BUYER.name, birth_date: BUYER.birthDate, birth_time: `${BUYER.birthTime}:00`,
    time_unknown: false, gender: BUYER.gender, calendar: BUYER.calendar });
  const myeongsik = ganjiToMyeongsik(full)!;
  const composed = W.composeWealthResult(input, full, W.wealthViewFor(input, full, myeongsik));
  const oneLiners = W.wealthOneLiners(composed.facts);
  check("8부 · 한 줄 결론 8개 · 장마다 말풍선과 할 일", composed.chapters.length === 8 && oneLiners.length === 8 && oneLiners.every((s) => s.length >= 12) && composed.chapters.every((c) => c.bubble && c.todo),
    { chapters: composed.chapters.length, oneLiners: oneLiners.length });
  check("본문·한 줄에 빈 값(undefined·NaN·null) 없음", !BAD_TEXT.test(composed.markdown), composed.markdown.match(BAD_TEXT)?.[0]);
  check("자리표시(준비 중·TBD) 없음 · pending 0", !/준비\s*중|곧\s*나와요|TBD|플레이스홀더/i.test(composed.markdown) && countPendingChapters(composed.markdown) === 0 && hasRealInterpretation(composed.markdown));
  const parsed = W.parseWealthMarkdown(composed.markdown);
  check("저장 형식 왕복(md → 8장·제목·한 줄·문단 그대로)", parsed.length === 8 && parsed.every((ch, i) =>
    ch.no === i + 1 && ch.title === composed.chapters[i].title && ch.oneLine === oneLiners[i] &&
    ch.bubble === composed.chapters[i].bubble && ch.todo === composed.chapters[i].todo && (ch.lines?.length ?? 0) === composed.chapters[i].lines.length &&
    JSON.stringify(ch.paragraphs) === JSON.stringify(composed.chapters[i].paragraphs)));
  check("명식이 같으면 같은 글(결정론)", W.composeWealthResult(input, full, W.wealthViewFor(input, full, myeongsik)).markdown === composed.markdown);
  const samples = [
    { birthDate: "1994-06-01", birthTime: null, timeUnknown: true, gender: "female", calendar: "solar" },
    { birthDate: "1988-11-23", birthTime: "14:15", timeUnknown: false, gender: "male", calendar: "solar" },
    { birthDate: "1979-03-08", birthTime: null, timeUnknown: true, gender: "male", calendar: "lunar" },
  ] as const;
  const demoMs = ganjiToMyeongsik(demo)!;
  const sparseOk = samples.every((s) => {
    const r = W.composeWealthResult(s, demo, W.wealthViewFor(s, demo, demoMs));
    return r.chapters.length === 8 && !BAD_TEXT.test(r.markdown);
  });
  check("분석값이 빈약한 명식 3개도 빈 값 없이 8부", sparseOk);
  const lengths = composed.chapters.map((ch, i) => {
    const text = ch.paragraphs.join("\n");
    return { no: ch.no, title: ch.title, paragraphs: ch.paragraphs.length, withSpaces: text.length, withoutSpaces: text.replace(/\s/g, "").length, oneLine: oneLiners[i] };
  });
  const total = { withSpaces: lengths.reduce((n, l) => n + l.withSpaces, 0), withoutSpaces: lengths.reduce((n, l) => n + l.withoutSpaces, 0), markdown: composed.markdown.length };
  check("1~7부 글 두 문단 이상 · 8부 달력 열두 줄 · 6부 다섯 해 줄", lengths.slice(0, 7).every((l) => l.paragraphs >= 2 && l.withoutSpaces >= 120) &&
    composed.chapters[7].lines.length === 12 && composed.chapters[5].lines.length === 5, lengths.map((l) => l.withoutSpaces));
  // 두 결과지를 다 산 손님이 서로 다른 「가장 큰 해」를 보지 않게 — 견본 명식 셋으로 등급 계산값과 맞춘다
  const { buildGradeFacts } = await import("../src/lib/saju-grade/paid/facts");
  const { buildSajuGrade } = await import("../src/lib/saju/grade");
  for (const [file, birthDate, birthTime] of [["saju-grade-15jang", "1993-04-17", "14:20"], ["grade-siksang-1978", "1978-08-14", null], ["grade-inseong-1968", "1968-08-21", "06:10"]] as const) {
    const a = JSON.parse(await readFile(`scripts/fixtures/${file}-analysis.json`, "utf8")) as Analysis;
    const who = { birthDate, birthTime, timeUnknown: !birthTime, gender: "female" as const, calendar: "solar" as const };
    const view = W.wealthViewFor(who, a, ganjiToMyeongsik(a)!);
    const mine = W.computeWealthResultFacts(who, a, view);
    const g = buildGradeFacts({ analysis: a, grade: buildSajuGrade({ analysis: a, view, ...who }), input: { name: null, ...who }, now: new Date("2026-12-26T12:00:00+09:00") });
    const bad = g.wealth.leakYears.filter((y) => mine.fiveYears.find((m) => m.year === y.year)?.tone === "in");
    check(`큰 해·새는 해가 등급 결과지와 같음(${file})`, mine.best === g.wealth.best?.year && !bad.length, { mine: mine.best, grade: g.wealth.best?.year, bad });
  }
  check("크게 벌리는 해 2개 = 6부 본문 기간(2027~2031) 안", composed.facts.years.length === 2 && composed.facts.years.every((y) => /^20(2[7-9]|3[01])년/.test(y.label)),
    composed.facts.years.map((y) => y.label));
  check("들어오는 달 3 · 새는 달은 들어오는 달과 안 겹침", composed.facts.top.length === 3 && composed.facts.bad.every((b) => !composed.facts.top.some((t) => t.label === b.label)),
    { top: composed.facts.top.map((m) => m.label), bad: composed.facts.bad.map((m) => m.label) });

  // 3-2. 가짜 DB 준비 — 상품 행(0018 이 켠 상태)과 무료 단계에서 데워진 만세력 캐시
  db.table("products").push({ id: WEALTH_PRODUCT, slug: GRADE_WEALTH_SKU, name: "재물운 사주", price: 14900, is_active: true, is_addon: true, bundle_slugs: null, compare_at_price: null });
  // 명과학 묶음 넷(0020 이 넣는 행) — 카드는 스위치가 켜져 있고 이 넷이 다 켜져 있을 때만 나온다(lib/mg-sale.ts)
  const { MG_PACKS } = await import("../src/config/myeonggwa");
  for (const p of MG_PACKS) db.table("products").push({ id: randomUUID(), slug: p.slug, name: p.name, price: p.price, is_active: true, is_addon: true, bundle_slugs: null, compare_at_price: null });
  db.table("saju_analysis_cache").push({ birth_key: birthCacheKey({ birthYear: "1993", birthMonth: "4", birthDay: "17", birthHour: "14", birthMinute: "20", calendarType: "양력", gender: "female" }, []), analysis: full });

  const quote = gradeRequestQuote({ sku: GRADE_WEALTH_SKU });
  check("서버 견적 = 14,900원", !!quote && !quote.conflict && quote.price === 14900, quote);
  const post = (path: string, body: unknown, route: string, handler: (r: InstanceType<typeof NextRequest>) => Promise<Response>) =>
    inRequest(route, () => handler(new NextRequest(`https://myeongunrok.com${path}`, {
      method: "POST", body: JSON.stringify(body),
      headers: { "content-type": "application/json", cookie: `_fbp=${FBP}`, "user-agent": "W13-test/1.0 (iPhone)" },
    })));
  const create = (body: unknown) => post("/api/orders/create", body, "/api/orders/create", createRoute.POST);
  const confirm = (body: unknown) => post("/api/orders/confirm", body, "/api/orders/confirm", confirmRoute.POST);
  const orderBody = wealthOrderBody(BUYER, 14900, EMAIL);

  // 3-3. 주문 생성 — 막혀야 할 것 먼저
  db.table("products")[0].is_active = false;
  let res = await create(orderBody);
  check("상품 행이 꺼져 있으면 503 CHECKOUT_NOT_CONFIGURED(0018 실행 전 = 지금 운영)", res.status === 503 && (await res.json()).code === "CHECKOUT_NOT_CONFIGURED");
  db.table("products")[0].is_active = true;
  res = await create({ ...orderBody, displayedAmount: 12900 });
  check("화면 금액이 견적과 다르면 409 PRICE_MISMATCH", res.status === 409 && (await res.json()).code === "PRICE_MISMATCH");
  res = await create({ ...orderBody, birthDate: "1993-02-30" });
  check("없는 날짜는 400(결제 전에 막음)", res.status === 400);
  res = await create(wealthOrderBody(BUYER, 14900, null));
  check("비회원인데 이메일이 없으면 400", res.status === 400 && /이메일/.test((await res.json()).error ?? ""));
  check("막힌 요청들은 주문을 하나도 안 만듦", db.table("orders").length === 0);

  // 3-4. 주문 생성 — 정상
  res = await create(orderBody);
  const created = (await res.json()) as { orderId: string; amount: number };
  check("주문 생성 200 · 청구액 14,900", res.status === 200 && created.amount === 14900 && /^ord_/.test(created.orderId), created);
  const order = db.table("orders").find((o) => o.order_id === created.orderId)!;
  const inputRow = db.table("saju_inputs").find((r) => r.order_id === order?.id);
  check("orders 행: 재물운 상품·14,900·pending·비회원 이메일", order?.product_id === WEALTH_PRODUCT && order.amount === 14900 && order.status === "pending" && order.guest_email === EMAIL && order.user_id == null);
  check("명식 그대로 저장(재입력 없음)", inputRow?.birth_date === BUYER.birthDate && inputRow?.birth_time === BUYER.birthTime && inputRow?.time_unknown === false && inputRow?.gender === "female" && inputRow?.calendar === "solar" && inputRow?.name === "검수", inputRow);
  const ledger = () => db.table("purchase_tracking").find((r) => r.order_id === order.id)!;
  check("결제 전 맥락 기록(운영·fbp)", ledger()?.state === "checkout" && (ledger()?.context as Row)?.environment === "production" && (ledger()?.context as Row)?.fbp === FBP);
  res = await create(orderBody);
  const again = (await res.json()) as { orderId: string; amount: number };
  check("30분 안에 다시 누르면 같은 주문 재사용(이중 주문 없음)", again.orderId === created.orderId && db.table("orders").length === 1);

  // 3-5. 결제 승인
  res = await confirm({ paymentKey: "tpk_w13_fake", orderId: created.orderId, amount: 100, purchaseTrackingVersion: 2 });
  check("금액을 바꾼 승인 요청은 400, 토스 호출 0", res.status === 400 && tossCalls.length === 0);
  res = await confirm({ paymentKey: "tpk_w13_fake", orderId: created.orderId, amount: 14900, purchaseTrackingVersion: 2 });
  const confirmed = (await res.json()) as { resultId: string; productSlug: string; purchase: import("../src/lib/purchase-event").PurchaseReceipt | null; pending?: boolean; reason?: string };
  check("승인 200 · 결과지 id · productSlug", res.status === 200 && !!confirmed.resultId && confirmed.productSlug === GRADE_WEALTH_SKU, confirmed);
  check("토스 승인 1회 · 14,900", tossCalls.length === 1 && tossCalls[0].amount === 14900 && tossCalls[0].orderId === created.orderId);
  check("orders paid · paid_at · 결제키", order.status === "paid" && !!order.paid_at && order.toss_payment_key === "tpk_w13_fake");

  // 3-6. 결과 저장
  const saved = db.table("saju_results").filter((r) => r.order_id === order.id);
  const row = saved[0];
  check("saju_results 1행 · 상품 slug · 규칙 기반 표시(rules / wealth-story-v2)", saved.length === 1 && row.product_slug === GRADE_WEALTH_SKU && row.llm_provider === W.WEALTH_RULES_PROVIDER && row.llm_model === W.WEALTH_RULES_MODEL && row.id === confirmed.resultId,
    saved.map((r) => ({ slug: r.product_slug, provider: r.llm_provider, model: r.llm_model })));
  check("저장 본문 = 같은 명식으로 바로 조립한 글", row.interpretation_md === composed.markdown);
  check("원국·분석값 같이 저장(화면 숫자 카드 재계산용)", !!row.myeongsik && !!row.raw_analysis);
  check("AI·만세력·메일 외부 호출 0", blocked.length === 0, blocked);

  // 3-7. 열람 — 실제 /results/[resultId] 페이지 함수를 그린다(비회원 = 링크로 열림)
  const pageEl = (await inRequest("/results/[resultId]", () => resultPage({ params: Promise.resolve({ resultId: confirmed.resultId }) }))) as ReactNS.ReactElement<Row>;
  const screenEl = await inRequest("/results/[resultId]", async () => (pageEl.type as (p: Row) => Promise<ReactNS.ReactElement>)(pageEl.props));
  const html = renderToStaticMarkup(screenEl);
  const count = (re: RegExp) => (html.match(re) ?? []).length;
  check("결과 화면: 8부 · 한 줄 결론 8 · 숫자 카드 8", count(/data-testid="wealth-chapter"/g) === 8 && count(/data-wealth-one-line/g) === 8 && count(/data-wealth-card/g) === 8,
    { chapters: count(/data-testid="wealth-chapter"/g), oneLines: count(/data-wealth-one-line/g), cards: count(/data-wealth-card/g) });
  const viewFacts = W.computeWealthResultFacts(input, row.raw_analysis as Analysis, W.wealthViewFor(input, row.raw_analysis as Analysis, row.myeongsik as typeof myeongsik));
  check("화면 숫자(다시 계산) = 저장 때 한 줄 결론의 숫자", JSON.stringify(W.wealthOneLiners(viewFacts)) === JSON.stringify(oneLiners));
  const plain = html.replace(/<[^>]+>/g, " ");
  check("결과 화면에 점수·들어오는 달", plain.includes(String(viewFacts.score)) && viewFacts.top.every((m) => plain.includes(m.label.match(/(\d{1,2})월/)?.[0] ?? m.label)));
  check("결과 화면에 빈 값·자리표시 없음", !/undefined|NaN|준비\s*중/.test(plain));
  const monthsIn = (line: string) => [...new Set(line.match(/\d{1,2}월/g) ?? [])].join(" · ");
  check("「바쁘면 여기만」 달 순서 = 한 줄 결론 순서(들어오는 달·새는 달)", plain.includes(monthsIn(oneLiners[1])) && plain.includes(monthsIn(oneLiners[6])),
    { top: monthsIn(oneLiners[1]), bad: monthsIn(oneLiners[6]) });
  let missing = "";
  try {
    await inRequest("/results/[resultId]", () => resultPage({ params: Promise.resolve({ resultId: randomUUID() }) }));
  } catch (e) {
    missing = String((e as { digest?: string }).digest ?? e);
  }
  check("없는 결과지 id 는 404", missing.includes("404"), missing);

  // 3-8. 구매 신호 — 서버(영수증·CAPI)
  const receipt = confirmed.purchase;
  check("서버 영수증: slug saju-grade-wealth · value 14,900 · KRW", !!receipt && receipt.slug === GRADE_WEALTH_SKU && receipt.value === 14900 && receipt.currency === "KRW", receipt);
  check("구매 장부: paid 로 바뀔 때 14,900·slug 기록", ledger().amount === 14900 && ledger().product_slug === GRADE_WEALTH_SKU && !!ledger().paid_at);
  const capiEvent = capiBodies[0]?.data?.[0] as { event_name?: string; event_id?: string; custom_data?: Row; user_data?: Row } | undefined;
  check("CAPI 1건 전송: Purchase · content_ids [saju-grade-wealth] · value 14,900", capiBodies.length === 1 && capiEvent?.event_name === "Purchase" &&
    JSON.stringify(capiEvent?.custom_data?.content_ids) === JSON.stringify([GRADE_WEALTH_SKU]) && capiEvent?.custom_data?.value === 14900 && capiEvent?.custom_data?.currency === "KRW", capiEvent?.custom_data);
  check("CAPI 매칭값 fbp 포함 · 장부 sent", (capiEvent?.user_data as Row | undefined)?.fbp === FBP && ledger().state === "sent", { state: ledger().state, last_error: ledger().last_error });
  const rebuilt = buildMetaEvent(ledger() as never);
  check("CAPI event_id = 브라우저 영수증 eventId(중복 제거)", rebuilt?.event_id === receipt?.eventId && capiEvent?.event_id === receipt?.eventId);

  // 3-9. 같은 승인 다시(새로고침·웹훅) — 결과·전송 하나씩 그대로
  res = await confirm({ paymentKey: "tpk_w13_fake", orderId: created.orderId, amount: 14900, purchaseTrackingVersion: 2 });
  const repeat = (await res.json()) as { resultId: string; alreadyPaid?: boolean };
  check("재승인은 alreadyPaid · 같은 결과지 · 토스·CAPI 추가 호출 0", repeat.alreadyPaid === true && repeat.resultId === confirmed.resultId && tossCalls.length === 1 && capiBodies.length === 1 &&
    db.table("saju_results").length === 1);

  // 3-10. 구매 신호 — 브라우저 픽셀(결제 성공 화면의 trackConfirmedPurchase 그대로)
  const fbq: unknown[][] = [];
  const beacons: string[] = [];
  const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k) }; };
  const g = globalThis as unknown as Row;
  const saved_env = process.env.NODE_ENV;
  Object.assign(g, { localStorage: memory(), sessionStorage: memory(), document: { cookie: "", referrer: "" },
    location: { pathname: "/checkout/success", hostname: "myeongunrok.com", search: `?paymentKey=tpk_w13_fake&orderId=${created.orderId}&amount=14900`, href: "https://myeongunrok.com/checkout/success" },
    fbq: (...args: unknown[]) => { fbq.push(args); } });
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { sendBeacon: (_u: string, blob: Blob) => { void blob.text().then((t) => beacons.push(t)); return true; }, userAgent: "W13-test" } });
  g.window = globalThis;
  (process.env as Record<string, string>).NODE_ENV = "production";
  try {
    const { trackConfirmedPurchase } = await import("../src/lib/analytics");
    const sent = trackConfirmedPurchase(receipt!);
    const call = fbq.find((c) => c[1] === "Purchase");
    check("브라우저 Purchase: content_ids [saju-grade-wealth] · value 14,900 · eventID 같음", sent && !!call &&
      JSON.stringify((call[2] as Row).content_ids) === JSON.stringify([GRADE_WEALTH_SKU]) && (call[2] as Row).value === 14900 &&
      (call[2] as Row).currency === "KRW" && (call[3] as Row)?.eventID === receipt!.eventId, fbq);
    const sentAgain = trackConfirmedPurchase(receipt!);
    check("같은 화면을 다시 열어도 픽셀 1회", sentAgain && fbq.filter((c) => c[1] === "Purchase").length === 1);
    await new Promise((r) => setTimeout(r, 20));
    check("자체 분석 purchase 1건(slug·금액)", beacons.filter((b) => b.includes('"event":"purchase"')).length === 1 && beacons.some((b) => b.includes(GRADE_WEALTH_SKU) && b.includes("14900")));
  } finally {
    delete g.window;
    (process.env as Record<string, string | undefined>).NODE_ENV = saved_env;
  }

  // 3-11. 출시 브랜치(W10 15장 + W13) — 사주 등급 결과지 /results/<id> 끝에 업셀 카드가 버튼 하나로 붙는지
  const { serializeGradeResult } = await import("../src/lib/saju-grade/paid/markdown");
  const { AppRouterContext } = await import("next/dist/shared/lib/app-router-context.shared-runtime");
  const gradeFixture = JSON.parse(await readFile("src/app/dev/saju-grade-result/fixtures/a.json", "utf8"));
  const GRADE_EMAIL = "grade-buyer@example.com";
  const gradeOrderId = randomUUID();
  const gradeResultId = randomUUID();
  const GRADE_PRODUCT = randomUUID();
  db.table("products").push({ id: GRADE_PRODUCT, slug: "saju-grade", name: "사주 등급 전체 풀이", price: 34900, is_active: false, is_addon: false, bundle_slugs: null, compare_at_price: null });
  db.table("orders").push({ id: gradeOrderId, order_id: "ord_grade_w13b", product_id: GRADE_PRODUCT, amount: 24900, status: "paid",
    paid_at: new Date().toISOString(), guest_email: GRADE_EMAIL, user_id: null, toss_payment_key: "tpk_grade_fake" });
  db.table("saju_inputs").push({ order_id: gradeOrderId, name: BUYER.name, birth_date: BUYER.birthDate, birth_time: `${BUYER.birthTime}:00`,
    time_unknown: false, gender: BUYER.gender, calendar: BUYER.calendar });
  db.table("saju_results").push({ id: gradeResultId, order_id: gradeOrderId, product_slug: "saju-grade", interpretation_md: serializeGradeResult(gradeFixture),
    // 운영처럼 만세력 응답을 같이 저장한다(W29 미리보기 한 줄이 이 값으로 계산된다 — 같은 손님의 재물운 분석값)
    myeongsik: row.myeongsik, raw_analysis: row.raw_analysis, llm_provider: "anthropic", llm_model: "fixture", created_at: new Date().toISOString() });
  const gradeEl = (await inRequest("/results/[resultId]", () => resultPage({ params: Promise.resolve({ resultId: gradeResultId }) }))) as ReactNS.ReactElement;
  const fakeRouter = { push: () => {}, replace: () => {}, prefetch: () => {}, back: () => {}, forward: () => {}, refresh: () => {} };
  const gradeHtml = renderToStaticMarkup(ReactNS.createElement(AppRouterContext.Provider, { value: fakeRouter as never }, gradeEl));
  const letterEnd = gradeHtml.indexOf("재물운은 따로 더 봐 줄게");
  const cardAt = gradeHtml.indexOf('data-wealth-upsell="grade-result-end"');
  check("사주 등급 결과지: 15장 + 편지 「재물운은 따로 더 봐 줄게」 바로 다음에 업셀 카드", (gradeHtml.match(/data-chapter="/g) ?? []).length === 15 &&
    letterEnd > 0 && cardAt > letterEnd && gradeHtml.indexOf("<footer", letterEnd) > cardAt, { letterEnd, cardAt });
  check("업셀 카드: 주문 이메일이 있으니 입력칸 0 · 버튼 2(5장 뒤 · 끝) · 14,900원", !gradeHtml.includes("data-wealth-email") &&
    (gradeHtml.match(/data-wealth-buy/g) ?? []).length === 2 && gradeHtml.replace(/<[^>]+>/g, " ").includes("14,900"));
  // W29 — 돈 장(4·5장) 바로 뒤 가운데 카드 · 첫 줄 손님 해 · 1부 한 줄 미리보기 = 결제 뒤 결과지 1부 한 줄과 같은 글 · 흐린 줄엔 손님 달 없음
  const ch5At = gradeHtml.indexOf('data-chapter="5"');
  const ch6At = gradeHtml.indexOf('data-chapter="6"');
  const midAt = gradeHtml.indexOf('data-wealth-upsell="grade-result-mid"');
  check("W29 가운데 카드: 5장 뒤 · 6장 앞에 1개(mid)", ch5At > 0 && midAt > ch5At && midAt < ch6At &&
    (gradeHtml.match(/data-wealth-upsell="grade-result-mid"/g) ?? []).length === 1 && gradeHtml.includes('data-wealth-variant="mid"'), { ch5At, midAt, ch6At });
  const { gradeLeakYears, gradeMoneyYear } = await import("../src/lib/saju-grade/paid/money-year");
  const moneyYear = gradeMoneyYear(gradeFixture);
  const leakYears = gradeLeakYears(gradeFixture);
  const gradePlain = gradeHtml.replace(/<[^>]+>/g, "");
  const ch5Line = (gradeFixture.parts as { chapters: { no: number; one_line: string }[] }[]).flatMap((p) => p.chapters).find((c) => c.no === 5)!.one_line;
  check("W29 끝 카드 첫 줄: 4장 「돈이 크게 붙는 해」(저장값)", moneyYear != null && (gradeHtml.match(/data-wealth-hook="year"/g) ?? []).length === 1 &&
    gradePlain.includes(`4장에서 ${moneyYear}년에 돈이 크게 붙는다 했지.`), { moneyYear });
  // 12/22 대장: 5장 바로 뒤 카드가 4장 「붙는 해」를 말하면, 바로 위 5장이 같은 해를 「새는 해」로 말할 때 헷갈린다 → 5장 새는 해를 받는다
  const midText = gradeHtml.slice(midAt, gradeHtml.indexOf("</section>", midAt)).replace(/<[^>]+>/g, "");
  check("W29 가운데 카드 첫 줄: 5장 「새는 해」(5장 한 줄 결론의 해) · 「붙는」 말 없음", leakYears.length > 0 && leakYears.every((y) => ch5Line.includes(`${y}년`)) &&
    midText.includes(`${leakYears.map((y) => `${y}년`).join("·")}, 새는 해는 방금 봤지.`) && !midText.includes("붙는") && gradeHtml.includes('data-wealth-hook="leak"'),
    { leakYears, ch5Line, mid: midText.slice(0, 90) });
  const { wealthUpsellBubble } = await import("../src/lib/saju/wealth-upsell-copy");
  check("W29 가운데 카드: 5장에 해가 없으면 숫자 없이 「새는 해는 방금 봤지.」", wealthUpsellBubble({ placement: "grade-result-mid", variant: "mid", hook: { year: 2030, leakYears: [] } })[0] === "새는 해는 방금 봤지.");
  const peeks = [...gradeHtml.matchAll(/data-wealth-peek[^>]*>(?:<mark[^>]*>)?([^<]+)</g)].map((m) => m[1]);
  check("W29 미리보기 1부 한 줄 = 재물운 결과지 1부 한 줄 결론(같은 글) · 두 카드", peeks.length === 2 && peeks.every((p) => p === oneLiners[0]), { peeks, first: oneLiners[0] });
  const blurs = [...gradeHtml.matchAll(/data-wealth-blur[^>]*>([^<]+)</g)].map((m) => m[1]);
  check("W29 흐린 줄: 달은 ○로 가림(손님 달·숫자 0)", blurs.length === 3 && blurs.every((b) => b.includes("○월") && !/\d/.test(b)), blurs);
  const cardTexts = [...gradeHtml.matchAll(/data-wealth-upsell="[^"]+"[\s\S]*?<\/section>/g)].map((m) => m[0].replace(/<[^>]+>/g, " "));
  check("W29 카드 글: 할인율·마감 시각 없음 · 14,900원 그대로", cardTexts.length === 2 && cardTexts.every((t) => !/\d+\s*%|마감|남은 시간|오늘만|\d{1,2}:\d{2}/.test(t) && t.includes("14,900원")), cardTexts.map((t) => t.slice(0, 80)));
  if (SERVE_PORT) console.log(`__W13B_GRADE__ result=${gradeResultId}`);

  // W29 — 만세력 응답이 없는 옛 결과(raw_analysis null): 카드는 그대로 두 자리, 1부도 잠금(미리보기 0)
  const oldResultId = randomUUID();
  db.table("saju_results").push({ id: oldResultId, order_id: gradeOrderId, product_slug: "saju-grade", interpretation_md: serializeGradeResult(gradeFixture),
    myeongsik: row.myeongsik, raw_analysis: null, llm_provider: "anthropic", llm_model: "fixture", created_at: new Date().toISOString() });
  const oldHtml = renderToStaticMarkup(ReactNS.createElement(AppRouterContext.Provider, { value: fakeRouter as never },
    (await inRequest("/results/[resultId]", () => resultPage({ params: Promise.resolve({ resultId: oldResultId }) }))) as ReactNS.ReactElement));
  check("W29 옛 결과(분석값 없음): 카드 두 자리 · 미리보기 0 · 1부 잠금", (oldHtml.match(/data-wealth-buy/g) ?? []).length === 2 &&
    !oldHtml.includes("data-wealth-peek") && (oldHtml.match(/data-wealth-row="open"/g) ?? []).length === 0);

  // 12/29 고침4 — 명운록 명과학 길: 등급 결과지 끝은 작은 한 줄(값 없음, 재물운 카드 다음·바닥글 앞), 재물운 결과지 끝은 큰 카드(바닥글 다음).
  //   옛 결과(분석값 없음)·세트(사주 등급 + 재물운 묶음)로 산 결과지도 같은 자리에 하나씩 · 주소엔 명식 없음 · 재물운 카드 글은 그대로(위 W29 검사).
  const { MG_LINE_TEXT } = await import("../src/components/saju-grade/GradeMgCard");
  const mgBlock = (h: string, place: string) => { const at = h.indexOf(`data-mg-upsell="${place}"`); return at < 0 ? "" : h.slice(at, h.indexOf(place === "grade-result-line" ? "</nav>" : "</section>", at)); };
  const mgCount = (h: string) => (h.match(/data-mg-upsell="/g) ?? []).length;
  // 12/29 — 분석값이 있으면 끝 칸은 「지나온 해」 카드: 본인 해 두 줄 · 2027년 달은 가린 글자만(진짜 달 숫자 0) · 주소에 명식 없음
  const gradePastOk = (h: string) => {
    const at = h.indexOf('data-mg-upsell="grade-result-past"');
    const block = mgBlock(h, "grade-result-past");
    const text = block.replace(/<[^>]+>/g, " ");
    return mgCount(h) === 1 && at > h.indexOf('data-wealth-upsell="grade-result-end"') && at < h.indexOf("<footer", at) &&
      (block.match(/data-mg-past="20\d\d"/g) ?? []).length === 2 && !/\d월/.test(text) && /30,000원\s*부터/.test(text) &&
      block.includes('href="/products/myeonggwa?n=1"') && !block.includes(BUYER.birthDate) && !/\d+\s*%|마감|오늘만|자리/.test(text);
  };
  const gradeMgOk = (h: string) => {
    const at = h.indexOf('data-mg-upsell="grade-result-line"');
    const block = mgBlock(h, "grade-result-line");
    return mgCount(h) === 1 && at > h.indexOf('data-wealth-upsell="grade-result-end"') && at < h.indexOf("<footer", at) &&
      block.replace(/<[^>]+>/g, "").includes(MG_LINE_TEXT) && !/\d원|39,800/.test(block) && block.includes('href="/products/myeonggwa"');
  };
  const wealthMgOk = (h: string) => {
    const at = h.indexOf('data-mg-upsell="wealth-result-end"');
    const plainCard = mgBlock(h, "wealth-result-end").replace(/<[^>]+>/g, " ");
    return mgCount(h) === 1 && at > h.lastIndexOf("</footer>") && plainCard.includes("지나온 해가 맞으면,") && plainCard.includes("39,800원") &&
      plainCard.includes("내 지나온 해 보러 가기 →") && !plainCard.includes("명운록 보러 가기") && mgBlock(h, "wealth-result-end").includes('href="/products/myeonggwa"') &&
      !/\d+\s*%|마감|남은 수량|오늘만/.test(plainCard);
  };
  check("명과학 길 — 등급 결과지: 재물운 끝 카드 다음에 지나온 해 카드 하나 · 해 두 줄 · 달 숫자 없음", gradePastOk(gradeHtml), mgBlock(gradeHtml, "grade-result-past").replace(/<[^>]+>/g, " ").slice(0, 300));
  check("명과학 길 — 등급 옛 결과(분석값 없음)도 한 줄 하나", gradeMgOk(oldHtml));
  check("명과학 길 — 재물운 결과지: 바닥글 다음 큰 카드 하나 · 1번 제목 · 39,800원 · 「내 지나온 해 보러 가기 →」", wealthMgOk(html), mgBlock(html, "wealth-result-end").replace(/<[^>]+>/g, " ").slice(0, 200));
  const renderWealth = async (id: string) => {
    const el = (await inRequest("/results/[resultId]", () => resultPage({ params: Promise.resolve({ resultId: id }) }))) as ReactNS.ReactElement<Row>;
    return renderToStaticMarkup((await inRequest("/results/[resultId]", async () => (el.type as (p: Row) => Promise<ReactNS.ReactElement>)(el.props))) as ReactNS.ReactElement);
  };
  // 옛 재물운 결과(분석값 없음 → 숫자 카드를 못 만든 행): 8부 글은 그대로 · 숫자 카드 0 · 끝 카드 하나
  const oldWealthId = randomUUID();
  db.table("saju_results").push({ ...row, id: oldWealthId, raw_analysis: null, created_at: new Date().toISOString() });
  const oldWealthHtml = await renderWealth(oldWealthId);
  check("명과학 길 — 옛 재물운 결과(분석값 없음): 8부 · 숫자 카드 0 · 끝 카드 하나 · 빈 값 없음", (oldWealthHtml.match(/data-testid="wealth-chapter"/g) ?? []).length === 8 &&
    !oldWealthHtml.includes("data-wealth-card") && wealthMgOk(oldWealthHtml) && !/undefined|NaN/.test(oldWealthHtml.replace(/<[^>]+>/g, " ")));
  // 세트(사주 등급 + 재물운 묶음 saju-grade-wealth-pack) — 한 주문에 결과지 두 장
  const PACK_PRODUCT = randomUUID();
  const packOrderId = randomUUID();
  db.table("products").push({ id: PACK_PRODUCT, slug: "saju-grade-wealth-pack", name: "사주 등급 + 재물운", price: 44800, is_active: true, is_addon: false, bundle_slugs: ["saju-grade", GRADE_WEALTH_SKU], compare_at_price: null });
  db.table("orders").push({ id: packOrderId, order_id: "ord_pack_mg", product_id: PACK_PRODUCT, amount: 44800, status: "paid",
    paid_at: new Date().toISOString(), guest_email: GRADE_EMAIL, user_id: null, toss_payment_key: "tpk_pack_fake" });
  db.table("saju_inputs").push({ order_id: packOrderId, name: BUYER.name, birth_date: BUYER.birthDate, birth_time: `${BUYER.birthTime}:00`,
    time_unknown: false, gender: BUYER.gender, calendar: BUYER.calendar });
  const packGradeId = randomUUID(), packWealthId = randomUUID();
  db.table("saju_results").push({ id: packGradeId, order_id: packOrderId, product_slug: "saju-grade", interpretation_md: serializeGradeResult(gradeFixture),
    myeongsik: row.myeongsik, raw_analysis: row.raw_analysis, llm_provider: "anthropic", llm_model: "fixture", created_at: new Date().toISOString() });
  db.table("saju_results").push({ ...row, id: packWealthId, order_id: packOrderId, created_at: new Date().toISOString() });
  const packGradeHtml = renderToStaticMarkup(ReactNS.createElement(AppRouterContext.Provider, { value: fakeRouter as never },
    (await inRequest("/results/[resultId]", () => resultPage({ params: Promise.resolve({ resultId: packGradeId }) }))) as ReactNS.ReactElement));
  const packWealthHtml = await renderWealth(packWealthId);
  check("명과학 길 — 세트로 산 결과지: 등급 장은 지나온 해 카드 하나 · 재물운 장은 끝 카드 하나(8부 · 숫자 카드 8)", gradePastOk(packGradeHtml) &&
    (packGradeHtml.match(/data-chapter="/g) ?? []).length === 15 && wealthMgOk(packWealthHtml) && (packWealthHtml.match(/data-wealth-card/g) ?? []).length === 8);

  // 12/30 스위치 — 「카드가 보이는데 결제가 안 되는」 때가 없어야 한다: 스위치 끔 · 0020 안 넣음 · 묶음 하나 꺼짐이면 카드 셋·상품 화면·주문이 다 막힌다
  {
    const renderGrade = async (id: string) => renderToStaticMarkup(ReactNS.createElement(AppRouterContext.Provider, { value: fakeRouter as never },
      (await inRequest("/results/[resultId]", () => resultPage({ params: Promise.resolve({ resultId: id }) }))) as ReactNS.ReactElement));
    const mgPage = (await import("../src/app/products/myeonggwa/page")).default;
    const pageOpen = async () => { try { await inRequest("/products/myeonggwa", () => mgPage({ searchParams: Promise.resolve({}) })); return true; } catch (e) { if (/404|NOT_FOUND/.test(String((e as { digest?: string }).digest ?? e))) return false; throw e; } };
    const packRow = db.table("products").find((p) => p.slug === "mg-pack-1")!;
    const mgOrder = () => create({ productId: packRow.id, name: BUYER.name, birthDate: BUYER.birthDate, birthTime: BUYER.birthTime, timeUnknown: false, gender: BUYER.gender, calendar: BUYER.calendar, concerns: ["[권] 평생운"], displayedAmount: 30000 });
    const state = async () => ({ cards: mgCount(await renderGrade(gradeResultId)) + mgCount(await renderGrade(oldResultId)) + mgCount(await renderWealth(packWealthId)), page: await pageOpen(), order: (await mgOrder()).status });
    const on = await state();
    check("명과학 스위치 켬 + 묶음 넷 켜짐: 카드 3 · 상품 화면 열림 · 주문 200", on.cards === 3 && on.page && on.order === 200, on);
    packRow.is_active = false;
    const one = await state();
    check("명과학 묶음 하나가 꺼짐: 카드 0 · 상품 화면 404 · 주문 404", one.cards === 0 && !one.page && one.order === 404, one);
    packRow.is_active = true;
    const rows = db.table("products"), mgRows = rows.filter((p) => String(p.slug).startsWith("mg-"));
    for (const r of mgRows) rows.splice(rows.indexOf(r), 1);
    const none = await state();
    check("명과학 상품 행 없음(0020 실행 전 = 지금 운영): 스위치가 켜져도 카드 0 · 상품 화면 404 · 주문 404", none.cards === 0 && !none.page && none.order === 404, none);
    rows.push(...mgRows);
    // W75 — 명과학 판매는 켜져 있어도 산 뒤 카드 스위치(after-buy myeonggwa)가 꺼지면 결과지 끝 카드만 0(상품 화면·주문은 판매 스위치를 따른다)
    delete process.env.AFTER_BUY_PREVIEW;
    const cardOff = await state();
    check("W75 산 뒤 명과학 카드 스위치 끔: 카드 0 · 상품 화면·주문은 그대로(판매 스위치 따름)", cardOff.cards === 0 && cardOff.page && cardOff.order === 200, cardOff);
    delete process.env.MG_SALE_PREVIEW; // 아래 「기본」 = 판매 스위치·산 뒤 카드 스위치 둘 다 꺼짐(지금 운영)
    const off = await state();
    const offHtml = await renderGrade(gradeResultId);
    check("명과학 스위치 끔(기본 · 자식·귀신은 이 시험에서 꺼 둠): 카드 0 · 상품 화면 404 · 주문 404 · 재물운 카드 둘은 그대로", off.cards === 0 && !off.page && off.order === 404 &&
      (offHtml.match(/data-wealth-buy/g) ?? []).length === 2 && !offHtml.includes("data-grade-cross-sell"), off);
    process.env.MG_SALE_PREVIEW = "1";
    process.env.AFTER_BUY_PREVIEW = "myeonggwa";
  }

  // 3-12. 결제 대기 화면(/checkout/success) — 사주 등급 주문이면 15장 진행 표시 아래 재물운 카드(W13c)
  //       서버 렌더 = 대기(loading) 상태. 15장 결과 주소가 나오기 전이라 버튼은 잠겨 있어야 한다.
  const successPage = (await import("../src/app/checkout/success/page")).default;
  const renderSuccess = async (orderId: string, amount: string) => renderToStaticMarkup(ReactNS.createElement(AppRouterContext.Provider, { value: fakeRouter as never },
    (await inRequest("/checkout/success", () => successPage({ searchParams: Promise.resolve({ paymentKey: "tpk_fake", orderId, amount }) }))) as ReactNS.ReactElement));
  const waitHtml = await renderSuccess("ord_grade_w13b", "24900");
  const waitAt = waitHtml.indexOf("data-grade-analyzing");
  const waitCardAt = waitHtml.indexOf('data-wealth-upsell="grade-wait"');
  check("결제 대기 화면(사주 등급): 15장 진행 표시 아래 재물운 카드 1개 · 입력칸 0 · 14,900원 · 15장 전엔 버튼 잠금", waitAt >= 0 && waitCardAt > waitAt &&
    (waitHtml.match(/data-wealth-upsell=/g) ?? []).length === 1 && !waitHtml.includes("data-wealth-email") && (waitHtml.match(/data-wealth-buy/g) ?? []).length === 1 &&
    waitHtml.includes('data-wealth-hold="1"') && waitHtml.replace(/<[^>]+>/g, " ").includes("14,900"), { waitAt, waitCardAt });
  const otherWait = await renderSuccess(created.orderId, "14900");
  check("결제 대기 화면(재물운 주문): 재물운 카드 없음 — 사주 등급 주문에만", !otherWait.includes("data-wealth-upsell") && otherWait.length > 0);

  // ── 결과 ──
  const failures = checks.filter((c) => !c.pass);
  const summary = {
    lengths, total, oneLiners,
    calls: { toss: tossCalls.length, capi: capiBodies.length, blocked: blocked.length, postgrest: db.log.length },
    resultId: confirmed.resultId, orderId: created.orderId,
    checks: `${checks.length - failures.length}/${checks.length}`,
  };
  console.log(JSON.stringify(summary, null, 2));
  console.log(failures.length ? `__W13_FAIL__ ${failures.length}` : "__W13_OK__");
  if (failures.length) process.exitCode = 1;

  if (SERVE_PORT && !failures.length) {
    // 캡처용: 검사로 만든 주문·결과지가 들어 있는 같은 가짜 DB 를 HTTP 로 띄워 둔다(이 창을 닫으면 끝).
    http.createServer(async (req, resOut) => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
      const reply = await db.handle(new Request(`${SUPABASE}${req.url}`, { method: req.method, headers, body: req.method === "GET" || req.method === "HEAD" ? undefined : body }));
      resOut.writeHead(reply.status, Object.fromEntries(reply.headers));
      resOut.end(Buffer.from(await reply.arrayBuffer()));
    }).listen(SERVE_PORT, "127.0.0.1", () => console.log(`__W13_SERVING__ ${SUPABASE} result=${confirmed.resultId} order=${created.orderId}`));
  }
}

main().catch((e) => {
  console.error("__W13_FAIL__ 예외", e);
  process.exitCode = 1;
}).finally(() => {
  if (!SERVE_PORT) globalThis.fetch = realFetch;
});
