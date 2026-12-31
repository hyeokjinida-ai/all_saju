// 명운록 명과학 — 계산값 · 주문 받기 · 권마다 쓰기(시간 넘으면 이어 쓰기 · 겹쳐 쓰기 막기 · 메일 한 번). 돈·AI·DB·네트워크 안 씀.
//   node --experimental-test-module-mocks --import tsx scripts/test-myeonggwa.mts
import assert from "node:assert/strict";
import { mock } from "node:test";
import path from "node:path";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

Object.assign(process.env, {
  NEXT_PUBLIC_SITE_URL: "https://example.invalid", NEXT_PUBLIC_SUPABASE_URL: "https://YOUR_PROJECT.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "x",
  NEXT_PUBLIC_TOSS_CLIENT_KEY: "x", SUPABASE_SECRET_KEY: "x", TOSS_SECRET_KEY: "x", SAJU_API_URL: "https://saju.example.invalid/api", SAJU_API_KEY: "x",
  MG_SALE_PREVIEW: "1", // 판매 스위치(lib/mg-sale.ts)를 켠 상태로 본다
  LLM_PROVIDER: "openai", LLM_MODEL: "mock", RESEND_API_KEY: "test", EMAIL_FROM: "a@example.invalid",
  MG_BOOK_CONCURRENCY: "1", MG_TIME_BUDGET_MS: "0", // 한 번 부를 때 한 권만 쓰게 — 「시간 넘으면 다 쓴 권부터 열고 이어 쓰기」 길을 시험한다
});
const fx = (f: string) => JSON.parse(readFileSync(path.join(process.cwd(), "scripts/fixtures", f), "utf8"));
const FIXTURES = ["grade-inseong-1968-analysis.json", "grade-siksang-1978-analysis.json", "saju-grade-15jang-analysis.json", "wealth-full-analysis.json"].map(fx);
const deep = (o: unknown, k: string): unknown => {
  if (!o || typeof o !== "object") return undefined;
  if (k in (o as Record<string, unknown>)) return (o as Record<string, unknown>)[k];
  for (const v of Object.values(o as Record<string, unknown>)) { const r = deep(v, k); if (r !== undefined) return r; }
  return undefined;
};
const analyses = FIXTURES.map((f) => ({ ganji: deep(f, "ganji"), gyeokguk: deep(f, "gyeokguk"), sipseong: deep(f, "sipseong"), daeun: deep(f, "daeun"), seun: deep(f, "seun"),
  weolun: deep(f, "weolun"), hapchung: deep(f, "hapchung"), guiin: deep(f, "guiin"), dohwa: deep(f, "dohwa"), hongyeom: deep(f, "hongyeom"), twelveFortune: deep(f, "twelveFortune") }));

// ── 가짜 DB ─────────────────────────────────────────
type Row = Record<string, unknown>;
const db: Record<string, Row[]> = {};
let seq = 1;
const service = {
  auth: { admin: { getUserById: async () => ({ data: { user: { email: "acc@example.com" } } }) } },
  from(table: string) {
    db[table] ??= [];
    const where: ((r: Row) => boolean)[] = []; let patch: Row | null = null, added: Row | null = null, up: Row | null = null, drop = false, lim = Infinity;
    const get = (r: Row, k: string) => (k === "props->>order" ? (r.props as Row | undefined)?.order : r[k]);
    const run = () => {
      if (added) { const row = { id: seq++, created_at: new Date().toISOString(), ...added }; db[table].push(row); return [row]; }
      if (up) {
        const hit = db[table].find((r) => r.order_id === up!.order_id && r.product_slug === up!.product_slug);
        if (hit) { Object.assign(hit, up); return [hit]; }
        const row = { id: `res-${seq++}`, created_at: new Date().toISOString(), ...up }; db[table].push(row); return [row];
      }
      const hit = db[table].filter((r) => where.every((w) => w(r))).slice(0, lim);
      if (patch) hit.forEach((r) => Object.assign(r, patch));
      if (drop) db[table] = db[table].filter((r) => !hit.includes(r));
      return hit;
    };
    const q: Record<string, unknown> = {
      select: () => q, order: () => q, limit: (n: number) => { lim = n; return q; },
      eq: (k: string, v: unknown) => { where.push((r) => get(r, k) === v); return q; },
      is: (k: string, v: unknown) => { where.push((r) => (r[k] ?? null) === v); return q; },
      in: (k: string, v: unknown[]) => { where.push((r) => v.includes(get(r, k))); return q; },
      gte: (k: string, v: string) => { where.push((r) => String(get(r, k)) >= v); return q; },
      lt: (k: string, v: number) => { where.push((r) => Number(get(r, k)) < v); return q; },
      filter: (k: string, _op: string, v: unknown) => { where.push((r) => get(r, k) === v); return q; },
      like: (k: string, v: string) => { where.push((r) => String(get(r, k)).includes(v.replace(/^%|%$/g, ""))); return q; },
      insert: (r: Row) => { added = r; return q; }, update: (r: Row) => { patch = r; return q; }, delete: () => { drop = true; return q; },
      upsert: (r: Row) => { up = r; return q; },
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }), single: async () => ({ data: run()[0] ?? null, error: null }),
      then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: run(), error: null }).then(ok),
    };
    return q;
  },
};
const mails: string[] = [];
globalThis.fetch = (async (url: unknown, init: { body: string }) => {
  if (String(url) !== "https://api.resend.com/emails") throw new Error(`네트워크 차단: ${String(url)}`);
  mails.push(JSON.parse(init.body).to); return new Response("{}");
}) as never;

const RAW = JSON.parse(readFileSync(path.join(process.cwd(), "scripts/fixtures/grade-inseong-1968-analysis.json"), "utf8"));
const RAW_A = analyses[0];
const src = (p: string) => pathToFileURL(path.join(process.cwd(), p)).href;
let user: { id: string } | null = null;
mock.module(src("src/lib/supabase/server.ts"), { exports: { createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }), createServiceClient: () => service } });
mock.module(src("src/lib/purchase-tracking.ts"), { exports: { capturePurchaseContext: async () => {} } });
mock.module(src("src/lib/gate-order-attribution.ts"), { exports: { recordGateOrder: async () => {} } });
mock.module(src("src/lib/saju/analysis-cache.ts"), { exports: { birthCacheKey: () => "k", getCachedAnalysis: async () => RAW_A, putCachedAnalysis: async () => {} } });
mock.module(src("src/lib/saju/usage.ts"), { exports: { recordSajuApiCall: async () => {}, getUsageCount: async () => 0, TOTAL_LIMIT: 1e9 } });
const prompts: { title: string; users: string[] }[] = [];
mock.module(src("src/lib/saju/llm.ts"), {
  exports: {
    generateInterpretation: async () => ({ text: "", provider: "mock", model: "mock" }),
    generateByChapters: async (title: string, chapters: { user: string; heading?: string }[]) => {
      prompts.push({ title, users: chapters.map((c) => c.user) });
      const text = `## ${title}\n\n` + chapters.map((c) => `${c.heading}\n\n${"풀이 글이 이어집니다. ".repeat(40)}\n`).join("\n");
      return { text, provider: "mock", model: "mock", successCount: chapters.length, totalCount: chapters.length, pendingIdx: [], usage: { prompt: 1, cached: 0, completion: 1 } };
    },
  },
});

const F = await import("../src/lib/saju/myeonggwa-facts.ts");
const V = await import("../src/lib/saju/myeonggwa.ts");
const C = await import("../src/config/myeonggwa.ts");

// ① 간지·십성 공식이 공급사 월운과 같은가(빈 달 근사의 바탕) ──────────────────
let ganjiOk = 0, sipOk = 0, verdictSame = 0, total = 0;
for (const a of analyses) {
  const w = a.weolun as Record<string, unknown> | undefined;
  if (!w) continue;
  const dayStem = String(((a.ganji as Record<string, Record<string, string>>).day).gan);
  const gg = a.gyeokguk as Record<string, unknown>;
  const roleOf = (el: string) => (el === (gg.yongsin as Record<string, string>)?.오행 ? "용신" : el === gg.희신오행 ? "희신" : el === gg.기신오행 ? "기신" : el === gg.구신오행 ? "구신" : "한신");
  const EL: Record<string, string> = { 갑: "목", 을: "목", 병: "화", 정: "화", 무: "토", 기: "토", 경: "금", 신: "금", 임: "수", 계: "수" };
  const BEL: Record<string, string> = { 자: "수", 축: "토", 인: "목", 묘: "목", 진: "토", 사: "화", 오: "화", 미: "토", 신: "금", 유: "금", 술: "토", 해: "수" };
  const MAIN: Record<string, string> = { 자: "계", 축: "기", 인: "갑", 묘: "을", 진: "무", 사: "병", 오: "정", 미: "기", 신: "경", 유: "신", 술: "무", 해: "임" };
  for (const m of [...((w.recentWeoluns as Row[]) ?? []), w.currentWeolun as Row, w.nextWeolun as Row, ...((w.upcomingWeoluns as Row[]) ?? [])].filter(Boolean)) {
    total++;
    if (F.monthGanji(Number(m.year), Number(m.month)) === m.ganji) ganjiOk++;
    const sip = m.sipseongRelation as Record<string, string>;
    if (F.sipseongOf(dayStem, String(m.gan)) === sip.gan && F.sipseongOf(dayStem, MAIN[String(m.ji)]) === sip.ji) sipOk++;
    const j = m.yongsinJudgment as Record<string, unknown>;
    if (F.approxJudgment(roleOf(EL[String(m.gan)]), roleOf(BEL[String(m.ji)])).verdict === j.종합판정) verdictSame++;
  }
}
assert.ok(total >= 30, `월운 표본 ${total}`);
assert.equal(ganjiOk, total, "월건 공식 = 공급사 간지(전 달)");
assert.equal(sipOk, total, "십성(지지 본기) = 공급사 십성(전 달)");
const agree = verdictSame / total;
assert.ok(agree >= 0.6, `빈 달 근사 판정 일치율 ${Math.round(agree * 100)}%`);
console.log(`1 ✓ 월건·십성 공식 ${total}/${total} 일치 · 빈 달 근사 판정 일치율 ${Math.round(agree * 100)}%(참고값)`);

// ② 권 10개 × 명식 4개 — 계산값 규칙 ────────────────────────────
for (const [ai, a] of analyses.entries()) {
  if (!a.weolun) continue;
  const base = F.months2027(a as never).map((m) => `${m.month}${m.base}`).join(",");
  for (const v of C.MG_VOLUMES) {
    for (const gender of ["female", "male"] as const) {
      const f = F.buildMgVolumeFacts(v.slug, a as never, { gender })!;
      const kinds = V.mgChapterKinds(v.slug);
      assert.equal(f.months.length, 12, "열두 달");
      assert.equal(f.months.map((m) => `${m.month}${m.base}`).join(","), base, `${v.key}: 바탕 판정은 열 권이 같다`);
      assert.equal(f.chapterFacts.length, kinds.length); assert.equal(f.monthPlan.length, kinds.length);
      const mv = new Set(f.plan.move.map((p) => p.label)), st = f.plan.stop.map((p) => p.label);
      assert.ok(f.plan.move.length >= 2 && f.plan.stop.length >= 1, `${v.key}#${ai}: 움직일 달 ${f.plan.move.length} · 멈출 달 ${f.plan.stop.length}`);
      assert.ok(st.every((l) => !mv.has(l)), `${v.key}: 움직일 달과 멈출 달이 겹치지 않는다`);
      for (const p of [...f.plan.move, ...f.plan.stop]) assert.ok(p.why.length > 0 && p.label.startsWith("2027년 "), `${v.key} ${p.label}: 까닭 있음`);
      for (const p of f.plan.move) if (p.base === "조심") assert.ok(p.why[0].includes("이 운에서는 열린다"), `${v.key} ${p.label}: 조심 달을 움직일 달로 고르면 까닭을 단다`);
      for (const p of f.plan.stop) if (p.base === "좋음") assert.ok(p.why[0].includes("이 운에서는 멈춘다"), `${v.key} ${p.label}: 좋은 달을 멈출 달로 고르면 까닭을 단다`);
      assert.ok(f.past.length >= 2 && f.past.length <= 3, `${v.key}#${ai}: 지나온 해 ${f.past.length}`);
      assert.ok(f.past.every((p) => p.year < 2026 && p.why.length > 0), "지나온 해는 지난 해 + 까닭");
      kinds.forEach((k, i) => {
        if (k === "move") assert.deepEqual(f.monthPlan[i].allow, f.plan.move.map((p) => p.label));
        if (k === "stop") assert.deepEqual(f.monthPlan[i].allow, f.plan.stop.map((p) => p.label));
        if (k === "grit" || k === "luck" || k === "past" || k === "years") assert.equal(f.monthPlan[i].allow.length, 0, `${v.key} ${k}: 달 없음`);
      });
      const all = [f.keyFacts, ...f.chapterFacts, f.calendarMd].join("\n");
      assert.ok(!/(?<!제)자리/.test(all), `${v.key}: 확정값에 「자리」 없음`);
      assert.equal((f.calendarMd.match(/^\| \d+월/gm) ?? []).length, 12, "달력 12줄");
    }
  }
}
console.log("2 ✓ 권 10개 × 명식 4개 × 성별 2 — 바탕 판정 공유 · 반대로 고르면 까닭 · 달 배정 · 지나온 해 · 「자리」 0");

// ②-c 대장 고침3(12/29) — 같은 해는 열 권이 같은 바탕 · 평생운이 고른 해는 액운이 덜 고른다 · 같은 달을 반대로 말하면 표 아래 까닭
{
  let crossTotal = 0, lifeGuardOverlap = 0, cases = 0;
  for (const a of analyses) {
    if (!a.weolun) continue;
    for (const gender of ["female", "male"] as const) {
      cases++;
      const ten = C.MG_VOLUMES.map((v) => v.slug as string); // 10권 주문 — 산 권 = 열 권 전부
      const all = C.MG_VOLUMES.map((v) => ({ v, f: F.buildMgVolumeFacts(v.slug, a as never, { gender }, { bought: ten })! }));
      const sig = new Map<number, string>();
      for (const { v, f } of all) for (const p of f.past) {
        const s = `${p.age}|${p.scene}|${p.side}|${p.why.join("·")}`;
        assert.equal(sig.get(p.year) ?? s, s, `${p.year}년 바탕이 권마다 같다(${v.key}): ${sig.get(p.year)} ↔ ${s}`);
        sig.set(p.year, s);
        assert.ok(p.eye.length > 0, `${v.key} ${p.year}년: 이 권의 눈 한마디`);
      }
      const plans = F.allMgPlans(a as never, { gender });
      for (const { v, f } of all) {
        const rows = F.mgCrossMonths(v.slug as never, f.plan, plans);
        crossTotal += rows.length;
        const line = f.calendarMd.split("\n").find((l) => l.startsWith("**다른 권과 다른 달**")) ?? "";
        for (const r of rows) assert.ok(line.includes(`${r.month}월은 `) && line.includes(r.others.map((o) => C.MG_VOLUMES.find((x) => x.slug === o)!.key).join("·")), `${v.key} ${r.month}월: 다른 권과 반대면 표 아래 까닭 한 줄`);
        if (!rows.length) assert.equal(line, "", `${v.key}: 갈리는 달이 없으면 줄도 없다`);
      }
      const life = new Set(all[0].f.past.map((p) => p.year));
      if (all[1].f.past.some((p) => life.has(p.year))) lifeGuardOverlap++;
    }
  }
  // 「다른 권과 다른 달」 줄도 달력과 함께 걷히고 다시 들어간다(멱등)
  const f = F.buildMgVolumeFacts("mg-love", RAW_A as never, { gender: "female" })!;
  const mi = V.mgChapterKinds("mg-love").indexOf("move");
  const md = `### ${mi + 1}. 움직일 달\n\n결론입니다.\n\n**2027년 4월**\n\n풀이.`;
  const once = F.insertCalendar(md, "mg-love", f.calendarMd);
  assert.equal(F.insertCalendar(once, "mg-love", f.calendarMd), once, "다른 권과 다른 달 줄까지 멱등");
  console.log(`2c ✓ 같은 해 바탕은 열 권이 같다(${cases}가지) · 평생운과 액운이 같은 해를 고른 경우 ${lifeGuardOverlap}/${cases} · 밀기↔미루기 갈리는 달(권마다 센 합) ${crossTotal} — 모두 표 아래 까닭 한 줄`);
}

// ②-d 대장 고침4(12/29) — 「다른 권과 다른 달」은 그 주문에서 산 권끼리만 · 엇갈리지 않으면 줄 없음 · 한 권 주문엔 안 나온다
{
  const crossOf = (slug: string, bought: string[]) => F.buildMgVolumeFacts(slug, RAW_A as never, { gender: "male" }, { bought })!.calendarMd.split("\n").find((l) => l.startsWith("**다른 권과 다른 달**")) ?? "";
  const plans = F.allMgPlans(RAW_A as never, { gender: "male" });
  const key = (slug: string) => C.MG_VOLUMES.find((v) => v.slug === slug)!.key;
  // 1권 주문 — 어느 권이든 줄이 없다(다른 권과 엇갈리는 달이 있어도)
  for (const v of C.MG_VOLUMES) {
    const one = C.mgPickedSlugs("mg-pack-1", [C.mgPickTag([v.key])])!;
    assert.deepEqual(one, [v.slug]);
    assert.equal(crossOf(v.slug, one), "", `1권(${v.key}) 주문엔 다른 권 줄이 없다`);
  }
  assert.equal(F.buildMgVolumeFacts("mg-career", RAW_A as never, { gender: "male" })!.calendarMd.includes("다른 권과 다른 달"), false, "산 권을 안 넘기면 한 권만 산 것으로 본다");
  // 2권 주문 — 엇갈리는 짝이면 서로만 견주고, 엇갈리지 않는 짝이면 줄이 없다
  const pairs: [string, string][] = [];
  for (const x of C.MG_VOLUMES) for (const y of C.MG_VOLUMES) if (x.slug < y.slug) pairs.push([x.slug, y.slug]);
  let clashPairs = 0, quietPairs = 0;
  for (const [x, y] of pairs) {
    const two = C.mgPickedSlugs("mg-pack-2", [C.mgPickTag([key(x), key(y)] as never)])!;
    const clash = F.mgCrossMonths(x as never, plans.get(x as never)!, plans, [y]).length > 0;
    for (const [me, other] of [[x, y], [y, x]]) {
      const line = crossOf(me, two);
      if (!clash) { assert.equal(line, "", `2권(${key(x)}·${key(y)}) 엇갈리지 않으면 줄 없음`); continue; }
      assert.ok(line.includes(`${key(other)}에서는`), `2권(${key(x)}·${key(y)}) ${key(me)}: 산 다른 권 이름`);
      for (const v of C.MG_VOLUMES) if (v.slug !== me && v.slug !== other) assert.ok(!line.includes(v.key), `2권(${key(x)}·${key(y)}) ${key(me)}: 안 산 권(${v.key})은 견주지 않는다 — ${line}`);
    }
    if (clash) clashPairs++; else quietPairs++;
  }
  assert.ok(clashPairs > 0 && quietPairs > 0, `시험 명식에 엇갈리는 짝 ${clashPairs} · 안 엇갈리는 짝 ${quietPairs}이 다 있다`);
  assert.equal(crossOf("mg-life", ["mg-life", "mg-guard"]), "", "입문 2권(평생운·액운)은 이 명식에서 엇갈리지 않는다 — 줄 없음");
  // 10권 주문 — 엇갈리는 권을 모두 견준다
  const ten = C.mgPickedSlugs("mg-pack-10", [])!;
  let tenLines = 0;
  for (const v of C.MG_VOLUMES) {
    const rows = F.mgCrossMonths(v.slug as never, plans.get(v.slug as never)!, plans, ten);
    const line = crossOf(v.slug, ten);
    assert.equal(line !== "", rows.length > 0, `10권 ${v.key}: 엇갈리는 달이 있을 때만 줄`);
    for (const r of rows) assert.ok(line.includes(`${r.month}월은 ${r.others.map(key).join("·")}에서는`), `10권 ${v.key} ${r.month}월: 엇갈리는 권 모두`);
    if (line) tenLines++;
  }
  console.log(`2d ✓ 다른 권 줄은 산 권끼리만 — 1권 주문 10가지 줄 없음 · 2권 주문 45짝(엇갈림 ${clashPairs} · 안 엇갈림 ${quietPairs}) · 10권 주문 ${tenLines}권에 줄`);
}

// ②-b 대장 의견(12/28) — 지나온 해는 한쪽 · 「왜 이 달만 골랐나」 · 달력은 결론 아래 · 읽히는 꼴 검사
{
  const f = F.buildMgVolumeFacts("mg-life", RAW_A as never, { gender: "female" })!;
  assert.ok(f.past.every((p) => ["좋은", "무거운", "바뀌는"].includes(p.side)), "지나온 해마다 가리키는 쪽 하나");
  assert.ok(f.chapterFacts[V.mgChapterKinds("mg-life").indexOf("past")]!.includes("가리키는 쪽:"));
  const good = f.months.filter((m) => m.base === "좋음").map((m) => m.month);
  if (good.length > f.plan.move.filter((p) => p.base === "좋음").length) assert.ok(f.calendarMd.includes("**왜 이 달만 골랐나**"), "좋은 달이 더 있으면 고른 까닭 한 줄");
  const rest = good.filter((m) => ![...f.plan.move, ...f.plan.stop].some((p) => p.month === m));
  for (const m of rest) assert.ok(new RegExp(`^\\| ${m}월 \\| . 좋음 \\| 좋은 달 · 하던 일 키우기 \\|`, "m").test(f.calendarMd), `${m}월: 고르지 않은 좋은 달은 칸 말이 다르다`);
  const kinds = V.mgChapterKinds("mg-life");
  const mi = kinds.indexOf("move");
  const fake = `### ${mi}. 앞 장\n\n결론입니다.\n\n### ${mi + 1}. 2027년, 움직일 달\n\n2027년 큰일은 1월에 미십시오.\n\n| 달 | 판정 |\n|---|---|\n| 1월 | ◎ 좋음 |\n\n왜 이 달만 골랐나: 모델이 쓴 줄\n\n**2027년 1월**\n\n풀이.\n\n사주로 보면 — 근거.`;
  const once = F.insertCalendar(fake, "mg-life", f.calendarMd);
  assert.equal(F.insertCalendar(once, "mg-life", f.calendarMd), once, "달력 끼우기는 멱등");
  assert.equal((once.match(/이 권의 달력/g) ?? []).length, 1); assert.ok(!once.includes("모델이 쓴 줄"), "모델이 그린 표·까닭 줄은 걷어 낸다");
  assert.ok(once.indexOf("2027년 큰일은 1월에") < once.indexOf("이 권의 달력"), "달력은 결론 문장 아래");
  assert.deepEqual(F.mgChapterIssues(`### 1. 그릇\n\n결론입니다.\n\n본문.\n\n사주로 보면 — 일간 계수(작은 물)입니다.`, "grit", []), [], "근거 줄의 용어는 괜찮다");
  const bad = F.mgChapterIssues(`### 1. 그릇\n\n**소제목**\n\n계수는 중강한 기운이라 6월에 좋습니다. 시작했거나, 반대로 접었을 수 있습니다.`, "grit", []);
  assert.equal(bad.length, 5, `결론·근거 줄·용어·양쪽 말·달 다섯 가지를 잡는다: ${bad.join(" / ")}`);
  assert.ok(F.mgChapterIssues("### 1. x\n\n상관없이 결론입니다.\n\n사주로 보면 — y", "grit", []).length === 0, "「상관없이」는 용어가 아니다");
  const sm = F.ensureBasisLines(`### ${mi + 1}. 움직일 달\n\n결론.\n\n본문.\n\n### ${mi + 2}. 멈출 달\n\n결론.\n\n사주로 보면 — 있음.`, "mg-life", f);
  assert.ok(new RegExp(`### ${mi + 1}\\.[\\s\\S]*사주로 보면 — ${f.plan.move[0].month}월은`).test(sm), "근거 줄이 빠진 장엔 계산값으로 붙인다");
  assert.equal((sm.match(/사주로 보면/g) ?? []).length, 2, "있는 장은 그대로");
  // 12/29 대장 고침2 — 이분 · 근거 줄 되풀이 · 지나온 해 장면·흐린 말
  assert.ok(f.past.every((p) => ["일터", "집", "돈", "식구"].includes(p.scene)), "지나온 해마다 장면 하나");
  assert.ok(f.chapterFacts[V.mgChapterKinds("mg-life").indexOf("past")]!.includes("장면:"), "지나온 해 확정값에 장면");
  const P = (t: string, n?: string) => F.polishMgText(t, n).text;
  assert.equal(P("이분은 꼼꼼합니다. 이분의 강점은 끈기입니다.", "김영희"), "김영희님은 꼼꼼합니다. 김영희님의 강점은 끈기입니다.");
  assert.equal(P("이분은 꼼꼼합니다."), "꼼꼼합니다.", "이름이 없으면 주어를 뺀다");
  assert.equal(P("후배가 이분법으로 말했습니다.", "김영희"), "후배가 이분법으로 말했습니다.", "「이분법」은 그대로");
  assert.equal(P("기준을 세운 것이 컸습니다."), "기준을 세운 것이 컸습니다.", "동사 「세운」은 그대로");
  assert.equal(P("세운(그해의 운)이 무겁고, 그해 세운이 들어옵니다."), "그해 운이 무겁고, 그해 운이 들어옵니다.");
  assert.equal(P("용신 토(책임의 힘)가 들어오고, 희신 화와 함께 용신 토를 씁니다."), "나를 살리는 흙 기운이 들어오고, 나를 돕는 불 기운과 함께 나를 살리는 흙 기운을 씁니다.", "용어 → 쉬운 말, 조사도 맞춘다");
  assert.equal(P("충분히 쉬세요. 비겁한 말은 없습니다."), "충분히 쉬세요. 비겁한 말은 없습니다.", "충분·비겁한은 용어가 아니다");
  assert.equal(P("사주로 보면 — 이분은 일간 계수, 세운(그해 운)이다."), "사주로 보면 — 이분은 일간 계수, 세운(그해 운)이다.", "근거 줄은 손대지 않는다");
  const base = `### 1. 그릇\n\n결론.\n\n사주로 보면 — 일간 계수(작은 물)가 중강입니다.\n\n### 2. 이어서\n\n결론.\n\n사주로 보면 — 일간 계수가 중강하고 정재격입니다.`;
  const eb = F.ensureBasisLines(base, "mg-life", f);
  assert.ok(eb.includes("사주로 보면 — 일간 계수(작은 물)가 중강입니다."), "첫 장의 바탕 근거는 그대로");
  assert.ok(!eb.split("### 2.")[1].includes("일간"), `둘째 장부터 일간·강약을 되풀이하면 그 장의 근거로 바꾼다: ${eb.split("### 2.")[1]}`);
  assert.equal(F.ensureBasisLines(eb, "mg-life", f), eb, "근거 줄 맞추기는 멱등");
  const p0 = f.past[0];
  const pastTxt = (first: string) => `### 1. 지나온 해\n\n결론입니다.\n\n**${p0.year}년(${p0.age}세)**\n\n${first} 아마 그랬을 가능성이 큽니다. 그럴 수도 있습니다.\n\n사주로 보면 — 근거.`;
  const pi = F.mgChapterIssues(pastTxt("마음이 바빴습니다."), "past", [], f.past);
  assert.ok(pi.some((x) => x.includes("흐린 말")), `흐린 말 두 번 넘으면 잡는다: ${pi.join(" / ")}`);
  assert.ok(pi.some((x) => x.includes(`「${p0.scene}」 장면`)), `장면 없는 첫 문장을 잡는다: ${pi.join(" / ")}`);
}
console.log("2b ✓ 지나온 해 한쪽 · 「왜 이 달만 골랐나」 · 고르지 않은 좋은 달 칸 말 · 달력은 결론 아래(멱등) · 읽히는 꼴 검사 · 이분·용어 다듬기 · 근거 줄 되풀이 · 지나온 해 장면·흐린 말");

// ③ 꼬리표 ─────────────────────────────────────────
assert.deepEqual(C.mgPickedSlugs("mg-pack-2", ["[권] 평생운,액운"]), ["mg-life", "mg-guard"]);
assert.equal(C.mgPickedSlugs("mg-pack-2", ["[권] 평생운"]), null, "권수가 모자라면 안 받는다");
assert.equal(C.mgPickedSlugs("mg-pack-2", ["[권] 평생운,평생운"]), null, "같은 권 두 번은 안 받는다");
assert.equal(C.mgPickedSlugs("mg-pack-10", []).length, 10, "열 권은 꼬리표 없이 전부");
const { buildChapterPrompts } = await import("../src/lib/saju/prompt.ts");
const fA = F.buildMgVolumeFacts("mg-life", RAW_A as never, { gender: "male" })!;
const built = buildChapterPrompts({ productSlug: "mg-life", productName: "x", myeongsik: { year: null, month: null, day: null, hour: null } as never, birthDate: "1968-01-01", birthTime: null, timeUnknown: true, gender: "male", concerns: ["[권] 평생운"], keyFacts: "[확정 사실]", monthPlan: fA.monthPlan, chapterFacts: fA.chapterFacts });
assert.ok(!built.chapters.some((c) => c.user.includes("고민 키워드")), "고른 권 꼬리표는 고민으로 안 읽는다");
assert.ok(!built.chapters.some((c) => /\[대운|\[세운|\[월운/.test(c.user)), "명과학 장에는 대운·세운·월운 원 자료를 안 준다(확정값만)");
const kinds = V.mgChapterKinds("mg-life");
assert.ok(built.chapters[kinds.indexOf("move")].user.includes("[이 장의 확정값 — 2027년 열두 달]"));
assert.ok(built.chapters[kinds.indexOf("past")].user.includes("[이 장의 확정값 — 지나온 해"));
console.log("3 ✓ 꼬리표 검사 · 프롬프트에 장별 확정값 · 원 자료 차단");

// ④ 주문 만들기 ─────────────────────────────────────
const { NextRequest } = await import("next/server");
const create = (await import("../src/app/api/orders/create/route.ts")).POST;
const call = async (fn: (r: never) => Promise<Response>, body: unknown) => {
  const res = await fn(new NextRequest("http://localhost:3000/x", { method: "POST", headers: { "Content-Type": "application/json", origin: "http://localhost:3000", host: "localhost:3000" }, body: JSON.stringify(body) }) as never);
  return { status: res.status, ...((await res.json()) as Row) };
};
const P2 = "20000000-0000-4000-8000-000000000002", P10 = "20000000-0000-4000-8000-000000000010";
db.products = [
  { id: P2, slug: "mg-pack-2", name: "입문 2권", price: 39800, is_active: true },
  { id: P10, slug: "mg-pack-10", name: "명운록 정본 10권", price: 149800, is_active: true },
  ...C.MG_VOLUMES.map((v, i) => ({ id: `v${i}`, slug: v.slug, name: `명과학 ${v.key}`, price: 30000, is_active: false })),
];
const input = { name: "검수", birthDate: "1968-11-02", birthTime: "07:30", timeUnknown: false, gender: "male", calendar: "solar" };
assert.equal((await call(create, { ...input, productId: P2, concerns: ["[권] 평생운"] })).status, 400, "권수가 틀리면 400");
assert.equal((await call(create, { ...input, productId: P2, concerns: [] })).status, 400, "꼬리표가 없으면 400");
const guest = await call(create, { ...input, productId: P2, concerns: ["[권] 평생운,액운"] });
assert.equal(guest.status, 200, "비회원도 이메일 없이 주문(결제 뒤에 받는다)"); assert.equal(guest.amount, 39800);
user = { id: "m1" };
const member = await call(create, { ...input, productId: P10, concerns: [], displayedAmount: 149800 });
assert.equal(member.status, 200); assert.equal(member.amount, 149800, "회원도 묶음 값 그대로(1,900원 할인 안 얹음)");
user = null;
console.log("4 ✓ 주문: 꼬리표 검사 400 · 비회원 이메일 없이 · 회원 할인 없음");

// ⑤ 권마다 쓰기 ─────────────────────────────────────
const { generateResultForOrder, MG_LEASE_EVENT } = await import("../src/lib/saju/generate-result.ts");
const order = db.orders.find((o) => o.order_id === guest.orderId)!;
Object.assign(order, { status: "paid", paid_at: new Date().toISOString(), guest_email: "me@example.com" });
const s = service as never;
let out = await generateResultForOrder(order.id as string, { service: s });
assert.ok(out.ok); assert.equal(out.ok && out.pending, 1, "시간이 넘으면 다 쓴 권부터 열고 남은 권은 pending");
assert.equal(db.saju_results.filter((r) => r.order_id === order.id).map((r) => r.product_slug).join(), "mg-life", "고른 권 순서대로");
assert.equal(mails.length, 0, "다 쓰기 전에는 메일을 안 보낸다");
assert.equal((db.analytics_events ?? []).filter((e) => e.event === MG_LEASE_EVENT).length, 0, "끝나면 깃발을 뽑는다");
const mdLife = db.saju_results.find((r) => r.product_slug === "mg-life")!.interpretation_md as string;
assert.ok(mdLife.includes("2027년 열두 달 — 이 권의 달력"), "달력 표를 코드가 끼운다");
assert.ok(!mdLife.includes("다른 권과 다른 달"), "입문 2권(평생운·액운)은 이 명식에서 엇갈리는 달이 없어 줄이 없다");
assert.ok(prompts.at(-1)!.users.some((u) => u.includes("[이 장의 확정값 — 2027년 열두 달]")), "생성 프롬프트에 장별 확정값");

// 다른 곳이 쓰는 중이면 겹쳐 쓰지 않는다
db.analytics_events.push({ id: 0, event: MG_LEASE_EVENT, props: { order: order.id }, created_at: new Date().toISOString() });
const before = prompts.length;
out = await generateResultForOrder(order.id as string, { service: s });
assert.ok(out.ok && out.busy && out.pending === 1, "쓰는 중이면 다 쓴 권만 돌려주고 손대지 않는다"); assert.equal(prompts.length, before);
db.analytics_events = db.analytics_events.filter((e) => e.id !== 0);

out = await generateResultForOrder(order.id as string, { service: s });
assert.ok(out.ok && !out.pending, "이어 쓰기로 남은 권까지");
assert.deepEqual(db.saju_results.filter((r) => r.order_id === order.id).map((r) => r.product_slug).sort(), ["mg-guard", "mg-life"]);
assert.deepEqual(mails, ["me@example.com"], "다 되면 메일 한 번");
out = await generateResultForOrder(order.id as string, { service: s });
assert.ok(out.ok && out.reused, "다 된 주문은 다시 안 쓴다"); assert.equal(mails.length, 1);
// 합친 뒤(12/30) — 메일 기록·다시 보내기도 명과학을 안다: 다 된 주문은 첫 권 주소, 덜 된 주문은 안 보낸다
{
  const { mailForOrder, MAIL_EVENT } = await import("../src/lib/result-mail.ts");
  assert.equal((db.analytics_events ?? []).filter((e) => e.event === MAIL_EVENT).length, 1, "보낸 메일을 적어 둔다");
  const lifeId = db.saju_results.find((r) => r.order_id === order.id && r.product_slug === "mg-life")!.id;
  assert.equal((await mailForOrder(s, order.id as string))?.resultId, lifeId, "메일은 첫 권으로 연다");
  const guard = db.saju_results.find((r) => r.order_id === order.id && r.product_slug === "mg-guard")!;
  db.saju_results = db.saju_results.filter((r) => r !== guard);
  assert.equal(await mailForOrder(s, order.id as string), null, "두 권 중 한 권만 됐으면 안 보낸다");
  // 결제 뒤 이메일 칸: 덜 됐으면 적어만 두고, 다 되면 보낸다
  const mailPost = (await import("../src/app/api/orders/result-email/route.ts")).POST;
  Object.assign(order, { toss_payment_key: "pk1", user_id: null, guest_email: "ord@no-email.invalid" });
  const say = (email: string) => call(mailPost, { orderId: guest.orderId, paymentKey: "pk1", email });
  assert.deepEqual(await say("first@example.com").then((r) => [r.saved, r.sent]), [true, false], "덜 됐으면 적어만 둔다");
  assert.deepEqual(await say("fixed@example.com").then((r) => [r.saved, r.sent, order.guest_email]), [true, false, "fixed@example.com"], "아직 안 보냈으면 주소를 고칠 수 있다");
  db.saju_results.push(guard);
  assert.deepEqual(await say("late@example.com").then((r) => [r.saved, r.sent, order.guest_email]), [true, false, "fixed@example.com"], "다 된 뒤에는 다른 주소로 또 안 보낸다");
  order.guest_email = "ord@no-email.invalid";
  assert.deepEqual(await say("last@example.com").then((r) => [r.saved, r.sent]), [true, true]);
  assert.deepEqual(mails.splice(1), ["last@example.com"]);
}

// 꼬리표가 틀린 주문은 분명한 까닭으로 멈춘다
const bad = { id: "bad-order", order_id: "ord_bad", product_id: P2, status: "paid", guest_email: "x@example.com" };
db.orders.push(bad); db.saju_inputs.push({ order_id: "bad-order", ...input, birth_date: "1968-11-02", birth_time: "07:30", time_unknown: false, concerns: ["[권] 평생운"] });
const badOut = await generateResultForOrder("bad-order", { service: s });
assert.ok(!badOut.ok && badOut.reason === "bad_pick");
console.log("5 ✓ 권마다 쓰기: 시간 넘으면 다 쓴 권부터 · 겹쳐 쓰기 막음 · 이어 쓰기 · 메일 한 번 · 꼬리표 틀리면 bad_pick");

// ⑤-b 대장 고침4 — 실제 주문 길로 1권·10권(2권은 위 주문): 「다른 권과 다른 달」은 산 권끼리만
{
  const P1 = "20000000-0000-4000-8000-000000000001";
  db.products.push({ id: P1, slug: "mg-pack-1", name: "한 권", price: 30000, is_active: true });
  const one = await call(create, { ...input, productId: P1, concerns: [C.mgPickTag(["진로운"])] });
  assert.equal(one.status, 200);
  const o1 = db.orders.find((o) => o.order_id === one.orderId)!;
  Object.assign(o1, { status: "paid", paid_at: new Date().toISOString(), guest_email: "one@example.com" });
  const r1 = await generateResultForOrder(o1.id as string, { service: s });
  assert.ok(r1.ok && !r1.pending);
  const md1 = db.saju_results.find((r) => r.order_id === o1.id && r.product_slug === "mg-career")!.interpretation_md as string;
  assert.ok(md1.includes("이 권의 달력") && !md1.includes("다른 권과 다른 달"), "1권(진로운) 주문엔 다른 권 줄이 없다 — 10권에선 엇갈리는 달이 있어도");

  const o10 = db.orders.find((o) => o.order_id === member.orderId)!;
  Object.assign(o10, { status: "paid", paid_at: new Date().toISOString() });
  let r10 = await generateResultForOrder(o10.id as string, { service: s });
  for (let k = 0; k < 12 && r10.ok && r10.pending; k++) r10 = await generateResultForOrder(o10.id as string, { service: s });
  assert.ok(r10.ok && !r10.pending, "10권 이어 쓰기 끝");
  const mdOf = (slug: string) => db.saju_results.find((r) => r.order_id === o10.id && r.product_slug === slug)!.interpretation_md as string;
  const plans = F.allMgPlans(RAW_A as never, { gender: "male" });
  const rows = F.mgCrossMonths("mg-career", plans.get("mg-career")!, plans, C.MG_VOLUMES.map((v) => v.slug));
  assert.ok(rows.length > 0, "이 명식의 진로운은 10권 안에서 엇갈리는 달이 있다");
  const line10 = mdOf("mg-career").split("\n").find((l) => l.startsWith("**다른 권과 다른 달**")) ?? "";
  for (const r of rows) assert.ok(line10.includes(`${r.month}월은 `), `10권 주문 진로운: ${r.month}월 줄`);
  assert.ok(!mdOf("mg-life").includes("다른 권과 다른 달"), "10권이라도 엇갈리지 않는 권(평생운)엔 줄이 없다");
  console.log(`5b ✓ 실제 주문 길: 1권 줄 없음 · 2권(평생운·액운) 줄 없음 · 10권 진로운에 ${rows.length}달 줄`);
}

// ⑥ 복구 크론이 묶음 권수만큼 기다린다 ─────────────────────
const { findUnfinishedOrders } = await import("../src/lib/recover-results.ts");
const rec = { id: "rec-order", product_id: P10, status: "paid", paid_at: new Date(Date.now() - 3600e3).toISOString(), created_at: new Date(Date.now() - 3600e3).toISOString(), amount: 149800, refunded_amount: 0 };
db.orders.push(rec);
db.saju_results.push({ id: "rr1", order_id: "rec-order", product_slug: "mg-life", interpretation_md: mdLife });
const left = await findUnfinishedOrders(s);
assert.ok(left.some((o) => o.id === "rec-order"), "열 권 중 한 권만 된 주문은 덜 된 주문");
assert.ok(!left.some((o) => o.id === order.id), "두 권 다 된 입문 2권은 끝난 주문");
console.log("6 ✓ 복구 크론: 묶음 권수로 끝을 센다\nPASS test-myeonggwa");
