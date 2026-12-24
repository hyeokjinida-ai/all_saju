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
import Link from "next/link";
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
  gradeResultId = null,
}: {
  /** W63 같은 주문의 사주 등급 결과지(재물운을 결제 화면에서 같이 산 주문) — 있으면 맨 위에 「사주 등급 풀이로」 */
  gradeResultId?: string | null;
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
      {gradeResultId && (
        <div style={{ maxWidth: 390, margin: "0 auto", padding: "14px 20px 0", textAlign: "right" }} data-wealth-back-grade>
          <Link href={`/results/${gradeResultId}`} style={{ fontSize: 13, fontWeight: 700, color: "#F5C76B", textDecoration: "underline", textUnderlineOffset: 3 }}>
            ← 사주 등급 전체 풀이로 돌아가기
          </Link>
        </div>
      )}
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
