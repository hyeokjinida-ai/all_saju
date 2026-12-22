// 재물운 업셀 미리보기 한 줄(W29) — 서버에서만. 사주 등급 결과지에 저장된 만세력 응답(raw_analysis)·원국으로
// 재물운 결과지 1부 한 줄 결론을 미리 만든다. 결제하면 같은 함수(wealthOneLiners)가 같은 글을 결과지에 얼려 둔다.
// AI 호출 0회 · 저장 0회. 값이 모자라거나 계산이 깨지면 null(카드는 1부도 잠근 채 그린다).
import type { Myeongsik } from "./manseryeok";
import type { SajuAnalysisResponse } from "./saju-api";
import { computeWealthResultFacts, wealthOneLiners, wealthViewFor } from "./wealth-result";
import type { WealthUpsellTeaser } from "./wealth-upsell-copy";

type InputRow = {
  birth_date?: string | null;
  birth_time?: string | null;
  time_unknown?: boolean | null;
  gender?: string | null;
  calendar?: string | null;
};

export function wealthTeaserFor(row: InputRow | null | undefined, analysis: unknown, myeongsik: unknown): WealthUpsellTeaser | null {
  if (!row?.birth_date || !analysis || !myeongsik) return null;
  const gender: "male" | "female" | null = row.gender === "male" ? "male" : row.gender === "female" ? "female" : null;
  if (!gender) return null;
  try {
    const time = !row.time_unknown && row.birth_time ? row.birth_time.slice(0, 5) : null;
    const input = { birthDate: row.birth_date, birthTime: time, timeUnknown: !time, gender, calendar: row.calendar === "lunar" ? "lunar" as const : "solar" as const };
    const a = analysis as SajuAnalysisResponse;
    const facts = computeWealthResultFacts(input, a, wealthViewFor(input, a, myeongsik as Myeongsik));
    const first = wealthOneLiners(facts)[0]?.trim();
    return first ? { first } : null;
  } catch {
    return null;
  }
}
