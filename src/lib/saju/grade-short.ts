// 사주 등급 짧은 길(12/29 형님 「이걸로 등급사주 팔 수 있게」) 무료 화면 값 — 서버에서만. 만세력 응답으로만 세고 AI 호출은 없다.
// 앞날(지금 다음 십 년)은 값을 아예 보내지 않는다. 화면의 흐린 선은 누구에게나 같은 그림이다.
import { mgPastTeaserFor, type MgPastTeaser } from "./mg-past-teaser";
import { gradeMoneyAhead } from "./grade-money-ahead";
import { computeDaeunTimeline, type SajuAnalysisResponse } from "./saju-api";

export type GradeShort = {
  /** 지나온 해 둘. 못 고르면 null → 그 칸을 뺀다 */
  past: MgPastTeaser | null;
  /** 지금까지의 십 년 운. lv 0~1(높을수록 좋음). 마지막 칸이 지금 */
  curve: { age: number; lv: number }[];
  /** 지나온 십 년 중 제일 눌린 때. 눌린 때가 없으면 제일 잘 풀린 때 */
  era: { range: string; good: boolean } | null;
  now: string;
  /** 지금 나이(대운과 같은 세는나이) */
  age: number | null;
  /** 「돈이 크게 붙는 해」가 유료 4장에 실제로 서는 손님만 true */
  moneyAhead: boolean;
};

const EL: Record<string, string> = {
  갑: "목", 을: "목", 병: "화", 정: "화", 무: "토", 기: "토", 경: "금", 신: "금", 임: "수", 계: "수",
};
const JI: Record<string, string> = {
  자: "수", 축: "토", 인: "목", 묘: "목", 진: "토", 사: "화", 오: "화", 미: "토", 신: "금", 유: "금", 술: "토", 해: "수",
};
// 지금 말은 유료 대운 풀이와 같은 잣대(천간 = DaeunRow.favor)로만 정한다
const NOW: Record<string, string> = { 유리: "지금은 오르막이야", 보통: "지금은 평지야", 조심: "지금은 고비야", 무거움: "지금은 고비야" };

export function buildGradeShort(analysis: SajuAnalysisResponse, gender: "male" | "female"): GradeShort {
  const gg = (analysis.gyeokguk ?? {}) as Record<string, unknown>;
  const point: Record<string, number> = {};
  // 뒤에 쓴 값이 이긴다 — 용신이 제일 세다
  for (const [el, n] of [[gg["구신오행"], -1], [gg["기신오행"], -2], [gg["희신오행"], 1], [(gg.yongsin as Record<string, unknown> | undefined)?.["오행"], 2]] as const) if (el) point[String(el)] = n;
  const rows = computeDaeunTimeline(analysis).filter((r) => r.when !== "future").map((r) => ({
    ...r, age: parseInt(r.range, 10),
    // 천간을 두 배로 — 곡선의 높낮이가 유료 풀이의 좋다·눌린다와 뒤집히지 않는다
    lv: (2 * (point[EL[r.ganji.charAt(0)]] ?? 0) + (point[JI[r.ganji.charAt(1)]] ?? 0) + 6) / 12,
  }));
  const grown = rows.filter((r) => r.when === "past" && r.age >= 14);
  const heavy = grown.filter((r) => r.favor === "무거움" || r.favor === "조심").sort((x, y) => x.lv - y.lv || y.age - x.age)[0];
  const best = grown.filter((r) => r.favor === "유리").sort((x, y) => y.lv - x.lv || y.age - x.age)[0];
  const era = heavy ?? best;
  return {
    past: mgPastTeaserFor(gender, analysis),
    curve: rows.map(({ age, lv }) => ({ age, lv: Math.round(lv * 100) / 100 })),
    era: era ? { range: era.range.replace("~", "살부터 ").replace("세", "살"), good: era !== heavy } : null,
    now: NOW[rows.at(-1)?.favor ?? "보통"] ?? NOW["보통"],
    age: Number((analysis.daeun as Record<string, unknown> | undefined)?.current_age) || null,
    moneyAhead: gradeMoneyAhead(analysis),
  };
}
