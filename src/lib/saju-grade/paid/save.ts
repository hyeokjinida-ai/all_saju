// 사주 등급 유료 결과지 — 공용 주문(orders) 한 건의 결과를 만들어 saju_results 에 저장한다.
// generate-result.ts 의 buildAndSaveOne 이 slug === "saju-grade" 일 때 여기로 넘긴다.
// 명식(chart)은 호출자가 한 번 받아 넘긴다 — 여기서는 만세력·DB 클라이언트를 새로 만들지 않는다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { countPendingChapters } from "@/lib/saju/chapters";
import { buildSajuGrade } from "@/lib/saju/grade";
import type { Myeongsik } from "@/lib/saju/manseryeok";
import { buildResultView } from "@/lib/saju/result-view";
import type { SajuAnalysisResponse } from "@/lib/saju/saju-api";
import { buildGradeFacts } from "./facts";
import { generateGradePaidResult, mergeGradeResults, type LlmFn } from "./generate";
import { parseGradeResult, serializeGradeResult } from "./markdown";
import { STAR_CHAPTERS } from "./outline";
import { isFamilyReading } from "@/lib/saju/grade-wealth-addon";
import { familyRelationOf, familyVoice } from "@/lib/saju-grade/family-voice";

import { GRADE_PAID_SLUG } from "../shared-flow";
export { GRADE_PAID_SLUG };

type InputRow = {
  name: string | null;
  birth_date: string;
  birth_time: string | null;
  time_unknown: boolean;
  calendar: "solar" | "lunar";
  gender: "male" | "female";
  concerns: string[];
};

type Outcome =
  | { ok: true; resultId: string; pending?: number }
  | { ok: false; reason: "llm" | "save" | "manseryeok"; detail?: string };

export async function buildAndSaveGradePaid(args: {
  service: SupabaseClient;
  orderUuid: string;
  input: InputRow;
  chart: { myeongsik: Myeongsik; rawAnalysis: unknown };
  allowPartial?: boolean;
  /** 시험 전용 — 가짜 AI. 운영 경로(generate-result)는 넘기지 않는다 → 실제 LLM. */
  llm?: LlmFn;
  now?: Date;
}): Promise<Outcome> {
  const { service, orderUuid, input, chart } = args;
  const analysis = chart.rawAnalysis as SajuAnalysisResponse;
  if (!analysis) return { ok: false, reason: "manseryeok", detail: "raw analysis missing" };
  const birthTime = input.time_unknown ? null : (input.birth_time ?? "").slice(0, 5) || null;

  // 무료 결과(/api/saju/chart)와 같은 함수·같은 입력으로 등급을 다시 계산한다 — 결제 전에 본 숫자와 같아야 한다.
  const view = buildResultView({
    myeongsik: chart.myeongsik, rawAnalysis: analysis, name: input.name, birthDate: input.birth_date, birthTime,
    timeUnknown: input.time_unknown, gender: input.gender, calendar: input.calendar, concerns: input.concerns ?? [],
    showScores: true, showDaeun: false,
  });
  const grade = buildSajuGrade({ analysis, view, name: input.name, gender: input.gender, birthDate: input.birth_date, birthTime, calendar: input.calendar });
  // W70 — 가족 카드로 산 주문(표시 「가족 풀이」)만 읽는 사람을 부모·식구로. 관계 표시가 없으면 만 나이로만 가른다(어린아이 = 「이 아이」).
  const concerns = input.concerns ?? [];
  const family = isFamilyReading(concerns)
    ? familyVoice({ relation: familyRelationOf(concerns), birthDate: input.birth_date, now: args.now })
    : null;
  const facts = buildGradeFacts({
    analysis, grade,
    input: { name: input.name, birthDate: input.birth_date, birthTime, timeUnknown: input.time_unknown, gender: input.gender, calendar: input.calendar },
    now: args.now,
    ...(family ? { family } : {}),
  });

  const out = await generateGradePaidResult({ facts, maxCalls: 12, llm: args.llm });
  const chapters = out.result.parts.flatMap((p) => p.chapters);
  const done = chapters.filter((c) => !c.pending).length;
  const minOk = Math.ceil(chapters.length * (args.allowPartial ? 0.7 : 0.8));
  // ★ 장(돈이 열리는 해·조심할 해·올해의 한 가지)은 결제 화면과 「바쁘면 여기만」이 약속한 자리 — 비면 내보내지 않는다.
  const coreMissing = chapters.filter((c) => c.pending && (STAR_CHAPTERS as readonly number[]).includes(c.no)).map((c) => c.no);
  if (out.stats.calls === 0 || done < minOk || coreMissing.length) {
    const why = coreMissing.length ? ` (★ ${coreMissing.join(",")}장 미완)` : "";
    console.warn(`[generate] saju-grade 보류 ${done}/${chapters.length}${why}`, out.stats.check.hard.slice(0, 3));
    return { ok: false, reason: "llm", detail: `완성도 ${done}/${chapters.length}${why}` };
  }

  // 다시 만든 판이 이전 판보다 나빠지지 않게 — 이번에 못 채운 장은 저장돼 있던 판을 남긴다.
  const { data: prev } = await service
    .from("saju_results")
    .select("interpretation_md")
    .eq("order_id", orderUuid)
    .eq("product_slug", GRADE_PAID_SLUG)
    .maybeSingle();
  const merged = mergeGradeResults(parseGradeResult(prev?.interpretation_md as string | null), out.result);
  const md = serializeGradeResult(merged);

  const { data: saved, error } = await service
    .from("saju_results")
    .upsert(
      {
        order_id: orderUuid,
        product_slug: GRADE_PAID_SLUG,
        myeongsik: chart.myeongsik as never,
        interpretation_md: md,
        llm_provider: out.stats.provider || null,
        llm_model: out.stats.model || null,
        raw_analysis: chart.rawAnalysis as never,
      },
      { onConflict: "order_id,product_slug" },
    )
    .select("id")
    .single();
  if (error || !saved) return { ok: false, reason: "save", detail: error?.message };

  // 토큰 — 손익 표(/admin/pnl)의 LLM 원가. 결과 저장과 분리(컬럼이 없어도 결과는 이미 저장됨).
  const u = out.stats.usage;
  if (u.prompt > 0 || u.completion > 0) {
    try {
      await service.from("saju_results")
        .update({ prompt_tokens: u.prompt, cached_tokens: u.cached, completion_tokens: u.completion })
        .eq("id", saved.id);
    } catch { /* config/pnl.ts 상수로 추정 */ }
  }
  console.info(`[generate] saju-grade 저장 · 호출 ${out.stats.calls} · 다시 쓴 장 ${out.stats.rewrites} · pending ${merged.qa?.pending ?? 0} · ${out.stats.chars}자`);
  return { ok: true, resultId: saved.id as string, pending: countPendingChapters(md) };
}
