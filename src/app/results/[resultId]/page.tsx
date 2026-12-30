import { realEmail } from "@/lib/no-email";
import { GuisinResult } from "@/components/saju/GuisinResult";
import { GuisinResultHp } from "@/components/saju/GuisinResultHp";
import { guisinLook } from "@/lib/saju/guisin-paid";
import { buildGuisinReading } from "@/lib/saju/guisin";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { ExtraQuestions } from "@/components/saju/ExtraQuestions";
import { EXTRA_QUESTION_SLUG } from "@/lib/saju/generate-result";
import { ResultScroll } from "@/components/saju/ResultScroll";
import { ResultChapters } from "@/components/saju/ResultChapters";
import { SangunResult } from "@/components/saju/SangunResult";
import { JiknyeoResult } from "@/components/saju/JiknyeoResult";
import { CrossSell, type CrossSellInput, type CrossSellProduct } from "@/components/saju/CrossSell";
import type { Myeongsik } from "@/lib/saju/manseryeok";
import { buildResultView } from "@/lib/saju/result-view";
import { buildChartRows } from "@/lib/saju/teaser";
import { parseProfileTags } from "@/lib/saju/profile-tags";
import { REUNION_SLUG } from "@/lib/saju/reunion-input";
import { REUNION_CHAPTER_BADGES } from "@/lib/saju/prompt";
import {
  computeInyeonFacts,
  computeWealthFacts,
  computeWealthYears,
  computeDaeunTimeline,
  extractCrossSellSignal,
  type SajuAnalysisResponse,
} from "@/lib/saju/saju-api";
import { computePrescription } from "@/lib/saju/prescription";
import { GradePaidResult } from "@/components/saju-grade/GradePaidResult";
import { ResultReadLook } from "@/components/analytics/ResultReadLook";
import { gradeFreeSide } from "@/lib/saju-grade/paid/free-side";
import { GRADE_OPEN_FROM } from "@/config/saju-grade-tier";
import { parseGradeResult } from "@/lib/saju-grade/paid/markdown";
import { GRADE_PAID_SLUG } from "@/lib/saju-grade/shared-flow";
import { WealthUpsellCard } from "@/components/products/WealthUpsellCard";
import { FamilyUpsellCard } from "@/components/products/FamilyUpsellCard";
import { GuisinCrossSell } from "@/components/saju-grade/GuisinCrossSell";
import { issueGradeCoupon, issueGuisinBuyerToken } from "@/lib/saju-grade/coupon";
import { boughtBefore } from "@/lib/saju/bought-before";
import { guisinGhostPublic } from "@/lib/saju/guisin";
import { WealthOwnedCard } from "@/components/products/WealthOwnedCard";
import { hasGradeWealthAddon, isFamilyReading, ownWealthOrder } from "@/lib/saju/grade-wealth-addon";
import { WealthResultScreen } from "@/components/saju/WealthResultScreen";
import { WEALTH_RESULT_SLUG } from "@/lib/saju/wealth-result";
import { wealthTeaserFor } from "@/lib/saju/wealth-teaser";
import { gradeLeakYears, gradeMoneyYear, gradeTurnYear } from "@/lib/saju-grade/paid/money-year";
import { GradeMgLine, GradeMgPastCard } from "@/components/saju-grade/GradeMgCard";
import { mgPastTeaserFor } from "@/lib/saju/mg-past-teaser";
import { MgResultView, type MgShelfItem } from "@/components/myeonggwa/MgResultView";
import { isMgVolumeSlug, MG_VOLUME_SLUGS } from "@/lib/saju/myeonggwa";
import { mgPickedSlugs } from "@/config/myeonggwa";
import { mgSalePacks } from "@/lib/mg-sale";
import { countPendingChapters, hasRealInterpretation } from "@/lib/saju/chapters";
import { afterBuyOn } from "@/config/after-buy";
import { afterBuyCrossSell } from "@/components/saju-grade/after-buy";

export const metadata = { title: "결과지" };

/** 귀신 값을 못 만들어도 결과지는 열려야 한다 — 카드는 그림 칸 없이 선다 */
function ghostFor(raw: SajuAnalysisResponse, gender: "male" | "female") {
  try { return guisinGhostPublic(raw, gender); } catch { return null; }
}

export default async function ResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ resultId: string }>;
  searchParams?: Promise<{ look?: string | string[] }>;
}) {
  const { resultId } = await params;
  // 귀신사주 결과지 판 — ?look=hp 면 홈페이지 판, 없으면 메신저 판(수정 4)
  const guisinLookParam = guisinLook((await searchParams)?.look);
  const service = createServiceClient();

  const { data: result } = await service
    .from("saju_results")
    .select("id, myeongsik, interpretation_md, llm_provider, llm_model, created_at, order_id, raw_analysis, product_slug")
    .eq("id", resultId)
    .maybeSingle();

  if (!result) notFound();

  const { data: order } = await service
    .from("orders")
    .select("product_id, paid_at, guest_email, user_id, toss_payment_key")
    .eq("id", result.order_id)
    .single();

  if (!order) notFound();

  // 회원 결과지는 본인만 — 다른 로그인 사용자가 uuid로 남의 결과를 열람하는 것 차단.
  // (비회원 게스트 결과는 링크=capability 로 유지. user_id 있는 회원 주문만 검사.)
  const ownerId = (order as { user_id?: string | null } | null)?.user_id ?? null;
  let memberEmail: string | null = null; // 재물운 업셀 카드에 넘길 회원 이메일(회원 주문이면)
  if (ownerId) {
    const { data: { user } } = await (await createClient()).auth.getUser();
    if (!user) redirect(`/login?redirect=${encodeURIComponent(`/results/${resultId}`)}`);
    if (user.id !== ownerId) notFound();
    memberEmail = user.email ?? null;
  }

  // 사주 등급 유료 결과지(v3 웹툰형) — 전용 조판. 저장 JSON 을 못 읽으면(손상·옛 형식) 아래 공용 화면이 마크다운으로 보여 준다.
  // 무료에서 이어진 손님이라 다른 상품 목록·추가질문권은 붙이지 않는다 — 업셀은 같은 재물운 카드 하나를 편지 다음(W13)과 5장 뒤(W29) 두 자리에.
  if ((result as { product_slug?: string | null }).product_slug === GRADE_PAID_SLUG) {
    const grade = parseGradeResult(result.interpretation_md);
    if (grade) {
      // 편지 끝 「재물운은 따로 더 봐 줄게」 다음 — 같은 명식·주문 이메일을 넘겨 입력칸 없이 버튼 하나로 결제창까지(W13).
      const { data: gradeInput } = await service
        .from("saju_inputs")
        .select("name, birth_date, birth_time, time_unknown, gender, calendar, concerns")
        .eq("order_id", result.order_id)
        .maybeSingle();
      // W63 결제 화면에서 재물운까지 같이 산 주문 — 같은 두 자리(5장 뒤·편지 다음)에 추가 판매 카드 대신 「재물운 보기」.
      const concerns = (gradeInput as { concerns?: string[] | null } | null)?.concerns;
      const bundled = hasGradeWealthAddon(concerns);
      const own = !!ownWealthOrder(concerns);          // 세트 — 같이 받은 재물운이 산 손님 것
      const family = isFamilyReading(concerns);        // 이 풀이의 주인이 가족
      const buyerEmail = realEmail((order as { guest_email?: string | null }).guest_email) ?? memberEmail;
      // 12/30 산 뒤 카드 스위치 — 셋 다 꺼져 있으면(기본) 아래 「이미 산 것」도 안 읽어서 결과지 끝이 지금 운영과 같다.
      const famOn = afterBuyOn("family"), mgCardOn = afterBuyOn("myeonggwa"), ghostOn = afterBuyOn("guisin");
      // 12/26 이어 팔기 — 같은 손님(계정·결과 이메일)이 같은 사주로 이미 산 것은 다시 권하지 않는다(재물운·명과학·귀신).
      const had = gradeInput && (famOn || mgCardOn || ghostOn) ? await boughtBefore(service, { userId: ownerId, email: buyerEmail },
        { orderUuid: result.order_id, birthDate: gradeInput.birth_date, gender: gradeInput.gender }, [WEALTH_RESULT_SLUG, "guisin-saju", ...MG_VOLUME_SLUGS]) : {} as Record<string, string>;
      const { data: wealthRow } = bundled
        ? await service.from("saju_results").select("id").eq("order_id", result.order_id).eq("product_slug", WEALTH_RESULT_SLUG).maybeSingle()
        : { data: null };
      const upsell = bundled ? (
        <WealthOwnedCard resultId={(wealthRow as { id?: string } | null)?.id ?? null} gradeResultId={resultId} placement="grade-result-end" own={own} />
      ) : had[WEALTH_RESULT_SLUG] ? (
        <WealthOwnedCard resultId={had[WEALTH_RESULT_SLUG]} placement="grade-result-end" bought />
      ) : gradeInput ? (
        <WealthUpsellCard
          input={{ name: gradeInput.name, birthDate: gradeInput.birth_date, birthTime: gradeInput.birth_time,
            timeUnknown: gradeInput.time_unknown, gender: gradeInput.gender as "male" | "female", calendar: gradeInput.calendar as "solar" | "lunar" }}
          email={buyerEmail}
          member={!!ownerId}
          // W29 첫 줄 = 끝 카드는 4장 「돈이 크게 붙는 해」, 5장 뒤 가운데 카드는 5장 「새는 해」 · 미리보기 = 저장된 원국으로 만든 재물운 1부 한 줄(결제 뒤 같은 글). 5장 뒤 가운데 카드도 이 값을 그대로 쓴다.
          hook={{ year: gradeMoneyYear(grade), typeName: grade.summary.typeName, leakYears: gradeLeakYears(grade) }}
          teaser={wealthTeaserFor(gradeInput, (result as { raw_analysis?: unknown }).raw_analysis, result.myeongsik)}
          placement="grade-result-end"
        />
      ) : null;
      // W26 첫 카드 「총 잠재력」·잠긴 넷 — 무료 결과와 같은 함수·같은 입력으로 다시 센다(같은 결과면 같은 숫자).
      const free = gradeInput ? gradeFreeSide({
        analysis: ((result as { raw_analysis?: unknown }).raw_analysis ?? null) as SajuAnalysisResponse | null,
        myeongsik: result.myeongsik as unknown as Myeongsik,
        input: { name: gradeInput.name, birthDate: gradeInput.birth_date, birthTime: gradeInput.birth_time, timeUnknown: !!gradeInput.time_unknown,
          gender: gradeInput.gender as "male" | "female", calendar: gradeInput.calendar as "solar" | "lunar" },
        oldTier: !!result.created_at && Date.parse(result.created_at as string) < Date.parse(GRADE_OPEN_FROM),
      }) : null;
      // 12/30 산 뒤 한 구역 — 재물운 카드(위 upsell, 편지 다음) 바로 밑에 자식 → 명과학 → 귀신사주. 카드마다 스위치(src/config/after-buy.ts, 기본 꺼짐).
      //   가족 풀이(이 풀이의 주인이 자식·식구)면 명과학·귀신은 뺀다 — 풀이 주인의 사주로 권하게 되니까(자식 카드만 「다른 식구는」으로).
      //   명과학은 판매 스위치(MG_SALE_ON)·운영 DB 0020 까지 켜져야 보인다. 귀신 24,900원은 이 등급 주문의 결제 시각(paid_at) + 24시간까지, 지났거나 결제 시각이 없으면 39,900원.
      const raw = ((result as { raw_analysis?: unknown }).raw_analysis ?? null) as SajuAnalysisResponse | null;
      const mgOn = mgCardOn && !family && !MG_VOLUME_SLUGS.some((s) => had[s]) && !!(await mgSalePacks(service));
      const past = !mgOn ? null : mgPastTeaserFor(gradeInput?.gender, raw);
      const { data: ghostProduct } = ghostOn && gradeInput && raw && !family && !had["guisin-saju"]
        ? await service.from("products").select("id, price").eq("slug", "guisin-saju").eq("is_active", true).maybeSingle() : { data: null };
      const crossSell = afterBuyCrossSell({
        family: famOn && <FamilyUpsellCard again={family} coupon={issueGradeCoupon("family", Date.now(), family || bundled || had[WEALTH_RESULT_SLUG] ? undefined : resultId)}
          mine={{ tier: free?.tier ?? null, turn: gradeTurnYear(grade, free?.flowYear), leakYear: gradeLeakYears(grade)[0] ?? null }} />,
        // 12/29 명과학 — 본인 지나온 해 두 줄을 맞혀 보는 카드. 분석값 없는 옛 결과는 한 줄 링크. 누르면 /products/myeonggwa, 주소에 명식 없음.
        mg: !mgOn ? null : gradeInput && past
          ? <GradeMgPastCard past={past} input={{ name: gradeInput.name, birthDate: gradeInput.birth_date, birthTime: gradeInput.birth_time,
              timeUnknown: !!gradeInput.time_unknown, gender: gradeInput.gender as "male" | "female", calendar: gradeInput.calendar as "solar" | "lunar" }} />
          : <GradeMgLine placement="grade-result-line" />,
        guisin: ghostProduct && gradeInput && raw && <GuisinCrossSell ghost={ghostFor(raw, gradeInput.gender as "male" | "female")} productId={ghostProduct.id as string} regular={ghostProduct.price as number}
          offer={issueGuisinBuyerToken((order as { paid_at?: string | null }).paid_at)} email={buyerEmail}
          input={{ name: gradeInput.name, birthDate: gradeInput.birth_date, birthTime: gradeInput.birth_time, timeUnknown: gradeInput.time_unknown,
            gender: gradeInput.gender as "male" | "female", calendar: gradeInput.calendar as "solar" | "lunar" }} />,
      });
      return (
        <div style={{ minHeight: "100vh", width: "100%", background: "#0F0F12" }}>
          <GradePaidResult result={grade} upsell={upsell} free={free} crossSell={crossSell} />
          <ResultReadLook slug="saju-grade" />
        </div>
      );
    }
  }
  // 재물운 사주(규칙 기반 8부)는 전용 조판 — 크로스셀·추가질문 블록 없이 결과만 연다.
  if ((result as { product_slug?: string | null }).product_slug === WEALTH_RESULT_SLUG) {
    // W63 등급과 한 주문으로 산 재물운이면 등급 풀이로 돌아가는 길을 둔다(따로 산 재물운 주문엔 등급 행이 없다).
    const { data: gradeRow } = await service.from("saju_results").select("id").eq("order_id", result.order_id).eq("product_slug", GRADE_PAID_SLUG).maybeSingle();
    return <WealthResultScreen orderId={result.order_id} markdown={result.interpretation_md} gradeResultId={(gradeRow as { id?: string } | null)?.id ?? null}
      myeongsik={result.myeongsik as unknown as Myeongsik} recordedAt={result.created_at as string | null}
      rawAnalysis={((result as { raw_analysis?: unknown }).raw_analysis ?? null) as SajuAnalysisResponse | null} />;
  }
  // 명운록 명과학 — 한 주문의 고른 권들을 오가는 책장 + 이 권 본문 + 인쇄(MgResultView). 크로스셀·추가질문은 붙이지 않는다.
  if (isMgVolumeSlug((result as { product_slug?: string | null }).product_slug)) {
    const [{ data: pack }, { data: mgInput }, { data: mgRows }] = await Promise.all([
      service.from("products").select("slug, name").eq("id", order.product_id).maybeSingle(),
      service.from("saju_inputs").select("name, concerns").eq("order_id", result.order_id).maybeSingle(),
      service.from("saju_results").select("id, product_slug, interpretation_md").eq("order_id", result.order_id),
    ]);
    const mySlug = (result as { product_slug: string }).product_slug;
    const picked = (pack && mgPickedSlugs(pack.slug, (mgInput?.concerns as string[] | null) ?? [])) || [mySlug];
    const rowBySlug = new Map((mgRows ?? []).map((r) => [r.product_slug as string, r]));
    const shelf: MgShelfItem[] = picked.map((s) => {
      const r = rowBySlug.get(s);
      if (!r || !hasRealInterpretation(r.interpretation_md as string)) return { slug: s, resultId: null, status: "writing" };
      return { slug: s, resultId: r.id as string, status: countPendingChapters(r.interpretation_md as string) ? "partial" : "done" };
    });
    return (
      <MgResultView resultId={resultId} slug={mySlug} markdown={result.interpretation_md as string}
        name={(mgInput?.name as string | null) ?? null} packName={(pack?.name as string | undefined) ?? "명과학"} shelf={shelf} />
    );
  }
  // 패키지 주문은 한 주문에 결과지가 여러 장이다 — 이 결과지가 '어느 상품의 것인지'는
  // 주문의 상품(=패키지)이 아니라 결과지 행의 product_slug 가 정답이다.
  const { data: siblings } = await service
    .from("saju_results")
    .select("id, product_slug")
    .eq("order_id", result.order_id)
    .order("created_at", { ascending: true });

  const resultSlug = (result as { product_slug?: string | null }).product_slug || "";
  const slugsInOrder = (siblings ?? []).map((s) => s.product_slug).filter(Boolean);
  const { data: slugProducts } = slugsInOrder.length
    ? await service.from("products").select("slug, name").in("slug", slugsInOrder)
    : { data: [] };
  const nameBySlug = new Map((slugProducts ?? []).map((p) => [p.slug as string, p.name as string]));

  const { data: product } = order
    ? await service.from("products").select("name, slug").eq("id", order.product_id).single()
    : { data: null };

  // 추가질문권으로 산 답변들 — 결과지 맨 아래에 붙는다(원 주문 기준).
  const { data: extraQuestions } = await service
    .from("extra_questions")
    .select("id, question, answer_md, status, created_at")
    .eq("parent_order_id", result.order_id)
    .eq("status", "answered")
    .order("created_at", { ascending: true });

  // 후기 답례로 받아 둔 질문권(아직 안 쓴 것) — 있으면 CTA 가 값 대신 「답례」를 말하고
  // 결제창을 안 거친다. 없으면 예전 그대로 유료다.
  const { data: freeCreditRow } = await service
    .from("extra_questions")
    .select("id")
    .eq("parent_order_id", result.order_id)
    .eq("source", "review_reward")
    .eq("status", "credited")
    .limit(1)
    .maybeSingle();
  const hasFreeCredit = !!freeCreditRow;

  // 값이 없으면(시드 전·비활성) 블록을 통째로 렌더하지 않는다 — 가격 없는 CTA 는 내보내지 않는다.
  const { data: questionProduct } = await service
    .from("products")
    .select("price, is_active")
    .eq("slug", EXTRA_QUESTION_SLUG)
    .maybeSingle();
  const questionPrice = questionProduct?.is_active ? (questionProduct.price as number) : null;

  // 결제 후 크로스셀 + 결과지 개인화에 쓸 저장된 명식 입력
  const { data: savedInput } = await service
    .from("saju_inputs")
    .select("name, birth_date, birth_time, time_unknown, gender, calendar, concerns")
    .eq("order_id", result.order_id)
    .maybeSingle();

  let crossSellProducts: CrossSellProduct[] = [];
  if (savedInput && order) {
    const { data: others } = await service
      .from("products")
      .select("id, slug, name, description, price")
      .eq("is_active", true)
      .eq("is_addon", false) // 번들·추가질문권은 크로스셀 목록에 섞이면 안 된다
      .neq("id", order.product_id)
      .order("display_order", { ascending: true });
    crossSellProducts = (others ?? []).map((p) => ({
      productId: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description,
      price: p.price,
    }));
  }

  const crossSellInput: CrossSellInput | null = savedInput
    ? {
        name: savedInput.name,
        birthDate: savedInput.birth_date,
        birthTime: savedInput.birth_time,
        timeUnknown: savedInput.time_unknown,
        gender: savedInput.gender,
        calendar: savedInput.calendar,
        concerns: savedInput.concerns ?? [],
      }
    : null;

  const myeongsik = result.myeongsik as unknown as Myeongsik;
  const rawAnalysis = ((result as { raw_analysis?: unknown }).raw_analysis ?? null) as SajuAnalysisResponse | null;
  // 패키지면 구성품 slug 가, 단품이면 주문 상품 slug 가 이 결과지의 정체다.
  const slug = resultSlug || (product as { slug?: string } | null)?.slug || "";
  const displayName = nameBySlug.get(slug) ?? product?.name ?? "사주 풀이";
  const showScores = !!rawAnalysis && !["basic-saju", "today-fortune"].includes(slug);
  const showDaeun = !!rawAnalysis && slug === "premium-saju";
  const crossSellSignal = rawAnalysis ? extractCrossSellSignal(rawAnalysis) : null;

  // ⑨ 종합 결과지 뷰모델 — 명식(항상) + raw_analysis(프리미엄)에서 가공.
  const view = buildResultView({
    myeongsik,
    rawAnalysis,
    name: savedInput?.name ?? null,
    birthDate: savedInput?.birth_date ?? null,
    birthTime: savedInput?.birth_time ?? null,
    timeUnknown: savedInput?.time_unknown ?? null,
    gender: (savedInput?.gender as "male" | "female" | null) ?? null,
    calendar: (savedInput?.calendar as "solar" | "lunar" | null) ?? null,
    concerns: savedInput?.concerns ?? [],
    showScores,
    showDaeun,
  });

  // 산군은 페이지 바탕까지 검정이어야 한다 — 결과지 판(#0a0908)만 검게 하고 페이지가 보라면
  // 검은 판이 보라 위에 떠 있는 이물감이 남는다. 위쪽 촛불빛만 살짝 남긴 어둠으로 깐다.
  const isSangun = slug === "sangun-sinjeom";
  const isGuisin = slug === "guisin-saju";
  const guisinReading = isGuisin && rawAnalysis ? buildGuisinReading({
    analysis: rawAnalysis, view, name: savedInput?.name ?? null,
    gender: (savedInput?.gender as "male" | "female" | null) ?? undefined,
    calendar: (savedInput?.calendar as "solar" | "lunar" | null) ?? undefined,
    birthDate: savedInput?.birth_date ?? null,
    relationship: parseProfileTags(savedInput?.concerns ?? []).relationship ?? null,
  }) : null;
  // 직녀(연애예보·결혼예보) — 산군처럼 **전용 결과지**로 간다.
  // 공용 템플릿은 보라 세계관에 재물·직업·건강까지 실어서, 밤하늘 티저에서 넘어온 손님에게
  // 다른 상품처럼 보였다(안 판 것을 보여주면 상품이 흐려진다).
  // 재회(견우)도 같은 조판을 쓴다 — 직녀 얼굴이 나오는 요소만 컴포넌트 안에서 꺼진다(isReunion).
  const isReunion = slug === REUNION_SLUG;
  const isJiknyeo = slug === "inyeon-saju" || slug === "marriage-saju" || isReunion;

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: isGuisin ? "#000" : isJiknyeo
          ? "radial-gradient(ellipse 120% 42% at 50% 0%,rgba(36,28,70,.10) 0%,rgba(36,28,70,0) 60%)," +
            "linear-gradient(180deg,#F7F3EA 0%,#FBF8F1 40%,#F4EFE4 100%)"
          : isSangun
          ? "radial-gradient(85% 50% at 50% 0%,#191106,#0a0806 55%,#050403)"
          : "radial-gradient(90% 55% at 50% 0%,#16112c,#0b0816 58%,#070410)",
        padding: "30px 12px 64px",
        color: isJiknyeo ? "#2A2434" : "#fff",
      }}
    >
      <div style={{ width: "100%", maxWidth: 420 }}>
        {/* 패키지로 산 사람은 결과지가 두 장이다 — 한 장만 보고 나가지 않게 위에서 먼저 보여준다.
            (단품이면 형제가 1개라 이 줄은 렌더되지 않는다) */}
        {(siblings?.length ?? 0) > 1 && (
          <nav aria-label="장부 고르기" className="mb-4 flex gap-2">
            {(siblings ?? []).map((s) => {
              const active = s.id === result.id;
              return (
                <Link
                  key={s.id}
                  href={`/results/${s.id}`}
                  className="font-myeongjo flex-1 border px-3 py-2.5 text-center text-[13px] font-bold leading-[1.4]"
                  style={{
                    borderColor: active
                      ? isSangun
                        ? "var(--gold-bright, #e8c96a)"
                        : "#c9a8ff"
                      : isSangun
                        ? "rgba(232,201,106,0.22)"
                        : "rgba(150,90,255,0.28)",
                    color: active
                      ? isSangun ? "var(--gold-bright, #e8c96a)" : isJiknyeo ? "#d9c7e8" : "#c9a8ff"
                      : isSangun ? "rgba(232,201,106,0.55)" : isJiknyeo ? "rgba(217,199,232,0.55)" : "#9a8cd0",
                    background: active ? (isSangun ? "rgba(232,201,106,0.08)" : isJiknyeo ? "rgba(199,176,236,0.12)" : "rgba(150,90,255,0.12)") : "transparent",
                  }}
                >
                  {nameBySlug.get(s.product_slug) ?? "풀이"}
                </Link>
              );
            })}
          </nav>
        )}

        {isGuisin && <ResultReadLook slug="guisin-saju" />}
        {isGuisin ? (
          guisinLookParam === "hp" ? (
            <GuisinResultHp view={view} markdown={result.interpretation_md} reading={guisinReading}
              name={savedInput?.name ?? null} chartRows={rawAnalysis ? buildChartRows(rawAnalysis) : []}
              recordedAt={result.created_at as string | null} />
          ) : (
            <GuisinResult view={view} markdown={result.interpretation_md} reading={guisinReading}
              name={savedInput?.name ?? null} chartRows={rawAnalysis ? buildChartRows(rawAnalysis) : []}
              recordedAt={result.created_at as string | null} />
          )
        ) : isJiknyeo ? (
          /* 직녀 전용 조판 — 티저에서 잠근 12칸 달력을 여기서 전부 연다.
             등급은 gradeMonths 한 곳에서만 나와 티저와 절대 어긋나지 않는다. */
          <JiknyeoResult
            view={view}
            markdown={result.interpretation_md}
            name={savedInput?.name ?? null}
            chartRows={rawAnalysis ? buildChartRows(rawAnalysis) : []}
            inyeon={
              rawAnalysis
                ? computeInyeonFacts(
                    rawAnalysis,
                    (savedInput?.gender as "male" | "female" | null) ?? "female",
                    parseProfileTags(savedInput?.concerns ?? []).partnerSex,
                  )
                : null
            }
            isMarriage={slug === "marriage-saju"}
            isReunion={isReunion}
            // 장 제목 옆 한자 근거 배지 — 재회 10장에만 단다(청월당 목차 공식).
            badges={isReunion ? REUNION_CHAPTER_BADGES : undefined}
            reviewOrderId={ownerId ? result.order_id : null}
            recordedAt={result.created_at as string | null}
          />
        ) : isSangun ? (
          /* 산군은 전용 조판 — 결제 직전까지 쌓은 검정+금 세계관을 결과지가 이어받는다.
             달력 표의 값은 프롬프트에 들어간 확정값과 같은 계산에서 온다(본문과 표가 어긋나면 끝). */
          <SangunResult
            view={view}
            markdown={result.interpretation_md}
            name={savedInput?.name ?? null}
            chartRows={rawAnalysis ? buildChartRows(rawAnalysis) : []}
            wealth={rawAnalysis ? computeWealthFacts(rawAnalysis) : null}
            inyeon={
              rawAnalysis
                ? computeInyeonFacts(
                    rawAnalysis,
                    (savedInput?.gender as "male" | "female" | null) ?? "male",
                    parseProfileTags(savedInput?.concerns ?? []).partnerSex,
                  )
                : null
            }
            wealthYears={rawAnalysis ? computeWealthYears(rawAnalysis) : null}
            daeunTimeline={rawAnalysis ? computeDaeunTimeline(rawAnalysis) : null}
            prescription={rawAnalysis ? computePrescription(rawAnalysis) : null}
            reviewOrderId={ownerId ? result.order_id : null}
            recordedAt={result.created_at as string | null}
            /* 손님이 적어 온 물음 — 프롤로그 차례에서 되비춘다(「내 고민 어디서 답하나」를 먼저 없앤다).
               [프로필] 태그는 고민이 아니라 상황 정보(스토리 선택지 수집)라 걸러 낸다. */
            concern={
              (savedInput?.concerns ?? []).filter((c: string) => !c.startsWith("[프로필]")).join(", ") || null
            }
          />
        ) : (
          <>
            {/* 한눈 요약 — 일간·원국·오행·영역별·대운·조언 + 목차(상세 풀이 포함) */}
            <ResultScroll view={view} embedded extraToc={[{ label: "상세 풀이 전문", href: "#sec-detail" }]} recordedAt={result.created_at as string | null} />

            {/* 상세 풀이 — LLM 전문(챕터별 카드) */}
            <div id="sec-detail" className="mt-5" style={{ scrollMarginTop: 14 }}>
              <div className="mb-3 px-1" style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".06em", color: "#c9a8ff" }}>
                {displayName} · 상세 풀이
              </div>
              <ResultChapters markdown={result.interpretation_md} />
            </div>
          </>
        )}

        <p className="mt-5 text-center" style={{ fontSize: 11, color: isGuisin ? "#5a5a5a" : isSangun ? "rgba(232,201,106,0.42)" : isJiknyeo ? "rgba(217,199,232,0.45)" : "#9a8cd0" }}>
          적어주신 정보는 사주 계산과 결과지 만드는 데만 사용됩니다.
        </p>

        {/* 추가질문권 — 다른 상품으로 넘기기 전에 '같은 상담을 이어가는' 업셀을 먼저 둔다.
            문턱이 제일 낮고(5,000원), 무당 컨셉에서는 '복채를 더 내고 하나 더 묻는' 것이라 세계관 그대로다. */}
        {/* 답례 질문권이 있으면 가격이 없어도(상품을 내려도) 블록을 세운다 —
            이미 준 권리는 상품 판매 여부와 상관없이 쓸 수 있어야 한다. */}
        {(questionPrice != null || hasFreeCredit) && (
          <ExtraQuestions
            resultId={result.id}
            price={questionPrice}
            freeCredit={hasFreeCredit}
            answered={(extraQuestions ?? []).map((q) => ({
              id: q.id as string,
              question: (q.question as string) ?? "",
              answer_md: (q.answer_md as string) ?? null,
            }))}
            tone={isSangun || isGuisin ? "sangun" : "saju"}
          />
        )}

        {crossSellInput && crossSellProducts.length > 0 && (
          <CrossSell
            products={crossSellProducts}
            input={crossSellInput}
            signal={crossSellSignal}
            email={realEmail((order as { guest_email?: string | null } | null)?.guest_email)}
            tone={isSangun || isGuisin ? "sangun" : "saju"}
          />
        )}
      </div>
    </div>
  );
}
