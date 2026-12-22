// W41 — 무료 결과 「돈이 크게 붙는 해」 장면을 보여도 되는 손님인지(있다/없다만). 서버에서만 부른다(saju-api 를 쓴다).
// 유료 4장 「앞으로 5년, 해마다 할 일」(paid/generate.ts buildExtra)이 「돈이 크게 붙는 해」 꼬리표를 다는 해가 실제로 있는지를
// 유료와 같은 재료로 센다: 세운 다섯 해 = facts.ts years(기준 해부터) · 큰 해 = facts.ts wealth.topYears(computeWealthYears 중 기준 해 이후).
// 해·나이 숫자는 돌려주지 않는다 — 무료 화면에 진짜 값을 싣지 않으려고(가린 자리는 고정된 가짜 숫자).
import { gradeFocusYear } from "./grade-paywall";
import { computeWealthYears, type SajuAnalysisResponse } from "./saju-api";

const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);

/** 유료 4장 세운 표에 「돈이 크게 붙는 해」가 서는 해 — 시험·비율 재기용. 화면에는 gradeMoneyAhead(있다/없다)만 보낸다. */
export function gradeMoneyUpYears(analysis: SajuAnalysisResponse, now = new Date()): number[] {
  const focusYear = gradeFocusYear(now);
  const se = rec(analysis.seun);
  const seen = new Set<number>();
  for (const o of [se.currentSeun, se.nextSeun, ...arr(se.upcomingSeuns)]) {
    const y = num(rec(o).year);
    if (y != null) seen.add(y);
  }
  const years = [...seen].sort((a, b) => a - b).filter((y) => y >= focusYear).slice(0, 5);
  const allTop = computeWealthYears(analysis).map((w) => Number(w.label.slice(0, 4)));
  const ahead = allTop.filter((y) => y >= focusYear);
  const top = new Set(ahead.length ? ahead : allTop);
  return years.filter((y) => top.has(y));
}

export function gradeMoneyAhead(analysis: SajuAnalysisResponse | null | undefined, now = new Date()): boolean {
  if (!analysis) return false;
  try {
    return gradeMoneyUpYears(analysis, now).length > 0;
  } catch {
    return false;
  }
}
