// W26 — 유료 결과지가 무료 결과(웹툰판)에서 한 약속을 같은 숫자·같은 말로 받기 위한 「무료 쪽 값」.
// 결과 화면이 열릴 때 저장된 원국(raw_analysis·myeongsik)과 입력(saju_inputs)으로 무료와 같은 함수를 다시 돌린다.
//   총 잠재력(grade-potential.ts gradeTotalPotential) · 유형 이름·한 줄 · 잠긴 넷 머리 줄(grade-paywall.ts) · 符 매듭 여섯 줄(grade-knots.ts)
// 무료 /api/saju/chart 와 유료 save.ts 가 같은 입력(birthTime 앞 다섯 자)으로 buildSajuGrade 를 부르므로 같은 결과면 같은 값이 나온다.
import { gradeFlowYear } from "./money-year";
import { buildSajuGrade, gradeTierDrags } from "@/lib/saju/grade";
import { gradeOpenTier } from "@/config/saju-grade-tier";
import { gradeTierReason } from "@/lib/saju-grade/paid/tier-why";
import { buildGradeKnots, chartSipseongCounts, type GradeKnot } from "@/lib/saju/grade-knots";
import { gradeFillTarget, gradeLockedHeads } from "@/lib/saju/grade-paywall";
import type { Myeongsik } from "@/lib/saju/manseryeok";
import { buildResultView, ELEMENT_META } from "@/lib/saju/result-view";
import type { SajuAnalysisResponse } from "@/lib/saju/saju-api";
import { buildChartRows } from "@/lib/saju/teaser";

export type GradeFreeInput = {
  name: string | null;
  birthDate: string;
  birthTime: string | null;
  timeUnknown: boolean;
  gender: "male" | "female";
  calendar: "solar" | "lunar";
};

export type GradeFreeSide = {
  /** 무료 「총 잠재력」 카드의 숫자 */
  totalPotential: number | null;
  /** 산 뒤 첫 화면에 여는 등급(gradeOpenTier) */
  tier: number;
  /** 왜 그 등급인지 한 문장 — 산 뒤 첫 화면(GradeTierOpen) */
  tierWhy: string;
  typeName: string;
  typeLine: string;
  /** 무료 결제 직전 칸 「잠긴 넷」 머리 줄(= /pay 표) */
  heads: [string, string, string, string];
  /** ④ 「○ 기운을 어떻게 채우는지」의 ○ · 없는 오행 */
  fillTarget: string;
  fillMissing: string;
  /** 符 「팔자에 걸린 매듭」 여섯 줄 — 무료는 一~三만 보이고 四~六은 흐렸다 */
  knots: GradeKnot[];
  /** W70 2차 — 가장 좋은 흐름이 시작되는 해(원국 세운 점수 · money-year.ts gradeFlowYear). 가족판 「언제 트이는지」에서 큰돈 해가 없을 때만 쓴다 */
  flowYear?: number | null;
};

export function gradeFreeSide(args: {
  analysis: SajuAnalysisResponse | null | undefined;
  myeongsik: Myeongsik | null | undefined;
  input: GradeFreeInput;
  nowYear?: number;
  /** 점수선을 넓히기 전에 산 풀이 — 그때 본 등급 그대로 */
  oldTier?: boolean;
}): GradeFreeSide | null {
  const { analysis, myeongsik, input } = args;
  if (!analysis || !myeongsik) return null;
  try {
    const birthTime = input.timeUnknown ? null : (input.birthTime ?? "").slice(0, 5) || null;
    const view = buildResultView({
      myeongsik, rawAnalysis: analysis, name: input.name, birthDate: input.birthDate, birthTime,
      timeUnknown: input.timeUnknown, gender: input.gender, calendar: input.calendar, concerns: [],
      showScores: true, showDaeun: false,
    });
    const grade = buildSajuGrade({ analysis, view, name: input.name, gender: input.gender, birthDate: input.birthDate, birthTime, calendar: input.calendar });
    const day = view.pillars.filter((p) => p.gan.char !== "?").find((p) => p.isDay);
    const dayElement = day?.gan?.element;
    const ilganText = `${grade.ilgan?.hanja || day?.gan?.char || ""}${dayElement ? ELEMENT_META[dayElement]?.ko ?? "" : ""}`;
    const fill = gradeFillTarget(grade, dayElement);
    const chartRows = buildChartRows(analysis);
    return {
      totalPotential: grade.totalPotential ?? null,
      tier: args.oldTier ? Math.min(4, grade.tier) : gradeOpenTier(grade.score),
      tierWhy: gradeTierReason(gradeTierDrags({ analysis, view })),
      typeName: grade.typeName,
      typeLine: grade.typeLine,
      heads: gradeLockedHeads(fill.target),
      fillTarget: fill.target,
      fillMissing: fill.missing,
      // W36 — 무료 웹툰과 같은 재료(원국 표 십성 갈래 · 일주 12운성 · 전체 대운)로 같은 여섯 줄을 만든다.
      knots: buildGradeKnots({
        grade, dayElement, ilganText, sipseongCounts: chartSipseongCounts(chartRows),
        dayFortune: chartRows.find((r) => r.ganSip === "나 자신")?.fortune ?? "",
        birthDate: input.birthDate, nowYear: args.nowYear,
      }),
      flowYear: gradeFlowYear(analysis),
    };
  } catch {
    return null; // 화면은 저장된 값(summary·장 대목)만으로도 그린다
  }
}
