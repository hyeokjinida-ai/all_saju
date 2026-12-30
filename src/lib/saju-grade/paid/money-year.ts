// 사주 등급 4장 「돈이 크게 붙는 해」(W29 재물운 카드 첫 줄) — 저장된 결과 JSON 에서 꺼내기만 한다(계산·AI 없음).
// W59 — 새 결과는 코드가 고른 「가장 큰돈이 들어오는 해」(result.money) 하나를 먼저 쓴다. 옛 저장본은 아래 순서대로.
// 찾는 순서: 4장 덧칸(앞으로 5년 · 「돈이 크게 붙는 해」 표시) → 4장 카드 tip(「재물이 크게 오르는 해 · ○년」) → 바쁘면 여기만 4장 줄.
// 이미 지나간 해(기준 해 2026 이하·지난해 이하)는 건너뛴다 — 12월에 「2026년에 붙는다 했지」가 나오지 않게.
import { WEALTH_ANCHOR_YEAR } from "@/lib/saju/wealth-reading";
import type { GradePaidResult } from "./types";

const MONEY_UP_TAG = "돈이 크게 붙는 해";
const yearsIn = (text?: string | null) => [...(text ?? "").matchAll(/(20\d{2})년/g)].map((m) => Number(m[1]));

/** 결과 화면이 「네 큰돈은 ○년」으로 여는 해 — 새 결과는 result.money, 옛 저장본은 4장 한 줄 결론에 적힌 해 가운데 「돈이 크게 붙는 해」, 없으면 그 표시가 붙은 첫 해. */
export function gradeBigYear(result: GradePaidResult): number | null {
  if (result.money?.year) return result.money.year;
  const ch4 = result.parts.flatMap((p) => p.chapters).find((c) => c.no === 4);
  if (!ch4 || ch4.pending) return null;
  const tagged = ch4.extra?.kind === "yearPlan" ? ch4.extra.items.filter((i) => i.tag === MONEY_UP_TAG).map((i) => i.year) : [];
  const said = yearsIn(ch4.one_line);
  return tagged.find((y) => said.includes(y)) ?? tagged[0] ?? null;
}

export function gradeMoneyYear(result: GradePaidResult, now = new Date()): number | null {
  const floor = Math.max(WEALTH_ANCHOR_YEAR, now.getFullYear() - 1);
  const pick = (years: number[]) => years.find((y) => y > floor) ?? null;
  if (result.money && result.money.year > floor) return result.money.year;
  const ch4 = result.parts.flatMap((p) => p.chapters).find((c) => c.no === 4);
  if (ch4 && !ch4.pending) {
    if (ch4.extra?.kind === "yearPlan") {
      const y = pick(ch4.extra.items.filter((i) => i.tag === MONEY_UP_TAG).map((i) => i.year));
      if (y) return y;
    }
    const tip = ch4.card && "tip" in ch4.card ? ch4.card.tip : undefined;
    if (tip && tip.includes("재물이 크게 오르는 해")) {
      const y = pick(yearsIn(tip));
      if (y) return y;
    }
  }
  return pick(yearsIn(result.skim.find((s) => s.no === 4)?.text));
}

/**
 * 사주 등급 5장 「새는 해」(W29 가운데 카드 첫 줄) — 카드 바로 위에 보이는 5장 한 줄 결론에 적힌 해를 그대로 받는다
 * (없으면 바쁘면 여기만 5장 줄). 최대 둘, 해 순서. 해가 없으면 [](5장이 습관으로 쓰인 경우 — 카드는 숫자 없이).
 */
export function gradeLeakYears(result: GradePaidResult): number[] {
  const ch5 = result.parts.flatMap((p) => p.chapters).find((c) => c.no === 5);
  const fromLine = ch5 && !ch5.pending ? yearsIn(ch5.one_line) : [];
  const years = fromLine.length ? fromLine : yearsIn(result.skim.find((s) => s.no === 5)?.text);
  return [...new Set(years)].sort((a, b) => a - b).slice(0, 2);
}

/**
 * W70 2차 — 원국 세운 점수(종합점수)로 고른 「가장 좋은 흐름이 시작되는 해」. 기준 해(11월부터는 다음 해)부터 10년 안에서
 * 점수가 0보다 큰 해가 이어지는 구간마다 점수를 더해, 합이 가장 큰 구간의 첫 해(같으면 이른 구간). 0보다 큰 해가 없으면 null.
 * 계산만 한다(AI 없음). 결과 화면이 원국(raw_analysis)으로 돌린다(free-side.ts).
 */
export function gradeFlowYear(analysis: unknown, now = new Date()): number | null {
  const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  const se = rec(rec(analysis).seun);
  const kst = new Date(now.getTime() + 9 * 3600_000);
  const focus = kst.getUTCMonth() + 1 >= 11 ? kst.getUTCFullYear() + 1 : kst.getUTCFullYear();
  const byYear = new Map<number, number>();
  for (const o of [se.currentSeun, se.nextSeun, ...(Array.isArray(se.upcomingSeuns) ? se.upcomingSeuns : [])].map(rec)) {
    const y = Number(o.year), sc = Number(rec(o.yongsinJudgment)["종합점수"]);
    if (Number.isInteger(y) && y >= focus && y < focus + 10 && Number.isFinite(sc) && !byYear.has(y)) byYear.set(y, sc);
  }
  let best: { start: number; sum: number } | null = null, run: { start: number; sum: number } | null = null;
  for (const y of [...byYear.keys()].sort((a, b) => a - b)) {
    const sc = byYear.get(y)!;
    if (sc > 0) run = run && byYear.get(y - 1)! > 0 ? { start: run.start, sum: run.sum + sc } : { start: y, sum: sc };
    else run = null;
    if (run && (!best || run.sum > best.sum)) best = { ...run };
  }
  return best?.start ?? null;
}

/**
 * W70 2차 — 「언제 트이는지」 한 칸(가족판 맨 앞 · 결과지 끝 자식 카드의 내 값). 계산에 있는 해만 쓰고 지어내지 않는다.
 *  ① 큰돈 오는 해(gradeMoneyYear — 지난 해는 건너뜀) → big: true
 *  ② 없으면 가장 좋은 흐름이 시작되는 해: flowYear(원국 세운 점수, gradeFlowYear) → 4장 「앞으로 5년」 표의 첫 오름 해 → big: false
 * 「큰돈 오는 해」가 빠지던 까닭: W59(12/23) 전 저장본엔 result.money 가 없고, 4장 표에 「돈이 크게 붙는 해」 표시도 없거나 4장이 비어 있으면
 * 해를 못 찾았다(dev 견본 a 가 그 옛 저장본). 새 저장본은 원국에 세운이 있으면 facts.wealth.best 로 money 가 들어간다.
 * 새 저장본(why·money 가 있는 W59 뒤)은 큰돈 해를 result.money 하나로만 본다 — 글에 적힌 해를 「큰돈」으로 끌어오지 않는다.
 * 바로 아래 「조심할 해」(gradeLeakYears)와 같은 해는 쓰지 않는다(옛 저장본 견본 a: 4장 「2026년과 2030년」 · 5장 2030 — 한 화면에서 모순).
 */
export function gradeTurnYear(result: GradePaidResult, flowYear?: number | null, now = new Date()): { year: number; big: boolean } | null {
  const floor = Math.max(WEALTH_ANCHOR_YEAR, now.getFullYear() - 1);
  const leak = new Set(gradeLeakYears(result));
  const ok = (y: number | null | undefined): y is number => !!y && y > floor && !leak.has(y);
  const big = result.why || result.money ? result.money?.year : gradeMoneyYear(result, now);
  if (ok(big)) return { year: big, big: true };
  if (ok(flowYear)) return { year: flowYear, big: false };
  const ch4 = result.parts.flatMap((p) => p.chapters).find((c) => c.no === 4);
  const up = ch4 && !ch4.pending && ch4.extra?.kind === "yearPlan" ? ch4.extra.items.find((i) => i.tone === "up" && ok(i.year)) : undefined;
  return up ? { year: up.year, big: false } : null;
}
