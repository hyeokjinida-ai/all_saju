// =====================================================
// 재물운 사주(saju-grade-wealth) — 운영 결과지 조립·저장·해석
// =====================================================
// 공용 주문 흐름(/api/orders/create → 토스 → /api/orders/confirm → generateResultForOrder)이
// 이 상품을 만나면 여기로 온다. 답·달·해는 명식 값으로 정하고 글은 써 둔 것을 골라 붙인다(wealth-story.ts · wealth-lines.ts). AI를 부르지 않는다.
//
// 저장 형식(saju_results.interpretation_md): 8부 머리(###) · 한 줄 답(>) · 말풍선(💬) · 문단 · 달력 줄(📅) · 할 일(✔)
// 글은 **결제 시점의 글로 얼려 둔다**. 숫자 카드는 저장된 raw_analysis 에서 화면이 다시 계산한다.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Myeongsik } from "./manseryeok";
import { buildResultView, type ResultView } from "./result-view";
import { computeWealthFacts, computeWealthYears, type SajuAnalysisResponse, type WealthMonth } from "./saju-api";
import { buildSajuGrade } from "./grade";
import { splitChapters } from "./chapters";
import { GRADE_WEALTH_SKU } from "./grade-upsell";
import {
  WEALTH_ANCHOR_YEAR,
  wealthFocusMonth,
  wealthRelationCounts,
  type WealthInput,
} from "./wealth-reading";
import { buildWealthStory, buildWealthStoryMarkdown, wealthAnswers, type WealthStoryChapter, type WealthTone } from "./wealth-story";
import type { GenerateReason } from "./generate-result";

export const WEALTH_RESULT_SLUG = GRADE_WEALTH_SKU;
export const WEALTH_RESULT_TITLE = "재물운 사주";
/** saju_results.llm_provider / llm_model — 손익표가 「AI 원가 0원」으로 읽는 표시. */
export const WEALTH_RULES_PROVIDER = "rules";
export const WEALTH_RULES_MODEL = "wealth-story-v2";

export type WealthInputRow = {
  name: string | null;
  birth_date: string;
  birth_time: string | null;
  time_unknown: boolean;
  gender: "male" | "female";
  calendar: "solar" | "lunar";
};

export function wealthInputFromRow(row: WealthInputRow): WealthInput {
  const time = !row.time_unknown && row.birth_time ? row.birth_time.slice(0, 5) : null;
  return { birthDate: row.birth_date, birthTime: time, timeUnknown: !time, gender: row.gender, calendar: row.calendar };
}

/** 무료 사주 등급 화면(/api/saju/chart)과 같은 옵션으로 만든 뷰 — 본문 숫자가 무료 화면과 어긋나지 않게. */
export function wealthViewFor(input: WealthInput, analysis: SajuAnalysisResponse, myeongsik: Myeongsik): ResultView {
  return buildResultView({
    myeongsik, rawAnalysis: analysis, name: null, birthDate: input.birthDate,
    birthTime: input.timeUnknown ? null : input.birthTime ?? null, timeUnknown: !!input.timeUnknown,
    gender: input.gender, calendar: input.calendar, concerns: [], showScores: true, showDaeun: false,
  });
}

// ── 계산값 ───────────────────────────────────────────────
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
const shortMonth = (label: string) => {
  const m = label.match(/(\d{1,2})월/);
  return m ? `${Number(m[1])}월` : label;
};

export type WealthCalendarMonth = { label: string; short: string; tone: "in" | "out" | "plain" };
export type WealthFacts = {
  score: number;
  top: WealthMonth[];
  bad: WealthMonth[];
  years: WealthMonth[];
  /** 제일 크게 벌리는 해 하나 — 사주 등급 결과지 「가장 큰돈이 들어오는 해」와 같은 기준 */
  best: number | null;
  /** 기준 해 다음부터 다섯 해. 새는 해도 등급과 같은 기준(점수 마이너스 중 가장 낮은 둘) */
  fiveYears: { year: number; tone: WealthTone; rel: string; rel2: string }[];
  months: WealthCalendarMonth[];
  sip: { bigyeop: number; siksang: number; jaeseong: number; gwanseong: number; inseong: number };
  hap: number;
  chung: number;
  ilgan: { hanja: string; ko: string; strength: string };
  ohaeng: { ko: string; hanja: string; count: number }[];
  lack: { ko: string; hanja: string; count: number }[];
  daeunYears: number[];
  focusMonth: number;
};

/** 결과 화면·한 줄 결론이 함께 쓰는 계산값. 전부 만세력 응답에서 결정적으로 나온다(시계·이름·LLM 없음). */
/**
 * 「크게 벌리는 해」 두 개 — 6부 본문과 같은 창(기준 연도 다음 해부터 다섯 해, 2027~2031)에서 고른다.
 * 분석 시점의 올해(12월에 사면 남은 날이 며칠뿐)가 뽑혀 본문 기간과 어긋나지 않게 한다.
 * 창 안의 세운이 두 해가 안 되면 원래 고르는 법(computeWealthYears) 그대로.
 */
function seunRows(analysis: SajuAnalysisResponse) {
  const se = rec(analysis.seun);
  const from = WEALTH_ANCHOR_YEAR + 1;
  const seen = new Set<number>();
  return [se.currentSeun, se.nextSeun, ...(Array.isArray(se.recentSeuns) ? se.recentSeuns : []), ...(Array.isArray(se.upcomingSeuns) ? se.upcomingSeuns : [])]
    .map(rec)
    .filter((y) => {
      const year = Number(y.year);
      if (!Number.isFinite(year) || year < from || year >= from + 5 || seen.has(year)) return false;
      seen.add(year);
      return true;
    })
    .sort((a, b) => Number(a.year) - Number(b.year));
}
function wealthYears(analysis: SajuAnalysisResponse): WealthMonth[] {
  const rows = seunRows(analysis);
  const picked = rows.length < 2 || Number(rows[0].year) !== WEALTH_ANCHOR_YEAR + 1
    ? computeWealthYears(analysis)
    : computeWealthYears({ ...analysis, seun: { ...rec(analysis.seun), currentSeun: rows[0], upcomingSeuns: rows.slice(1) } } as SajuAnalysisResponse);
  return picked.sort((a, b) => (parseInt(a.label, 10) || 0) - (parseInt(b.label, 10) || 0)); // 읽기 좋게 해 순서로
}
/** 큰 해 하나와 다섯 해의 결. 사주 등급 결과지(paid/facts.ts)와 같은 후보·같은 점수로 골라 두 결과지가 서로 다른 해를 말하지 않게 한다. */
function wealthFiveYears(analysis: SajuAnalysisResponse, years: WealthMonth[]): Pick<WealthFacts, "best" | "fiveYears"> {
  const rows = seunRows(analysis).map((y) => ({ year: Number(y.year), score: Number(rec(y.yongsinJudgment).종합점수) || 0, rel: String(rec(y.sipseongRelation).gan ?? ""), rel2: String(rec(y.sipseongRelation).ji ?? "") }));
  const scoreOf = (y: number) => rows.find((r) => r.year === y)?.score ?? -999;
  const yearsOf = (list: WealthMonth[]) => list.map((y) => parseInt(y.label, 10)).filter((y) => rows.some((r) => r.year === y));
  const gradeTop = yearsOf(computeWealthYears(analysis));
  const top = gradeTop.length ? gradeTop : yearsOf(years);
  const best = [...top].sort((a, b) => scoreOf(b) - scoreOf(a) || a - b)[0] ?? null;
  const leak = new Set(rows.filter((r) => r.score < 0 && !top.includes(r.year)).sort((a, b) => a.score - b.score).slice(0, 2).map((r) => r.year));
  const good = new Set([...top, ...yearsOf(years).filter((y) => scoreOf(y) >= 0)]);
  return { best, fiveYears: rows.map(({ year, rel, rel2 }) => ({ year, rel, rel2, tone: leak.has(year) ? "out" : good.has(year) ? "in" : "plain" })) };
}

export function computeWealthResultFacts(input: WealthInput, analysis: SajuAnalysisResponse, view: ResultView): WealthFacts {
  const grade = buildSajuGrade({ analysis, view, birthDate: input.birthDate,
    birthTime: input.timeUnknown ? null : input.birthTime, gender: input.gender, calendar: input.calendar });
  const money = computeWealthFacts(analysis);
  const w = rec(analysis.weolun);
  const rows = [w.currentWeolun, w.nextWeolun, ...(Array.isArray(w.upcomingWeoluns) ? w.upcomingWeoluns : [])]
    .map(rec).filter((m) => m.monthLabel).map((m) => String(m.monthLabel));
  const topSet = new Set(money.top.map((m) => m.label));
  const badSet = new Set(money.bad.map((m) => m.label));
  const months = [...new Set(rows)].slice(0, 12).map((label) => ({
    label, short: shortMonth(label), tone: topSet.has(label) ? "in" as const : badSet.has(label) ? "out" as const : "plain" as const,
  }));
  const sum = rec(rec(analysis.sipseong).summary);
  const known = grade.ohaeng.filter((o) => view.ohaeng.some((v) => v.key === o.key));
  const min = known.length ? Math.min(...known.map((o) => o.count)) : null;
  const years = wealthYears(analysis);
  return {
    score: money.score, top: money.top, bad: money.bad, years, ...wealthFiveYears(analysis, years), months,
    sip: { bigyeop: count(sum.bigyeop), siksang: count(sum.siksang), jaeseong: count(sum.jaeseong), gwanseong: count(sum.gwanseong), inseong: count(sum.inseong) },
    ...wealthRelationCounts(analysis),
    ilgan: { hanja: grade.ilgan.hanja, ko: grade.ilgan.ko, strength: grade.ilgan.strength },
    ohaeng: known.map((o) => ({ ko: o.ko, hanja: o.hanja, count: o.count })),
    lack: min === null ? [] : known.filter((o) => o.count === min).map((o) => ({ ko: o.ko, hanja: o.hanja, count: o.count })),
    daeunYears: grade.daeunYears ?? [],
    focusMonth: wealthFocusMonth(input),
  };
}

/** 달 목록을 열두 달 창의 순서(이번 달 → 열한 달 뒤)로 — 한 줄 결론과 「바쁘면 여기만」이 같은 순서로 읽히게. */
export const chrono = (facts: WealthFacts, list: WealthMonth[]) => {
  const order = new Map(facts.months.map((m, i) => [m.label, i]));
  return [...list].sort((a, b) => (order.get(a.label) ?? 99) - (order.get(b.label) ?? 99));
};
/** 장마다 한 줄 답 — 계산값만 쓴다. 1부 줄은 업셀 미리보기(wealth-teaser)도 같이 쓴다. */
export const wealthOneLiners = (f: WealthFacts): string[] => wealthAnswers(f);

// ── 저장 형식 ─────────────────────────────────────────────
export type ParsedWealthLine = { label: string; short: string; tone: WealthTone; what: string; todo: string };
export type ParsedWealthChapter = {
  no: number; title: string; oneLine: string; paragraphs: string[];
  /** 12/26 웹툰판부터 — 옛 결과지엔 없다 */
  bubble?: string; todo?: string; lines?: ParsedWealthLine[];
};
export function parseWealthMarkdown(md: string): ParsedWealthChapter[] {
  return splitChapters(md).chapters.map((ch, i) => {
    const head = ch.title.match(/^(\d+)\.\s*(.*)$/);
    const parts = ch.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    const quote = parts.find((p) => p.startsWith(">"));
    const bubble = parts.find((p) => p.startsWith("💬 "));
    const todo = parts.find((p) => p.startsWith("✔ "));
    const lines = parts.filter((p) => p.startsWith("📅 ")).map((p) => {
      const [label = "", tone = "plain", what = "", act = ""] = p.slice(2).trim().split("|");
      return { label, short: shortMonth(label), tone: (tone === "in" || tone === "out" ? tone : "plain") as WealthTone, what, todo: act };
    });
    return {
      no: head ? Number(head[1]) : i + 1,
      title: head ? head[2] : ch.title,
      oneLine: quote ? quote.replace(/^>\s?/gm, "").trim() : "",
      paragraphs: parts.filter((p) => p !== quote && p !== bubble && p !== todo && !p.startsWith("📅 ")),
      ...(bubble ? { bubble: bubble.slice(2).trim() } : {}), ...(todo ? { todo: todo.slice(1).trim() } : {}), ...(lines.length ? { lines } : {}),
    };
  });
}

/** 결제 시점 한 번 — 계산값과 고른 글로 8부를 짓는다. 같은 명식이면 늘 같은 글이다. */
export function composeWealthResult(input: WealthInput, analysis: SajuAnalysisResponse, view: ResultView): { facts: WealthFacts; chapters: WealthStoryChapter[]; markdown: string } {
  const facts = computeWealthResultFacts(input, analysis, view);
  const chapters = buildWealthStory(facts, analysis);
  return { facts, chapters, markdown: buildWealthStoryMarkdown(WEALTH_RESULT_TITLE, chapters) };
}

/**
 * paid 주문 1건의 재물운 결과지를 저장한다(멱등 upsert). generateResultForOrder 의 구성품 루프가 부른다 —
 * 단품이든 나중에 묶음(bundle_slugs)에 들어가든 같은 길로 온다.
 */
export async function saveWealthResult(args: {
  service: SupabaseClient;
  orderUuid: string;
  input: WealthInputRow;
  chart: { myeongsik: Myeongsik; rawAnalysis: unknown };
}): Promise<{ ok: true; resultId: string; pending?: number } | { ok: false; reason: GenerateReason; detail?: string }> {
  const analysis = args.chart.rawAnalysis as SajuAnalysisResponse | null;
  if (!analysis || typeof analysis !== "object") return { ok: false, reason: "manseryeok", detail: "analysis missing" };
  let markdown: string;
  try {
    const input = wealthInputFromRow(args.input);
    markdown = composeWealthResult(input, analysis, wealthViewFor(input, analysis, args.chart.myeongsik)).markdown;
  } catch (e) {
    return { ok: false, reason: "llm", detail: `wealth compose: ${e instanceof Error ? e.message : String(e)}` };
  }
  const { data, error } = await args.service
    .from("saju_results")
    .upsert(
      {
        order_id: args.orderUuid,
        product_slug: WEALTH_RESULT_SLUG,
        myeongsik: args.chart.myeongsik as never,
        interpretation_md: markdown,
        llm_provider: WEALTH_RULES_PROVIDER,
        llm_model: WEALTH_RULES_MODEL,
        raw_analysis: analysis as never,
      },
      { onConflict: "order_id,product_slug" },
    )
    .select("id")
    .single();
  if (error || !data) return { ok: false, reason: "save", detail: error?.message };
  return { ok: true, resultId: data.id as string, pending: 0 };
}
