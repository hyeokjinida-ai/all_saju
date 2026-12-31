// 12/30 W76 산 뒤 카드 시험 — 실행: node node_modules/tsx/dist/cli.mjs scripts/test-after-buy-xsell.ts
// ① 나이(45세 경계 · 한국 날짜) ② 큰 카드 하나 + 한 줄 칸(45세 이상 자식 · 미만 귀신 · 이미 산 것 빼기 · 가족 풀이에 귀신 없음 · 스위치)
// ③ 세기(자리 × 카드: 봄·펼침·누름·삼, 가족 풀이·귀신 매출이 두 길·새 손님·귀신 광고 매출에 안 섞임)
// DB·네트워크 없이 돈다(카드 함수는 preview 값, 집계는 순수 함수).
import assert from "node:assert/strict";
import Module from "node:module";
import * as ReactNS from "react";

// 카드 모듈을 Node 에서 그리려면: CSS 모듈은 클래스 이름 그대로, JSX(classic)는 전역 React 로(다른 결과지 시험과 같은 방식).
(Module as unknown as { _extensions: Record<string, (m: { exports: unknown }) => void> })._extensions[".css"] = (m) => {
  m.exports = new Proxy({}, { get: (_t, k) => (k === "__esModule" ? false : String(k)) });
};
(globalThis as unknown as { React: typeof ReactNS }).React = ReactNS;
for (const k of ["AFTER_BUY_PREVIEW", "AFTER_BUY_PREVIEW_OFF", "VERCEL"]) delete process.env[k];
process.env.SAJU_GRADE_COUPON_SECRET ??= "test-secret-for-after-buy-xsell-0123456789";

let passed = 0;
const ok = (cond: unknown, label: string, info?: unknown) => {
  if (!cond) { console.error(`FAIL ${label}`, info ?? ""); process.exitCode = 1; return; }
  passed++; console.log(`✓ ${label}`);
};

async function main() {
  const { afterBuyAge, afterBuyOrder, afterBuyOn, AFTER_BUY_ON, AFTER_BUY_OLDER_FROM, xsellPlaceOf } = await import("../src/config/after-buy");
  const { afterBuyCards } = await import("../src/components/saju-grade/after-buy-cards");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { AppRouterContext } = await import("next/dist/shared/lib/app-router-context.shared-runtime");
  const { buildFunnelReport } = await import("../src/lib/funnel-aggregate");

  // ── ① 나이 ──
  // 한국 2026-12-30 10:00 = 01:00Z
  const NOW = new Date("2026-12-30T01:00:00.000Z");
  ok(AFTER_BUY_OLDER_FROM === 45, "기준 나이 45");
  ok(afterBuyAge("1981-12-30", NOW) === 45, "45세 경계: 오늘(한국 날짜) 생일 = 만 45세");
  ok(afterBuyAge("1981-12-31", NOW) === 44, "45세 경계: 내일 생일 = 아직 만 44세");
  ok(afterBuyAge("1981-12-31", new Date("2026-12-30T15:30:00.000Z")) === 45, "45세 경계: UTC 로는 30일이어도 한국 31일 0시 30분이면 45세");
  ok(afterBuyAge("1993-04-17", NOW) === 33 && afterBuyAge("1978-08-14", NOW) === 48, "견본 손님 나이(1993 → 33 · 1978 → 48)");
  ok([afterBuyAge("", NOW), afterBuyAge("1993/04/17", NOW), afterBuyAge("2030-01-01", NOW), afterBuyAge("1800-01-01", NOW)].every((v) => v === null), "모르는 생일은 null(이상한 값·미래·1900 전)");
  ok(afterBuyOrder(45)[0] === "family" && afterBuyOrder(44)[0] === "guisin" && afterBuyOrder(null)[0] === "family", "차례: 45세 이상 자식 먼저 · 미만 귀신 먼저 · 모르면 자식 먼저");
  ok(!AFTER_BUY_ON.pay && AFTER_BUY_ON.gradeEnd && AFTER_BUY_ON.wealthEnd && AFTER_BUY_ON.family && AFTER_BUY_ON.guisin && !AFTER_BUY_ON.myeonggwa, "이번 커밋 운영 값: 두 결과지 끝·자식·귀신 켬 · 살 때(두 길 시험 중)·명과학 끔", AFTER_BUY_ON);
  ok(!afterBuyOn("pay") && afterBuyOn("gradeEnd"), "env 없으면 설정 값 그대로(살 때 끔 · 결과지 끝 켬)");
  process.env.AFTER_BUY_PREVIEW = "pay";
  ok(afterBuyOn("pay"), "시험·로컬에선 AFTER_BUY_PREVIEW=pay 로 살 때를 켜 본다");
  delete process.env.AFTER_BUY_PREVIEW;
  process.env.AFTER_BUY_PREVIEW_OFF = "pay,gradeEnd";
  ok(!afterBuyOn("pay") && !afterBuyOn("gradeEnd") && afterBuyOn("wealthEnd") && afterBuyOn("family"), "1번(살 때)과 2·3번(결과지 끝)을 따로 끈다");
  process.env.VERCEL = "1"; process.env.AFTER_BUY_PREVIEW = "pay";
  ok(!afterBuyOn("pay") && afterBuyOn("gradeEnd"), "운영(Vercel)에선 미리보기 env 를 무시하고 설정 값 그대로");
  delete process.env.VERCEL; delete process.env.AFTER_BUY_PREVIEW_OFF; delete process.env.AFTER_BUY_PREVIEW;
  ok(xsellPlaceOf("grade-result-more") === "grade-result-more" && xsellPlaceOf("grade-paid") === undefined && xsellPlaceOf(45) === undefined, "자리 이름은 정해진 것만(모르는 값은 버림)");

  // ── ② 큰 카드 하나 + 한 줄 칸 ──
  const raw = JSON.parse((await import("node:fs")).readFileSync("scripts/fixtures/saju-grade-15jang-analysis.json", "utf8"));
  const person = (birth: string) => ({ name: "검수", birth_date: birth, birth_time: "14:20", time_unknown: false, gender: "female", calendar: "solar" });
  const draw = async (birth: string, o: Partial<Parameters<typeof afterBuyCards>[1]> = {}) => {
    const node = await afterBuyCards({} as never, {
      at: "grade", input: person(birth), own: true, raw, again: false, had: {}, mine: { tier: 3, turn: null, leakYear: null },
      guisinPaidAt: new Date(NOW.getTime() - 3_600_000).toISOString(), email: null, now: NOW.getTime(),
      preview: { guisin: { id: "00000000-0000-4000-8000-000000000000", price: 39900 }, mg: true }, ...o,
    });
    return node === undefined ? null : renderToStaticMarkup(ReactNS.createElement(AppRouterContext.Provider, { value: { push() {}, replace() {}, prefetch() {}, back() {}, forward() {}, refresh() {} } as never },
      node as ReactNS.ReactElement));
  };
  const big = (h: string) => (h.match(/data-family-upsell(?=[ =>])|data-guisin-xsell(?=[ =>])|data-mg-upsell=/g) ?? []);
  const lines = (h: string) => [...h.matchAll(/data-after-more="([a-z]+)"/g)].map((m) => m[1]);

  let h = (await draw("1978-08-14"))!;
  ok(big(h).length === 1 && h.includes("data-family-upsell") && !h.includes("data-guisin-xsell") && lines(h).join() === "guisin", "45세 이상(1978): 자식 큰 카드 하나 · 귀신은 한 줄(펼치기 전 카드 없음)", { big: big(h), lines: lines(h) });
  ok(h.includes("같은 사주로 하나 더 · 귀신사주") && h.includes("이놈 이름 들어보기") && h.includes("24,900원") && h.includes("39,900원"), "귀신 한 줄 글 = 지금 카드 글(머리 · 단추 · 24시간 값)");
  ok(!h.includes("1978-08-14") && !/\b48\b/.test(h.replace(/<[^>]+>/g, " ")), "화면에 생일·나이를 안 싣는다");
  h = (await draw("1993-04-17"))!;
  ok(big(h).length === 1 && h.includes("data-guisin-xsell") && !h.includes("data-family-upsell") && lines(h).join() === "family", "45세 미만(1993): 귀신 큰 카드 하나 · 자식은 한 줄", { big: big(h), lines: lines(h) });
  ok(h.includes("자식 앞길은 언제 트일까?") && h.includes("19,900원") && h.includes("34,900원"), "자식 한 줄 글 = 지금 카드 글(질문 · 19,900원 · 줄 그은 34,900원)");
  h = (await draw("1981-12-30"))!;
  const h44 = (await draw("1981-12-31"))!;
  ok(h.includes("data-family-upsell") && h44.includes("data-guisin-xsell") && !h44.includes("data-family-upsell"), "45세 경계: 오늘 45세 → 자식 크게 · 내일 45세(지금 44) → 귀신 크게");
  h = (await draw("1993-04-17", { had: { "guisin-saju": "r1" } }))!;
  ok(big(h).length === 1 && h.includes("data-family-upsell") && !h.includes("귀신") && lines(h).length === 0, "이미 산 귀신은 빼고 다음(자식)이 큰 카드로 올라온다 · 한 줄 칸 없음", { big: big(h), lines: lines(h) });
  h = (await draw("1978-08-14", { own: false, again: true }))!;
  ok(big(h).length === 1 && h.includes("data-family-upsell") && h.includes("다른 식구는") && !h.includes("귀신") && !h.includes("data-guisin-xsell") && lines(h).length === 0, "가족 풀이 결과지: 귀신 안 권함 · 「다른 식구는」 자식 카드 하나만");
  h = (await draw("1993-04-17", { guisinPaidAt: new Date(NOW.getTime() - 25 * 3_600_000).toISOString() }))!;
  ok(h.includes('data-guisin-xsell-price="regular"') && !h.includes("24,900원"), "귀신 24시간은 결제 시각부터 진짜로(25시간 뒤엔 39,900원 하나)");
  process.env.AFTER_BUY_PREVIEW = "myeonggwa";
  h = (await draw("1993-04-17"))!;
  ok(lines(h).join() === "family,myeonggwa" && h.includes("지나온 해부터 맞혀 보기"), "명과학을 켜면 세 번째 한 줄(지금은 꺼 둠)", lines(h));
  delete process.env.AFTER_BUY_PREVIEW;
  process.env.AFTER_BUY_PREVIEW_OFF = "guisin";
  h = (await draw("1993-04-17"))!;
  ok(h.includes("data-family-upsell") && !h.includes("귀신"), "귀신 스위치 끔: 45세 미만도 자식 큰 카드");
  process.env.AFTER_BUY_PREVIEW_OFF = "family,guisin";
  ok((await draw("1993-04-17")) === null, "자식·귀신 다 끄면 끝 구역 없음");
  delete process.env.AFTER_BUY_PREVIEW_OFF;
  h = (await draw("1978-08-14", { at: "wealth" }))!;
  ok(h.includes("data-family-upsell") && lines(h).join() === "guisin", "재물운 결과지 끝도 같은 규칙(45세 이상 → 자식 크게 · 귀신 한 줄)");

  // ── ③ 세기 ──
  const NOW2 = Date.parse("2026-12-24T06:00:00.000Z"), TODAY = Date.parse("2026-12-23T15:00:00.000Z");
  const at = (min: number) => new Date(TODAY + min * 60_000).toISOString();
  type Ev = { event: string; props: Record<string, unknown>; session_id: string; visitor_id: string; created_at: string; path: string };
  const ev = (sid: string, min: number, event: string, props: Record<string, unknown>): Ev => ({ event, props, session_id: sid, visitor_id: `v-${sid}`, created_at: at(min), path: "/x" });
  const prod = { environment: "production" };
  const events: Ev[] = [
    // 광고 손님 A: 도착 → 할인 쿠폰 결제 화면에서 재물운 묻는 창 → 같이 → 29,800 구매 → 결과지 끝 귀신 큰 카드 봄·누름 → 자식 한 줄 봄·펼침·누름 → 가족 풀이(같은 탭) 도착
    ev("A", 10, "funnel_land", { slug: "saju-grade", fb: 1, way: "old" }),
    ev("A", 11, "funnel_pay", { slug: "saju-grade", s: "arrive" }),
    ev("A", 12, "funnel_pay", { slug: "saju-grade", s: "addon_view", cp: "exit" }),
    ev("A", 13, "funnel_pay", { slug: "saju-grade", s: "addon_on", cp: "exit" }),
    ev("A", 30, "guisin_xsell_view", { slug: "saju-grade", value: 24900, placement: "grade-result-end" }),
    ev("A", 31, "guisin_xsell_click", { slug: "saju-grade", value: 24900, placement: "grade-result-end" }),
    ev("A", 32, "after_more_view", { slug: "saju-grade", card: "family", placement: "grade-result-more" }),
    ev("A", 33, "after_more_open", { slug: "saju-grade", card: "family", placement: "grade-result-more" }),
    ev("A", 34, "family_upsell_view", { slug: "saju-grade", placement: "grade-result-more", set: 1 }),
    ev("A", 35, "family_upsell_click", { slug: "saju-grade", placement: "grade-result-more", set: 1 }),
    ev("A", 36, "funnel_land", { slug: "saju-grade", fb: 0, way: "old", fam: 1 }),
    // 며칠 뒤 결과지 링크(새 탭)로 와서 자식 카드 → 가족 풀이: 이 세션의 첫 도착이 가족 방문 → 새 손님 아님
    ev("F", 50, "funnel_land", { slug: "saju-grade", fb: 0, way: "old", fam: 1 }),
    // 광고 손님 B: 도착만
    ev("B", 60, "funnel_land", { slug: "saju-grade", fb: 1, way: "old" }),
  ];
  const purchases = [
    { order_id: "o1", product_slug: "saju-grade", paid_at: at(14), amount: 29800, addon: true, context: { ...prod, session: "A" } },
    { order_id: "o2", product_slug: "saju-grade", paid_at: at(40), amount: 19900, family: true, context: { ...prod, session: "A", xsell: "family", xsellAt: "grade-result-more" } },
    { order_id: "o3", product_slug: "guisin-saju", paid_at: at(32), amount: 24900, context: { ...prod, session: "A", xsell: "guisin", xsellAt: "grade-result-end" } },
    { order_id: "o4", product_slug: "saju-grade", paid_at: at(55), amount: 29900, family: true, addon: true, context: { ...prod, session: "F", xsell: "family" } },
  ];
  const r = buildFunnelReport({ product: "saju-grade", periodKey: "today", events: events as never, purchases: purchases as never, startedAt: at(0), fbStartedAt: at(0), now: NOW2, who: "all" });
  const row = (key: string) => r.xsell.rows.find((x) => `${x.at}|${x.card}` === key);
  ok(r.total === 2 && r.xsell.famVisits === 1, "가족 방문으로 시작한 세션은 새 손님(도착)에서 빠지고 따로 센다", { total: r.total, fam: r.xsell.famVisits });
  const old = r.ways.find((w) => w.key === "old");
  ok(old?.purchase === 1 && old?.revenue === 29800 && old?.addon === 1, "두 길 비교: 가족 풀이·귀신 매출이 안 섞임(29,800 한 건만)", old);
  ok(row("pay|wealth-cp")?.view === 1 && row("pay|wealth-cp")?.click === 1 && row("pay|wealth-cp")?.buy === 1 && row("pay|wealth-cp")?.revenue === 9900, "살 때(할인 손님 재물운): 봄 1 · 같이 1 · 삼 1 · 더 받은 돈 9,900", row("pay|wealth-cp"));
  ok(row("grade-result-end|guisin")?.view === 1 && row("grade-result-end|guisin")?.click === 1 && row("grade-result-end|guisin")?.buy === 1 && row("grade-result-end|guisin")?.revenue === 24900, "등급 결과지 끝 귀신 큰 카드: 봄·누름·삼 1 · 24,900", row("grade-result-end|guisin"));
  const more = row("grade-result-more|family");
  ok(more?.view === 1 && more?.open === 1 && more?.click === 1 && more?.buy === 1 && more?.revenue === 19900, "자식 한 줄: 봄(줄) 1 · 펼침 1 · 누름 1 · 삼 1 · 19,900", more);
  ok(row("(자리 모름)|family")?.buy === 1 && row("(자리 모름)|family")?.revenue === 19900 && row("pay|own")?.buy === 1 && row("pay|own")?.revenue === 10000, "자리 모르는 가족 세트 29,900 = 가족 19,900 + 내 재물운 10,000으로 나눠 셈");
  const g = buildFunnelReport({ product: "guisin-saju", periodKey: "today", events: events as never, purchases: purchases as never, startedAt: at(0), fbStartedAt: at(0), now: NOW2, who: "all" });
  ok(g.xsell.out.orders === 1 && g.xsell.out.revenue === 24900 && g.steps.every((s) => s.people === 0), "귀신 화면: 등급 결과지에서 판 24,900은 따로 한 줄 · 귀신 광고 계단·매출에 안 들어감", g.xsell.out);

  console.log(process.exitCode ? "__XSELL_FAIL__" : `__XSELL_OK__ ${passed}`);
}

main().catch((e) => { console.error("__XSELL_FAIL__ 예외", e); process.exitCode = 1; });
