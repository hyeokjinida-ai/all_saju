// =====================================================
// 재물운 사주(saju-grade-wealth) — 운영 결과지 조립·저장·해석
// =====================================================
// 공용 주문 흐름(/api/orders/create → 토스 → /api/orders/confirm → generateResultForOrder)이
// 이 상품을 만나면 LLM 대신 여기로 온다. 본문은 규칙 기반 8부(buildWealthReading)라
// AI 호출이 0회이고, 같은 명식이면 언제 만들어도 같은 글이 나온다.
//
// 저장 형식(saju_results.interpretation_md):
//   ## 재물운 사주
//   ### 1. 돈을 모으는 나의 기질
//   > 한 줄 결론(형광펜)
//   문단…(빈 줄로 구분)
// 본문과 한 줄 결론은 **결제 시점의 글로 얼려 둔다**(나중에 문구를 고쳐도 산 글이 안 바뀐다).
// 숫자 카드는 저장된 raw_analysis 에서 화면이 다시 계산한다(다른 결과지의 달력 표와 같은 방식).

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Myeongsik } from "./manseryeok";
import { buildResultView, type ResultView } from "./result-view";
import { computeWealthFacts, computeWealthYears, type SajuAnalysisResponse, type WealthMonth } from "./saju-api";
import { buildSajuGrade } from "./grade";
import { splitChapters } from "./chapters";
import { GRADE_WEALTH_SKU } from "./grade-upsell";
import {
  buildWealthReading,
  WEALTH_ANCHOR_YEAR,
  wealthFocusMonth,
  wealthRelationCounts,
  type WealthChapter,
  type WealthInput,
} from "./wealth-reading";
import type { GenerateReason } from "./generate-result";

export const WEALTH_RESULT_SLUG = GRADE_WEALTH_SKU;
export const WEALTH_RESULT_TITLE = "재물운 사주";
/** saju_results.llm_provider / llm_model — 손익표가 「AI 원가 0원」으로 읽는 표시. */
export const WEALTH_RULES_PROVIDER = "rules";
export const WEALTH_RULES_MODEL = "wealth-reading-v1";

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
const shortYear = (label: string) => label.match(/(\d{4})년/)?.[0] ?? label;
/** 「~이에요/~예요」 — 마지막 한글 음절의 받침으로 고른다(수(水)예요 · 목(木)이에요 · 7월이에요). */
function copula(word: string) {
  const last = [...word].reverse().find((c) => c >= "가" && c <= "힣");
  return last && (last.charCodeAt(0) - 0xac00) % 28 === 0 ? `${word}예요` : `${word}이에요`;
}

export type WealthCalendarMonth = { label: string; short: string; tone: "in" | "out" | "plain" };
export type WealthFacts = {
  score: number;
  top: WealthMonth[];
  bad: WealthMonth[];
  years: WealthMonth[];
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
function wealthYears(analysis: SajuAnalysisResponse): WealthMonth[] {
  const se = rec(analysis.seun);
  const from = WEALTH_ANCHOR_YEAR + 1;
  const seen = new Set<number>();
  const rows = [se.currentSeun, se.nextSeun, ...(Array.isArray(se.recentSeuns) ? se.recentSeuns : []), ...(Array.isArray(se.upcomingSeuns) ? se.upcomingSeuns : [])]
    .map(rec)
    .filter((y) => {
      const year = Number(y.year);
      if (!Number.isFinite(year) || year < from || year >= from + 5 || seen.has(year)) return false;
      seen.add(year);
      return true;
    })
    .sort((a, b) => Number(a.year) - Number(b.year));
  const picked = rows.length < 2 || Number(rows[0].year) !== from
    ? computeWealthYears(analysis)
    : computeWealthYears({ ...analysis, seun: { ...se, currentSeun: rows[0], upcomingSeuns: rows.slice(1) } } as SajuAnalysisResponse);
  return picked.sort((a, b) => (parseInt(a.label, 10) || 0) - (parseInt(b.label, 10) || 0)); // 읽기 좋게 해 순서로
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
  return {
    score: money.score, top: money.top, bad: money.bad, years: wealthYears(analysis), months,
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
const joinMonths = (list: WealthMonth[]) => list.map((m) => shortMonth(m.label)).join("·");

/** 장마다 한 줄 결론(형광펜). 숫자·달·해는 전부 computeWealthResultFacts 값만 쓴다.
 *  W33(12/22 「사람 결」) — 「~보다 ~가 먼저」 뒤집기를 빼고 숫자 다음에 바로 할 일을 말한다. 1부 줄은 업셀 미리보기(wealth-teaser)도 같이 쓴다. */
export function wealthOneLiners(f: WealthFacts): string[] {
  const top = chrono(f, f.top);
  const bad = chrono(f, f.bad);
  const lack = f.lack.map((o) => `${o.ko}(${o.hanja})`).join("·");
  const { gwanseong: g, bigyeop: b, siksang: s, jaeseong: j } = f.sip;
  return [
    f.score >= 70
      ? `재물그릇 ${f.score}점. 담을 자리는 넉넉해요. 새는 구멍만 막으면 돼요.`
      : f.score >= 55
        ? `재물그릇 ${f.score}점. 버는 건 돼요. 근데 새요. 지난달 카드 내역부터 열어 봐요.`
        : `재물그릇 ${f.score}점. 월급날 먼저 떼어 두는 돈이 이 그릇을 키워요.`,
    top.length
      ? `돈이 들어오는 달은 ${copula(joinMonths(top))}. 이 달에 일을 벌이고 값을 올려 부르세요.`
      : `식상 ${s}개, 재성 ${j}개예요. 만든 것에 값표부터 붙이세요.`,
    lack
      ? `가장 부족한 기운은 ${copula(lack)}. 이 기운을 채우는 생활 습관 하나가 새는 돈부터 막아요.`
      : "지출은 금액과 날짜를 같이 적어야 새는 자리가 보여요.",
    b > g
      ? `비겁 ${b}개, 관성 ${g}개. 내 판단으로 움직일 때 돈이 붙어요. 독립은 주말에 작게 시험부터 하세요.`
      : g > b
        ? `관성 ${g}개, 비겁 ${b}개. 자리에서 인정받을 때 돈이 쌓여요. 옮기기 전에 지금 자리 값부터 올리세요.`
        : `관성과 비겁이 ${g}개로 같아요. 고르기 전에 쉬는 달 생활비부터 정해 두세요.`,
    f.chung > f.hap
      ? `충 ${f.chung}곳, 합 ${f.hap}곳. 돈 얘기에서 부딪히기 쉬워요. 정산 날짜부터 정하세요.`
      : `합 ${f.hap}곳, 충 ${f.chung}곳. "같이 하자"는 말이 잘 붙어요. 손잡기 전에 나눌 몫을 글로 남기세요.`,
    f.years.length
      ? `크게 벌리는 해는 ${copula(f.years.map((y) => shortYear(y.label)).join("·"))}. 그 전 해부터 수입원을 하나 더 만들어 두세요.`
      : f.daeunYears.length
        ? `대운이 바뀌는 해는 ${copula(f.daeunYears.slice(0, 3).map((y) => `${y}년`).join("·"))}. 그 앞뒤로 고정비 목록을 다시 적으세요.`
        : "다섯 해 노트 첫 장엔 올해 할 일 하나만 적어요.",
    bad.length
      ? `돈이 새는 달은 ${copula(joinMonths(bad))}. 이 달엔 큰 계약과 투자를 한 박자 늦추세요.`
      : "크게 새는 달은 없어요. 대신 「오늘 안에 답해 달라」는 말이 들리면 멈추세요.",
    top.length
      ? `${shortMonth(top[0].label)}에 들어온 돈은 바로 따로 떼어 두고, ${f.focusMonth}월엔 장부를 펼쳐 점검하세요.`
      : `${f.focusMonth}월엔 장부를 펼쳐 한 해 돈의 흐름을 점검하세요.`,
  ];
}

// ── 장마다 숫자 카드 1개 ──────────────────────────────────
export type WealthCardChip = { text: string; tone?: "in" | "out" };
export type WealthCard = {
  kicker: string;
  value: string;
  unit?: string;
  note: string;
  chips?: WealthCardChip[];
  months?: WealthCalendarMonth[];
};

/** 8부 각 장의 숫자 카드. 값은 전부 계산값이다(AI·임의 숫자 없음). */
export function wealthCards(f: WealthFacts): WealthCard[] {
  const span = f.months.length ? `앞으로 ${f.months.length}개월` : "앞으로 열두 달";
  const { gwanseong: g, bigyeop: b, siksang: s, jaeseong: j } = f.sip;
  return [
    { kicker: "재물그릇 점수", value: String(f.score), unit: "점", note: "100점 만점 · 십성 분포와 용신으로 계산",
      chips: [f.ilgan.hanja ? { text: `${f.ilgan.hanja}(${f.ilgan.ko}) 일간` } : null, f.ilgan.strength ? { text: f.ilgan.strength } : null]
        .filter((c): c is WealthCardChip => !!c) },
    f.top.length
      ? { kicker: "돈이 들어오는 달 TOP3", value: shortMonth(f.top[0].label), unit: "1위", note: `${span} 판정에서 점수가 높은 달`,
          chips: f.top.map((m, i) => ({ text: `${i + 1}위 · ${m.label}`, tone: "in" as const })) }
      : { kicker: "식상 · 재성", value: `${s} · ${j}`, unit: "개", note: "만드는 힘(식상)과 값 받는 힘(재성)의 글자 수" },
    f.lack.length
      ? { kicker: "가장 부족한 기운", value: f.lack.map((o) => `${o.ko}(${o.hanja})`).join("·"), unit: `${f.lack[0].count}자`,
          note: "원국 글자 중 가장 적은 오행", chips: f.ohaeng.map((o) => ({ text: `${o.ko} ${o.count}` })) }
      : { kicker: "오행 분포", value: "확인 중", note: "오행 글자 수 자료가 없어요" },
    { kicker: "관성 · 비겁", value: `${g} · ${b}`, unit: "개", note: "조직의 틀(관성)과 내 판단(비겁)의 글자 수" },
    { kicker: "합 · 충", value: `${f.hap} · ${f.chung}`, unit: "곳", note: "원국에서 손잡는 자리(합)와 부딪히는 자리(충)" },
    f.years.length
      ? { kicker: "크게 벌리는 해", value: shortYear(f.years[0].label), note: "해마다의 용신 판정에 재성·식상을 더해 계산",
          chips: f.years.map((y) => ({ text: y.label, tone: "in" as const })) }
      : { kicker: "대운이 바뀌는 해", value: f.daeunYears[0] ? `${f.daeunYears[0]}년` : "자료 없음", note: "대운 시작 연도",
          chips: f.daeunYears.slice(1, 4).map((y) => ({ text: `${y}년` })) },
    f.bad.length
      ? { kicker: "돈이 새는 달", value: shortMonth(f.bad[0].label), note: `${span} 판정에서 점수가 가장 낮은 달`,
          chips: f.bad.map((m) => ({ text: m.label, tone: "out" as const })) }
      : { kicker: "돈이 새는 달", value: "없음", note: `${span} 중 크게 낮은 달이 없어요` },
    { kicker: "열두 달 달력", value: `${f.focusMonth}월`, unit: "점검", note: "금색 칸 = 들어오는 달 · 붉은 칸 = 새는 달 · 테두리 = 점검 달", months: f.months },
  ];
}

// ── 저장 형식 ─────────────────────────────────────────────
export function buildWealthMarkdown(chapters: WealthChapter[], oneLiners: string[]): string {
  const blocks = chapters.map((ch, i) => [
    `### ${ch.no}. ${ch.title}`,
    oneLiners[i] ? `> ${oneLiners[i]}` : "",
    ...ch.paragraphs,
  ].filter(Boolean).join("\n\n"));
  return [`## ${WEALTH_RESULT_TITLE}`, ...blocks].join("\n\n");
}

export type ParsedWealthChapter = { no: number; title: string; oneLine: string; paragraphs: string[] };
export function parseWealthMarkdown(md: string): ParsedWealthChapter[] {
  return splitChapters(md).chapters.map((ch, i) => {
    const head = ch.title.match(/^(\d+)\.\s*(.*)$/);
    const parts = ch.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    const quote = parts.find((p) => p.startsWith(">"));
    return {
      no: head ? Number(head[1]) : i + 1,
      title: head ? head[2] : ch.title,
      oneLine: quote ? quote.replace(/^>\s?/gm, "").trim() : "",
      paragraphs: parts.filter((p) => p !== quote),
    };
  });
}

/** 결제 시점 한 번 — 8부 본문 + 한 줄 결론을 조립한다(순수 함수, AI 0회). */
export function composeWealthResult(input: WealthInput, analysis: SajuAnalysisResponse, view: ResultView) {
  const chapters = buildWealthReading(input, analysis, view);
  const facts = computeWealthResultFacts(input, analysis, view);
  return { chapters, facts, markdown: buildWealthMarkdown(chapters, wealthOneLiners(facts)) };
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
