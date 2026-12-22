// 사주 등급 15장(v3) — 공용 주문 흐름 시험. 돈·DB·네트워크를 쓰지 않는다.
// 실행: node node_modules/tsx/dist/cli.mjs scripts/test-saju-grade-15jang.ts
//
// 보는 것
//  1. 가짜 AI로 「결제 → 결과 생성 → 저장」(buildAndSaveGradePaid, 가짜 DB): 들어가며 1 + 잠긴 풀이 4 + 15장
//     · 장 제목 = 무료 잠긴 목차(GRADE_REPORT_OUTLINE) · 장마다 최소 분량 · 금지어 0 · 사실 밖 숫자 0 · pending 0
//     · 첫 응답에 일부러 넣은 틀린 숫자가 「다시 쓰기」로 빠지는지 · 호출 12회 이하 · 토큰 기록
//  2. 늘 망가진 AI → 호출 한도 안에서 멈추고 저장하지 않는다(결제 화면 「보류」로)
//  3. ★ 장(4장)만 비면 저장하지 않는다
//  4. 저장 형식 왕복(JSON 주석 + 마크다운) · `-->` 가 글에 있어도 안 깨짐 · pending 셈
//  5. 구매 신호 행(purchase_tracking 트리거가 만드는 행 모양) → 브라우저 영수증·서버 이벤트가 24,900/34,900 · content_ids saju-grade
//  6. 주문 API: 스위치 꺼짐 404 · 다른 사이트 403 · 잘못된 입력 400 (DB 앞에서 끝남) · 값은 서버가 정함
//  7. 결과 화면 정적 렌더: 15장 · 굵게(bold[] 글자 맞춤) · 별표 0 · 형광펜 한 줄 · 도사 성별 컷 · pending 칸
//  8. W15 말투·직관·분량: 그래서 이렇게 세 줄 · ★장 덧칸 · ★/9장 500자대 펼침 · 사주 용어·굳은 말 검사(고치기 전 A 4·9장이 걸리는지)
import assert from "node:assert/strict";
import fs from "node:fs";

// ── DB·네트워크 차단 ──
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://YOUR_PROJECT.supabase.co";
process.env.SUPABASE_SECRET_KEY = "placeholder";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "placeholder";
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY = "test_ck_placeholder";
delete process.env.NEXT_PUBLIC_SAJU_GRADE_15JANG;
globalThis.fetch = (async (input: unknown) => {
  throw new Error(`시험 중 네트워크 호출 차단: ${String(input)}`);
}) as typeof fetch;

type Row = Record<string, unknown>;
/** saju_results 한 표만 흉내 내는 가짜 service client — save.ts 가 부르는 모양만. */
function fakeService() {
  const rows: Row[] = [];
  let seq = 0;
  const from = (table: string) => {
    assert.equal(table, "saju_results", `예상 밖 표: ${table}`);
    const filters: [string, unknown][] = [];
    let op: "select" | "upsert" | "update" = "select";
    let payload: Row = {};
    const match = (r: Row) => filters.every(([k, v]) => r[k] === v);
    const api = {
      select: () => api,
      eq: (k: string, v: unknown) => { filters.push([k, v]); return api; },
      maybeSingle: async () => ({ data: rows.find(match) ?? null, error: null }),
      upsert: (obj: Row) => { op = "upsert"; payload = obj; return api; },
      update: (obj: Row) => { op = "update"; payload = obj; return api; },
      single: async () => {
        assert.equal(op, "upsert");
        const hit = rows.find((r) => r.order_id === payload.order_id && r.product_slug === payload.product_slug);
        if (hit) { Object.assign(hit, payload); return { data: { id: hit.id }, error: null }; }
        const row = { id: `res_${++seq}`, ...payload };
        rows.push(row);
        return { data: { id: row.id }, error: null };
      },
      then: (resolve: (v: unknown) => void) => {
        assert.equal(op, "update");
        rows.filter(match).forEach((r) => Object.assign(r, payload));
        resolve({ error: null });
      },
    };
    return api;
  };
  return { rows, client: { from } as never };
}

async function main() {
  const { ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  const { buildResultView } = await import("../src/lib/saju/result-view");
  const { buildSajuGrade } = await import("../src/lib/saju/grade");
  const { GRADE_REPORT_OUTLINE } = await import("../src/lib/saju/grade-reading");
  const { countPendingChapters } = await import("../src/lib/saju/chapters");
  const { buildAndSaveGradePaid } = await import("../src/lib/saju-grade/paid/save");
  const { buildGradeFacts, factsBlock } = await import("../src/lib/saju-grade/paid/facts");
  const { generateGradePaidResult } = await import("../src/lib/saju-grade/paid/generate");
  const { parseGradeResult, serializeGradeResult, isGradeResultMd, renderGradeResultMarkdown } = await import("../src/lib/saju-grade/paid/markdown");
  const { mockGradeLlm } = await import("../src/lib/saju-grade/paid/mock");
  const { BANNED, LIMITS, chapterChars, numberBook, strayNumbers, textIssues, checkChapter, jargonIn, stiffIn, voiceIssues, monthsOutside } = await import("../src/lib/saju-grade/paid/check");
  const { DEEP_CHAPTERS, TODO_CHAPTERS } = await import("../src/lib/saju-grade/paid/outline");
  const { STAR_CHAPTERS } = await import("../src/lib/saju-grade/paid/outline");
  const { GRADE_PAID_SLUG } = await import("../src/lib/saju-grade/shared-flow");
  type LlmFn = import("../src/lib/saju-grade/paid/generate").LlmFn;

  const analysis = JSON.parse(fs.readFileSync("scripts/fixtures/saju-grade-15jang-analysis.json", "utf8"));
  const myeongsik = ganjiToMyeongsik(analysis);
  assert.ok(myeongsik, "시험 명식");
  const input = { name: "검수", birth_date: "1993-04-17", birth_time: "14:20", time_unknown: false, calendar: "solar" as const, gender: "female" as const, concerns: [] };
  const NOW = new Date("2026-12-22T12:00:00+09:00");
  const chart = { myeongsik: myeongsik!, rawAnalysis: analysis };

  // save.ts 와 같은 계산으로 사실 묶음(숫자 대조 기준)을 다시 만든다
  const view = buildResultView({ myeongsik: myeongsik!, rawAnalysis: analysis, name: input.name, birthDate: input.birth_date, birthTime: input.birth_time,
    timeUnknown: false, gender: input.gender, calendar: input.calendar, concerns: [], showScores: true, showDaeun: false });
  const grade = buildSajuGrade({ analysis, view, name: input.name, gender: input.gender, birthDate: input.birth_date, birthTime: input.birth_time, calendar: input.calendar });
  const facts = buildGradeFacts({ analysis, grade, input: { name: input.name, birthDate: input.birth_date, birthTime: input.birth_time, timeUnknown: false, gender: input.gender, calendar: input.calendar }, now: NOW });
  const book = numberBook(factsBlock(facts));

  // ── 1. 가짜 AI 정상 흐름 ──
  let calls = 0;
  const base = mockGradeLlm();
  const counted: LlmFn = async (req) => { calls++; return base(req); };
  const db = fakeService();
  const out = await buildAndSaveGradePaid({ service: db.client, orderUuid: "order-uuid-1", input, chart, llm: counted, now: NOW });
  assert.ok(out.ok, `저장 실패: ${JSON.stringify(out)}`);
  assert.equal(out.ok && out.pending, 0, "pending 0");
  assert.ok(calls <= 12, `호출 ${calls}회 > 12`);
  assert.equal(db.rows.length, 1);
  const row = db.rows[0];
  assert.equal(row.product_slug, GRADE_PAID_SLUG);
  assert.equal(row.order_id, "order-uuid-1");
  assert.ok((row.prompt_tokens as number) > 0 && (row.completion_tokens as number) > 0, "손익 표 토큰 기록");
  const md = row.interpretation_md as string;
  assert.ok(isGradeResultMd(md));
  assert.equal(countPendingChapters(md), 0);
  const r = parseGradeResult(md)!;
  assert.ok(r, "저장본 읽기");
  assert.equal(r.version, "saju-grade-v3");
  assert.equal(r.dosa, "m", "여자 손님 → 남자 도사");

  // 1 + 4 + 15
  assert.ok(r.intro.bubbles.length >= 2 && !r.intro.pending, "들어가며");
  // W26 — 잠긴 넷은 AI가 따로 쓰지 않는다(화면이 15장 대목으로 보여 준다). 첫 카드 숫자는 무료 「총 잠재력」.
  assert.equal(r.secrets.length, 0, "잠긴 풀이 AI 생성 0");
  assert.equal(r.summary.totalPotential, grade.totalPotential, "저장본 총 잠재력 = 무료 값");
  const chapters = r.parts.flatMap((p) => p.chapters);
  assert.equal(chapters.length, 15);
  // 장 제목 = 무료에서 잠겨 보인 목차 그대로
  assert.deepEqual(chapters.map((c) => c.title), GRADE_REPORT_OUTLINE.flatMap((p) => [...p.solved]));
  assert.deepEqual(r.parts.map((p) => p.title), GRADE_REPORT_OUTLINE.map((p) => p.title));
  assert.deepEqual(chapters.filter((c) => c.star).map((c) => c.no), [...STAR_CHAPTERS]);
  assert.deepEqual(r.skim.map((s) => s.no), [4, 5, 15]);
  assert.ok(r.letter.body.length > 0 && !r.letter.pending);

  const allText: string[] = [...r.skim.map((s) => s.text), ...r.intro.bubbles.map((b) => b.text), ...r.secrets.flatMap((s) => [s.dosa, s.body]), r.letter.body];
  for (const c of chapters) {
    assert.ok(!c.pending, `${c.no}장 pending`);
    assert.ok(c.bubbles.length >= LIMITS.bubbles[0] && c.bubbles.length <= LIMITS.bubbles[1], `${c.no}장 말풍선 수`);
    for (const b of c.bubbles) assert.ok(b.text.length <= LIMITS.bubble.max, `${c.no}장 말풍선 ${b.text.length}자`);
    assert.ok(c.bubbles.some((b) => b.speaker === "guest"), `${c.no}장 손님 반응`);
    assert.ok(c.one_line.length > 0 && c.jikeon.length > 0 && c.next.length > 0, `${c.no}장 빈 칸`);
    assert.ok(c.detail.join("").split("**").join("").length >= LIMITS.detail.min, `${c.no}장 자세히 보기 최소 분량`);
    assert.ok(chapterChars(c) >= 300, `${c.no}장 최소 분량(${chapterChars(c)}자)`);
    for (const w of c.bold) assert.ok(c.detail.join("").includes(w), `${c.no}장 굵게 「${w}」가 본문에 그대로`);
    assert.ok(c.card, `${c.no}장 계산 카드`);
    allText.push(...c.bubbles.map((b) => b.text), c.one_line, c.jikeon, ...c.detail, c.next);
  }
  const joined = allText.join("\n");
  const banned = BANNED.filter((w) => joined.includes(w));
  assert.deepEqual(banned, [], "금지어 0");
  const stray = allText.flatMap((t) => strayNumbers(t, book));
  assert.deepEqual(stray, [], "사실 밖 숫자 0");
  assert.ok(!joined.includes("13개월"), "일부러 넣은 틀린 숫자가 다시 쓰기로 빠졌다");
  assert.ok((r.qa?.rewrites ?? 0) >= 1, "다시 쓰기가 돌았다");

  // W15 새 칸
  for (const c of chapters) {
    if ((TODO_CHAPTERS as readonly number[]).includes(c.no)) assert.ok(c.todo && c.todo.do.length === 2 && c.todo.dont, `${c.no}장 그래서 이렇게 세 줄`);
    else assert.ok(!c.todo, `${c.no}장엔 세 줄 없음`);
    if ((DEEP_CHAPTERS as readonly number[]).includes(c.no)) assert.ok(c.detail.join("").length >= LIMITS.deep.min, `${c.no}장 깊은 장 분량 ${c.detail.join("").length}`);
    assert.deepEqual(jargonIn([...c.bubbles.map((b) => b.text), c.one_line, c.jikeon, ...c.detail].join(" ")), [], `${c.no}장 사주 용어 0`);
  }
  const ch4 = chapters.find((c) => c.no === 4)!;
  assert.equal(ch4.extra?.kind, "yearPlan");
  assert.ok(ch4.extra?.kind === "yearPlan" && ch4.extra.items.length === facts.years.length && ch4.extra.items.every((i) => i.act), "4장 해마다 할 일 = 사실 묶음 5년");
  assert.ok(chapters.find((c) => c.no === 5)!.extra?.kind === "stops", "5장 멈출 제안");
  const ch15 = chapters.find((c) => c.no === 15)!;
  assert.ok(ch15.extra?.kind === "steps" && ch15.extra.items.length === 3, "15장 달별 3단계");
  assert.ok(ch15.card2?.kind === "months12" && ch15.card2.title === `${facts.person.focusYear}년 달력`, "15장 올해 달력 카드");
  {
    // W49·W50 — 10장 「네 앞을 막은 사람」: 유형도 칸 글도 코드 표 그대로(같은 사주 = 같은 유형·같은 글). AI는 장 글만 쓴다
    const { GRADE_BINDER_TYPES, pickGradeBinder, gradeBinderBasis, gradeBinderType, binderOverlap } = await import("../src/lib/saju/grade-binder");
    const { binderExtra, BINDER_BANNED } = await import("../src/lib/saju-grade/paid/generate");
    const ch10 = chapters.find((c) => c.no === 10)!;
    const want = gradeBinderType(analysis, input.gender);
    assert.ok(ch10.extra?.kind === "binder", "10장 덧칸 = 네 앞을 막은 사람");
    if (ch10.extra?.kind === "binder") {
      assert.equal(ch10.extra.type, want.key, "10장 유형 = 코드 표");
      assert.deepEqual(ch10.extra.says, [...want.says], "자주 하는 말 = 코드 글 그대로");
      assert.equal(ch10.extra.where, want.where, "어디서 = 코드 글 그대로");
      assert.deepEqual(ch10.extra, binderExtra(facts), "칸 글 전부 코드 표 그대로");
    }
    assert.equal(facts.binder.key, want.key, "사실 묶음 유형 = 같은 함수");
    for (const t of Object.values(GRADE_BINDER_TYPES)) {
      assert.ok(t.says[0].startsWith(t.front), `${t.key}: 첫 말이 무료 앞 토막 「${t.front}」로 시작`);
      assert.equal(t.says.length, 3, `${t.key}: 자주 하는 말 셋`);
      for (const x of [t.who, t.where, t.first, t.dont, ...t.says]) assert.ok(!BINDER_BANNED.test(x), `${t.key}: 가족 호칭·생김새·끊기 없음 — ${x}`);
      assert.ok(!/\d/.test([t.who, t.where, t.first, t.dont, ...t.says].join("")), `${t.key}: 숫자 없음`);
    }
    assert.equal(new Set(Object.values(GRADE_BINDER_TYPES).map((t) => t.front)).size, 7, "앞 토막 일곱 갈래 모두 다름");
    // 고르기 규칙
    const P = (g: "male" | "female", b: number, j: number, gw: number, i: number, sp: "정" | "편" = "정") => pickGradeBinder({ gender: g, counts: { bigyeop: b, jaeseong: j, gwanseong: gw, inseong: i }, spouseType: sp });
    assert.equal(P("female", 3, 1, 1, 1), "borrow");
    assert.equal(P("female", 2, 1, 1, 2), "borrow", "동점이면 비겁 먼저");
    assert.equal(P("female", 1, 1, 1, 2), "elder");
    assert.equal(P("female", 0, 1, 3, 1, "편"), "flame");
    assert.equal(P("female", 0, 1, 3, 1, "정"), "steady");
    assert.equal(P("female", 0, 3, 1, 1), "money");
    assert.equal(P("male", 0, 3, 1, 1, "편"), "flame", "남자 짝의 별 = 재성");
    assert.equal(P("male", 0, 1, 3, 1), "boss");
    assert.equal(P("male", 1, 1, 1, 1), "praise", "넷 다 1개 이하");
    assert.equal(P("male", 0, 0, 0, 0), "praise");
    // 짝의 결 = 인연 계산(computeInyeonFacts)과 같다
    const { computeInyeonFacts } = await import("../src/lib/saju/saju-api");
    for (const g of ["male", "female"] as const) assert.equal(gradeBinderBasis(analysis, g).spouseType, computeInyeonFacts(analysis, g).spouseType, `${g} 짝의 결 = 인연 계산`);
    // 5장 멈출 제안과 겹침 검사
    const borrow = GRADE_BINDER_TYPES.borrow;
    assert.ok(binderOverlap("급한데 보증 한 번만 서 줘", borrow), "같은 첫머리 「급한데」는 겹침");
    assert.ok(binderOverlap("우리 사이에 뭘 따져, 도장만 찍어", borrow), "다섯 글자 같은 토막은 겹침");
    assert.equal(binderOverlap("보증 한 번만 서 줘, 형식이야", borrow), null, "다른 말은 통과");
    assert.equal(binderOverlap("오늘 안에 계약하자", GRADE_BINDER_TYPES.flame), null, "두 글자 첫머리(오늘)는 안 본다");
    const ch5 = chapters.find((c) => c.no === 5)!;
    assert.ok(ch5.extra?.kind === "stops" && ch5.extra.items.every((t) => !binderOverlap(t, facts.binder)), "5장 멈출 제안 ↔ 10장 자주 하는 말 겹침 0");
    const { checkChapter: cc } = await import("../src/lib/saju-grade/paid/check");
    const clash = cc({ ...ch5, extra: { kind: "stops", title: "이런 제안이 오면 멈춰", items: [`${facts.binder.says[0]} 부탁해`, "b", "c"] } }, facts, book);
    assert.ok(clash.hard.some((h) => h.includes("네 앞을 막은 사람")), "겹치면 다시 쓰기");
    // W50 — 10·11장 글에 줄·밧줄 비유가 남으면 다시 쓰기(「한 줄」 같은 말은 통과)
    const rope = cc({ ...ch10, jikeon: "그 사람이 네 줄을 쥐고 있어, 먼저 줄을 풀어." }, facts, book);
    assert.ok(rope.hard.some((h) => h.includes("줄·밧줄 비유")), "10장 밧줄 비유 → 다시 쓰기");
    assert.ok(!cc(ch10, facts, book).hard.some((h) => h.includes("줄·밧줄 비유")), "지금 10장 글엔 밧줄 비유 없음");
    console.log(`2b ✓ W50 10장 네 앞을 막은 사람 — 유형 ${want.key}(코드 표) · 칸 글 코드 그대로 · 일곱 갈래 앞 토막 · 5장 겹침 0`);
  }

  // 같은 주문을 다시 만들어도 행은 하나(upsert)
  const again = await buildAndSaveGradePaid({ service: db.client, orderUuid: "order-uuid-1", input, chart, llm: mockGradeLlm(), now: NOW });
  assert.ok(again.ok);
  assert.equal(db.rows.length, 1, "같은 주문 = 같은 결과 행");
  console.log(`1 ✓ 가짜 AI 흐름 — 호출 ${calls}회 · 다시 쓴 장 ${r.qa?.rewrites} · ${r.qa?.chars}자 · pending 0`);

  // ── 2. 늘 망가진 AI ──
  let badCalls = 0;
  const broken: LlmFn = async () => { badCalls++; return { text: "죄송합니다", provider: "mock", model: "mock", usage: { prompt: 10, cached: 0, completion: 2 } }; };
  const db2 = fakeService();
  const bad = await buildAndSaveGradePaid({ service: db2.client, orderUuid: "order-uuid-2", input, chart, llm: broken, now: NOW });
  assert.equal(bad.ok, false);
  assert.equal(!bad.ok && bad.reason, "llm");
  assert.ok(badCalls <= 12, `망가진 AI 호출 ${badCalls}회 > 12`);
  assert.equal(db2.rows.length, 0, "보류 — 저장하지 않는다");
  const before = badCalls;
  const gen = await generateGradePaidResult({ facts, llm: broken, maxCalls: 12 });
  assert.ok(gen.stats.calls <= 12 && badCalls - before <= 12);
  assert.equal(countPendingChapters(renderGradeResultMarkdown(gen.result)) >= 15, true, "빈 장은 pending 표시로 남는다");
  console.log(`2 ✓ 망가진 AI — 호출 ${before}회에서 멈추고 보류`);

  // ── 3. ★ 4장만 비면 보류 ──
  const inner = mockGradeLlm();
  const no4: LlmFn = async (req) => {
    const res = await inner(req);
    const j = JSON.parse(res.text);
    if (Array.isArray(j.chapters)) j.chapters = j.chapters.filter((c: { no: number }) => c.no !== 4);
    return { ...res, text: JSON.stringify(j) };
  };
  const db3 = fakeService();
  const core = await buildAndSaveGradePaid({ service: db3.client, orderUuid: "order-uuid-3", input, chart, llm: no4, now: NOW });
  assert.equal(core.ok, false);
  assert.match(!core.ok ? core.detail ?? "" : "", /★ 4/);
  assert.equal(db3.rows.length, 0);
  console.log("3 ✓ ★ 장이 비면 보류");

  // ── 4. 저장 형식 왕복 ──
  const tricky = { ...r, letter: { ...r.letter, body: `${r.letter.body} 화살표 --> 도 그대로.` } };
  const back = parseGradeResult(serializeGradeResult(tricky));
  assert.deepEqual(back, tricky, "JSON 주석 왕복");
  assert.equal(parseGradeResult("## 옛 결과지\n본문"), null);
  const withPending = { ...r, parts: r.parts.map((p) => ({ ...p, chapters: p.chapters.map((c) => (c.no === 7 ? { ...c, pending: true } : c)) })) };
  assert.equal(countPendingChapters(serializeGradeResult(withPending)), 1, "pending 장 셈(복구 크론이 다시 잡는다)");
  console.log("4 ✓ 저장 형식 왕복 · pending 셈");

  // ── 4b. 가족 단정 검사가 「받아들여·알아들을」 같은 동사에 걸리지 않는다(W10 재생성: 편지가 이것으로 pending) ──
  const famHard = (t: string) => textIssues([t], facts, book, "편지").hard.filter((h) => h.includes("가족 단정"));
  for (const ok of ["새로운 흐름을 받아들여 보세요.", "받아들이면 길이 보여요.", "말을 알아들을 사람을 곁에 두세요.", "기회가 날아들 때 잡으세요."]) {
    assert.equal(famHard(ok).length, 0, `동사 오탐: ${ok}`);
  }
  assert.ok(famHard("큰아들이 효도합니다.").length > 0, "진짜 가족 단정은 여전히 잡는다");
  console.log("4b ✓ 가족 단정 — 동사 오탐 0 · 진짜 단정은 잡음");

  // ── 5. 구매 신호 행 ──
  const { receiptFor, buildMetaEvent } = await import("../src/lib/purchase-tracking");
  const paidAt = new Date(Date.now() - 20_000).toISOString();
  for (const amount of [24900, 34900]) {
    // purchase_tracking 트리거(0015)가 orders 승인 순간 만드는 행 모양 — amount·product_slug 는 orders·products 에서 온다
    const trackingRow = {
      order_id: "order-uuid-1", public_order_id: "ord_test123", event_id: "evt_test_1", amount, product_slug: GRADE_PAID_SLUG,
      paid_at: paidAt, state: "pending", last_error: null, attempts: 0,
      context: { environment: "production", visitor: "0b8f3c1e-2d4a-4b6c-8e0f-1a2b3c4d5e6f", fbp: "fb.1.1734800000000.123456789" },
    } as unknown as Parameters<typeof receiptFor>[0];
    const receipt = receiptFor(trackingRow)!;
    assert.ok(receipt, "브라우저 영수증");
    assert.equal(receipt.value, amount);
    assert.equal(receipt.slug, "saju-grade");
    assert.equal(receipt.eventId, "evt_test_1");
    const ev = buildMetaEvent(trackingRow)!;
    assert.equal(ev.event_name, "Purchase");
    assert.equal(ev.event_id, receipt.eventId, "브라우저·서버 같은 이벤트 ID");
    assert.equal(ev.custom_data.value, amount);
    assert.deepEqual(ev.custom_data.content_ids, ["saju-grade"]);
    assert.equal(ev.custom_data.currency, "KRW");
  }
  console.log("5 ✓ 구매 신호 행 — 24,900 / 34,900 · content_ids saju-grade · 같은 이벤트 ID");

  // ── 6. 주문 API(DB 앞에서 끝나는 길만) ──
  const { NextRequest } = await import("next/server");
  const { POST } = await import("../src/app/api/saju-grade/order/route");
  const req = (body: unknown, origin = "http://localhost:3000") => new NextRequest("http://localhost:3000/api/saju-grade/order", {
    method: "POST", body: JSON.stringify(body), headers: { origin, host: "localhost:3000", "content-type": "application/json" },
  });
  const okBody = { input: { name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false, gender: "female", calendar: "solar" }, email: "qa@example.com" };
  assert.equal((await POST(req(okBody))).status, 404, "스위치 꺼짐 → 404 (지금과 같음)");
  process.env.NEXT_PUBLIC_SAJU_GRADE_15JANG = "1";
  assert.equal((await POST(req(okBody, "https://evil.example"))).status, 403, "다른 사이트");
  assert.equal((await POST(req({ ...okBody, email: "x" }))).status, 400, "잘못된 이메일");
  assert.equal((await POST(req({ ...okBody, couponToken: "forged" }))).status, 403, "위조 쿠폰");
  delete process.env.NEXT_PUBLIC_SAJU_GRADE_15JANG;
  const { gradePriceFor, issueGradeCoupon } = await import("../src/lib/saju-grade/coupon");
  assert.equal((gradePriceFor(undefined) as { amount: number }).amount, 34900);
  assert.equal((gradePriceFor(issueGradeCoupon().token) as { amount: number }).amount, 24900);
  console.log("6 ✓ 주문 API — 꺼짐 404 · 403 · 400 · 위조 쿠폰 403 · 값 34,900/24,900 서버 결정");

  // ── 7. 결과 화면 정적 렌더 — 생성기 저장본(별표 없음 + bold[])에서 굵게가 실제로 칠해지는지 ──
  const React = await import("react");
  // tsx 는 tsconfig 의 jsx: preserve 를 고전 변환(React.createElement)으로 돌린다 — 컴포넌트 파일이 React 를 import 하지 않아 전역에 둔다.
  (globalThis as { React?: unknown }).React = React;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { GradePaidResult } = await import("../src/components/saju-grade/GradePaidResult");
  const html = renderToStaticMarkup(React.createElement(GradePaidResult, { result: r }));
  assert.equal((html.match(/data-chapter="/g) ?? []).length, 15, "15장 모두 그림");
  assert.ok(!html.includes("**"), "별표가 화면에 새지 않는다");
  const strongCount = (html.match(/<strong/g) ?? []).length;
  assert.ok(strongCount >= 15, `자세히 보기 굵게 ${strongCount}곳`);
  assert.equal((html.match(/data-one-line/g) ?? []).length, 15, "형광펜 한 줄 15");
  assert.ok(html.includes('href="#ch-4"'), "바쁘면 여기만 → 4장 링크");
  assert.ok(html.includes("/products/saju-grade/webtoon/v11/m"), "여자 손님 → 남자 도사 컷");
  const htmlPending = renderToStaticMarkup(React.createElement(GradePaidResult, { result: withPending }));
  assert.equal((htmlPending.match(/data-pending/g) ?? []).length, 1, "pending 장은 「아직 쓰는 중」 한 칸");
  assert.equal((html.match(/data-todo/g) ?? []).length, TODO_CHAPTERS.length, `그래서 이렇게 ${TODO_CHAPTERS.length}곳`);
  assert.equal((html.match(/data-extra="/g) ?? []).length, 4, "덧칸 4곳(★4·5·15 + W49 10장)");
  assert.equal((html.match(/data-extra="binder"/g) ?? []).length, 1, "10장 네 앞을 막은 사람");
  {
    // W50 — 10장은 무료 장면이 가린 답을 장 맨 앞(표지 컷 바로 아래)에서 먼저: 말버릇 전체 · 어디 사람 · 비켜서게 하는 법. 줄·밧줄 말은 없다
    const { GRADE_BLOCKER_TITLE, GRADE_BLOCKER_FIX } = await import("../src/lib/saju/grade-blocker-scene");
    const ch10Html = /<section id="ch-10"[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
    const front = ch10Html.indexOf("data-binder-front"), boxAt = ch10Html.indexOf('data-extra="binder"'), firstScene = ch10Html.indexOf("<img", ch10Html.indexOf("<img") + 1), oneLine = ch10Html.indexOf("data-one-line");
    assert.ok(front > 0 && front < boxAt && boxAt < oneLine && (firstScene < 0 || boxAt < firstScene), `10장 답 칸 = 표지 컷 바로 아래: ${[front, boxAt, firstScene, oneLine].join(",")}`);
    const box = ch10Html.slice(boxAt);
    const say0 = /data-binder-say0[^>]*>([\s\S]*?)<\/p>/.exec(box)?.[1] ?? "", where = /data-binder-where[^>]*>([\s\S]*?)<\/p>/.exec(box)?.[1] ?? "";
    const plain = (h: string) => h.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    assert.equal(plain(say0), `“${facts.binder.says[0]}”`, "말버릇 전체");
    assert.equal(plain(where), `${facts.binder.where} 사람이야.`, "어디 사람");
    assert.ok(box.includes(GRADE_BLOCKER_TITLE) && box.includes(GRADE_BLOCKER_FIX), "제목·비켜서게 하는 법");
    assert.ok(!/줄 푸는 법|네 줄을 쥔|밧줄/.test(html), "결과 화면에 줄·밧줄 말");
    // W49 저장본(제목 「네 줄을 쥔 사람」)도 지금 이름으로
    const old = { ...r, parts: r.parts.map((pt) => ({ ...pt, chapters: pt.chapters.map((c) => (c.no === 10 && c.extra?.kind === "binder" ? { ...c, extra: { ...c.extra, title: "네 줄을 쥔 사람" } } : c)) })) };
    const hOld10 = renderToStaticMarkup(React.createElement(GradePaidResult, { result: old }));
    assert.ok(!hOld10.includes("네 줄을 쥔 사람") && hOld10.includes(GRADE_BLOCKER_TITLE), "W49 저장본 제목도 「네 앞을 막은 사람」");
    console.log("W50 ✓ 10장 맨 앞 답 칸(말버릇 전체·어디 사람·비켜서게 하는 법) · 줄 말 0 · W49 저장본 제목");
  }
  assert.equal((html.match(/data-detail="open"/g) ?? []).length, DEEP_CHAPTERS.length, "★·9장은 펼친 채");
  assert.equal((html.match(/<details/g) ?? []).length, 15 - DEEP_CHAPTERS.length, "나머지는 접힘");
  console.log(`7 ✓ 결과 화면 렌더 — 15장 · 굵게 ${strongCount}곳 · 별표 0 · pending 표시 · 세 줄 ${TODO_CHAPTERS.length} · 덧칸 4(10장 포함) · 펼침 ${DEEP_CHAPTERS.length}`);
  {
    // W26 — 첫 카드는 무료 「총 잠재력」과 같은 숫자·이름, 잠긴 넷은 무료 결제 직전 칸(= /pay 표) 머리 줄 그대로 + 장 대목
    const { gradeFreeSide } = await import("../src/lib/saju-grade/paid/free-side");
    const { gradeLockedHeads, gradeFillTarget } = await import("../src/lib/saju/grade-paywall");
    const free = gradeFreeSide({ analysis, myeongsik, input: { name: input.name, birthDate: input.birth_date, birthTime: input.birth_time,
      timeUnknown: input.time_unknown, gender: input.gender, calendar: input.calendar } });
    assert.ok(free && free.totalPotential === grade.totalPotential, "무료 쪽 값 = 무료 grade.totalPotential");
    const text = (h: string) => h.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    for (const [label, h] of [["무료 쪽 값 있음", renderToStaticMarkup(React.createElement(GradePaidResult, { result: r, free }))], ["저장값만", html]] as const) {
      const first = text(/data-first-card[^>]*>([\s\S]*?)<nav data-skim/.exec(h)?.[1] ?? "");
      assert.ok(first.includes("총 잠재력") && first.includes(`${grade.totalPotential} 점`), `${label}: 첫 카드 총 잠재력 ${grade.totalPotential}점 — ${first.slice(0, 120)}`);
      assert.ok(!/원국 지표|상위\s?\d/.test(first), `${label}: 첫 카드에 원국 지표·상위 % 없음`);
      assert.ok(first.includes(grade.typeName) && first.includes(grade.typeLine), `${label}: 유형 이름·한 줄`);
      assert.equal((h.match(/data-promise="/g) ?? []).length, 4, `${label}: 잠긴 넷 4칸`);
    }
    const hFree = renderToStaticMarkup(React.createElement(GradePaidResult, { result: r, free }));
    const fillTarget = gradeFillTarget(grade, (view.pillars.find((p) => p.isDay)?.gan.element) as never).target;
    // W49 — 새 결과(10장 binder)는 머리 줄 = 무료 카드·/pay 와 같은 「잠긴 네 줄」(가림 ██ · 둘째 줄 앞 토막 = 10장 첫 말 머리 · 셋째 줄 해 = 15장 해)
    const { gradeLockLines } = await import("../src/lib/saju/grade-lock-lines");
    const lockText = (h: string) => text(h.replace(/<span[^>]*data-lock-mask="\w+"[^>]*><\/span>/g, "██")).trim();
    const lockHeads = [...hFree.matchAll(/data-promise-lock="\d"[^>]*>([\s\S]*?)<\/h3>/g)].map((m) => lockText(m[1]));
    const c15x = chapters.find((c) => c.no === 15)?.extra;
    const y15 = c15x?.kind === "steps" ? Number(/(20\d\d)년/.exec(c15x.title)?.[1]) : NaN;
    const wantLock = gradeLockLines({ focusYear: Number.isFinite(y15) ? y15 : (await import("../src/lib/saju/grade-paywall")).gradeFocusYear(), fillTarget })
      .map((l) => l.parts.map((x) => (typeof x === "string" ? (x === "\n" ? " " : x) : "██")).join("").replace(/\s+/g, " ").trim());
    assert.deepEqual(lockHeads, wantLock, "잠긴 넷 머리 줄 = 무료·/pay 와 같은 잠긴 네 줄");
    const { gradeBinderType: gbt } = await import("../src/lib/saju/grade-binder");
    assert.equal(gbt(analysis, input.gender).front, facts.binder.front, "무료 장면 앞 토막(route 와 같은 함수) = 10장 유형");
    assert.ok(facts.binder.says[0].startsWith(`${facts.binder.front} `), "앞 토막이 10장 첫 말로 그대로 이어진다");
    assert.equal(wantLock[1], "네 앞 막은 사람은 ██ 쪽 사람이야.", "둘째 줄 = 어디 사람(10장 where)을 가린다");
    // W50 — 「왜 N등급일까?」 답: 무료 쪽 값과 같은 등급 · 물음이 뜨는 손님만 맨 위 카드에
    assert.equal(free!.tier, grade.tier, "무료 쪽 등급 = 무료 grade.tier");
    assert.equal(!!free!.tierWhy, !!grade.tierAsk, "답이 있는 손님 = 무료에서 물음이 뜬 손님");
    {
      const { gradeFreeSide: gfs } = await import("../src/lib/saju-grade/paid/free-side");
      const ana4 = JSON.parse(fs.readFileSync("scripts/fixtures/grade-siksang-1978-analysis.json", "utf8"));
      const f4 = gfs({ analysis: ana4, myeongsik: ganjiToMyeongsik(ana4), input: { name: "검수", birthDate: "1978-08-14", birthTime: null, timeUnknown: true, gender: "female", calendar: "solar" } });
      assert.ok(f4 && f4.tier >= 4 && /^네 팔자엔 .+\. \d+점짜리 힘이 여기서 막혀서 \d등급에 머문 거야\.$/.test(f4.tierWhy) && f4.tierWhy.includes(`${f4.tier}등급`), `4등급 손님 답 두 문장: ${f4?.tierWhy}`);
      const h4 = renderToStaticMarkup(React.createElement(GradePaidResult, { result: r, free: f4 }));
      const first4 = /data-first-card[\s\S]*?<nav data-skim/.exec(h4)?.[0] ?? "";
      assert.ok(first4.includes("data-tier-why") && text(first4).includes(`왜 ${f4!.tier}등급이냐면`) && text(first4).includes(f4!.tierWhy), "맨 위 카드에 「왜 N등급이냐면」");
      assert.ok(!hFree.includes("data-tier-why") || !!free!.tierWhy, "물음이 없던 손님은 답 칸도 없다");
      console.log(`W50 ✓ 왜 ${f4!.tier}등급 — ${f4!.tierWhy}`);
    }
    assert.ok(Number.isFinite(y15) && wantLock[2].includes(`${y15}년에 풀려`), `셋째 줄 해 = 15장 해(${y15})`);
    // 무료 쪽 값이 없어도(저장값만) 10장 binder 의 앞 토막으로 같은 줄
    const lockHeadsSaved = [...html.matchAll(/data-promise-lock="\d"[^>]*>([\s\S]*?)<\/h3>/g)].map((m) => lockText(m[1]));
    assert.equal(lockHeadsSaved[1], wantLock[1], "저장값만: 둘째 줄 앞 토막");
    // 옛 저장본(10장 binder 없음)은 예전 머리 줄 그대로
    const aOld = JSON.parse(fs.readFileSync("src/app/dev/saju-grade-result/fixtures/a.json", "utf8"));
    const hOld = renderToStaticMarkup(React.createElement(GradePaidResult, { result: aOld, free }));
    assert.ok(!hOld.includes("data-promise-lock"), "옛 저장본에 잠긴 네 줄 머리");
    assert.deepEqual([...hOld.matchAll(/data-promise-head[^>]*>([^<]+)</g)].map((m) => m[1]), gradeLockedHeads(fillTarget), "옛 저장본 머리 줄 = 예전 잠긴 넷");
    for (const no of [4, 10, 11, 13, 15]) assert.ok(hFree.includes(`→ ${no}장 자세히`), `잠긴 넷 → ${no}장 바로가기`);
    const knotPart = text(/data-promise="knot"[\s\S]*?data-promise="fill"/.exec(hFree)?.[0] ?? "");
    assert.ok(!knotPart.includes("이 줄은 전체 풀이에서 이어서 푼다"), "매듭 채움 줄은 장 대목으로 연다");
    assert.ok(/[四五六]/.test(knotPart), "흐려 뒀던 四~六 줄 번호");
    // W41 — 무료 符 四 「네 판이 다시 바뀌는 나이, ██살」의 답을 유료 ③ 과 대운 연표가 같은 해·나이로 연다
    const nextD = facts.daeun.nextStart!, nextAge = nextD - 1993 + 1;
    assert.equal(free!.knots[3]?.line, `네 판이 다시 바뀌는 나이, ${nextAge}살`, "무료 四 = 다음 대운 줄");
    assert.ok(knotPart.includes(`네 판이 다시 바뀌는 나이, ${nextAge}살`), `유료 ③ 이 四 나이(${nextAge})를 연다`);
    const { cardFor: cardFor41 } = await import("../src/lib/saju-grade/paid/cards");
    const tl = cardFor41("timeline", facts);
    assert.ok(tl?.kind === "timeline" && tl.items.some((x) => x.when === String(nextD) && x.label.startsWith(`${nextAge}~`)), `대운 연표에 ${nextD}년 · ${nextAge}세`);
    // W41 — 「돈이 크게 붙는 해」 장면 조건 = 유료 4장 세운 표 꼬리표(같은 계산)
    const { gradeMoneyUpYears } = await import("../src/lib/saju/grade-money-ahead");
    const c4 = chapters.find((c) => c.no === 4);
    const tagged = c4?.extra?.kind === "yearPlan" ? c4.extra.items.filter((i) => i.tag === "돈이 크게 붙는 해").map((i) => i.year) : [];
    assert.deepEqual(gradeMoneyUpYears(analysis, NOW), tagged, "돈 장면 조건 = 유료 4장 「돈이 크게 붙는 해」");
    // 옛 저장본(들어가며가 원국 지표·상위 %를 짚은 판)은 총 잠재력 말로 바꿔 보여 준다
    const a = JSON.parse(fs.readFileSync("src/app/dev/saju-grade-result/fixtures/a.json", "utf8"));
    const ha = text(renderToStaticMarkup(React.createElement(GradePaidResult, { result: a })));
    assert.ok(!/총점 88점|원국 지표 총점|상위 11%/.test(ha), "옛 저장본 화면에 원국 지표·상위 % 없음");
    // W49·W50 — 새 결과: ② 칸 맨 위(머리 줄 바로 아래)에 네 앞을 막은 사람. 옛 저장본(binder 없음): ② 는 예전 그대로
    const personPart = /data-promise="person"[\s\S]*?data-promise="knot"/.exec(hFree)?.[0] ?? "";
    const bAt = personPart.indexOf("data-promise-binder="), headAt = personPart.indexOf("data-promise-head"), lineAt = personPart.indexOf("data-promise-line");
    assert.ok(bAt > headAt && (lineAt < 0 || bAt < lineAt) && !personPart.slice(headAt, bAt).includes("곁에 둘 사람"), "② 머리 줄 바로 아래 네 앞을 막은 사람");
    for (const say of facts.binder.says) assert.ok(text(personPart).includes(say), `② 자주 하는 말 「${say}」`);
    const aPerson = /data-promise="person"[\s\S]*?data-promise="knot"/.exec(renderToStaticMarkup(React.createElement(GradePaidResult, { result: a })))?.[0] ?? "";
    assert.ok(aPerson && !aPerson.includes("data-promise-binder") && text(aPerson).includes("곁에 둘 사람, 만나는 해까지 알려 줄게."), "옛 저장본 ② = 예전 화면(네 줄 칸 없음 · 예전 도사 말)");
    assert.ok(!ha.includes("네 앞을 막은 사람") && !ha.includes("네 줄을 쥔 사람"), "옛 저장본 10장에도 새 칸 없음");
    // 「인연이 움직이는 때」 해는 앞에서부터 오름차순 — 옛 저장본(a.json 은 「지금 2029 2028」로 저장됨)도 화면에서 바로잡는다
    const yearRuns = [...ha.matchAll(/인연이 움직이는 때([\s\S]{0,400})/g)]
      .map((m) => [...m[1].matchAll(/(20\d\d) 인연이 크게 움직이는 해/g)].map((y) => Number(y[1])));
    assert.ok(yearRuns.length >= 1 && yearRuns.every((ys) => ys.length >= 2), `인연 시간 줄 찾음 — ${JSON.stringify(yearRuns)}`);
    for (const ys of yearRuns) assert.deepEqual(ys, [...ys].sort((x, y) => x - y), `인연 시간 줄 해 오름차순 — ${ys.join(" ")}`);
    const { cardFor } = await import("../src/lib/saju-grade/paid/cards");
    const it = cardFor("inyeonTimeline", { ...facts, inyeon: { ...facts.inyeon, topYears: [{ year: 2029, age: null }, { year: 2028, age: null }] } });
    assert.deepEqual(it?.kind === "timeline" ? it.items.filter((x) => x.state === "next").map((x) => x.when) : [], ["2028", "2029"], "새 결과 카드도 해 오름차순(점수순 2029·2028 → 2028·2029)");
    console.log(`7d ✓ W26 첫 카드 총 잠재력 ${grade.totalPotential}점(무료와 같음) · 잠긴 넷 머리 줄 = /pay · 장 바로가기 · 매듭 四~六`);
  }
  {
    // W17 새 컷 — 말풍선 칸·들어가며·잠긴 풀이·편지는 새 컷 D01~D33, 무료 컷은 장 표지(+히어로)만. 2030 길흉·돈 표시 충돌 규칙.
    const { yearPlanMoneyOnly } = await import("../src/components/saju-grade/GradePaidResult");
    const { CHAPTER_ART, INTRO_ART, SECRETS_ART, LETTER_ART } = await import("../src/lib/saju-grade/paid/art");
    const scenes = Object.values(CHAPTER_ART).flatMap((a) => a.scenes);
    assert.ok([...scenes, INTRO_ART.cover, SECRETS_ART, LETTER_ART].every((r) => r.startsWith("new:D")), "말풍선 칸은 전부 새 컷");
    assert.equal(new Set(scenes).size, 30, "장 말풍선 칸 새 컷 30장 겹침 없음");
    for (const ref of [...scenes, INTRO_ART.cover, SECRETS_ART, LETTER_ART]) for (const d of ["m", "f"]) {
      assert.ok(fs.existsSync(`public/products/saju-grade/paid/cuts/${d}/${ref.slice(4)}.webp`), `그림 파일 ${d}/${ref}`);
    }
    const a4 = JSON.parse(fs.readFileSync("src/app/dev/saju-grade-result/fixtures/a4.json", "utf8"));
    const a4html = renderToStaticMarkup(React.createElement(GradePaidResult, { result: a4 }));
    assert.ok(a4html.includes("/products/saju-grade/paid/cuts/m/D09.webp"), "A(여) 4장 → 남자 도사 D09");
    assert.ok(!a4html.includes("/products/saju-grade/paid/cuts/f/"), "A 는 여자 도사 판을 안 쓴다");
    assert.ok(!/▼\s*소흉\s*·\s*돈이 크게 붙는 해/.test(a4html.replace(/<!-- -->/g, "")), "A 2030 「▼ 소흉 · 돈이 크게 붙는 해」 없음");
    assert.equal((a4html.match(/data-year-tag="money-only"/g) ?? []).length, 1, "A 4장 돈 표시만 남긴 해 1곳(2030)");
    assert.ok(yearPlanMoneyOnly({ tone: "down", tag: "돈이 크게 붙는 해" }) && yearPlanMoneyOnly({ tone: "up", tag: "돈이 새기 쉬운 해" }));
    assert.ok(!yearPlanMoneyOnly({ tone: "up", tag: "돈이 크게 붙는 해" }) && !yearPlanMoneyOnly({ tone: "down", tag: "지키는 해" }));
    console.log("7b ✓ 새 컷 D01~D33(남녀 판) · 무료 컷은 표지만 · 길흉과 돈 표시가 거꾸로인 해는 돈 표시만");
  }
  {
    // W17 본문 해요체 하나 — 습니다체는 hard, 말풍선·직언·편지(반말)는 그대로
    const { formalSentences, bodyTone } = await import("../src/lib/saju-grade/paid/check");
    assert.deepEqual(formalSentences(["돈이 붙어요. 지키는 해예요.", "친하니까 빌려 달라는 말."]), []);
    assert.equal(formalSentences(["돈이 붙습니다. 지키는 해입니다. 그래서 좋아요."]).length, 2);
    assert.ok(bodyTone(["2030년에는 돈이 크게 붙습니다."], "x").hard.some((h) => /습니다체/.test(h)), "본문 습니다체 hard");
    for (const fx of ["a4", "b4"]) {
      const r4 = JSON.parse(fs.readFileSync(`src/app/dev/saju-grade-result/fixtures/${fx}.json`, "utf8"));
      const body = [...r4.secrets.map((s: { body: string }) => s.body), ...r4.parts.flatMap((p: { chapters: { detail: string[]; one_line: string; next: string }[] }) => p.chapters.flatMap((c) => [...c.detail, c.one_line, c.next])), ...r4.skim.map((s: { text: string }) => s.text)];
      assert.deepEqual(formalSentences(body), [], `${fx} 본문 습니다체 0`);
      const h4 = renderToStaticMarkup(React.createElement(GradePaidResult, { result: r4 }));
      assert.ok(!/[가-힣](습|합|입|됩)니다/.test(h4.replace(/<[^>]+>/g, " ")), `${fx} 화면에 습니다체 없음`);
    }
    console.log("7c ✓ 본문 해요체 — 습니다체 hard · a4·b4 본문·화면 습니다체 0");
  }

  // ── 8. W15 검사기 — 사주 용어·굳은 말·해 숫자·12달 밖 달 ──
  assert.deepEqual(jargonIn("재성 1개라, 먼저 쓰고 나중에 맞추는 선택을 줄여"), ["재성", "재성1개"]);
  assert.ok(jargonIn("지금 대운이 유리해").includes("대운"));
  assert.ok(jargonIn("토 5개에 용신 토").length >= 2);
  for (const ok of ["기준을 세운 뒤에 움직여요", "식상한 말은 빼요", "관성적으로 하던 일", "돈 들어오는 문이 하나뿐이라"]) assert.deepEqual(jargonIn(ok), [], `용어 오탐: ${ok}`);
  assert.equal(stiffIn(["그전에 수익 구조를 하나 정리해 두세요. 기회를 더 선명하게 맞이할 수 있어요."]).length, 3);
  assert.ok(stiffIn(["틀린 말은 아니에요."]).length === 0, "「틀린」은 굳은 말 아님");
  assert.equal(voiceIssues(["지금 틀을 만들어요. 수익 구조로 묶어 둬."], "x").hard.length, 1, "굳은 말 2개 → 다시 쓰기");
  assert.equal(voiceIssues(["2030년에 돈이 붙어요."], "x").hard.length, 0);
  assert.deepEqual(monthsOutside("2027년 4월에 밀고 2029년 3월엔 멈춰요", facts), ["2029년 3월"]);
  {
    // 표 말 글자 그대로 옮기기 — 내/네 말투 차이도 같은 말로 센다(12/22 A 실측 6번)
    const { plainCopies } = await import("../src/lib/saju-grade/paid/plain");
    const p = ["내 편도 많고 손 벌리는 사람도 많은 사주"];
    assert.equal(plainCopies(["내 편도 많고 손 벌리는 사람도 많은 사주예요.", "네 편도 많고 손 벌리는 사람도 많아.", "부탁하는 사람이 자꾸 생겨요."], p)[0].n, 2);
    assert.deepEqual(plainCopies(["부탁하는 사람이 자꾸 생겨요."], p), []);
    // 멈출 일에 추진 달(12/22 최종 A 9장) → 경고, 밀 일에 추진 달은 그대로
    const { pushMonthOnStop } = await import("../src/lib/saju-grade/paid/check");
    const pm = facts.months.find((m) => m.cls === "추진");
    if (pm) {
      assert.equal(pushMonthOnStop([`${pm.year}년 ${pm.month}월엔 보증과 빌려주기를 끊어.`], facts).length, 1);
      assert.equal(pushMonthOnStop([`${pm.year}년 ${pm.month}월에 수입 하나를 시작해.`], facts).length, 0);
    }
  }
  // 고치기 전 판(W10 재생성 A, 12/22 형님이 본 것)의 4장·9장 → 새 검사기에 걸린다
  const beforeW15 = JSON.parse(fs.readFileSync("src/app/dev/saju-grade-result/fixtures/a2.json", "utf8")) as { parts: { chapters: import("../src/lib/saju-grade/paid/types").GradeChapter[] }[] };
  const old = beforeW15.parts.flatMap((p) => p.chapters);
  const old4 = checkChapter(old.find((c) => c.no === 4)!, facts, book).hard;
  const old9 = checkChapter(old.find((c) => c.no === 9)!, facts, book).hard;
  for (const [no, h] of [[4, old4], [9, old9]] as const) {
    assert.ok(h.some((x) => x.includes("그래서 이렇게")), `옛 ${no}장: 세 줄 빠짐`);
    assert.ok(h.some((x) => x.includes("자세히 보기") && x.includes("하한")), `옛 ${no}장: ★/9장 분량 부족`);
  }
  assert.ok(old4.some((x) => x.includes("굳은 말")), "옛 4장: 굳은 말(구조·틀·선명하게…)");
  assert.ok(old4.some((x) => x.includes("사주 용어")), "옛 4장: 대운");
  assert.ok(old9.some((x) => x.includes("사주 용어")), "옛 9장: 재성·비겁");
  console.log(`8 ✓ W15 검사기 — 옛 4장 hard ${old4.length}개 · 옛 9장 hard ${old9.length}개 · 용어 오탐 0`);

  // ── 9. 분량 1만 자(12/22 형님 결정) — 1만 자 미만은 hard, 짧으면 남은 호출로 짧은 장을 늘린다 ──
  {
    const { checkTotal, totalChars } = await import("../src/lib/saju-grade/paid/check");
    assert.equal(LIMITS.total[0], 10000, "전체 하한 1만 자");
    assert.equal(checkTotal(9999).hard.length, 1, "9,999자 → hard");
    assert.equal(checkTotal(10000).hard.length, 0, "10,000자 → 통과");
    // 가짜 AI 판은 짧다 → qa 에 hard 표시가 남는다
    const qaChars = r.qa?.chars ?? 0;
    if (qaChars < 10000) assert.ok((r.qa?.warnings ?? []).some((w) => w.startsWith("(hard) 전체")), `짧은 판(${qaChars}자)에 1만 자 hard 표시`);
    // 실제 AI 최종판(12/22 W17 A·B, 사람당 6회) — 1만 자 이상
    const finals: [string, number][] = [];
    for (const k of ["a4", "b4"]) {
      const fx = JSON.parse(fs.readFileSync(`src/app/dev/saju-grade-result/fixtures/${k}.json`, "utf8")) as import("../src/lib/saju-grade/paid/types").GradePaidResult;
      const n = totalChars(fx);
      assert.equal(checkTotal(n).hard.length, 0, `${k} ${n}자 ≥ 1만`);
      finals.push([k, n]);
    }
    // 분량 채우기: 짧게만 쓰는 가짜 AI → 처음 6회 뒤 남은 호출로 「분량」 다시 쓰기가 돈다(한도 12회 안)
    let n2 = 0;
    const short2: LlmFn = async (req) => { n2++; return base(req); };
    const g2 = await generateGradePaidResult({ facts, llm: short2, maxCalls: 12 });
    assert.ok(n2 <= 12, `분량 채우기 호출 ${n2}회 ≤ 12`);
    assert.ok(g2.stats.rewrittenUnits.some((u) => u.includes("(분량)")) || g2.stats.chars >= 10000, "1만 자 미만이면 분량 다시 쓰기");
    console.log(`9 ✓ 분량 1만 자 — 하한 hard · 최종판 ${finals.map(([k, n]) => `${k} ${n}자`).join(" · ")} · 가짜 AI ${qaChars}자 → hard 표시 · 분량 다시 쓰기 ${g2.stats.rewrittenUnits.filter((u) => u.includes("(분량)")).length}장`);
  }

  // ── 10. W33 사람 결 — 뒤집기 2번·프롬프트 예시 베낌은 다시 쓰기(hard), 흔한 말·「~지 말고」는 통과 ──
  {
    const { flipCount, promptEchoes } = await import("../src/lib/saju-grade/paid/check");
    assert.equal(flipCount(["새 일을 벌이기보다 정리해요. 월급 말고 부업을 해요."]), 2, "기보다·말고 = 뒤집기 2");
    assert.equal(flipCount(["돈은 쓰지 말고 모아요. 아니라면 다시 봐요."]), 0, "「~지 말고」·「아니라면」은 뒤집기 아님");
    const c0 = chapters.find((c) => c.no === 2)!;
    const flipped = { ...c0, detail: [`${c0.detail[0]} 버는 사람이 아니라 지키는 사람이에요. 크게 벌이기보다 작게 가요.`, ...c0.detail.slice(1)] };
    assert.ok(checkChapter(flipped, facts, book).hard.some((h) => h.includes("뒤집기")), "뒤집기 2번 → hard");
    const echoed = { ...c0, one_line: "주말에 할 부업 하나를 정해요" };
    assert.ok(checkChapter(echoed, facts, book).hard.some((h) => h.includes("예시 문장 그대로")), "예시 베낌 → hard");
    assert.ok(!checkChapter(c0, facts, book).hard.some((h) => h.includes("예시 문장 그대로")), "보통 장은 베낌 없음");
    assert.deepEqual(promptEchoes(['친구가 "이번 한 번만"이라고 했어요']), [], "흔한 말은 베낌 아님");
    console.log("10 ✓ 사람 결 검사 — 뒤집기 2번 hard · 「~지 말고」 제외 · 예시 베낌 hard · 흔한 말 통과");
  }

  console.log("\nPASS test-saju-grade-15jang");
}

main().catch((e) => { console.error(e instanceof Error ? (e.stack ?? e.message) : e); process.exitCode = 1; });
