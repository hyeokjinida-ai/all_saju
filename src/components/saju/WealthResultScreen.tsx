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
import { afterBuyOn } from "@/config/after-buy";
import { afterBuyCards, afterBuySafe, type AfterBuyInput } from "@/components/saju-grade/after-buy-cards";
import { boughtBefore } from "@/lib/saju/bought-before";
import { GRADE_PAID_SLUG } from "@/lib/saju-grade/shared-flow";
import { MG_VOLUME_SLUGS } from "@/lib/saju/myeonggwa";
import { gradeFreeSide } from "@/lib/saju-grade/paid/free-side";
import { GRADE_OPEN_FROM } from "@/config/saju-grade-tier";
import { parseGradeResult } from "@/lib/saju-grade/paid/markdown";
import { gradeLeakYears, gradeTurnYear } from "@/lib/saju-grade/paid/money-year";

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
  buyer = null,
}: {
  /** 12/30 결과지 끝 산 뒤 카드(wealthEnd) — 누가 샀나(계정·결과 이메일)·이 주문 결제 시각. 없으면(옛 호출) 끝 카드를 안 그린다. */
  buyer?: { userId: string | null; email: string | null; paidAt: string | null } | null;
  /** W63 같은 주문의 사주 등급 결과지(재물운을 결제 화면에서 같이 산 주문) — 있으면 맨 위에 「사주 등급 풀이로」 */
  gradeResultId?: string | null;
  orderId: string;
  markdown: string;
  myeongsik: Myeongsik;
  rawAnalysis: SajuAnalysisResponse | null;
  recordedAt: string | null;
}) {
  const service = createServiceClient();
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
  // 12/30 지니사주 — 산 뒤 카드를 만들다 오류가 나도(이미 산 것 찾기·등급 결과지 읽기·카드 만들기) 카드만 빼고 산 글(8부)은 그대로 연다.
  const tail = buyer && row ? await afterBuySafe("wealth", () => wealthEndCards(service, { orderId, own, row: row as AfterBuyInput, rawAnalysis, gradeResultId, buyer })) : undefined;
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
      {tail && <div style={{ width: "100%", maxWidth: 448, margin: "0 auto", padding: "0 0 calc(40px + env(safe-area-inset-bottom))" }} data-wealth-cross-sell>{tail}</div>}
    </div>
  );
}

/**
 * 12/30 재물운 결과지 끝(바닥글 다음) 산 뒤 카드 — 등급 결과지 끝과 같은 규칙(after-buy-cards.tsx): 큰 카드 하나 + 한 줄 칸.
 * 권하는 사주는 재물운 주인 = 산 사람 본인(세트면 산 손님의 등급 주문 사주). 같은 손님이 같은 사주로 이미 산 귀신·명과학은 뺀다.
 * 귀신 24,900원 표는 이 손님이 등급을 산 사람일 때만(같은 주문 등급 · 세트 · 따로 산 등급) 이 주문 결제 시각 + 24시간까지. 아니면 정가.
 * 자식 카드의 「나」 칸은 이 손님 등급 결과지가 있으면 거기서, 없으면 표 없이.
 */
async function wealthEndCards(service: ReturnType<typeof createServiceClient>, o: {
  orderId: string; own: string | null; row: AfterBuyInput; rawAnalysis: SajuAnalysisResponse | null; gradeResultId: string | null;
  buyer: { userId: string | null; email: string | null; paidAt: string | null };
}) {
  if (!afterBuyOn("wealthEnd") || !(afterBuyOn("family") || afterBuyOn("guisin") || afterBuyOn("myeonggwa"))) return undefined;
  const had = await boughtBefore(service, { userId: o.buyer.userId, email: o.buyer.email },
    { orderUuid: o.orderId, birthDate: o.row.birth_date, gender: o.row.gender }, ["guisin-saju", ...MG_VOLUME_SLUGS, GRADE_PAID_SLUG]);
  // 이 손님 본인 등급 결과지: 같은 주문(등급+재물운 묶음) → 세트면 산 손님의 등급 주문 → 따로 산 등급
  const gradeId = o.own
    ? ((await service.from("saju_results").select("id").eq("order_id", o.own).eq("product_slug", GRADE_PAID_SLUG).maybeSingle()).data as { id?: string } | null)?.id ?? null
    : o.gradeResultId ?? had[GRADE_PAID_SLUG] ?? null;
  let mine: { tier: number | null; turn: { year: number; big: boolean } | null; leakYear: number | null } = { tier: null, turn: null, leakYear: null };
  if (gradeId) {
    try {
      const { data: g } = await service.from("saju_results").select("interpretation_md, raw_analysis, myeongsik, created_at").eq("id", gradeId).maybeSingle();
      const grade = g ? parseGradeResult(g.interpretation_md as string) : null;
      if (g && grade) {
        const free = gradeFreeSide({
          analysis: ((g as { raw_analysis?: unknown }).raw_analysis ?? null) as SajuAnalysisResponse | null,
          myeongsik: g.myeongsik as unknown as Myeongsik,
          input: { name: o.row.name, birthDate: o.row.birth_date, birthTime: o.row.birth_time, timeUnknown: !!o.row.time_unknown,
            gender: o.row.gender as "male" | "female", calendar: o.row.calendar as "solar" | "lunar" },
          oldTier: !!g.created_at && Date.parse(g.created_at as string) < Date.parse(GRADE_OPEN_FROM), // 등급 결과지와 같은 숫자
        });
        mine = { tier: free?.tier ?? null, turn: gradeTurnYear(grade, free?.flowYear), leakYear: gradeLeakYears(grade)[0] ?? null };
      }
    } catch { /* 「나」 칸 없이 카드만 */ }
  }
  return afterBuyCards(service, {
    at: "wealth", input: o.row, own: true, raw: o.rawAnalysis, again: !!o.own, had,
    // 재물운은 이미 가진 손님이라 가족 쿠폰에 「내 재물운」 세트를 안 붙인다
    familyFrom: undefined, mine,
    guisinPaidAt: gradeId ? o.buyer.paidAt : null, email: o.buyer.email,
  });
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
