// 결과 메일 — 기록 · 한 통만 · 못 보낸 것 다시 보내기. 가짜 DB·가짜 메일(실제 발송 없음).
//   node --import tsx scripts/test-result-mail.mts
import assert from "node:assert/strict";
Object.assign(process.env, { NEXT_PUBLIC_SITE_URL: "https://example.invalid", RESEND_API_KEY: "test", EMAIL_FROM: "a@example.invalid" });
const realSet = globalThis.setTimeout;
globalThis.setTimeout = ((f: () => void, ms?: number) => realSet(f, (ms ?? 0) >= 1000 && (ms ?? 0) < 9000 ? 0 : ms)) as never;
const { countUnsentMails, deliverResultMail, retryResultMails, mailBackoffMs, mailStates, MAX_MAIL_TRIES } = await import("../src/lib/result-mail");

type Row = Record<string, unknown>;
const now = Date.parse("2026-12-24T09:00:00Z"), ago = (m: number) => new Date(now - m * 60_000).toISOString();
// Resend 흉내: 성공한 key 는 다시 안 보낸다
let answers: (number | "down")[] = [], box: { to: string; key: string }[] = [], hits = 0; const used = new Set<string>();
globalThis.fetch = (async (_: unknown, init: { body: string; headers: Record<string, string> }) => {
  hits++; const a = answers.shift() ?? 200, key = init.headers["Idempotency-Key"];
  if (a === "down") throw new Error("socket");
  if (a !== 200) return new Response(JSON.stringify({ name: a === 422 ? "validation_error" : a === 429 ? "daily_quota_exceeded" : "application_error" }), { status: a });
  if (used.has(key)) return new Response("{}"); // 같은 key·같은 내용 = 같은 답, 메일은 안 나감
  used.add(key); box.push({ to: JSON.parse(init.body).to, key }); return new Response("{}");
}) as never;

let T: Record<string, Row[]> = {}, broken = "";
const service = { auth: { admin: { getUserById: async () => ({ data: { user: null } }) } }, from: (t: string) => {
  let rows = [...(T[t] ?? [])], one = false;
  const q: Record<string, unknown> = {
    select: () => q, maybeSingle: () => { one = true; return q; }, limit: (n: number) => { rows = rows.slice(0, n); return q; },
    order: (k: string, o: { ascending: boolean }) => { rows.sort((a, b) => String(a[k]).localeCompare(String(b[k])) * (o.ascending ? 1 : -1)); return q; },
    eq: (k: string, v: unknown) => { rows = rows.filter(r => r[k] === v); return q; }, gte: (k: string, v: string) => { rows = rows.filter(r => String(r[k]) >= v); return q; },
    insert: (r: Row) => { (T[t] ??= []).push({ created_at: new Date(now).toISOString(), ...r }); return q; },
    then: (f: (v: unknown) => unknown) => Promise.resolve(broken === t ? { data: null, error: { code: "X" } } : { data: one ? rows[0] ?? null : rows, error: null }).then(f),
  }; return q; } } as never;
const full = "### 1. 첫 장\n" + "풀이 글이 이어진다. ".repeat(400);
const seed = () => { answers = []; box = []; hits = 0; used.clear(); broken = ""; T = {
  products: [{ id: "p", name: "사주 등급" }], analytics_events: [],
  orders: [{ id: "o1", status: "paid", user_id: null, guest_email: "me@example.invalid", product_id: "p", amount: 34900, refunded_amount: 0 }],
  saju_results: [{ id: "r1", order_id: "o1", interpretation_md: full, created_at: ago(60) }] }; };
const logs = () => T.analytics_events.map(e => e.props as Row);
const fail = (code: string, min: number, order = "o1") => ({ event: "result_mail", props: { order, ok: false, code }, created_at: ago(min) });
const m = { order: "o1", to: "me@example.invalid", member: false, resultId: "r1", productName: "사주 등급" };

seed(); await Promise.all([deliverResultMail(service, { ...m, from: "generate" }), deliverResultMail(service, { ...m, from: "email" })]);
assert.equal(box.length, 1, "겹쳐 불려도 한 통"); assert.ok(!JSON.stringify(logs()).includes("@"), "기록에 주소가 없다"); assert.ok(!box[0].key.includes("@"));
await deliverResultMail(service, { ...m, from: "admin", round: "a1" }); assert.equal(box.length, 2, "관리자가 누르면 새로 간다");
console.log("1 ✓ 겹쳐도 한 통 · 기록에 손님 정보 없음 · 관리자 다시 보내기는 나감");

seed(); answers = [500, "down", 200]; assert.equal((await deliverResultMail(service, { ...m, from: "generate" })).ok, true); assert.equal(hits, 3); assert.deepEqual(logs(), [{ order: "o1", ok: true, from: "generate" }]);
seed(); answers = [500, 500, 500]; await deliverResultMail(service, { ...m, from: "generate" }); assert.deepEqual(logs(), [{ order: "o1", ok: false, from: "generate", code: "500 application_error" }]);
seed(); answers = [422]; await deliverResultMail(service, { ...m, from: "generate" }); assert.equal(hits, 1, "주소가 틀리면 그 자리에서 또 안 보낸다");
seed(); answers = [429]; await deliverResultMail(service, { ...m, from: "generate" }); assert.equal(hits, 1, "하루 한도면 나중에");
seed(); const boom = { from: () => { throw new Error("db"); } } as never; assert.equal((await deliverResultMail(boom, { ...m, from: "email" })).ok, true, "기록이 안 돼도 보낸 건 보낸 것");
console.log("2 ✓ 잠깐 막히면 바로 두 번 더 · 끝내 안 되면 이유를 남김");

const run = () => retryResultMails(service, { limit: 5, now });
seed(); T.analytics_events = [fail("500 application_error", 5)]; assert.equal((await run()).tried, 0, "10분은 쉰다");
seed(); T.analytics_events = [fail("500 application_error", 11)]; assert.deepEqual(await run(), { failed: 1, tried: 1, sent: 1 }); assert.equal(box[0].to, m.to); assert.equal((await run()).tried, 0, "간 뒤엔 안 보낸다");
seed(); T.analytics_events = [fail("422 validation_error", 600)]; assert.deepEqual(await run(), { failed: 1, tried: 0, sent: 0 }); assert.deepEqual(await countUnsentMails(service, now), { count: 1, stuck: 1 });
seed(); T.analytics_events = Array.from({ length: MAX_MAIL_TRIES }, (_, i) => fail("500 x", 2000 + i)); assert.equal((await run()).tried, 0, "여덟 번이면 멈춘다");
seed(); T.analytics_events = [fail("network", 11)]; used.add([...(await (async () => { await deliverResultMail(service, { ...m, from: "generate" }); T.analytics_events = [fail("network", 11)]; return used; })())][0]); box = [];
assert.equal((await run()).sent, 1); assert.equal(box.length, 0, "답만 못 들은 메일은 두 통 안 간다"); assert.equal((await run()).tried, 0);
console.log("3 ✓ 쉬었다 다시 · 간 뒤엔 멈춤 · 틀린 주소와 여덟 번은 사람이");

for (const [why, f] of [["환불", () => { T.orders[0].refunded_amount = 34900; }], ["결제 전", () => { T.orders[0].status = "pending"; }], ["주소 없음", () => { T.orders[0].guest_email = "x@no-email.invalid"; }], ["풀이 없음", () => { T.saju_results = []; }]] as [string, () => void][]) {
  seed(); T.analytics_events = [fail("500 x", 11)]; f(); assert.equal((await run()).tried, 0, why); assert.equal(box.length, 0, why);
}
seed(); broken = "analytics_events"; await assert.rejects(run); assert.equal(box.length, 0);
const s = mailStates([{ order: "o", ok: false, code: "500", at: "1" }, { order: "o", ok: true, code: null, at: "2" }]).get("o")!; assert.equal(s.sentAt, "2");
assert.equal(mailBackoffMs(1), 600_000); console.log("4 ✓ 환불·결제 전·주소 없음·풀이 없음엔 안 보냄 · 기록을 못 읽으면 안 보냄\nPASS test-result-mail");
