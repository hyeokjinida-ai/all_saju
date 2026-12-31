import { createServiceClient } from "@/lib/supabase/server";
import { worldOfSlug, type World } from "@/lib/world";
import { SuccessClient, type GradeWaitUpsell } from "./success-client";
import { GRADE_PAID_SLUG } from "@/lib/saju-grade/shared-flow";
import { GRADE_WEALTH_SKU } from "@/lib/saju/grade-upsell";
import { dosaFor } from "@/lib/saju-grade/paid/art";
import { isEmailConfigured } from "@/lib/email";
import { EMAIL_LATER_SLUGS, realEmail } from "@/lib/no-email";
import { hasGradeWealthAddon, isFamilyReading, ownWealthOrder } from "@/lib/saju/grade-wealth-addon";

/** wealthIncluded = W63 등급 묶음 주문(결제 화면에서 「재물운 같이」) — 재물운 추가 판매 카드 대신 「재물운 보기」 */
type OrderLook = { world: World | null; slug: string | null; dosa: "m" | "f" | null; name: string | null; upsell: GradeWaitUpsell | null; askEmail: boolean; wealthIncluded: boolean; wealthOwn: boolean };

// 결제 후 대기 화면의 세계관을 **서버에서** 정한다 (2026-09-07).
//
// 토스 리다이렉트가 주는 건 paymentKey·orderId·amount 뿐이라 상품이 안 실려 온다.
// 그래서 예전엔 결제 시작점이 sessionStorage 에 심어 둔 slug 를 브라우저에서 읽었는데,
// 그 읽기는 하이드레이션 뒤에야 돌아서 **첫 페인트가 무조건 기본 화면**이었다.
// 운영 실측(390px · 4G · CPU 4배): 결제 직후 보라 나경반 + 존댓말이 2.7초.
// 재회·번들은 아예 분기가 없어 대기 내내 그랬다.
//
// 주문은 결제 **전**에 만들어지므로(`/api/orders/create`) 주문번호만 있으면 상품을 알 수 있다.
// 조회가 어떤 이유로든 실패하면 null 로 흘려보낸다 — 클라이언트가 sessionStorage 로 한 번 더
// 시도하고, 그것도 없으면 기본 화면. **결제 승인 자체는 이 조회와 무관하다.**
//
// ⚠ 조인을 쓰지 않는 이유는 confirm 라우트와 같다: 생성 타입의 Relationships 가 비어 있어
//    `products(slug)` 가 타입 단계에서 깨진다. id 로 한 건 더 읽는 편이 싸고 안전하다.
async function worldOfOrder(orderId?: string): Promise<OrderLook | null> {
  if (!orderId) return null;
  try {
    const service = createServiceClient();
    const { data: order } = await service
      .from("orders")
      .select("id, product_id, guest_email, user_id")
      .eq("order_id", orderId)
      .maybeSingle();
    if (!order?.product_id) return null;
    const { data: product } = await service
      .from("products")
      .select("slug")
      .eq("id", order.product_id)
      .maybeSingle();
    const slug = product?.slug ?? null;
    // 사주 등급(공용 주문 흐름)은 대기 화면이 도사 컷을 쓴다 — 도사는 손님 성별의 반대(무료 웹툰과 같은 규칙).
    let dosa: "m" | "f" | null = null;
    let name: string | null = null;
    let upsell: GradeWaitUpsell | null = null;
    let wealthIncluded = false;
    let wealthOwn = false; // 12/26 세트 — 재물운은 산 손님 것
    // 재물운(사주 등급 추가 상품) — 대기 화면도 도사 컷과 손님 이름을 쓴다(W28). 재물운 카드는 없다.
    if (slug === GRADE_WEALTH_SKU) {
      const { data: input } = await service
        .from("saju_inputs")
        .select("name, gender")
        .eq("order_id", order.id)
        .maybeSingle();
      dosa = dosaFor(input?.gender);
      name = input?.name?.trim() || null;
    }
    if (slug === GRADE_PAID_SLUG) {
      const { data: input } = await service
        .from("saju_inputs")
        .select("name, gender, birth_date, birth_time, time_unknown, calendar, concerns")
        .eq("order_id", order.id)
        .maybeSingle();
      dosa = dosaFor(input?.gender);
      name = input?.name ?? null;
      // W63 재물운까지 같이 산 주문은 재물운을 또 권하지 않는다 — 대신 「재물운 보기」(등급 풀이 다음에 열림).
      wealthIncluded = hasGradeWealthAddon((input as { concerns?: string[] | null } | null)?.concerns);
      wealthOwn = !!ownWealthOrder((input as { concerns?: string[] | null } | null)?.concerns);
      // 재물운 카드는 사주 등급 주문일 때만. 회원 주문은 이메일 없이 계정으로 받는다.
      const member = !!(order as { user_id?: string | null }).user_id;
      const email = realEmail((order as { guest_email?: string | null }).guest_email);
      // 12/31 — 가족 풀이(자식·식구 것) 주문은 결제 대기 화면에도 재물운 카드를 안 둔다(결과지와 같은 기준, 카드 글이 본인에게 하는 말).
      const family = isFamilyReading((input as { concerns?: string[] | null } | null)?.concerns);
      if (!wealthIncluded && !family && input?.birth_date && (input.gender === "male" || input.gender === "female")) {
        upsell = {
          input: { name: input.name, birthDate: input.birth_date, birthTime: input.birth_time, timeUnknown: input.time_unknown,
            gender: input.gender, calendar: input.calendar === "lunar" ? "lunar" : "solar" },
          email: member ? null : email,
          member,
        };
      }
    }
    // 이메일을 아직 안 받은 비회원이면 대기 화면이 묻는다(12/23 — 결제 앞에서 뒤로 옮김).
    const askEmail = !order.user_id && !!slug && EMAIL_LATER_SLUGS.includes(slug) && !realEmail(order.guest_email);
    return { world: worldOfSlug(slug), slug, dosa, name, upsell, askEmail, wealthIncluded, wealthOwn };
  } catch {
    // 키 누락·네트워크 등 — 화면은 폴백으로 서고 결제 흐름은 그대로 간다
    return null;
  }
}

// 토스가 준 파라미터도 여기서 읽어 내려 준다.
//
// ⚠ 클라이언트가 useSearchParams() 를 쓰면 <Suspense> 경계가 필요한데, 서버 컴포넌트
//    아래에서는 그 경계가 **끝내 안 닫힌다** — 대기 화면만 뜬 채 결제 승인 요청이 영영
//    안 나갔다(2026-09-07 실측: 10초가 지나도 confirm 0건 · 진행바도 8%에서 멈춤).
//    어차피 여기서 orderId 를 읽고 있으니 셋 다 props 로 넘겨 훅 자체를 없앤다.
export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ paymentKey?: string; orderId?: string; amount?: string }>;
}) {
  const { paymentKey, orderId, amount } = await searchParams;
  const look = await worldOfOrder(orderId);
  // 결과 메일 약속은 실제로 보낼 수 있을 때만(RESEND_API_KEY + EMAIL_FROM)
  const emailReady = isEmailConfigured() && !!process.env.EMAIL_FROM;
  return (
    <SuccessClient
      world={look?.world ?? null}
      productSlug={look?.slug ?? null}
      dosa={look?.dosa ?? null}
      customerName={look?.name ?? null}
      gradeUpsell={look?.upsell ?? null}
      gradeWealthIncluded={!!look?.wealthIncluded}
      gradeWealthOwn={!!look?.wealthOwn}
      askEmail={emailReady && !!look?.askEmail}
      paymentKey={paymentKey}
      orderId={orderId}
      amount={amount}
    />
  );
}
