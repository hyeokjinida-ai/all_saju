// W55 귀신사주 ★ 해(가린 「20██년」) — AI·API·DB 호출 없음
//   node node_modules/tsx/dist/cli.mjs scripts/test-guisin-star-year.ts
//  1) 한국 날짜 10월 31일까지는 올해가 후보, 11월 1일부터는 뺀다(UTC 15시 경계 — 서버 시계가 UTC여도 한국 날짜로 가른다). 이미 지난 해도 뺀다
//  2) 같은 기준 시각이면 무료 「때」 칸(있다/없다) · 할매 달력 ★ · 유료 10편 [결론]이 같은 해를 쓴다
//  3) 남은 후보가 없으면 「때」 줄이 빠지고 제목이 「막고 선 자리 둘」, 유료 입력에도 때 답이 없다
//  4) 유료는 주문 결제 시각(orders.paid_at) 기준 — 시간이 지나 다시 만들어도(복구·추가질문) 같은 해. 저장된 결과지는 다시 만들지 않는다
import assert from "node:assert/strict";
import fs from "node:fs";
import Module from "node:module";

process.env.NEXT_PUBLIC_SITE_URL ??= "http://localhost:3000";
process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ??= "placeholder";
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://YOUR_PROJECT.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= "placeholder";
(Module as unknown as { _extensions: Record<string, (m: { exports: unknown }) => void> })._extensions[".css"] = (m) => {
  m.exports = new Proxy({}, { get: (_t, k) => (k === "__esModule" ? false : String(k)) });
};

const OCT31 = "2026-10-31T23:59:59+09:00"; // = 14:59:59Z
const NOV01 = "2026-11-01T00:00:00+09:00"; // = 15:00:00Z (UTC 로는 아직 10월 31일)
const YEAR_SEAL = />20<i[^>]*role="img" aria-label="가린 해"/; // 「때」 줄의 흐린 「20○○년」

async function main() {
  const React = await import("react");
  (globalThis as { React?: unknown }).React = React;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { GuisinSajuTeaser } = await import("../src/components/products/GuisinSajuTeaser");
  const { guisinStarYear, kstYearMonth } = await import("../src/lib/saju/guisin-year");
  const { buildGuisinReading } = await import("../src/lib/saju/guisin");
  const { buildGuisinFactsBlock } = await import("../src/lib/saju/guisin-prompt");
  const { buildGuisinPlainBlock } = await import("../src/lib/saju/guisin-plain");
  const { buildResultView } = await import("../src/lib/saju/result-view");
  const { ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  type Analysis = import("../src/lib/saju/saju-api").SajuAnalysisResponse;

  // 1) 한국 날짜 경계
  assert.deepEqual(kstYearMonth("2026-10-31T14:59:59Z"), { year: 2026, month: 10 });
  assert.deepEqual(kstYearMonth("2026-10-31T15:00:00Z"), { year: 2026, month: 11 }, "UTC 15시 = 한국 11월 1일 0시");
  assert.deepEqual(kstYearMonth("2026-12-31T15:00:00Z"), { year: 2027, month: 1 });

  const analysis = JSON.parse(fs.readFileSync("scripts/fixtures/saju-grade-15jang-analysis.json", "utf8")) as Analysis;
  const seun = (analysis as { seun: { currentSeun: { year: number }; upcomingSeuns: unknown[] } }).seun;
  assert.equal(seun.currentSeun.year, 2026, "견본 명식 올해 = 2026");
  assert.equal(guisinStarYear(analysis, OCT31), 2026, "10월 31일 결제 — 올해(종합 53점)가 ★");
  assert.equal(guisinStarYear(analysis, NOV01), 2028, "11월 1일 결제 — 올해를 빼고 2027~2032 중 제일 좋은 해(28점)");
  assert.equal(guisinStarYear(analysis, "2026-10-31T15:00:00Z"), 2028, "서버 시계가 UTC여도 한국 날짜로 가른다");
  assert.equal(guisinStarYear(analysis, "2026-12-23T12:00:00+09:00"), 2028);
  assert.equal(guisinStarYear(analysis, "2027-03-01T00:00:00+09:00"), 2028, "이미 지난 해(2026)는 언제든 뺀다");

  // 4) 같은 주문은 나중에 다시 만들어도 같은 해 — 지금 시계를 반년 뒤로 돌려도 결제 시각 기준값이 그대로
  const realNow = Date.now;
  Date.now = () => Date.parse("2027-06-01T00:00:00+09:00");
  try {
    assert.equal(guisinStarYear(analysis, OCT31), 2026, "결제 시각 기준이면 지금 시계와 상관없다");
    assert.equal(guisinStarYear(analysis, NOV01), 2028);
  } finally { Date.now = realNow; }

  const input = { name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false, gender: "female" as const, calendar: "solar" as const, concerns: [] as string[] };
  const view = buildResultView({ ...input, myeongsik: ganjiToMyeongsik(analysis)!, rawAnalysis: analysis, showScores: false });
  const render = (reading: unknown) => renderToStaticMarkup(React.createElement(GuisinSajuTeaser, { reading, loading: false, name: "검수", gv: "a", price: 39900, compareAtPrice: 500000, payInView: false, pillars: view.pillars } as never));
  const starLines = (plain: string) => plain.split("\n").filter((l) => l.includes("★ 몇 해 안에 제일 좋은 해"));

  // 2) 같은 기준 시각 → 무료 「때」 칸 · 할매 달력 ★ · 유료 10편 결론이 같은 해
  for (const [at, year] of [[OCT31, 2026], [NOV01, 2028]] as const) {
    const reading = buildGuisinReading({ ...input, analysis, view, relationship: null, at });
    assert.ok(reading.ghost?.seats.time, `${at} 무료 「때」 줄이 있어야 한다`);
    assert.ok(!JSON.stringify(reading).includes(String(year)), `${at} 무료 응답에 가린 해 ${year}`);
    const html = render(reading);
    assert.ok(html.includes("막고 선 자리 셋") && html.includes('data-guisin-seat="time"'), `${at} 화면 「셋」·때 줄`);
    assert.ok(!html.includes(String(year)), `${at} 화면에 가린 해 ${year}`);
    assert.ok(YEAR_SEAL.test(html), `${at} 화면에 「20○○년」 흐린 가림이 있다`);
    const plain = buildGuisinPlainBlock(analysis, at);
    const stars = starLines(plain);
    assert.equal(stars.length, 1, `${at} 할매 달력 ★ 해는 하나`);
    assert.ok(stars[0].includes(`${year}년`), `${at} 할매 달력 ★ = ${year} (${stars[0].trim()})`);
    const facts = buildGuisinFactsBlock(reading, analysis, at);
    assert.ok(facts.includes(`가린 해 ${year}년`) && facts.includes(`10편 머리 줄 [결론]에 「${year}년」`), `${at} 유료 10편 결론 = ${year}`);
    for (const other of [2026, 2027, 2028, 2029, 2030, 2031, 2032].filter((y) => y !== year)) {
      assert.ok(!facts.includes(`가린 해 ${other}년`), `${at} 유료 입력에 다른 해 ${other}`);
    }
  }

  // 3) 남은 후보가 없는 손님(올해 하나뿐인데 11월 이후) → 「때」 줄 빠짐 · 「막고 선 자리 둘」 · 유료에도 때 답 없음
  const onlyThisYear = { ...analysis, seun: { ...seun, upcomingSeuns: [] } } as Analysis;
  assert.equal(guisinStarYear(onlyThisYear, OCT31), 2026, "10월 31일엔 올해가 남는다");
  assert.equal(guisinStarYear(onlyThisYear, NOV01), null, "11월 1일엔 후보가 없다");
  {
    const reading = buildGuisinReading({ ...input, analysis: onlyThisYear, view, relationship: null, at: NOV01 });
    assert.equal(reading.ghost?.seats.time, null, "후보가 없으면 「때」 앞말도 안 내려보낸다");
    const html = render(reading);
    assert.ok(html.includes("막고 선 자리 둘"), "제목이 「막고 선 자리 둘」");
    assert.ok(!html.includes("막고 선 자리 셋") && !html.includes('data-guisin-seat="time"'), "「셋」·때 줄이 없다");
    assert.ok(html.includes('data-guisin-seat="money"') && html.includes('data-guisin-seat="people"') && html.includes("data-guisin-ghost-since"), "돈·사람·붙은 날은 그대로");
    assert.ok(!YEAR_SEAL.test(html), "「20○○년」 가림이 없다");
    const facts = buildGuisinFactsBlock(reading, onlyThisYear, NOV01);
    assert.ok(!facts.includes("- 때 —") && !facts.includes("가린 해"), "유료 입력에 때 답이 없다");
    assert.equal(starLines(buildGuisinPlainBlock(onlyThisYear, NOV01)).length, 0, "할매 달력에도 ★ 해가 없다");
  }

  // 4) 유료 생성은 결제 시각을 넘기고, 다 만든 결과지는 다시 만들지 않는다(코드 확인)
  const gen = fs.readFileSync("src/lib/saju/generate-result.ts", "utf8");
  assert.ok(/\.select\("id, status, product_id, guest_email, user_id, paid_at"\)/.test(gen), "주문을 읽을 때 paid_at 을 같이 읽는다");
  assert.ok(gen.includes("paidAt: (order as { paid_at?: string | null }).paid_at ?? null"), "구성품 생성에 결제 시각을 넘긴다");
  assert.ok(gen.includes("relationship: parseProfileTags(input.concerns).relationship ?? null, at: paidAt"), "귀신 판정(무료 「때」 있다/없다)도 결제 시각");
  assert.ok(gen.includes("buildGuisinFactsBlock(reading, analysis, paidAt)") && gen.includes("buildGuisinPlainBlock(analysis, paidAt)"), "가린 답 블록·할매 달력도 결제 시각");
  assert.ok(gen.includes("parentPaidAt,"), "추가질문 답도 원 주문 결제 시각");
  assert.ok(gen.includes("if (targets.every((s) => done.has(s))) {") && gen.includes("reused: true"), "다 만든 결과지는 다시 만들지 않는다(멱등)");
  const resultFiles = ["src/app/results/[resultId]/page.tsx", "src/app/results/live/page.tsx"].filter((f) => fs.existsSync(f));
  for (const f of resultFiles) {
    const src = fs.readFileSync(f, "utf8");
    assert.ok(!/guisin-year|guisin-plain|guisin-prompt/.test(src), `${f} 가 보는 시점에 ★ 해를 다시 계산하지 않는다`);
  }
  // 결과지 화면은 볼 때 buildGuisinReading 을 다시 부르지만 귀신 id·이름·차례만 쓴다 — 자리·해 값은 저장된 본문에만 있다
  for (const f of ["src/components/saju/GuisinResult.tsx", "src/components/saju/GuisinResultHp.tsx"].filter((x) => fs.existsSync(x))) {
    assert.ok(!/\bseats\b|guisinStarYear/.test(fs.readFileSync(f, "utf8")), `${f} 가 무료 자리·★ 해를 화면에 안 쓴다`);
  }

  console.log("1 ✓ 한국 날짜 10/31 = 올해 2026 · 11/1 = 2028(올해 뺌) · UTC 15시 경계 · 지난 해 뺌");
  console.log("2 ✓ 같은 기준 시각이면 무료 「때」 · 할매 달력 ★ · 유료 10편 결론이 같은 해, 무료 응답·화면엔 숫자 없음");
  console.log("3 ✓ 남은 후보가 없으면 「막고 선 자리 둘」 · 때 줄·때 답·★ 없음");
  console.log(`4 ✓ 유료는 결제 시각 기준(시계를 반년 돌려도 같은 해) · 다 만든 결과지는 다시 안 만듦 · 결과지 화면 ${resultFiles.length}곳은 해를 다시 안 셈`);
  console.log("PASS test-guisin-star-year");
}
main().catch((e) => { console.error(e); process.exit(1); });
