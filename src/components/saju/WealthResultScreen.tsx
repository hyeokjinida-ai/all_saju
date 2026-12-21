import { createServiceClient } from "@/lib/supabase/server";
import type { Myeongsik } from "@/lib/saju/manseryeok";
import type { SajuAnalysisResponse } from "@/lib/saju/saju-api";
import {
  computeWealthResultFacts,
  parseWealthMarkdown,
  wealthInputFromRow,
  wealthViewFor,
  type WealthInputRow,
} from "@/lib/saju/wealth-result";
import { WealthResult, wealthBirthLine } from "@/components/saju/WealthResult";

/**
 * /results/<id> 가 재물운 결과지 행을 만나면 이 화면으로 간다(권한 검사는 호출한 페이지가 이미 끝냈다).
 * 본문·한 줄 결론은 저장된 md 그대로, 숫자 카드는 저장된 raw_analysis 로 다시 계산한다.
 */
export async function WealthResultScreen({
  orderId,
  markdown,
  myeongsik,
  rawAnalysis,
  recordedAt,
}: {
  orderId: string;
  markdown: string;
  myeongsik: Myeongsik;
  rawAnalysis: SajuAnalysisResponse | null;
  recordedAt: string | null;
}) {
  const { data: row } = await createServiceClient()
    .from("saju_inputs")
    .select("name, birth_date, birth_time, time_unknown, gender, calendar")
    .eq("order_id", orderId)
    .maybeSingle();
  const input = row ? wealthInputFromRow(row as WealthInputRow) : null;
  let facts = null;
  if (input && rawAnalysis) {
    try {
      facts = computeWealthResultFacts(input, rawAnalysis, wealthViewFor(input, rawAnalysis, myeongsik));
    } catch {
      facts = null; // 카드 계산이 실패해도 산 글(8부)은 그대로 보여 준다
    }
  }
  return (
    <div style={{ minHeight: "100vh", background: "#0F0F12" }}>
      <WealthResult
        chapters={parseWealthMarkdown(markdown)}
        facts={facts}
        name={(row as { name?: string | null } | null)?.name ?? null}
        birthLine={input ? wealthBirthLine(input) : ""}
        recordedAt={recordedAt}
      />
    </div>
  );
}
