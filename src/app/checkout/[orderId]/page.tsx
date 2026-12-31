import { realEmail } from "@/lib/no-email";
import { notFound, redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { CheckoutForm } from "@/components/checkout/ContactFields";
import { PriceExposure } from "@/components/checkout/PriceExposure";
import { TrustStrip } from "@/components/saju/TrustStrip";
import { LoginNudge } from "@/components/checkout/LoginNudge";
import { formatKRW } from "@/lib/utils";
import { MEMBER_DISCOUNT } from "@/lib/pricing";
import { claimPendingOrder } from "@/lib/claim-pending-order";
import { worldOfSlug, worldClass, worldBg } from "@/lib/world";
import { directPayReady } from "@/lib/toss/keys";
import { checkoutRetryPath } from "@/lib/checkout-recovery";
import { GRADE_WEALTH_SKU } from "@/lib/saju/grade-upsell";
import { canHaveAddon, hasGradeWealthAddon } from "@/lib/saju/grade-wealth-addon";
import { GRADE_PAID_SLUG } from "@/lib/saju-grade/shared-flow";
import { gradeReceipt } from "@/lib/saju-grade/receipt";
import { EasyPayLine } from "@/components/checkout/EasyPayLine";

export const metadata = { title: "결제" };

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ claim?: string }>;
}) {
  const { orderId } = await params;
  const { claim } = await searchParams;
  const service = createServiceClient();

  const { data: order } = await service
    .from("orders")
    .select("id, order_id, amount, status, user_id, guest_email, product_id")
    .eq("order_id", orderId)
    .maybeSingle();

  if (!order) notFound();
  if (order.user_id) {
    const { data: { user } } = await (await createClient()).auth.getUser();
    if (!user) redirect(`/login?redirect=${encodeURIComponent(`/checkout/${orderId}`)}`);
    if (user.id !== order.user_id) notFound();
  }
  if (order.status === "paid") {
    // 패키지 주문은 결과지가 여러 장이라 maybeSingle() 이 터진다 — 먼저 만들어진 것으로 보낸다.
    const { data: results } = await service
      .from("saju_results")
      .select("id")
      .eq("order_id", order.id)
      .order("created_at", { ascending: true })
      .limit(1);
    if (results?.[0]) redirect(`/results/${results[0].id}`);
    const refreshPath = checkoutRetryPath(orderId);
    return (
      <div className="mx-auto max-w-md px-5 py-16 text-center">
        <h1 className="text-xl font-bold">결제 완료</h1>
        <p className="mt-4 leading-relaxed">
          결제는 완료되었습니다. 결과를 준비하고 있습니다. 다시 결제하지 마세요.
        </p>
        {refreshPath && (
          <a href={refreshPath} className="mt-6 inline-block rounded-md border border-hairline px-5 py-3">
            결과 준비 상태 다시 확인
          </a>
        )}
      </div>
    );
  }

  // ── 로그인하고 돌아온 손님: 게스트 주문을 회원 주문으로 이관 ──────────────
  // 결제 직전 미끼(LoginNudge)로 로그인 → `?claim=1` 로 여기 떨어진다.
  // 같은 order_id 를 유지한 채 주인과 금액만 바꾸고, 쿼리를 떼서 다시 들어온다
  // (새로고침·뒤로가기로 이관이 두 번 돌지 않게).
  if (claim && order.status === "pending" && !order.user_id) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await claimPendingOrder(service, order, user.id);
    }
    redirect(`/checkout/${orderId}`);
  }

  // slug: 결제 후 success 대기 화면 테마(산군 등) 판별용 — TossWidget 이 sessionStorage 에 심는다.
  const isMember = !!order.user_id;
  const [{ data: product }, compareAt, memberPhone, savedContact] = await Promise.all([
    service.from("products").select("name, slug").eq("id", order.product_id).single(),
    (async () => {
      try {
        const { data: up } = await service.from("products").select("compare_at_price").eq("id", order.product_id).maybeSingle();
        return (up as { compare_at_price?: number | null } | null)?.compare_at_price ?? null;
      } catch {
        return null;
      }
    })(),
    isMember
      ? service.from("profiles").select("phone").eq("id", order.user_id!).maybeSingle().then(({ data: prof }) => (prof?.phone as string | null) ?? null)
      : Promise.resolve(null),
    (async () => {
      try {
        const { data: contact, error } = await service.from("orders").select("phone, marketing_opt_in").eq("id", order.id).abortSignal(AbortSignal.timeout(1000)).maybeSingle();
        if (error || !contact || typeof contact.marketing_opt_in !== "boolean") return null;
        return { phone: typeof contact.phone === "string" ? contact.phone.replace(/\D/g, "") || null : null, marketingOptIn: contact.marketing_opt_in };
      } catch {
        return null;
      }
    })(),
  ]);

  const customerKey = order.user_id ?? `guest_${order.id}`;
  const email = realEmail(order.guest_email);


  // ── 결제 화면은 영수증이다 (2026-08-23, 레퍼런스 4곳 실측) ─────────────────
  // 청월당·타이트·음양관 결제 화면에 **캐릭터 대사·가격 앵커·환불 문장이 하나도 없다.**
  // 설득은 티저에서 끝나고, 여기는 상품명 · 정가 취소선 · 할인 · 결제금액 · 결제수단 · 버튼뿐이다.
  // 전엔 산군이 「이제 복채 얘기를 하자 / 신당에 몸소 들면 5만~20만」 같은 문장을 달고 있었고
  // 직녀도 그걸 따라 붙였는데, 형님 「말할 필요 없는 말」「다른 데만큼만 해」로 걷어냈다.
  // 세계관은 **색으로만** 이어간다(.world-* 스킨) — 글은 다른 데만큼.
  const slug = product?.slug ?? ""; // 아래 한 줄 설명(desc) 표에서도 쓴다
  // 재회(견우)도 같은 밤 무대 색을 쓴다 — world-jiknyeo 는 그림이 아니라 **색 토큰**이다.
  // 판정은 lib/world.ts 한 곳에서만 한다: 여기와 결제 후 대기 화면이 규칙을 따로 들고 있다가
  // 대기 화면만 재회·번들을 못 알아보는 병이 났다(2026-09-07).
  const world = worldOfSlug(slug);
  const bg = worldBg(world);
  const directPay = directPayReady();

  // ── 영수증 산수 ────────────────────────────────────────────────
  // ⚠ 판매가를 상품 테이블에서 다시 읽어 계산하지 않는다. 주문을 만든 뒤 가격을 바꾸면
  //    영수증과 실제 청구액이 갈라지기 때문이다. **order.amount(실제 청구액)에서 거꾸로** 세운다.
  //      회원할인 전 금액 = order.amount + (회원이면 1,900)
  //      상시할인       = 정가 − 회원할인 전 금액
  //    정가(compare_at_price)는 0010 컬럼이라 따로 읽고, 없으면 할인 줄이 조용히 빠진다.
  // 재물운 단품은 견적 고정가(14,900원)라 회원 할인을 얹지 않았다 — 영수증에도 할인 줄을 세우지 않는다.
  const fixedPrice = slug === GRADE_WEALTH_SKU;
  // 등급 + 재물운을 한 주문으로 고른 손님이 카드 실패 뒤 여기로 오면, 영수증에도 두 권이라고 적는다.
  const { data: bundleInput } = canHaveAddon(product)
    ? await service.from("saju_inputs").select("concerns").eq("order_id", order.id).maybeSingle()
    : { data: null };
  const withWealth = hasGradeWealthAddon((bundleInput as { concerns?: string[] | null } | null)?.concerns);
  // 12/31 ④ 사주 등급은 만들 때 회원 할인을 안 받는다 — 금액을 등급 값(정가·쿠폰) + 재물운으로 나눠 세운다(lib/saju-grade/receipt.ts).
  //   회원이 34,900원에 만든 주문 = 34,900원, 로그인해 33,000원이 된 주문 = 34,900 − 1,900. 나눠지지 않으면 아래 공용 셈 그대로.
  const gradeBill = slug === GRADE_PAID_SLUG ? gradeReceipt({ amount: order.amount, isMember, withWealth }) : null;
  const memberOff = gradeBill ? gradeBill.memberOff : isMember && !fixedPrice ? MEMBER_DISCOUNT : 0;
  const baseCharge = order.amount + memberOff; // 회원할인 전 = 그 시점의 판매가
  const listPrice = gradeBill ? gradeBill.listPrice : compareAt != null && compareAt > baseCharge ? compareAt : baseCharge;
  const saleOff = listPrice - baseCharge; // 상시할인
  const salePct = saleOff > 0 ? Math.round((saleOff / listPrice) * 100) : 0;
  const totalOff = listPrice - order.amount; // 배너에 쓸 총 할인

  // 이름은 줄표 앞까지(운영 DB 이름에 설명이 붙어 있다: "직녀 연애사주 — 만나는 달")
  const name = (product?.name ?? "사주 상품").split(/\s—\s|\s-\s/)[0].trim();
  // 한 줄 설명 — 티저·랜딩이 쓰는 분량 표기와 같은 말. 없는 상품은 비운다.
  const desc: Record<string, string> = {
    "sangun-sinjeom": "장부 열한 장 · 앞으로 12개월",
    "inyeon-saju": "열두 달 예보 · 내 고민 답변",
    "marriage-saju": "결혼하는 해와 달 · 내 고민 답변",
    [GRADE_WEALTH_SKU]: "8부 · 돈 들어오는 달 · 크게 벌리는 해",
  };

  const Row = ({ k, v, sub, strong, accent }: { k: React.ReactNode; v: React.ReactNode; sub?: string; strong?: boolean; accent?: boolean }) => (
    <div className={`flex justify-between gap-4 ${world === "sangun" && strong ? "mt-3 border-t border-[#5B5B60] pt-4 pb-3" : "py-3"} ${world === "sangun" ? "items-center" : "items-start"} ${world === "sangun" && accent ? "text-[#E87964]" : ""}`}>
      <div className="min-w-0">
        <p className={`${world === "sangun" && !strong ? "text-[13px]" : "text-[15px]"} ${strong ? "font-bold text-bone" : world === "sangun" && accent ? "" : "text-bone-soft"}`}>{k}</p>
        {sub && <p className="mt-0.5 text-[12px] text-bone-faint">{sub}</p>}
      </div>
      <p className={`shrink-0 tabular-nums ${strong && world === "sangun" ? "text-[18px]" : "text-[15px]"} ${strong ? "font-bold text-bone" : world === "sangun" && accent ? "" : "text-bone-soft"}`}>{v}</p>
    </div>
  );

  return (
    <div className={`${worldClass(world)} min-h-screen ${world === "sangun" ? "font-sans [--bone:#FFFFFF] [--bone-soft:#BDBDC2] [--bone-faint:#939397] [--gold:#E87964] [--gold-bright:#E87964] [--gold-soft:#BDBDC2] [--gold-pale:#2C1B18] [--gold-line:#5B5B60]" : ""}`} style={{ background: world === "sangun" ? "#111111" : bg }}>
      {/* py-10 → py-7: 결제 버튼을 폰 첫 화면(844) 안으로 올리기 위한 여백 절약(2026-09-20 ㉯-1) */}
      <div className="mx-auto max-w-md px-5 py-7">
        {/* 산군은 반말 세계다. 여기서 「결제 안내」로 받으면 신당이 갑자기 쇼핑몰이 된다(2026-09-08).
            ⚠ 바꾸는 건 **제목과 CTA 뿐**이다 — 금액·동의·연락처·토스·환불은 현실 언어로 남긴다.
            캐릭터의 말과 사업자의 약속은 섞으면 둘 다 약해진다. */}
        <h1 className={`${world === "sangun" ? "font-sans text-left text-[20px] font-bold" : "font-myeongjo text-center text-[17px] font-bold"} text-bone`}>
          {world === "sangun" ? "결제 안내" : `${name} 결제 안내`}
        </h1>

        {/* 총 할인 배너 — 타이트 결제 모달의 「총 13,200원 할인받았어요!」 자리 */}
        {totalOff > 0 && (
          <p
            className={`mt-4 w-fit text-[13px] ${world === "sangun" ? "rounded-full px-3 py-2 font-bold" : "mx-auto rounded-full px-4 py-1.5 font-bold"}`}
            style={{ background: world === "sangun" ? "#2C1B18" : "var(--gold-pale)", color: world === "sangun" ? "#FFFFFF" : "var(--gold-bright)" }}
          >
            총 <span className={world === "sangun" ? "text-[#E87964]" : undefined}>{formatKRW(totalOff)}</span> 할인받았어요
          </p>
        )}

        <div className={`mt-5 ${world === "sangun" ? "" : "divide-y divide-hairline border-y border-hairline"}`}>
          <Row k={withWealth ? `${name} + 재물운` : name} sub={desc[slug]} v={formatKRW(listPrice)} />
          {saleOff > 0 && (
            <Row
              k={
                <>
                  지금 결제 시 할인 <span className={`ml-1 text-[12px] ${world === "sangun" ? "text-[#E87964]" : "text-bone-faint"}`}>-{salePct}%</span>
                </>
              }
              v={`-${formatKRW(saleOff)}`}
              accent
            />
          )}
          {memberOff > 0 && <Row k="회원 할인" v={`-${formatKRW(memberOff)}`} accent />}
          <PriceExposure slug={slug} basePrice={baseCharge} displayedAmount={order.amount}
            isMember={isMember} stage="checkout" orderId={order.order_id}>
            <Row k="결제금액" v={formatKRW(order.amount)} strong />
          </PriceExposure>
        </div>

        {/* 티저 유료 CTA 가 「19,900원 내고 장부 전체 열기」인데 결제 버튼만 「결제하기」라
            손님 머릿속 행동이 「장부 열기 → 결제하기 → 장부」로 끊겼다. 같은 말로 잇는다.
            금액은 그대로 앞에 세워 둔다 — 무엇을 내는지 한 번도 안 놓치게. */}
        <div className="mt-5">
          <CheckoutForm
            orderId={order.order_id}
            amount={order.amount}
            customerKey={customerKey}
            productName={product?.name ?? "사주 상품"}
            productSlug={product?.slug ?? null}
            customerEmail={email}
            defaultPhone={memberPhone}
            savedContact={savedContact}
            directPay={directPay}
            // W30 — 귀신사주만, 버튼 바로 위 한 줄(결제위젯일 때 켜진 간편결제 셋).
            // W37 — 자체창(운영)이면 한 줄 대신 큰 버튼 묶음(PayMethods EasyPayButtons)이 수단을 직접 보여 준다.
            beforeButton={slug === "guisin-saju" && !directPay ? <EasyPayLine tone="ledger" gap={0} /> : undefined}
            ctaLabel={
              world === "sangun"
                ? `${formatKRW(order.amount)} 내고 내 장부 전체 열기`
                : `${formatKRW(order.amount)} 결제하기`
            }
          />
        </div>

        {/* 게스트에게만 — 회원이면 이미 할인을 받았으므로 뜨지 않는다 */}
        {!isMember && !fixedPrice && <LoginNudge orderId={order.order_id} discount={MEMBER_DISCOUNT} />}

        <TrustStrip className="mt-5" />
      </div>
    </div>
  );
}
