// 사주 등급 4장 「돈이 크게 붙는 해」(W29 재물운 카드 첫 줄) — 저장된 결과 JSON 에서 꺼내기만 한다(계산·AI 없음).
// 찾는 순서: 4장 덧칸(앞으로 5년 · 「돈이 크게 붙는 해」 표시) → 4장 카드 tip(「재물이 크게 오르는 해 · ○년」) → 바쁘면 여기만 4장 줄.
// 이미 지나간 해(기준 해 2026 이하·지난해 이하)는 건너뛴다 — 12월에 「2026년에 붙는다 했지」가 나오지 않게.
import { WEALTH_ANCHOR_YEAR } from "@/lib/saju/wealth-reading";
import type { GradePaidResult } from "./types";

const MONEY_UP_TAG = "돈이 크게 붙는 해";
const yearsIn = (text?: string | null) => [...(text ?? "").matchAll(/(20\d{2})년/g)].map((m) => Number(m[1]));

export function gradeMoneyYear(result: GradePaidResult, now = new Date()): number | null {
  const floor = Math.max(WEALTH_ANCHOR_YEAR, now.getFullYear() - 1);
  const pick = (years: number[]) => years.find((y) => y > floor) ?? null;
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
