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
import { ownWealthOrder } from "@/lib/saju/grade-wealth-addon";
import { WealthResult, wealthBirthLine } from "@/components/saju/WealthResult";
import { GradeMgCard } from "@/components/saju-grade/GradeMgCard";
import { mgSalePacks } from "@/lib/mg-sale";
import { afterBuyOn } from "@/config/after-buy";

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
  const service = createServiceClient();
  // 명과학을 안 팔 때·산 뒤 명과학 카드 스위치(after-buy.ts myeonggwa)가 꺼졌을 때는 끝 카드를 안 그린다
  const mgOn = afterBuyOn("myeonggwa") && !!(await mgSalePacks(service));
  const inputOf = async (id: string) => (await service
    .from("saju_inputs")
    .select("name, birth_date, birth_time, time_unknown, gender, calendar, concerns")
    .eq("order_id", id)
    .maybeSingle()).data;
  // 12/26 세트(가족 풀이 + 내 재물운)는 주문의 생일이 가족 것 — 재물운 주인(산 손님)의 등급 주문을 읽는다
  let row = await inputOf(orderId);
  const own = ownWealthOrder((row as { concerns?: string[] | null } | null)?.concerns);
  if (own) row = await inputOf(own);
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
      {mgOn && <WealthMgTail />}
    </div>
  );
}

/** 12/29 고침4 — 재물운 결과지 맨 끝(바닥글 다음) 명운록 명과학 큰 카드. 결과지 본문·바닥글은 그대로 두고 그 아래에만 붙인다.
 *  dev 미리보기(/dev/saju-grade-result?wealthfix=…)도 이것을 같이 쓴다. */
export function WealthMgTail() {
  return (
    <div style={{ width: "100%", maxWidth: 448, margin: "0 auto", padding: "0 0 calc(40px + env(safe-area-inset-bottom))" }}>
      <GradeMgCard placement="wealth-result-end" top={0} />
    </div>
  );
}
