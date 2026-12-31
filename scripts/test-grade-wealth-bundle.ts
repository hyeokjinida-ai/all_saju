// W63 「재물운 같이 보기」 묶음 주문 — 등급 결제 화면에서 체크하고 산 주문이 운영 흐름 그대로 두 풀이를 받는지 검사한다.
//
//   값: 서버 견적 여섯 조합(34,900·24,900·19,900 × 같이/안 같이) · 위조(화면 금액·쿠폰·표시 직접 넣기) 거절
//   주문(/api/saju-grade/order) → 승인(/api/orders/confirm) → 등급·재물운 두 장 저장 → 메일 한 통(단추 둘)
//   순서: 승인 응답은 등급이 저장되는 즉시(재물운은 after 로 이어서) · 재물운이 느려도 등급 응답은 안 늦음 · 겹쳐 불려도 한 장·한 통
//   한쪽만 실패: 재물운 실패면 등급은 먼저 나감 → 복구가 재물운만 채움 · 등급 실패면 재물운은 저장 → 복구가 등급만
//   화면: 등급 결과지(재물운 사기 카드 대신 「재물운 보기」) · 대기 화면 · 재물운 결과지 「돌아가기」
//   돈: 구매 장부·CAPI·손익 = 실제 결제액 44,800 한 번
//
// 등급 15장 생성기(buildAndSaveGradePaid)만 가짜로 바꾼다(LLM 호출 0) — 저장은 운영과 같은 upsert 를 가짜 DB 에.
// 재물운 8부는 진짜 생성기(규칙 기반 · LLM 없음)를 그대로 쓴다. 만세력은 가짜 DB 캐시에서.
// 가짜 DB·토스·CAPI·메일은 test-grade-wealth-upsell.ts 의 것을 복사해 like·JSON 경로·숫자 id·쓰기 고장을 더했다.
// 네트워크: 그 밖으로 나가는 요청은 전부 막고 실패로 센다. 운영 DB·실결제·AI 호출 0회.
// 실행:   node node_modules/tsx/dist/cli.mjs scripts/test-grade-wealth-bundle.ts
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
const SUPABASE = SERVE_PORT ? `http://127.0.0.1:${SERVE_PORT}` : "https://w63-fake.supabase.test";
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
  META_CAPI_DIRECT_PURCHASE: "1", // 운영은 멈춰 있다(12/24). 여기서는 다시 켤 때를 위해 금액·내용이 맞는지 본다
  META_CAPI_ACCESS_TOKEN: "fake-capi-token",
  META_CAPI_API_VERSION: "v21.0",
  META_CAPI_START_AT: new Date(Date.now() - 3600_000).toISOString(),
  NEXT_PUBLIC_META_PIXEL_ID: "123456789012345",
  NEXT_PUBLIC_SAJU_GRADE_15JANG: "1", // 공용 주문 흐름(운영과 같게)
  RESEND_API_KEY: "re_fake", // 메일은 아래 가짜가 받는다(실제 발송 0)
  EMAIL_FROM: "명운록 <mail@example.invalid>",
});
for (const key of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "DEEPSEEK_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY", "TOSS_API_SECRET_KEY"]) {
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
  // 「props->>order」 같은 JSON 경로(한 단계)
  const v = col.includes("->>") ? (row[col.split("->>")[0]] as Row | null | undefined)?.[col.split("->>")[1]] ?? null : row[col];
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
    case "like": case "ilike": {
      const re = new RegExp(`^${unquote(raw).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, "[\\s\\S]*")}$`, op === "ilike" ? "i" : "");
      r = v != null && re.test(String(v)); break;
    }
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
  seq = 0;
  /** 시험용 고장 — true 를 돌려주는 줄은 쓰기를 거절한다(저장 실패 흉내) */
  failWrite: ((name: string, row: Row) => boolean) | null = null;
  /** 시험용 느림 — 돌려준 밀리초만큼 쓰기 전에 기다린다(느린 저장 흉내) */
  delayWrite: ((name: string, row: Row) => number) | null = null;
  table(name: string): Row[] {
    if (!this.tables.has(name)) this.tables.set(name, []);
    return this.tables.get(name)!;
  }
  withDefaults(name: string, raw: Row): Row {
    const now = new Date().toISOString();
    const base: Row = PRIMARY_KEY[name] ? {} : { id: name === "analytics_events" ? ++this.seq : randomUUID(), created_at: now };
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
        if (this.failWrite?.(name, raw)) return json({ code: "XX000", message: "가짜 저장 실패" }, 500);
        const wait = this.delayWrite?.(name, raw) ?? 0;
        if (wait) await new Promise((r) => setTimeout(r, wait));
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
const mails: { to: string | string[]; subject: string; html: string }[] = [];
const mailKeys = new Set<string>();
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
  if (url.href === "https://api.resend.com/emails") {
    // Resend 처럼 같은 Idempotency-Key 는 다시 보내지 않는다(겹치면 409 → deliverResultMail 이 dup 으로 받는다)
    const key = req.headers.get("idempotency-key");
    if (key && mailKeys.has(key)) return json({ name: "concurrent_idempotent_requests" }, 409);
    if (key) mailKeys.add(key);
    mails.push((await req.json()) as { to: string | string[]; subject: string; html: string });
    return json({ id: `mail_${mails.length}` });
  }
  if (url.hostname === "graph.facebook.com") {
    capiBodies.push((await req.json()) as { data: Row[]; access_token: string });
    return json({ events_received: 1, fbtrace_id: "fake" });
  }
  blocked.push(`${req.method} ${url.host}${url.pathname}`);
  throw new Error(`외부 네트워크 차단: ${url.host}`);
}) as typeof fetch;

// Next 라우트·페이지를 요청 범위 안에서 부른다(cookies()·after() 가 요청 밖이면 던진다).
// between: 응답이 나간 순간(after() 로 미룬 일이 돌기 전)에 부른다 — 「응답 때 무엇이 이미 있었나」를 본다.
async function inRequest<T>(route: string, run: () => Promise<T>, between?: (result: T) => unknown): Promise<T> {
  const { workAsyncStorage } = await import("next/dist/server/app-render/work-async-storage.external.js");
  const tasks: unknown[] = [];
  const store = { route, forceStatic: true, dynamicShouldError: false, afterContext: { after: (task: unknown) => { tasks.push(task); } } };
  const result = await workAsyncStorage.run(store as never, run);
  if (between) await between(result);
  for (const task of tasks) await (typeof task === "function" ? (task as () => Promise<unknown>)() : task);
  return result;
}

// ── 3. 검사 ──────────────────────────────────────────────────────────────────────────────────
const checks: { name: string; pass: boolean; detail?: string }[] = [];
function check(name: string, pass: boolean, detail?: unknown) {
  checks.push({ name, pass, ...(detail === undefined ? {} : { detail: typeof detail === "string" ? detail : JSON.stringify(detail) }) });
  console.log(`${pass ? "PASS" : "FAIL"} ${name}${!pass && detail !== undefined ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
}

// ── 4. 등급 15장 생성기만 가짜로(LLM 0) — generate-result 가 불러가기 전에 바꿔 끼운다 ─────────────────
const gradeGen = { fail: false, calls: 0, md: "" };
const fakeGradeSave = {
  GRADE_PAID_SLUG: "saju-grade",
  async buildAndSaveGradePaid(args: { service: import("@supabase/supabase-js").SupabaseClient; orderUuid: string; chart: { myeongsik: unknown; rawAnalysis: unknown };
    input?: { birth_date: string; concerns?: string[] | null } }) {
    gradeGen.calls++;
    if (gradeGen.fail) return { ok: false as const, reason: "llm" as const, detail: "가짜 등급 실패" };
    // W70 — 진짜 save.ts 처럼 「가족 풀이」 표시 + 관계 표시로 읽는 사람(부모·식구)을 정하고, 장마다 「해 줄 한 가지」를 붙인 판을 저장한다(AI 0)
    let md = gradeGen.md;
    const concerns = args.input?.concerns ?? [];
    const { isFamilyReading } = await import("../src/lib/saju/grade-wealth-addon");
    if (isFamilyReading(concerns)) {
      const fv = await import("../src/lib/saju-grade/family-voice");
      const { parseGradeResult, serializeGradeResult } = await import("../src/lib/saju-grade/paid/markdown");
      const r = parseGradeResult(md)!;
      r.family = fv.familyVoice({ relation: fv.familyRelationOf(concerns), birthDate: args.input!.birth_date });
      for (const p of r.parts) for (const c of p.chapters) if (!c.pending) c.help = "다 끝낸 날엔 잘했다고 한마디 해 주세요";
      md = serializeGradeResult(r);
    }
    const { data, error } = await args.service.from("saju_results").upsert({
      order_id: args.orderUuid, product_slug: "saju-grade", myeongsik: args.chart.myeongsik as never, interpretation_md: md,
      llm_provider: "fake", llm_model: "fake-grade", raw_analysis: args.chart.rawAnalysis as never,
    }, { onConflict: "order_id,product_slug" }).select("id").single();
    if (error || !data) return { ok: false as const, reason: "save" as const, detail: error?.message };
    return { ok: true as const, resultId: data.id as string, pending: 0 };
  },
};
{
  const M = Module as unknown as { _load: (request: string, parent: unknown, isMain: boolean) => unknown };
  const load = M._load;
  M._load = function (this: unknown, request: string, parent: unknown, isMain: boolean) {
    if (/saju-grade[\\/]paid[\\/]save(\.ts)?$/.test(request)) return fakeGradeSave;
    return load.call(this, request, parent, isMain);
  };
}

const FBP = "fb.1.1766300000000.1234567890";
const BUYER = { name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false, gender: "female" as const, calendar: "solar" as const };
const GRADE_PRODUCT = randomUUID();
const WEALTH_PRODUCT = randomUUID();

async function main() {
  const { NextRequest } = await import("next/server");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { AppRouterContext } = await import("next/dist/shared/lib/app-router-context.shared-runtime");
  const { birthCacheKey } = await import("../src/lib/saju/analysis-cache");
  const { gradeWealthAddonQuote, GRADE_WEALTH_ADDON_PRICE, GRADE_WEALTH_SKU } = await import("../src/lib/saju/grade-upsell");
  const { GRADE_WEALTH_ADDON_TAG, hasGradeWealthAddon, resultLinksByOrder } = await import("../src/lib/saju/grade-wealth-addon");
  const { issueGradeCoupon } = await import("../src/lib/saju-grade/coupon");
  const { serializeGradeResult } = await import("../src/lib/saju-grade/paid/markdown");
  const W = await import("../src/lib/saju/wealth-result");
  const { findUnfinishedOrders, recoverResults, MIN_AGE_MS } = await import("../src/lib/recover-results");
  const { collectFacts } = await import("../src/lib/pnl");
  const { createServiceClient } = await import("../src/lib/supabase/server");
  const orderRoute = await import("../src/app/api/saju-grade/order/route");
  const createRoute = await import("../src/app/api/orders/create/route");
  const confirmRoute = await import("../src/app/api/orders/confirm/route");
  const alsoRoute = await import("../src/app/api/results/[resultId]/also/route");
  const resultPage = (await import("../src/app/results/[resultId]/page")).default;
  const successPage = (await import("../src/app/checkout/success/page")).default;

  const full = JSON.parse(await readFile("scripts/fixtures/wealth-full-analysis.json", "utf8"));
  gradeGen.md = serializeGradeResult(JSON.parse(await readFile("src/app/dev/saju-grade-result/fixtures/a.json", "utf8")));

  // 4-1. 값 — 쿠폰은 등급 값에만, 재물운은 언제나 +9,900
  const want: [number, boolean, number][] = [[34900, false, 34900], [34900, true, 44800], [24900, false, 24900], [24900, true, 34800], [19900, false, 19900], [19900, true, 29800]];
  check("견적 여섯 조합: 34,900/44,800 · 24,900/34,800 · 19,900/29,800 (재물운 +9,900 = 14,900 − 5,000)", GRADE_WEALTH_ADDON_PRICE === 9900 &&
    want.every(([g, a, t]) => { const q = gradeWealthAddonQuote(g, a); return q.total === t && q.grade === g && q.wealth === (a ? 9900 : 0) && q.wealthListPrice === 14900; }));
  check("묶음 합계와 등급만 값이 서로 안 겹침(같은 금액 pending 재사용이 구성을 안 섞음)",
    new Set(want.map(([, , t]) => t)).size === want.length);

  // 4-2. 가짜 DB — 운영과 같게: 등급 상품 행은 꺼져 있고(공용 주문은 slug 로 찾는다) 재물운 단품 행은 켜져 있다
  db.table("products").push({ id: GRADE_PRODUCT, slug: "saju-grade", name: "사주 등급 전체 풀이", price: 34900, is_active: false, is_addon: false, bundle_slugs: null, compare_at_price: null });
  db.table("products").push({ id: WEALTH_PRODUCT, slug: GRADE_WEALTH_SKU, name: "재물운 사주", price: 14900, is_active: true, is_addon: true, bundle_slugs: null, compare_at_price: null });
  db.table("saju_analysis_cache").push({ birth_key: birthCacheKey({ birthYear: "1993", birthMonth: "4", birthDay: "17", birthHour: "14", birthMinute: "20", calendarType: "양력", gender: "female" }, []), analysis: full });

  const headers = { "content-type": "application/json", origin: "https://myeongunrok.com", host: "myeongunrok.com", cookie: `_fbp=${FBP}`, "user-agent": "W63-test/1.0 (iPhone)" };
  const post = (path: string, body: unknown, handler: (r: InstanceType<typeof NextRequest>) => Promise<Response>, between?: (res: Response) => unknown) =>
    inRequest(path, () => handler(new NextRequest(`https://myeongunrok.com${path}`, { method: "POST", body: JSON.stringify(body), headers })), between);
  // 재물운 다 됐나 묻는 자리(GET /api/results/<등급>/also) — 대기 화면·결과지 카드가 몇 초마다 부른다
  const askAlso = async (resultId: string) => {
    const r = await inRequest("/api/results/[resultId]/also", () => alsoRoute.GET(new NextRequest(`https://myeongunrok.com/api/results/${resultId}/also`), { params: Promise.resolve({ resultId }) }));
    return { status: r.status, body: (await r.json()) as { wealthId?: string | null }, cache: r.headers.get("cache-control") };
  };
  let n = 0;
  const order = async (body: Row) => {
    const res = await post("/api/saju-grade/order", { input: BUYER, email: `w63-${++n}@example.com`, ...body }, orderRoute.POST);
    const data = (await res.json()) as { orderId?: string; amount?: number; addon?: boolean; code?: string; error?: string };
    const row = data.orderId ? db.table("orders").find((o) => o.order_id === data.orderId) : undefined;
    const input = row ? db.table("saju_inputs").find((i) => i.order_id === row.id) : undefined;
    return { status: res.status, data, row, input };
  };
  const exit = issueGradeCoupon("exit"), revisit = issueGradeCoupon("revisit"), landing = issueGradeCoupon("landing");

  // 4-3. 주문 — 등급만(쿠폰 없음·10,000·15,000) + 제값 묶음
  const cases: [string, Row, number, boolean][] = [
    ["등급만 34,900", {}, 34900, false],
    ["묶음 44,800", { addon: "wealth", displayedAmount: 44800 }, 44800, true],
    ["다시 옴 쿠폰 · 등급만 24,900", { couponToken: revisit.token }, 24900, false],
    ["머뭇거림 쿠폰 · 등급만 19,900", { couponToken: exit.token }, 19900, false],
  ];
  const placeOrders = async (list: [string, Row, number, boolean][]) => {
    for (const [label, body, amount, addon] of list) {
      const r = await order(body);
      check(`주문 ${label}: 응답·주문 행 금액 · 표시 ${addon ? "있음" : "없음"} · 상품 saju-grade`, r.status === 200 && r.data.amount === amount && r.row?.amount === amount &&
        r.data.addon === addon && hasGradeWealthAddon(r.input?.concerns as string[]) === addon && r.row?.product_id === GRADE_PRODUCT,
        { status: r.status, data: r.data, row: r.row?.amount, concerns: r.input?.concerns });
    }
  };
  const refuse = async (list: [string, Row, number, string | null][]) => {
    for (const [label, body, status, code] of list) {
      const r = await order(body);
      check(`위조 거절: ${label} → ${status}${code ? ` ${code}` : ""}`, r.status === status && (code === null || r.data.code === code) && !r.data.orderId, r.data);
    }
  };
  await placeOrders(cases);

  // 4-4. 위조 — 주문 행을 하나도 안 만든다
  // W76 — 이번 커밋은 살 때 스위치(after-buy.ts pay)를 꺼 둔다(1/1 아침까지 두 길 시험): 서버 허용·거절은 지금 사이트(15b7a7b) 규칙 그대로 — 제값 손님만 묶음.
  //   바뀐 것은 ADDON_OFF 안내 글 하나(「할인」 낱말을 뺌).
  const before = db.table("orders").length;
  await refuse([
    ["재물운을 등급 값에 끼움(화면 34,900)", { addon: "wealth", displayedAmount: 34900 }, 409, "PRICE_MISMATCH"],
    ["화면 금액 100원", { addon: "wealth", displayedAmount: 100 }, 409, "PRICE_MISMATCH"],
    ["화면 금액 없음", { addon: "wealth" }, 409, "PRICE_MISMATCH"],
    ["머뭇거림 쿠폰 + 묶음 29,800(제값 손님만)", { couponToken: exit.token, addon: "wealth", displayedAmount: 29800 }, 409, "ADDON_OFF"],
    ["다시 옴 쿠폰 + 묶음 34,800(제값 손님만)", { couponToken: revisit.token, addon: "wealth", displayedAmount: 34800 }, 409, "ADDON_OFF"],
    ["W76 pay 끔 · 첫 화면(랜딩) 쿠폰 + 묶음 34,800(제값 손님만)", { couponToken: landing.token, addon: "wealth", displayedAmount: 34800 }, 409, "ADDON_OFF"],
    ["쿠폰 여러 장 + 묶음 44,800", { couponToken: [revisit.token, exit.token], addon: "wealth", displayedAmount: 44800 }, 409, "ADDON_OFF"],
    ["W76 가족 쿠폰 + 그냥 재물운(세트 아님)", { couponToken: issueGradeCoupon("family").token, addon: "wealth", displayedAmount: 29800 }, 409, "ADDON_OFF"],
    ["위조 쿠폰 + 묶음", { couponToken: "forged", addon: "wealth", displayedAmount: 44800 }, 403, "COUPON_INVALID"],
    ["모르는 묶음 이름", { addon: "health", displayedAmount: 44800 }, 400, null],
  ]);
  const mismatch = await order({ couponToken: exit.token, addon: "wealth", displayedAmount: 44800 });
  check("409 응답이 재물운 뺀 값(19,900)을 알려 줌 · 안내에 「할인」 낱말 없음", mismatch.data.code === "ADDON_OFF" && mismatch.data.amount === 19900 && mismatch.data.addon === false &&
    !String(mismatch.data.error).includes("할인"), mismatch.data);
  check("거절된 요청은 주문 행 0", db.table("orders").length === before, { before, after: db.table("orders").length });

  // W76 — 두 길을 정한 뒤 켤 「살 때」 새 규칙(AFTER_BUY_PREVIEW=pay 로 미리 본다): 할인 손님도 재물운 +9,900
  process.env.AFTER_BUY_PREVIEW = "pay";
  await placeOrders([
    ["W76 pay 켬 · 할인 손님 · 머뭇거림 쿠폰 + 재물운 29,800", { couponToken: exit.token, addon: "wealth", displayedAmount: 29800 }, 29800, true],
    ["W76 pay 켬 · 할인 손님 · 다시 옴 쿠폰 + 재물운 34,800", { couponToken: revisit.token, addon: "wealth", displayedAmount: 34800 }, 34800, true],
    ["W76 pay 켬 · 할인 손님 · 첫 화면(랜딩) 쿠폰 + 재물운 34,800", { couponToken: landing.token, addon: "wealth", displayedAmount: 34800 }, 34800, true],
    ["W76 pay 켬 · 제값 묶음 44,800", { addon: "wealth", displayedAmount: 44800, email: "pay-on@example.com" }, 44800, true],
  ]);
  {
    const beforeOn = db.table("orders").length;
    await refuse([
      // 할인 손님 묶음도 화면 합계가 서버 합계와 다르면 주문을 안 만든다(쿠폰 여러 장이면 서버가 가장 큰 할인 하나로 29,800)
      ["W76 pay 켬 · 쿠폰 여러 장 + 묶음인데 화면 44,800", { couponToken: [revisit.token, exit.token], addon: "wealth", displayedAmount: 44800 }, 409, "PRICE_MISMATCH"],
      ["W76 pay 켬 · 다시 옴 쿠폰 + 묶음인데 화면 29,800", { couponToken: revisit.token, addon: "wealth", displayedAmount: 29800 }, 409, "PRICE_MISMATCH"],
      ["W76 pay 켬 · 머뭇거림 쿠폰 + 묶음인데 화면 34,900(등급 값)", { couponToken: exit.token, addon: "wealth", displayedAmount: 34900 }, 409, "PRICE_MISMATCH"],
      // 가족 쿠폰은 예전 그대로 「내 재물운」 세트(own)만 — 그냥 재물운(wealth)은 안 받는다
      ["W76 pay 켬 · 가족 쿠폰 + 그냥 재물운(세트 아님)", { couponToken: issueGradeCoupon("family").token, addon: "wealth", displayedAmount: 29800 }, 409, "ADDON_OFF"],
    ]);
    const on = await order({ couponToken: exit.token, addon: "wealth", displayedAmount: 44800 });
    check("W76 pay 켬: 409 응답이 새 합계(19,900 + 9,900 = 29,800)를 알려 줌", on.data.code === "PRICE_MISMATCH" && on.data.amount === 29800 && (on.data as { grade?: number }).grade === 19900 && on.data.addon === true, on.data);
    check("W76 pay 켬: 거절된 요청은 주문 행 0", db.table("orders").length === beforeOn, { beforeOn, after: db.table("orders").length });
  }
  delete process.env.AFTER_BUY_PREVIEW;
  // 표시를 손님이 직접 넣는 길 — 등급 주문 본문(input)에 넣으면 버려지고, 공용 주문(create)도 지운다
  const sneak = await order({ input: { ...BUYER, concerns: [GRADE_WEALTH_ADDON_TAG] }, amount: 100 } as Row);
  check("등급 주문 본문에 표시·금액을 넣어도 무시(34,900 · 표시 없음)", sneak.status === 200 && sneak.row?.amount === 34900 && !hasGradeWealthAddon(sneak.input?.concerns as string[]), { data: sneak.data, concerns: sneak.input?.concerns });
  db.table("products")[0].is_active = true; // 만약 등급 상품 행이 켜져 공용 주문(create)으로 등급을 살 수 있게 되더라도
  const viaCreate = await post("/api/orders/create", { productId: GRADE_PRODUCT, ...BUYER, birthTime: BUYER.birthTime, email: "sneak@example.com", concerns: [GRADE_WEALTH_ADDON_TAG, `${GRADE_WEALTH_ADDON_TAG} `] }, createRoute.POST);
  const viaCreateData = (await viaCreate.json()) as { orderId?: string };
  const viaCreateRow = db.table("orders").find((o) => o.order_id === viaCreateData.orderId);
  const viaCreateInput = db.table("saju_inputs").find((i) => i.order_id === viaCreateRow?.id);
  check("공용 주문(create)에 표시를 넣어도 저장 안 됨", viaCreate.status === 200 && !!viaCreateInput && (viaCreateInput.concerns as string[]).length === 0, { status: viaCreate.status, concerns: viaCreateInput?.concerns });
  db.table("products")[0].is_active = false;

  // 4-5. 묶음 결제 → 승인 → 두 장 · 메일 한 통 · 돈 한 번
  const confirm = (body: unknown, between?: (res: Response) => unknown) => post("/api/orders/confirm", body, confirmRoute.POST, between);
  const slugsOf = (orderUuid: unknown) => db.table("saju_results").filter((r) => r.order_id === orderUuid).map((r) => String(r.product_slug)).sort();
  const mailsTo = (email: unknown) => mails.filter((m) => String(m.to).includes(String(email)));
  const bundle = await order({ addon: "wealth", displayedAmount: 44800 });
  const bundleOrder = bundle.row!;
  // 응답이 나간 순간의 모습 — 등급은 있고 재물운·메일은 아직(뒤에서 이어서)
  let atReply: { slugs: string[]; mails: number; also: { status: number; body: { wealthId?: string | null } } | null } = { slugs: [], mails: -1, also: null };
  let res = await confirm({ paymentKey: "tpk_w63_a", orderId: bundle.data.orderId, amount: 44800, purchaseTrackingVersion: 2 }, async (r) => {
    const j = (await r.clone().json()) as { resultId?: string };
    atReply = { slugs: slugsOf(bundleOrder.id), mails: mailsTo(bundleOrder.guest_email).length, also: j.resultId ? await askAlso(j.resultId) : null };
  });
  const okA = (await res.json()) as { resultId: string; productSlug: string; also?: { slug: string; resultId: string }[]; purchase: { value: number; slug: string } | null };
  const rowsA = db.table("saju_results").filter((r) => r.order_id === bundleOrder.id);
  const gradeA = rowsA.find((r) => r.product_slug === "saju-grade"), wealthA = rowsA.find((r) => r.product_slug === GRADE_WEALTH_SKU);
  check("승인: 토스 44,800 한 번 · 대표 결과 = 등급 · also 없음(재물운은 응답 뒤에 이어서)", res.status === 200 && tossCalls.filter((c) => c.orderId === bundle.data.orderId).length === 1 &&
    tossCalls.at(-1)?.amount === 44800 && okA.resultId === gradeA?.id && okA.productSlug === "saju-grade" && okA.also === undefined, okA);
  check("등급이 재물운보다 먼저 열림: 응답 순간 등급만 저장 · 재물운 0장 · 메일 0 · 묻는 자리 wealthId null", JSON.stringify(atReply.slugs) === JSON.stringify(["saju-grade"]) &&
    atReply.mails === 0 && atReply.also?.status === 200 && atReply.also.body.wealthId === null, atReply);
  const alsoAfterA = await askAlso(String(gradeA?.id));
  check("뒤 일 끝: 묻는 자리가 재물운 id 를 줌 · no-store", alsoAfterA.status === 200 && alsoAfterA.body.wealthId === wealthA?.id && alsoAfterA.cache === "no-store", alsoAfterA);
  bundleOrder.user_id = randomUUID(); // 회원 주문이면 본인만(결과지 화면과 같은 규칙) — 로그인 없이 물으면 404
  const alsoMember = await askAlso(String(gradeA?.id));
  bundleOrder.user_id = null;
  check("묻는 자리: 회원 주문은 로그인 안 한 사람에게 안 알려 줌(404)", alsoMember.status === 404 && alsoMember.body.wealthId === undefined, alsoMember);
  const alsoOther = await askAlso(String(wealthA?.id)), alsoBad = await askAlso("not-a-uuid"), alsoNone = await askAlso(randomUUID());
  check("묻는 자리: 재물운 id 로 물으면 404 · 엉터리 400 · 없는 id 404(아무것도 안 만듦)", alsoOther.status === 404 && alsoBad.status === 400 && alsoNone.status === 404 &&
    db.table("saju_results").filter((r) => r.order_id === bundleOrder.id).length === 2, { other: alsoOther.status, bad: alsoBad.status, none: alsoNone.status });
  check("결과 두 장: 등급(가짜 생성기) + 재물운 8부(진짜 · 규칙 기반 · 8장)", rowsA.length === 2 && gradeA?.interpretation_md === gradeGen.md &&
    wealthA?.llm_provider === W.WEALTH_RULES_PROVIDER && W.parseWealthMarkdown(String(wealthA?.interpretation_md)).length === 8,
    rowsA.map((r) => ({ slug: r.product_slug, provider: r.llm_provider, len: String(r.interpretation_md ?? "").length })));
  const mailA = mails.filter((m) => String(m.to).includes(String(bundleOrder.guest_email)));
  check("메일 한 통 · 단추 둘(등급 → /results/<등급>, 「재물운 풀이 보기」 → /results/<재물운>)", mailA.length === 1 &&
    mailA[0].html.includes(`/results/${gradeA?.id}`) && mailA[0].html.includes(`/results/${wealthA?.id}`) && mailA[0].html.includes("재물운 풀이 보기") &&
    mailA[0].html.indexOf(`/results/${gradeA?.id}`) < mailA[0].html.indexOf(`/results/${wealthA?.id}`), mailA.map((m) => m.subject));
  const ledgerA = db.table("purchase_tracking").filter((r) => r.order_id === bundleOrder.id);
  const capiA = capiBodies.map((b) => b.data[0] as { custom_data?: Row }).filter((e) => e.custom_data?.order_id === bundle.data.orderId || e.custom_data?.value === 44800);
  check("구매 장부 1행 44,800 · 영수증 44,800 · CAPI 1건 44,800(content_ids [saju-grade])", ledgerA.length === 1 && ledgerA[0].amount === 44800 &&
    okA.purchase?.value === 44800 && capiA.length === 1 && capiA[0].custom_data?.value === 44800 &&
    JSON.stringify(capiA[0].custom_data?.content_ids) === JSON.stringify(["saju-grade"]), { ledger: ledgerA.map((l) => l.amount), receipt: okA.purchase, capi: capiA.map((e) => e.custom_data) });
  const facts = await collectFacts(createServiceClient() as never, new Date().toISOString().slice(0, 10), new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
  const revenue = [...facts.values()].reduce((s, d) => s + d.revenue, 0), ordersCount = [...facts.values()].reduce((s, d) => s + d.ordersCount, 0);
  check("손익(collectFacts): 이 묶음 주문 매출 44,800 · 주문 1건(결과 두 장이어도)", revenue === 44800 && ordersCount === 1, { revenue, ordersCount });
  res = await confirm({ paymentKey: "tpk_w63_a", orderId: bundle.data.orderId, amount: 44800, purchaseTrackingVersion: 2 });
  const againA = (await res.json()) as { resultId: string; alreadyPaid?: boolean; also?: { resultId: string }[] };
  check("같은 승인 다시: alreadyPaid · 같은 두 장(also 그대로) · 토스·CAPI·메일 추가 0", againA.alreadyPaid === true && againA.resultId === gradeA?.id &&
    againA.also?.[0]?.resultId === wealthA?.id && db.table("saju_results").filter((r) => r.order_id === bundleOrder.id).length === 2 &&
    tossCalls.filter((c) => c.orderId === bundle.data.orderId).length === 1 && capiBodies.length === capiA.length && mails.filter((m) => String(m.to).includes(String(bundleOrder.guest_email))).length === 1);

  // 4-6. 화면 — 등급 결과지 · 재물운 결과지 · 대기 화면 · 주문 목록 링크
  const fakeRouter = { push: () => {}, replace: () => {}, prefetch: () => {}, back: () => {}, forward: () => {}, refresh: () => {} };
  const draw = async (route: string, el: Promise<unknown>) => renderToStaticMarkup(ReactNS.createElement(AppRouterContext.Provider, { value: fakeRouter as never }, (await inRequest(route, () => el)) as ReactNS.ReactElement));
  const gradeHtml = await draw("/results/[resultId]", resultPage({ params: Promise.resolve({ resultId: String(gradeA?.id) }) }));
  const owned = [...gradeHtml.matchAll(/data-wealth-owned="([^"]+)"/g)].map((m) => m[1]);
  check("등급 결과지(묶음): 재물운 사기 카드 0 · 「재물운 보기」 두 자리(5장 뒤 · 끝) · 링크 = 재물운 결과지", !gradeHtml.includes("data-wealth-buy") && !gradeHtml.includes("data-wealth-upsell=") &&
    owned.join(",") === "grade-result-mid,grade-result-end" && (gradeHtml.match(new RegExp(`href="/results/${wealthA?.id}"`, "g")) ?? []).length === 2 &&
    (gradeHtml.match(/data-chapter="/g) ?? []).length === 15, { owned, buy: gradeHtml.includes("data-wealth-buy") });
  const ownedText = gradeHtml.replace(/<[^>]+>/g, " ");
  const ownedCards = [...gradeHtml.matchAll(/data-wealth-owned="[^"]+"[\s\S]*?<\/section>/g)].map((m) => m[0].replace(/<[^>]+>/g, " "));
  check("「재물운 보기」 카드 글: 따로 결제 없음 · 값·할인·마감 말 없음", ownedCards.length === 2 && ownedText.includes("따로 결제 없음") &&
    ownedCards.every((t) => t.includes("따로 결제 없음") && !/\d{1,3},\d{3}|\d+\s*%|마감|오늘만/.test(t)), ownedCards.map((t) => t.replace(/\s+/g, " ").slice(0, 120)));
  // 재물운 결과 페이지는 비동기 화면 하나를 돌려준다 — 한 겹 풀어서 그린다(test-grade-wealth-upsell 과 같은 방식)
  const wealthEl = (await inRequest("/results/[resultId]", () => resultPage({ params: Promise.resolve({ resultId: String(wealthA?.id) }) }))) as ReactNS.ReactElement<Row>;
  const wealthHtml = renderToStaticMarkup(await inRequest("/results/[resultId]", async () => (wealthEl.type as (p: Row) => Promise<ReactNS.ReactElement>)(wealthEl.props)));
  check("재물운 결과지(묶음): 8부 · 맨 위 「사주 등급 전체 풀이로 돌아가기」 → 등급 결과지", (wealthHtml.match(/data-testid="wealth-chapter"/g) ?? []).length === 8 &&
    wealthHtml.includes("data-wealth-back-grade") && wealthHtml.includes(`href="/results/${gradeA?.id}"`));
  const waitHtml = await draw("/checkout/success", successPage({ searchParams: Promise.resolve({ paymentKey: "tpk_w63_a", orderId: String(bundle.data.orderId), amount: "44800" }) }));
  check("대기 화면(묶음): 재물운 사기 카드 0 · 「재물운도 같이 받았어」 자리 1", !waitHtml.includes("data-wealth-upsell") && !waitHtml.includes("data-wealth-buy") &&
    (waitHtml.match(/data-grade-wait-wealth/g) ?? []).length === 1 && waitHtml.includes("data-grade-analyzing"), { upsell: waitHtml.includes("data-wealth-upsell"), owned: waitHtml.includes("data-grade-wait-wealth") });
  const links = resultLinksByOrder(db.table("saju_results").filter((r) => r.order_id === bundleOrder.id).reverse() as never);
  check("주문 목록 링크(마이페이지·관리자): 대표 = 등급 · 재물운 따로(행 순서와 무관)", links.get(String(bundleOrder.id))?.main === gradeA?.id && links.get(String(bundleOrder.id))?.wealth === wealthA?.id);

  // 등급만 산 주문은 예전 그대로(사기 카드 · 「재물운 보기」 없음)
  const single = await order({});
  res = await confirm({ paymentKey: "tpk_w63_s", orderId: single.data.orderId, amount: 34900, purchaseTrackingVersion: 2 });
  const okS = (await res.json()) as { resultId: string; also?: unknown };
  const singleRows = db.table("saju_results").filter((r) => r.order_id === single.row!.id);
  const singleHtml = await draw("/results/[resultId]", resultPage({ params: Promise.resolve({ resultId: okS.resultId }) }));
  const singleWait = await draw("/checkout/success", successPage({ searchParams: Promise.resolve({ paymentKey: "tpk_w63_s", orderId: String(single.data.orderId), amount: "34900" }) }));
  check("등급만 산 주문: 한 장 · also 없음 · 결과지 사기 카드 두 자리 그대로 · 대기 화면 사기 카드 그대로", singleRows.length === 1 && okS.also === undefined &&
    (singleHtml.match(/data-wealth-buy/g) ?? []).length === 2 && !singleHtml.includes("data-wealth-owned") && singleWait.includes('data-wealth-upsell="grade-wait"') && !singleWait.includes("data-grade-wait-wealth"));

  // 4-6b. 재물운이 느려도 등급은 안 늦는다 · 승인이 겹쳐 불려도(손님 새로고침) 재물운 한 장 · 메일 한 통
  const SLOW = 1500;
  const d = await order({ addon: "wealth", displayedAmount: 44800 });
  const gradeCallsD = gradeGen.calls;
  db.delayWrite = (name, row) => (name === "saju_results" && row.product_slug === GRADE_WEALTH_SKU ? SLOW : 0);
  const t0 = Date.now();
  let replyMs = -1, slugsAtReplyD: string[] = [];
  let second: Promise<Response> | null = null;
  res = await confirm({ paymentKey: "tpk_w63_d", orderId: d.data.orderId, amount: 44800, purchaseTrackingVersion: 2 }, () => {
    replyMs = Date.now() - t0;
    slugsAtReplyD = slugsOf(d.row!.id);
    // 첫 뒤 일(재물운 저장 중)과 겹치게 같은 승인을 한 번 더 — alreadyPaid 길도 재물운을 뒤로 미룬다
    second = confirm({ paymentKey: "tpk_w63_d", orderId: d.data.orderId, amount: 44800, purchaseTrackingVersion: 2 });
  });
  const totalMs = Date.now() - t0;
  const okD = (await res.json()) as { resultId: string; also?: unknown };
  const againD = (await (await second!).json()) as { resultId: string; alreadyPaid?: boolean };
  db.delayWrite = null;
  const gradeD = db.table("saju_results").find((r) => r.order_id === d.row!.id && r.product_slug === "saju-grade");
  const wealthD = db.table("saju_results").filter((r) => r.order_id === d.row!.id && r.product_slug === GRADE_WEALTH_SKU);
  check(`재물운이 느려도(저장 ${SLOW}ms) 등급 응답은 안 늦음: 응답 ${replyMs}ms < ${SLOW}ms · 응답 순간 등급만`, replyMs >= 0 && replyMs < SLOW && totalMs >= SLOW &&
    okD.resultId === gradeD?.id && okD.also === undefined && JSON.stringify(slugsAtReplyD) === JSON.stringify(["saju-grade"]), { replyMs, totalMs, slugsAtReplyD });
  check("겹쳐 불려도 두 번 안 만듦: 재물운 1장 · 등급 생성기 1번 · 메일 한 통 단추 둘", againD.alreadyPaid === true && againD.resultId === gradeD?.id && wealthD.length === 1 &&
    gradeGen.calls === gradeCallsD + 1 &&
    db.table("saju_results").filter((r) => r.order_id === d.row!.id).length === 2 && mailsTo(d.row!.guest_email).length === 1 &&
    mailsTo(d.row!.guest_email)[0].html.includes(`/results/${wealthD[0]?.id}`), { wealth: wealthD.length, gradeCalls: gradeGen.calls - gradeCallsD, mails: mailsTo(d.row!.guest_email).length });

  // 4-7. 한쪽 실패 ① 재물운 저장 실패 → 등급 먼저 · 복구가 재물운만
  const later = Date.now() + MIN_AGE_MS + 60_000;
  const service = createServiceClient();
  const b = await order({ addon: "wealth", displayedAmount: 44800 });
  db.failWrite = (name, row) => name === "saju_results" && row.product_slug === GRADE_WEALTH_SKU;
  res = await confirm({ paymentKey: "tpk_w63_b", orderId: b.data.orderId, amount: 44800, purchaseTrackingVersion: 2 });
  const okB = (await res.json()) as { resultId: string | null; also?: unknown; pending?: boolean };
  db.failWrite = null;
  const rowsB = () => db.table("saju_results").filter((r) => r.order_id === b.row!.id);
  const gradeB = rowsB().find((r) => r.product_slug === "saju-grade");
  check("재물운 저장 실패: 등급은 바로 나감(resultId = 등급) · 재물운 0장 · 메일 아직 0(둘 다 된 뒤)", res.status === 200 && okB.resultId === gradeB?.id && !okB.also && rowsB().length === 1 &&
    mails.filter((m) => String(m.to).includes(String(b.row!.guest_email))).length === 0, okB);
  const gradeHtmlB = await draw("/results/[resultId]", resultPage({ params: Promise.resolve({ resultId: String(gradeB?.id) }) }));
  const makingB = [...gradeHtmlB.matchAll(/data-wealth-making="([^"]+)"/g)].map((m) => m[1]);
  check("재물운이 실패해도 등급 결과지는 열림 · 재물운 두 자리 = 「지금 이어서 풀고 있어」(단추 없음)", (gradeHtmlB.match(/data-chapter="/g) ?? []).length === 15 &&
    makingB.join(",") === "live,live" && !gradeHtmlB.includes("data-wealth-open") && (gradeHtmlB.match(/지금 이어서 풀고 있어/g) ?? []).length === 2, makingB);
  let unfinished = await findUnfinishedOrders(service as never, later);
  check("복구 대상에 잡힘(두 장 중 한 장)", unfinished.some((u) => u.id === b.row!.id), unfinished.map((u) => u.id));
  const gradeCallsB = gradeGen.calls;
  let rec = await recoverResults(service as never, { limit: 5, from: "cron", now: later });
  const wealthB = rowsB().find((r) => r.product_slug === GRADE_WEALTH_SKU);
  check("복구: 재물운만 채움(등급 생성기 다시 안 부름 · 등급 결과 id 그대로) · 메일 한 통 단추 둘", !!wealthB && rowsB().length === 2 && gradeGen.calls === gradeCallsB &&
    rowsB().find((r) => r.product_slug === "saju-grade")?.id === gradeB?.id &&
    mails.filter((m) => String(m.to).includes(String(b.row!.guest_email))).length === 1 &&
    mails.filter((m) => String(m.to).includes(String(b.row!.guest_email)))[0].html.includes(`/results/${wealthB?.id}`), { rec: rec.outcomes, calls: gradeGen.calls - gradeCallsB });
  unfinished = await findUnfinishedOrders(service as never, later);
  check("복구 뒤 대상에서 빠짐", !unfinished.some((u) => u.id === b.row!.id));

  // 4-8. 한쪽 실패 ② 등급 실패 → 재물운은 저장 · 복구가 등급만
  const c = await order({ addon: "wealth", displayedAmount: 44800 });
  gradeGen.fail = true;
  res = await confirm({ paymentKey: "tpk_w63_c", orderId: c.data.orderId, amount: 44800, purchaseTrackingVersion: 2 });
  const okC = (await res.json()) as { resultId: string | null; pending?: boolean; reason?: string };
  gradeGen.fail = false;
  const rowsC = () => db.table("saju_results").filter((r) => r.order_id === c.row!.id);
  const wealthC = rowsC().find((r) => r.product_slug === GRADE_WEALTH_SKU);
  check("등급 실패: 승인은 됨(대기 화면이 기다림) · 재물운 1장은 뒤에서 저장 · 메일 0", res.status === 200 && okC.resultId === null && okC.pending === true && rowsC().length === 1 && !!wealthC &&
    mails.filter((m) => String(m.to).includes(String(c.row!.guest_email))).length === 0, okC);
  unfinished = await findUnfinishedOrders(service as never, later);
  check("복구 대상에 잡힘", unfinished.some((u) => u.id === c.row!.id));
  rec = await recoverResults(service as never, { limit: 5, from: "cron", now: later });
  const gradeC = rowsC().find((r) => r.product_slug === "saju-grade");
  check("복구: 등급만 채움(재물운 행 id 그대로) · 메일 한 통 단추 둘", !!gradeC && rowsC().length === 2 && rowsC().find((r) => r.product_slug === GRADE_WEALTH_SKU)?.id === wealthC?.id &&
    mails.filter((m) => String(m.to).includes(String(c.row!.guest_email))).length === 1 &&
    mails.filter((m) => String(m.to).includes(String(c.row!.guest_email)))[0].html.includes(`/results/${wealthC?.id}`), rec.outcomes);

  // ── 7. 이어 팔기(12/26): 세트 29,900 = 가족 등급 + 산 손님 재물운 · 귀신사주 24,900 · 다른 풀이 손님 → 등급 19,900 ──
  const { issueGuisinBuyerToken } = await import("../src/lib/saju-grade/coupon");
  const { isFamilyReading, ownWealthOrder } = await import("../src/lib/saju/grade-wealth-addon");
  const { familyRelationOf } = await import("../src/lib/saju-grade/family-voice");
  const GUISIN_PRODUCT = randomUUID();
  db.table("products").push({ id: GUISIN_PRODUCT, slug: "guisin-saju", name: "귀신사주", price: 39900, is_active: true, is_addon: false, bundle_slugs: null, compare_at_price: 54600 });
  const KID = { name: "아이", birthDate: "1978-08-14", birthTime: "", timeUnknown: true, gender: "male" as const, calendar: "solar" as const };
  const kidChart = JSON.parse(await readFile("scripts/fixtures/grade-siksang-1978-analysis.json", "utf8"));
  db.table("saju_analysis_cache").push({ birth_key: birthCacheKey({ birthYear: "1978", birthMonth: "8", birthDay: "14", calendarType: "양력", gender: "male" } as never, []), analysis: kidChart });
  // W76 — 산 뒤 카드 스위치(after-buy.ts). 이번 커밋 운영 값: 두 결과지 끝·자식·귀신 켬, 살 때(1/1 아침까지 두 길 시험)·명과학(운영 DB 0020 먼저) 끔.
  // 시험 환경에서는 AFTER_BUY_PREVIEW_OFF / AFTER_BUY_PREVIEW 로 끄고 켠다.
  const { AFTER_BUY_ON } = await import("../src/config/after-buy");
  check("W76 운영 스위치: gradeEnd·wealthEnd·family·guisin 켬 · pay·myeonggwa 끔", !AFTER_BUY_ON.pay && AFTER_BUY_ON.gradeEnd && AFTER_BUY_ON.wealthEnd &&
    AFTER_BUY_ON.family && AFTER_BUY_ON.guisin && !AFTER_BUY_ON.myeonggwa, AFTER_BUY_ON);
  delete process.env.AFTER_BUY_PREVIEW;
  delete process.env.AFTER_BUY_PREVIEW_OFF;
  const mum = await order({ email: "set-mum@example.com" });
  res = await confirm({ paymentKey: "tpk_set_mum", orderId: mum.data.orderId, amount: 34900, purchaseTrackingVersion: 2 });
  const mumGrade = String(((await res.json()) as { resultId: string }).resultId);
  const page = (id: string) => draw("/results/[resultId]", resultPage({ params: Promise.resolve({ resultId: id }) }));
  process.env.AFTER_BUY_PREVIEW_OFF = "gradeEnd";
  let html = await page(mumGrade);
  check("W76 결과지 끝 스위치 끔: 결과지 끝 = 재물운 카드 하나(3b444af 이전 운영 그대로) · 자식·귀신 카드·끝 구역 없음", html.includes("data-wealth-buy") &&
    !html.includes("data-family-upsell") && !html.includes("data-guisin-xsell") && !html.includes("data-grade-cross-sell") && !html.includes("data-mg-") && !html.includes("data-after-more"));
  delete process.env.AFTER_BUY_PREVIEW_OFF;
  // 엄마 = 1993년생(45세 미만) → 귀신 카드가 크게, 자식은 한 줄(누르기 전엔 카드를 안 그린다)
  html = await page(mumGrade);
  const bigCards = (h: string) => (h.match(/data-family-upsell(?=[ =>])|data-guisin-xsell(?=[ =>])/g) ?? []).length;
  check("W76 45세 미만 손님: 재물운 카드 → 귀신 큰 카드 하나 → 자식 한 줄(펼치기 전 카드 없음)", html.indexOf("data-wealth-buy") >= 0 && html.indexOf("data-wealth-buy") < html.indexOf("data-guisin-xsell") &&
    html.indexOf("data-guisin-xsell") < html.indexOf('data-after-more="family"') && !html.includes("data-family-upsell") && bigCards(html) === 1 &&
    html.includes("자식 앞길은 언제 트일까?") && html.includes("19,900원"),
    [html.indexOf("data-wealth-buy"), html.indexOf("data-guisin-xsell"), html.indexOf('data-after-more="family"'), bigCards(html)]);
  // 자식 카드 글(세트·표)은 자식 카드가 큰 카드일 때 본다 — 귀신을 끄면 자식이 올라온다
  process.env.AFTER_BUY_PREVIEW_OFF = "guisin";
  html = await page(mumGrade);
  check("결과지 끝: 귀신 끄면 가족 카드가 큰 카드(세트 29,900 · 따로 34,800) · 한 줄 칸 없음", html.includes("data-family-set") && html.includes("29,900원") && html.includes("34,800원") &&
    !html.includes("data-guisin-xsell") && !html.includes("data-after-more") && html.indexOf("data-wealth-buy") < html.indexOf("data-family-upsell"));
  process.env.AFTER_BUY_PREVIEW_OFF = "family";
  const ghostOnlyHtml = await page(mumGrade);
  check("W75 카드마다 따로: 자식 끄면 귀신 카드만(24,900 · 줄 그은 39,900) · 한 줄 칸 없음", !ghostOnlyHtml.includes("data-family-upsell") && ghostOnlyHtml.includes("data-guisin-xsell") &&
    !ghostOnlyHtml.includes("data-after-more") && ghostOnlyHtml.includes("24,900원") && ghostOnlyHtml.includes("39,900원"));
  process.env.AFTER_BUY_PREVIEW_OFF = "guisin";
  html = await page(mumGrade);
  // W70 2차 — 끝 카드 표의 「내 값」에도 「언제 트이는지」 줄이 늘 선다(옛 저장본이라 큰돈 해 대신 트이는 해)
  const cardRows = [...html.slice(html.indexOf("data-family-upsell")).matchAll(/<th scope="row">([^<]+)<\/th><td>([^<]+)<\/td>/g)].map((m) => `${m[1]} ${m[2]}`);
  check("W70 2차 끝 카드 표: 등급 · 트이는 해(또는 큰돈 오는 해) · 조심할 해 세 줄", cardRows.length === 3 && /^등급 \d등급$/.test(cardRows[0]) && /^(트이는 해|큰돈 오는 해) 20\d\d년$/.test(cardRows[1]) && /^조심할 해 20\d\d년$/.test(cardRows[2]), cardRows);
  const setToken = issueGradeCoupon("family", Date.now(), mumGrade).token, plainFamily = issueGradeCoupon("family").token;
  const count = db.table("orders").length;
  const bad: [string, Row, number, string][] = [
    ["세트를 29,800으로", { input: KID, family: true, couponToken: setToken, addon: "own", displayedAmount: 29800 }, 409, "PRICE_MISMATCH"],
    ["누구 재물운인지 없는 가족 쿠폰", { input: KID, family: true, couponToken: plainFamily, addon: "own", displayedAmount: 29900 }, 409, "PRICE_MISMATCH"],
    ["가족 쿠폰 없이 세트", { input: KID, family: true, addon: "own", displayedAmount: 44900 }, 409, "PRICE_MISMATCH"],
    ["없는 결과지로 서명된 세트", { input: KID, family: true, couponToken: issueGradeCoupon("family", Date.now(), randomUUID()).token, addon: "own", displayedAmount: 29900 }, 409, "PRICE_MISMATCH"],
  ];
  for (const [label, body, status] of bad) { const r = await order(body); check(`세트 거절: ${label}`, r.status === status && !r.data.orderId, r.data); }
  check("거절된 세트는 주문 행 0", db.table("orders").length === count);
  // W75 — 자식 카드 스위치를 끄면: 결과지 끝 자식 카드 없음 · 받아 둔 세트 쿠폰으로 와도 서버가 세트를 409 ADDON_OFF(등급 값 19,900만) · 주문 행 0
  process.env.AFTER_BUY_PREVIEW_OFF = "family";
  {
    const offHtml = await page(mumGrade);
    const before = db.table("orders").length;
    const off = await order({ input: KID, family: true, couponToken: setToken, addon: "own", displayedAmount: 29900 });
    check("W75 자식 카드 꺼짐: 끝 카드 0 · 세트 주문 409 ADDON_OFF(등급 값 19,900만) · 주문 행 0",
      !offHtml.includes("data-family-upsell") && !offHtml.includes("data-family-set") &&
      off.status === 409 && off.data.code === "ADDON_OFF" && off.data.amount === 19900 && db.table("orders").length === before, off.data);
  }
  delete process.env.AFTER_BUY_PREVIEW_OFF;
  const set = await order({ input: KID, email: "set-mum@example.com", family: true, couponToken: setToken, addon: "own", displayedAmount: 29900, relation: "son" });
  check("세트 주문 29,900 · 주문 생일은 아이 · 재물운 주인 = 산 손님 등급 주문 · 가족 풀이 표시", set.status === 200 && set.row?.amount === 29900 && set.input?.birth_date === KID.birthDate &&
    ownWealthOrder(set.input?.concerns as string[]) === mum.row?.id && isFamilyReading(set.input?.concerns as string[]), { data: set.data, concerns: set.input?.concerns });
  // W70 — 입력 창에서 고른 관계는 가족 풀이 주문(결제 화면이 family 표시를 보냄, 12/31)에만 남는다(본인 주문에 보내도 버린다)
  check("W70 가족 주문: 관계 표시 「[프로필] 가족 관계: 아들」", familyRelationOf(set.input?.concerns as string[]) === "son", set.input?.concerns);
  // 12/31 — 같은 세트 쿠폰이라도 가족 카드로 들어온 풀이가 아니면(family 표시 없음) 세트를 안 받는다(본인 풀이가 가족으로 잡히지 않게).
  const noFam = await order({ input: KID, email: "set-nofam@example.com", couponToken: setToken, addon: "own", displayedAmount: 29900, relation: "son" });
  check("12/31 가족 표시 없이 세트 → 409 ADDON_OFF · 주문 행 0", noFam.status === 409 && noFam.data.code === "ADDON_OFF" && !noFam.data.orderId, noFam.data);
  const selfRel = await order({ email: "rel-self@example.com", relation: "son" });
  check("W70 본인 주문에 관계를 보내도 표시 없음", selfRel.status === 200 && familyRelationOf(selfRel.input?.concerns as string[]) === null && !isFamilyReading(selfRel.input?.concerns as string[]), selfRel.input?.concerns);
  res = await confirm({ paymentKey: "tpk_set_kid", orderId: set.data.orderId, amount: 29900, purchaseTrackingVersion: 2 });
  const kidGrade = String(((await res.json()) as { resultId: string }).resultId);
  const setRows = db.table("saju_results").filter((r) => r.order_id === set.row?.id);
  const setWealth = setRows.find((r) => r.product_slug === GRADE_WEALTH_SKU), kidRow = setRows.find((r) => r.product_slug === "saju-grade");
  check("세트 결과 두 장: 등급 = 아이 원국 · 재물운 = 산 손님 원국(손님이 따로 산 재물운과 같은 글)", setRows.length === 2 && JSON.stringify(kidRow?.raw_analysis) === JSON.stringify(kidChart) &&
    JSON.stringify(setWealth?.raw_analysis) !== JSON.stringify(kidChart) && setWealth?.interpretation_md === wealthA?.interpretation_md, setRows.map((r) => r.product_slug));
  const setMail = mails.filter((m) => String(m.to).includes("set-mum@example.com") && m.html.includes(`/results/${kidGrade}`));
  check("세트 메일 한 통에 두 장 다", setMail.length === 1 && setMail[0].html.includes(`/results/${setWealth?.id}`), setMail.length);
  html = await page(kidGrade);
  check("아이 결과지: 「네 재물운 8부도 같이 받았어」 · 끝은 다른 식구 카드(세트 없음) · 재물운 사기·귀신 없음", html.includes("네 재물운 8부도") && html.includes("다른 식구는") &&
    !html.includes("data-family-set") && !html.includes("data-wealth-buy") && !html.includes("data-guisin-xsell"));
  // 이 시험의 가짜 결과지(dev 견본 a — 옛 저장본)엔 큰돈 해가 money·4장 표시에 없고 글 속 2030은 5장 조심할 해(2030)와 같아서,
  // W70 2차부터 「언제 트이는지」 칸은 아이 원국 세운 점수로 고른 「트이는 해」(가장 좋은 흐름이 시작되는 해)로 늘 선다
  const kidFlow = /트이는 해<\/dt><dd[^>]*>(20\d\d)년/.exec(html)?.[1];
  check("W70 아이 결과지는 부모에게: 「네 아이 사주,」 · 장마다 「부모가 해 줄 한 가지」 · 맨 앞 「아이 등급」·「트이는 해」·「조심할 해 2030년」 · 「자리」 대신 「팔자」", html.includes("네 아이 사주,") && (html.match(/data-help/g) ?? []).length >= 10 &&
    html.includes("부모가 해 줄 한 가지") && html.includes("아이 등급") && !!kidFlow && Number(kidFlow) !== 2030 && /조심할 해<\/dt><dd[^>]*>2030년/.test(html) && !html.includes("님의 사주,<br/>전부 열었어") &&
    html.includes("이 아이가 타고난 팔자") && !html.includes("타고난 자리"),
    { ne: html.includes("네 아이 사주,"), help: (html.match(/data-help/g) ?? []).length, tier: html.includes("아이 등급"), kidFlow, leak: /조심할 해<\/dt><dd[^>]*>2030년/.test(html) });
  html = await page(mumGrade);
  check("엄마 결과지: 이미 받은 재물운 → 보기 카드 · 사기 카드 0 · 세트 줄도 사라짐", !html.includes("data-wealth-buy") && html.includes(`/results/${setWealth?.id}`) && html.includes("벌써 받았지") && !html.includes("data-family-set"));
  // 12/31 ⑦ — 세트 없이 산 가족 풀이(자식 19,900): 결과지 두 자리(5장 뒤·끝)와 결제 대기 화면에 재물운 14,900원 카드가 없다(카드 글이 산 손님 본인에게 하는 말).
  {
    const fam1 = await order({ input: KID, email: "fam-only@example.com", family: true, couponToken: setToken, relation: "daughter" });
    const famRes = await confirm({ paymentKey: "tpk_fam_only", orderId: fam1.data.orderId, amount: 19900, purchaseTrackingVersion: 2 });
    const famGrade = String(((await famRes.json()) as { resultId: string }).resultId);
    const famHtml = await page(famGrade);
    const famWait = await draw("/checkout/success", successPage({ searchParams: Promise.resolve({ paymentKey: "tpk_fam_only", orderId: String(fam1.data.orderId), amount: "19900" }) }));
    check("12/31 가족 풀이(세트 없음) 결과지: 재물운 사기 카드 0(5장 뒤·끝) · 가족 표시 · 끝은 「다른 식구는」", fam1.status === 200 && fam1.row?.amount === 19900 &&
      isFamilyReading(fam1.input?.concerns as string[]) && !famHtml.includes("data-wealth-buy") && !famHtml.includes("data-wealth-upsell=") && famHtml.includes("다른 식구는"),
      { status: fam1.status, buy: famHtml.includes("data-wealth-buy"), upsell: famHtml.includes("data-wealth-upsell=") });
    check("12/31 가족 풀이(세트 없음) 결제 대기 화면: 재물운 사기 카드 0", !famWait.includes("data-wealth-upsell") && !famWait.includes("data-wealth-buy") && famWait.includes("data-grade-analyzing"),
      { upsell: famWait.includes("data-wealth-upsell") });
  }
  const kidWealthEl = (await inRequest("/results/[resultId]", () => resultPage({ params: Promise.resolve({ resultId: String(setWealth?.id) }) }))) as ReactNS.ReactElement<Row>;
  const setWealthHtml = renderToStaticMarkup(ReactNS.createElement(AppRouterContext.Provider, { value: fakeRouter as never },
    await inRequest("/results/[resultId]", async () => (kidWealthEl.type as (p: Row) => Promise<ReactNS.ReactElement>)(kidWealthEl.props))));
  check("세트 재물운 화면의 생일 = 산 손님(1993) — 아이(1978) 아님", setWealthHtml.includes("1993") && !/1978\s*[.년]/.test(setWealthHtml));
  // W76 재물운 결과지 끝 — 권하는 사주는 산 손님 본인(1993 · 45세 미만 → 귀신 크게). 세트(가족 풀이를 산 손님)라 자식 한 줄은 「다른 식구는」.
  //   귀신 표는 이 손님이 등급을 산 사람이라 이 주문 결제 시각 + 24시간(24,900). 가족 쿠폰에 「내 재물운」 세트는 안 붙는다(이미 가짐).
  const wealthTail = setWealthHtml.slice(setWealthHtml.indexOf("data-wealth-cross-sell"));
  check("W76 재물운 결과지 끝: 귀신 큰 카드(24,900 · 본인 사주) → 「다른 식구는」 한 줄 · 큰 카드 하나", setWealthHtml.includes("data-wealth-cross-sell") &&
    wealthTail.includes("data-guisin-xsell") && wealthTail.includes("24,900원") && wealthTail.indexOf("data-guisin-xsell") < wealthTail.indexOf('data-after-more="family"') &&
    wealthTail.includes("다른 식구는 언제 트일까?") && !wealthTail.includes("data-family-upsell") && !wealthTail.includes("data-family-set") && bigCards(wealthTail) === 1);

  // W76(12/30 지니사주) — 산 뒤 카드를 만들다 오류가 나도 돈 낸 결과지는 꼭 열린다: 카드만 빼고 본문은 그대로.
  //   귀신 상품 값이 비어 있으면(운영 DB 의 price null) 카드 글을 만들다 TypeError 가 난다 — 그 상태로 두 결과지(엄마 등급 · 세트 재물운)를 그린다.
  {
    const drawWealth = async (id: string) => {
      const el = (await inRequest("/results/[resultId]", () => resultPage({ params: Promise.resolve({ resultId: id }) }))) as ReactNS.ReactElement<Row>;
      return renderToStaticMarkup(ReactNS.createElement(AppRouterContext.Provider, { value: fakeRouter as never },
        await inRequest("/results/[resultId]", async () => (el.type as (p: Row) => Promise<ReactNS.ReactElement>)(el.props))));
    };
    const ghostProduct = db.table("products").find((p) => p.id === GUISIN_PRODUCT)!;
    const keepPrice = ghostProduct.price;
    ghostProduct.price = null;
    const logged: string[] = [];
    const keepError = console.error;
    console.error = (...a: unknown[]) => { logged.push(a.map(String).join(" ")); };
    let brokenGrade = "", brokenWealth = "";
    try {
      brokenGrade = await page(mumGrade);
      brokenWealth = await drawWealth(String(setWealth?.id));
    } finally {
      console.error = keepError;
      ghostProduct.price = keepPrice;
    }
    check("W76 카드 만들기 오류에도 등급 결과지는 열림: 15장 · 재물운 카드(벌써 받았지) 그대로 · 산 뒤 카드 구역만 빠짐 · 기록 남김",
      brokenGrade.includes("data-grade-result") && (brokenGrade.match(/data-chapter="/g) ?? []).length === 15 && brokenGrade.includes("벌써 받았지") &&
      !brokenGrade.includes("data-grade-cross-sell") && !brokenGrade.includes("data-guisin-xsell") && !brokenGrade.includes("data-after-more") &&
      logged.some((l) => l.includes("[after-buy] grade")), { chapters: (brokenGrade.match(/data-chapter="/g) ?? []).length, logged });
    check("W76 카드 만들기 오류에도 재물운 결과지는 열림: 8부 · 산 손님 생일(1993) 그대로 · 끝 카드 구역만 빠짐 · 기록 남김",
      brokenWealth.includes("data-wealth-result") && (brokenWealth.match(/data-testid="wealth-chapter"/g) ?? []).length === 8 && brokenWealth.includes("1993") &&
      !brokenWealth.includes("data-wealth-cross-sell") && !brokenWealth.includes("data-guisin-xsell") &&
      logged.some((l) => l.includes("[after-buy] wealth")), { chapters: (brokenWealth.match(/data-testid="wealth-chapter"/g) ?? []).length, logged });
    const healed = await page(mumGrade);
    check("W76 오류가 걷히면 다음 열 때 카드가 돌아옴(귀신 큰 카드)", healed.includes("data-grade-cross-sell") && healed.includes("data-guisin-xsell"));
  }

  // W76(12/30 지니사주) — 등급만 산 뒤 재물운을 따로 산 손님: 자식 카드에 「내 재물운까지 세트」 줄이 안 붙는다(이미 가진 재물운을 또 팔지 않음).
  {
    const solo = await order({ email: "solo-wealth@example.com" });
    res = await confirm({ paymentKey: "tpk_solo_grade", orderId: solo.data.orderId, amount: 34900, purchaseTrackingVersion: 2 });
    const soloGrade = String(((await res.json()) as { resultId: string }).resultId);
    process.env.AFTER_BUY_PREVIEW_OFF = "guisin"; // 33세 손님이라 귀신이 크게 나온다 — 자식 카드를 큰 카드로 올려서 세트 줄을 본다
    const beforeWealth = await page(soloGrade);
    // 따로 산 재물운(같은 결과 이메일 · 같은 생일·성별) — 결제된 재물운 주문 한 건과 그 결과지
    const soloWealthOrder = randomUUID(), soloWealthResult = randomUUID();
    db.table("orders").push({ id: soloWealthOrder, order_id: `w76-solo-wealth-${soloWealthOrder.slice(0, 8)}`, product_id: WEALTH_PRODUCT, amount: 14900, status: "paid",
      guest_email: "solo-wealth@example.com", user_id: null, created_at: new Date().toISOString(), paid_at: new Date().toISOString() });
    db.table("saju_inputs").push({ order_id: soloWealthOrder, name: BUYER.name, birth_date: BUYER.birthDate, birth_time: null, time_unknown: true, gender: BUYER.gender, calendar: BUYER.calendar, concerns: [] });
    db.table("saju_results").push({ id: soloWealthResult, order_id: soloWealthOrder, product_slug: GRADE_WEALTH_SKU, interpretation_md: "", created_at: new Date().toISOString() });
    const afterWealth = await page(soloGrade);
    delete process.env.AFTER_BUY_PREVIEW_OFF;
    check("W76 등급만 산 뒤 재물운을 따로 산 손님: 재물운 「보기」 카드 · 자식 카드에 「내 재물운까지 세트」 줄 없음(사기 전엔 있었음)",
      beforeWealth.includes("data-family-set") && beforeWealth.includes("data-wealth-buy") &&
      afterWealth.includes("data-family-upsell") && !afterWealth.includes("data-family-set") && !afterWealth.includes("data-wealth-buy") && afterWealth.includes(`/results/${soloWealthResult}`),
      { before: beforeWealth.includes("data-family-set"), after: afterWealth.includes("data-family-set"), buy: afterWealth.includes("data-wealth-buy") });
  }

  const mumRow = db.table("saju_results").find((r) => r.id === mumGrade)!;
  const buyGuisin = async (extra: Row, email: string) => {
    const r = await post("/api/orders/create", { productId: GUISIN_PRODUCT, ...BUYER, email, concerns: [], ...extra }, createRoute.POST);
    const d = (await r.json()) as { orderId?: string; amount?: number; code?: string };
    return { status: r.status, ...d, row: db.table("orders").find((o) => o.order_id === d.orderId) };
  };
  const full39 = await buyGuisin({}, "set-mum@example.com");
  // W70 — 표의 끝 = 등급 결제(paid_at) + 24시간. 결과지가 그 값으로 만든다.
  const mumOrder = () => db.table("orders").find((o) => o.order_id === mum.data.orderId)!;
  const mumPaidAt = Date.parse(String(mumOrder().paid_at));
  const offerNow = issueGuisinBuyerToken(mumPaidAt);
  check("엄마 등급 주문의 결제 시각으로 표가 나온다(끝 = 결제 + 24시간)", Number.isFinite(mumPaidAt) && !!offerNow && Date.parse(offerNow.until) === mumPaidAt + 24 * 3_600_000, { paid: mumOrder().paid_at, until: offerNow?.until });
  const g = await buyGuisin({ buyerToken: offerNow!.token, displayedAmount: 24900 }, "set-mum@example.com");
  check("귀신사주: 표 없이 39,900 · 24시간 안 표 24,900(정가 미결제 주문을 다시 안 씀)", full39.row?.amount === 39900 && g.status === 200 && g.row?.amount === 24900 && g.orderId !== full39.orderId, { full: full39.row?.amount, buyer: g.row?.amount });
  const fresh = issueGuisinBuyerToken(Date.now() - 3_600_000)!.token;
  const lateToken = issueGuisinBuyerToken(Date.now() - 25 * 3_600_000, Date.now() - 25 * 3_600_000 + 1)!.token; // 결제 직후 받아 둔 표를 25시간 뒤에 씀
  const forgedGhost = `${fresh.split(".")[0]}.xxxx`;
  const gForgedShown = await buyGuisin({ buyerToken: forgedGhost, displayedAmount: 24900 }, "x1@example.com");
  const gLateShown = await buyGuisin({ buyerToken: lateToken, displayedAmount: 24900 }, "x2@example.com");
  check("고친 표·지난 표로 24,900원을 보이고 누르면 → 주문 없이 39,900원을 알림(PRICE_CHANGED)", [gForgedShown, gLateShown].every((r) => r.status === 409 && r.code === "PRICE_CHANGED" && r.amount === 39900 && !r.orderId), [gForgedShown, gLateShown].map((r) => [r.status, r.code, r.amount]));
  const gForged = await buyGuisin({ buyerToken: forgedGhost }, "x1@example.com");
  const gLate = await buyGuisin({ buyerToken: lateToken, displayedAmount: 39900 }, "x2@example.com");
  check("고친 표·지난 표는 39,900원 주문(화면만 막지 않는다 — 값이 내려가지 않음)", gForged.status === 200 && gForged.row?.amount === 39900 && gLate.status === 200 && gLate.row?.amount === 39900, [gForged.row?.amount, gLate.row?.amount]);
  const gOther = await buyGuisin({ productId: WEALTH_PRODUCT, buyerToken: fresh }, "x3@example.com");
  check("귀신 표를 다른 상품에 쓰기 → 409", gOther.status !== 200 && !gOther.orderId, gOther.status);

  // W70 — 결과지 끝 카드: 24시간 안 = 줄 그은 39,900 → 24,900 · 「등급 보신 분만」 / 지남·결제 시각 없음 = 39,900 하나
  const ghostCard = (h: string) => h.slice(h.indexOf("data-guisin-xsell"));
  html = await page(mumGrade);
  check("24시간 안 결과지: 귀신 카드 24,900 · 줄 그은 39,900 · 「등급 보신 분만」", ghostCard(html).includes('data-guisin-xsell-price="buyer"') && ghostCard(html).includes("<del>39,900원</del>") && ghostCard(html).includes("24,900원") && ghostCard(html).includes("등급 보신 분만"));
  const savedPaid = mumOrder().paid_at;
  mumOrder().paid_at = new Date(Date.now() - 25 * 3_600_000).toISOString();
  html = await page(mumGrade);
  check("결제 25시간 뒤 결과지: 귀신 카드 39,900 하나 · 줄 그은 값·「등급 보신 분만」 없음", ghostCard(html).includes('data-guisin-xsell-price="regular"') && ghostCard(html).includes("39,900원") && !ghostCard(html).includes("<del>") && !ghostCard(html).includes("24,900원") && !ghostCard(html).includes("등급 보신 분만"));
  mumOrder().paid_at = null;
  html = await page(mumGrade);
  check("결제 시각 없는 주문 결과지: 할인 없음(39,900 하나)", ghostCard(html).includes('data-guisin-xsell-price="regular"') && !ghostCard(html).includes("24,900원"));
  mumOrder().paid_at = savedPaid;

  g.row!.status = "paid";
  const ghostResult = randomUUID();
  db.table("saju_results").push({ id: ghostResult, order_id: g.row!.id, product_slug: "guisin-saju", myeongsik: mumRow.myeongsik, interpretation_md: "## 1편\n글", llm_provider: "fake", llm_model: "fake", raw_analysis: mumRow.raw_analysis, created_at: new Date().toISOString() });
  html = await page(mumGrade);
  check("귀신사주까지 산 손님: 귀신 카드 사라지고 가족 카드만", !html.includes("data-guisin-xsell") && html.includes("data-family-price"));
  html = await page(ghostResult);
  check("등급을 이미 산 손님의 귀신 결과지: 등급 카드 없음", !html.includes("data-grade-guest"));
  const onlyGhost = await buyGuisin({}, "ghost-only@example.com");
  onlyGhost.row!.status = "paid";
  const ghostOnly = randomUUID();
  db.table("saju_results").push({ ...db.table("saju_results").find((r) => r.id === ghostResult)!, id: ghostOnly, order_id: onlyGhost.row!.id });
  html = await page(ghostOnly);
  // W75 — 다른 풀이 결과지의 「내 등급」 카드(GradeGuestCard)는 이번에 안 옮겼다 → 귀신만 산 손님 결과지도 지금 운영 그대로(등급 카드 없음)
  check("W75 귀신사주만 산 손님: 등급 카드 없음(안 옮김)", !html.includes("data-grade-guest"));

  check("외부 호출(AI·만세력 등) 0", blocked.length === 0, blocked);

  // ── 결과 ──
  const failures = checks.filter((x) => !x.pass);
  console.log(JSON.stringify({ checks: `${checks.length - failures.length}/${checks.length}`, calls: { toss: tossCalls.length, capi: capiBodies.length, mails: mails.length, gradeGen: gradeGen.calls, blocked: blocked.length } }, null, 2));
  console.log(failures.length ? `__W63_FAIL__ ${failures.length}` : "__W63_OK__");
  if (failures.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error("__W63_FAIL__ 예외", e);
  process.exitCode = 1;
}).finally(() => {
  globalThis.fetch = realFetch;
});
