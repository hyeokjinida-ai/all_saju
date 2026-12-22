// 실제 만세력·LLM, 메모리 DB: 결제 승인·메일·business 테이블 네트워크 쓰기는 없다.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
for (const file of [".env.local", ".env"]) {
  try { process.loadEnvFile(file); } catch { /* 다음 파일 */ }
}
const ORDER = "11111111-1111-4111-8111-111111111111";
const PRODUCT = "22222222-2222-4222-8222-222222222222";
const RESULT = "33333333-3333-4333-8333-333333333333";
// 견본 손님(W18): 「검수」 1994-06-01 여자 — 이름은 GUISIN_SAMPLE_NAME 으로 바꿀 수 있다.
// W32: 다른 손님으로 뽑을 때 — GUISIN_SAMPLE_BIRTH(YYYY-MM-DD) · _TIME(HH:MM, 없으면 시 모름) · _GENDER(female|male)
//      · _REL(연애 상태) · _TAG(남길 파일 꼬리표: guisin-sample-result.<TAG>.md · guisin-sample-analysis.<TAG>.json)
const env = process.env;
const TAG = /^[\w가-힣-]{1,40}$/.test(env.GUISIN_SAMPLE_TAG ?? "") ? `.${env.GUISIN_SAMPLE_TAG}` : "";
const input = { name: env.GUISIN_SAMPLE_NAME || "검수", birthDate: env.GUISIN_SAMPLE_BIRTH || "1994-06-01",
  birthTime: env.GUISIN_SAMPLE_TIME || null, timeUnknown: !env.GUISIN_SAMPLE_TIME,
  gender: env.GUISIN_SAMPLE_GENDER === "male" ? "male" : "female", calendar: "solar",
  concerns: [`[프로필] 연애 상태: ${env.GUISIN_SAMPLE_REL || "솔로"}`] };
type Row = Record<string, unknown>;
type Reply = { data: unknown; error: null };
let saved: Row | undefined;
let usageRow: Row | undefined;
const calls: string[] = [];
class Query implements PromiseLike<Reply> {
  private op = "select";
  private columns = "";
  private many = false;
  private one = false;
  constructor(private table: string) {}
  select(columns: string) { this.columns = columns; return this; }
  eq(_key: string, _value: unknown) { return this; }
  in(_key: string, _value: unknown) { this.many = true; return this; }
  order() { return this; }
  limit() { return this; }
  maybeSingle() { this.one = true; return this; }
  single() { this.one = true; return this; }
  upsert(row: Row) {
    if (this.table !== "saju_results") throw new Error("허용되지 않은 모크 쓰기");
    this.op = "upsert"; saved = row; return this;
  }
  update(row: Row) {
    if (this.table !== "saju_results") throw new Error("허용되지 않은 모크 쓰기");
    this.op = "update"; usageRow = row; return this;
  }
  private reply(): Reply {
    calls.push(`${this.table}:${this.op}:${this.columns}`);
    if (this.table === "orders") return { data: { id: ORDER, status: "paid", product_id: PRODUCT, guest_email: null }, error: null };
    if (this.table === "products") {
      const row = { id: PRODUCT, slug: "guisin-saju", name: "귀신사주", bundle_slugs: null };
      return { data: this.many ? [row] : row, error: null };
    }
    if (this.table === "saju_inputs") return { data: { name: input.name, birth_date: input.birthDate,
      birth_time: input.birthTime, time_unknown: input.timeUnknown, gender: input.gender,
      calendar: input.calendar, concerns: input.concerns }, error: null };
    if (this.table === "product_styles") return { data: [], error: null };
    if (this.table === "saju_results") return { data: this.op === "upsert" ? { id: RESULT } : this.one || this.op === "update" ? null : [], error: null };
    throw new Error(`예상하지 못한 테이블: ${this.table}`);
  }
  then<T = Reply, E = never>(resolve?: ((value: Reply) => T | PromiseLike<T>) | null,
    reject?: ((reason: unknown) => E | PromiseLike<E>) | null): PromiseLike<T | E> {
    return Promise.resolve().then(() => this.reply()).then(resolve, reject);
  }
}
async function main() {
  // 메일 발송 경로가 실수로 추가돼도 외부 발송을 차단한다. 실제 API는 만세력·LLM만 허용한다.
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (request: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const url = new URL(typeof request === "string" ? request : request instanceof URL ? request.href : request.url);
    if (url.hostname.includes("resend.com") || url.hostname.includes("tosspayments.com")) throw new Error("결제·메일 네트워크 금지");
    if (url.hostname.endsWith("supabase.co") && url.pathname.startsWith("/rest/v1/")) {
      const table = url.pathname.slice("/rest/v1/".length).split("/")[0];
      if (!["saju_analysis_cache", "saju_api_calls"].includes(table)) throw new Error(`business DB 네트워크 금지: ${table}`);
      // W32: 운영 DB에는 읽기만 — 명식 캐시 저장·호출 기록 insert 도 막는다(두 곳 다 try/catch 라 결과지 생성은 그대로 간다).
      const method = (init?.method ?? (request instanceof Request ? request.method : "GET")).toUpperCase();
      if (method !== "GET" && method !== "HEAD") throw new Error(`운영 DB 쓰기 금지: ${method} ${table}`);
    }
    return originalFetch(request, init);
  }) as typeof fetch;
  const { generateResultForOrder } = await import("../src/lib/saju/generate-result");
  const { splitChapters, countPendingChapters, hasRealInterpretation } = await import("../src/lib/saju/chapters");
  const { GUISIN_CHAPTERS, splitGuisinChapterPages } = await import("../src/lib/saju/guisin");
  const { outlineTitles, coreChapterIndexes } = await import("../src/lib/saju/prompt");
  const { checkGuisinMarkdown } = await import("../src/lib/saju/guisin-check");
  const { parseGuisinChapter, guisinBusyLines } = await import("../src/lib/saju/guisin-paid");
  const { llmCostKrw } = await import("../src/config/pnl");
  const checks: { name: string; pass: boolean }[] = [];
  const check = (name: string, pass: boolean) => { checks.push({ name, pass }); console.log(`${pass ? "PASS" : "FAIL"} ${name}`); };
  check("목차·핵심편 일치", JSON.stringify(outlineTitles("guisin-saju")) === JSON.stringify(GUISIN_CHAPTERS.map(c => c.title)) && JSON.stringify(coreChapterIndexes("guisin-saju")) === "[0,2,4,9]");
  const outcome = await generateResultForOrder(ORDER, { service: { from: (table: string) => new Query(table) } as unknown as SupabaseClient });
  console.log("outcome", JSON.stringify(outcome));
  check("완성본 신규 생성", outcome.ok && outcome.reused === false && (outcome.pending ?? 0) === 0);
  const md = String(saved?.interpretation_md ?? "");
  const { chapters } = splitChapters(md);
  check("10편", chapters.length === 10);
  const rows = chapters.map((chapter, i) => ({ title: chapter.title.replace(/^\d+\.\s*/, ""),
    pages: splitGuisinChapterPages(chapter.body, GUISIN_CHAPTERS[i]?.pages ?? 1).length,
    chars: chapter.body.length,
    forbidden: (chapter.body.match(/(습니다|합니다|해요|예요|세요|하거라|이니라|느니라|당신)/g) ?? []).length }));
  check("편별 제목 일치", rows.length === 10 && rows.every((row, i) => row.title === GUISIN_CHAPTERS[i].title));
  check("편별 장수·합계 52", rows.length === 10 && rows.every((row, i) => row.pages === GUISIN_CHAPTERS[i].pages) && rows.reduce((n, row) => n + row.pages, 0) === 52);
  check("다섯 갈래 글자·제목", ["鬼", "欲", "情", "財", "運", "니 발목 잡은 그놈", "기회인 척하는 헛것", "니 곁에 올 사람", "니가 쥘 돈의 그릇", "니 황금기가 트이는 때"].every(word => md.includes(word)));
  const dialect = (md.match(/니더|기라|카든|카데|있제|헌데|봐라|할매/g) ?? []).length;
  const forbidden = (md.match(/(습니다|합니다|해요|예요|세요|하거라|이니라|느니라|당신)/g) ?? []).length;
  check("사투리 표지 25개 이상", dialect >= 25);
  check("금지 어미·호칭 0개", forbidden === 0 && rows.every(row => row.forbidden === 0));
  check("pending 0·실제 본문", countPendingChapters(md) === 0 && hasRealInterpretation(md));
  check("전체 12000자 이상", md.length >= 12000);
  // W18 — 편 틀 · 바쁘믄 이것만 봐라 · 검사기
  const heads = chapters.map((c) => parseGuisinChapter(c.body).head);
  check("10편 모두 머리 줄(말풍선·결론·한마디·할 일 2·하지 마라)", heads.every((h) => !!h && h.bubbles.length > 0 && !!h.conclusion && !!h.word && h.dos.length >= 2 && h.donts.length >= 1));
  check("바쁘믄 이것만 봐라 세 줄", guisinBusyLines(heads).length === 3);
  const review = checkGuisinMarkdown(md);
  for (const h of review.hard) console.log(`  HARD ${h}`);
  for (const w of review.warn) console.log(`  warn ${w}`);
  check("W18 검사기 hard 0", review.hard.length === 0);
  check("공백 빼고 1만 자 이상", review.stats.charsNoSpace >= 10000);
  fs.writeFileSync(path.join(os.tmpdir(), `guisin-sample-result${TAG}.md`), md);
  fs.writeFileSync(path.join(os.tmpdir(), `guisin-sample-analysis${TAG}.json`), JSON.stringify({ input, analysis: saved?.raw_analysis }, null, 2));
  const usage = { prompt: Number(usageRow?.prompt_tokens ?? 0), cached: Number(usageRow?.cached_tokens ?? 0), completion: Number(usageRow?.completion_tokens ?? 0) };
  const model = String(saved?.llm_model ?? "");
  const costKrw = Math.round(llmCostKrw(model, usage) * 10) / 10;
  console.log(`토큰 ${JSON.stringify(usage)} · 모델 ${model} · 원가 약 ₩${costKrw}`);
  fs.writeFileSync(path.join(os.tmpdir(), `guisin-sample-check${TAG}.json`), JSON.stringify(review, null, 2));
  const summary = { checks, rows, totalChars: md.length, dialect, forbidden, calls, usage, model, costKrw, stats: review.stats, hard: review.hard, warn: review.warn };
  fs.writeFileSync(path.join(os.tmpdir(), `guisin-flow-summary${TAG}.json`), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  const failures = checks.filter(c => !c.pass).length;
  console.log(failures ? `__FLOW_FAIL__ ${failures}` : "__FLOW_OK__");
  if (failures) process.exitCode = 1;
}
main().catch(() => { console.error("__FLOW_FAIL__ 생성 검증 예외 (키·원문 오류 출력 생략)"); process.exitCode = 1; });
