import { NextResponse, type NextRequest } from "next/server";
import { nanoid } from "nanoid";
import { z } from "zod";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { capturePurchaseContext } from "@/lib/purchase-tracking";
import { gradeCouponTokenField, gradePriceFor } from "@/lib/saju-grade/coupon";
import { resultInput } from "@/lib/saju-grade/schema";
import { noEmailFor } from "@/lib/no-email";
import { GRADE_PAID_SLUG, gradeSharedFlowEnabled } from "@/lib/saju-grade/shared-flow";
import { GRADE_WEALTH_ADDON } from "@/config/saju-grade-checkout";
import { afterBuyOn, xsellPlaceOf } from "@/config/after-buy";
import { gradeWealthAddonQuote } from "@/lib/saju/grade-upsell";
import { GRADE_FAMILY_TAG, GRADE_WEALTH_ADDON_TAG, ownWealthTag } from "@/lib/saju/grade-wealth-addon";
import { FAMILY_RELATIONS, familyRelationTag } from "@/lib/saju-grade/family-voice";

// 사주 등급 — 공용 주문 만들기(스위치 SAJU_GRADE_15JANG=1 일 때만).
//
// 왜 /api/orders/create 를 안 쓰나: 사주 등급 값은 쿠폰 토큰(24,900)·정가(34,900)를 서버가 검증하고,
// 회원 할인(chargeFor)을 받지 않는다. 공용 라우트의 등급 SKU 분기는 재물운 업셀 작업(W13)이 고치는 중이라
// 같은 블록을 둘이 건드리지 않게 따로 둔다. 만든 주문은 공용 orders·saju_inputs 그대로라
// 승인(/api/orders/confirm)·구매 신호(purchase_tracking)·결과 생성(generate-result)·손익 표가 공용 경로를 탄다.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 주문에 필요한 건 생년월일 여섯 칸뿐이다. 무료 결과 스냅숏(grade·sessionId)은 받지 않는다 —
// 바로결제(direct=1)는 무료 결과를 거치지 않으니 스냅숏이 없고, 결과 숫자는 어차피 서버가 명식에서 다시 계산한다.
// /pay 가 보내는 전체 입력도 그대로 받는다(나머지 칸은 zod 가 버린다).
const birthInput = resultInput.pick({ name: true, birthDate: true, birthTime: true, timeUnknown: true, gender: true, calendar: true });
const body = z.object({
  input: birthInput,
  // 12/23 — 이메일은 결제 뒤 대기 화면에서 받는다(/api/orders/result-email). 배포 전에 열어 둔 화면은 아직 보내므로 받아는 준다.
  email: z.string().trim().email().max(200).optional(),
  // 토큰 하나 또는 여러 개 — 서버가 서명·종류·만료를 보고 할인이 가장 큰 하나로 값을 정한다.
  couponToken: gradeCouponTokenField,
  // W63 「재물운 같이 보기」 체크 — 값은 서버가 정한다. displayedAmount 는 손님 화면에 보인 합계(비교용일 뿐, 청구에 안 쓴다).
  // 12/26 "own" = 가족 풀이를 사는 손님 본인의 재물운(세트 29,900원). 누구 사주인지는 가족 쿠폰 토큰에 적힌 결과지로만 안다.
  addon: z.enum(["wealth", "own"]).optional(),
  displayedAmount: z.number().int().nonnegative().optional(),
  // W70 — 가족 풀이에서 고른 관계(아들·딸·남편·아내·사위·며느리). 가족 풀이 표시(family)가 있을 때만 남기고, 유료 풀이의 부르는 말을 정한다.
  relation: z.enum(FAMILY_RELATIONS).optional(),
  // 12/31 — 가족 카드(for=family)로 들어온 무료 풀이에서 연 결제라는 표시. 주문의 가족 풀이·관계 표시와 세트(own)는 이 표시가 있을 때만 붙는다.
  //   쿠폰 종류로 정하지 않는다 — 가족 쿠폰만 남은 본인 풀이가 가족 말투로 잡히거나, 가족 쿠폰이 만료된 가족 풀이가 본인 말투로 잡히지 않게. 값에는 안 쓴다.
  family: z.literal(true).optional(),
  // 12/30 — 가족 쿠폰을 어느 자리 카드에서 받았나(결과지 끝 큰 카드·작은 줄 …). 구매 장부(purchase_tracking.context)에만 남겨
  // 자식 카드 매출을 두 길 비교·등급 새 손님 수와 따로 센다. 정해진 자리 이름만 남기고, 모르는 값은 버린다(주문은 그대로 — 나이·생일 같은 건 싣지 않는다).
  xsellAt: z.unknown().transform(xsellPlaceOf),
});

const noStore = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: noStore });

function sameOrigin(request: NextRequest): boolean {
  try {
    const origin = new URL(request.headers.get("origin") ?? "");
    const site = process.env.NEXT_PUBLIC_SITE_URL;
    return origin.host === request.headers.get("host") || (!!site && origin.host === new URL(site).host);
  } catch {
    return false;
  }
}

/** 등급 결과지 id → 그 풀이의 주문 uuid(생일이 남아 있을 때만). 세트의 「내 재물운」을 이 사주로 푼다. */
async function gradeOrderOf(service: ReturnType<typeof createServiceClient>, resultId: string): Promise<string | null> {
  const { data: result } = await service.from("saju_results").select("order_id, product_slug").eq("id", resultId).maybeSingle();
  if (!result || result.product_slug !== GRADE_PAID_SLUG) return null;
  const { data: input } = await service.from("saju_inputs").select("birth_date").eq("order_id", result.order_id).maybeSingle();
  return input?.birth_date ? (result.order_id as string) : null;
}

export async function POST(request: NextRequest) {
  if (!gradeSharedFlowEnabled()) return reply({ error: "준비 중입니다." }, 404);
  if (!sameOrigin(request)) return reply({ error: "허용되지 않은 요청입니다." }, 403);
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: "입력 정보를 확인해 주세요." }, 400);
  const { input, email, couponToken, displayedAmount, relation, xsellAt } = parsed.data;

  // 금액은 서버에서만 — 유효한 쿠폰 토큰이면 그 종류의 값(19,900·24,900), 아니면 34,900(기존 /api/saju-grade 와 같은 함수).
  const gradePrice = gradePriceFor(couponToken);
  if (!gradePrice.ok) return reply({ error: gradePrice.error, code: "COUPON_INVALID" }, 403);
  // W63 재물운 같이 — +9,900(묶음 견적). 스위치(GRADE_WEALTH_ADDON)가 꺼져 있으면 묶음을 안 받는다.
  //   12/30 형님 「업셀링 잘 하게」 — 할인 손님(첫 방문·나가기·재방문 쿠폰)도 +9,900을 받는다(after-buy.ts pay).
  //   19,900→29,800 · 24,900→34,800 · 34,900→44,800. 가족 쿠폰(19,900)은 예전대로 「내 재물운」 세트(own)만 받는다.
  //   pay 스위치를 끄면 12/26 규칙(제값 손님만)으로 돌아간다.
  // 12/26 세트("own") — 자식 카드의 가족 쿠폰(19,900)에 「산 손님 본인 재물운」 +10,000 = 29,900. 누구 재물운인지는 가족 쿠폰 토큰에 서명된 등급 결과지로만 안다.
  //   자식 카드 스위치(after-buy.ts family)가 꺼져 있으면 서버도 세트를 안 받는다(이미 받아 둔 쿠폰으로 와도 409 ADDON_OFF — 가족 쿠폰 19,900 등급만은 그대로).
  const own = parsed.data.addon === "own";
  const wantsAddon = !!parsed.data.addon;
  const service = createServiceClient();
  const familyReading = parsed.data.family === true;
  const ownOrder = own && familyReading && afterBuyOn("family") && gradePrice.couponKind === "family" && gradePrice.from ? await gradeOrderOf(service, gradePrice.from) : null;
  const addonAllowed = afterBuyOn("pay") ? gradePrice.couponKind !== "family" : !gradePrice.couponApplied;
  const quote = gradeWealthAddonQuote(gradePrice.amount, own ? !!ownOrder && "own" : wantsAddon && GRADE_WEALTH_ADDON && addonAllowed);
  // 묶음은 화면에 보인 합계가 서버 합계와 같아야 받는다(위조·옛 값·쿠폰 만료). 다르면 주문을 안 만들고 새 값을 알려 준다.
  // 등급만 사는 주문은 예전처럼 화면 값을 안 받는다 — 결제창은 응답 금액(서버 값)으로 열린다.
  if (wantsAddon && (!quote.addon || displayedAmount !== quote.total)) {
    return reply({
      error: quote.addon ? "금액이 바뀌었어요. 새 금액을 확인하고 한 번만 더 눌러 주세요." : "재물운은 이번 결제에 같이 못 담아요. 등급 풀이만 결제할 수 있어요.",
      code: quote.addon ? "PRICE_MISMATCH" : "ADDON_OFF", amount: quote.total, grade: quote.grade, addon: quote.addon,
    }, 409);
  }
  const price = { amount: quote.total };
  // 12/30 — 자식 카드로 온 가족 주문은 구매 장부에 표시를 남긴다(보고서가 두 길·새 손님 수에서 빼고 「산 뒤 카드」 칸에 센다).
  const xsell = gradePrice.couponKind === "family" ? { xsell: "family", ...(xsellAt ? { xsellAt } : {}) } : undefined;

  const [{ data: { user } }, { data: product }] = await Promise.all([
    createClient().then((s) => s.auth.getUser()),
    service.from("products").select("id, slug").eq("slug", GRADE_PAID_SLUG).maybeSingle(),
  ]);
  if (!product) return reply({ error: "결제 준비 중입니다. 잠시 후 다시 시도해 주세요.", code: "PRODUCT_MISSING" }, 503);

  const inputRow = {
    name: input.name.trim() || null,
    birth_date: input.birthDate,
    birth_time: input.timeUnknown || !/^\d{2}:\d{2}$/.test(input.birthTime) ? null : input.birthTime,
    time_unknown: input.timeUnknown || !/^\d{2}:\d{2}$/.test(input.birthTime),
    gender: input.gender,
    calendar: input.calendar,
    // W63 — 묶음 주문 표시(서버만 쓴다). 결과 생성·복구·메일이 이 표시를 보고 재물운 풀이를 같이 만든다(grade-wealth-addon.ts).
    concerns: [
      ...(quote.addon ? [ownOrder ? ownWealthTag(ownOrder) : GRADE_WEALTH_ADDON_TAG] : []),
      ...(familyReading ? [GRADE_FAMILY_TAG, ...(relation ? [familyRelationTag(relation)] : [])] : []),
    ] as string[],
  };

  // 이중 결제 방지 — 같은 손님·같은 금액의 30분 안 pending 주문은 다시 쓴다(공용 create 와 같은 규칙).
  // 묶음 합계(44,800·34,800·29,800)와 등급만(34,900·24,900·19,900)은 겹치지 않아, 같은 금액이면 같은 구성이다.
  // 다시 쓸 때도 표시(concerns)를 이번 요청 값으로 덮어써 금액과 표시가 어긋나지 않게 한다.
  // 이메일 없는 비회원은 같은 손님인지 알 수 없어 새로 만든다 — 남의 주문을 덮어쓰지 않게.
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const same = user ? { by: "user_id", value: user.id } as const : email ? { by: "guest_email", value: email } as const : null;
  let pendingQuery = service.from("orders").select("id, order_id, amount")
    .eq("product_id", product.id).eq("status", "pending").eq("amount", price.amount)
    .eq(same?.by ?? "guest_email", same?.value ?? "")
    .gte("created_at", since).order("created_at", { ascending: false }).limit(1);
  if (!user) pendingQuery = pendingQuery.is("user_id", null);
  const { data: existing, error: pendingError } = same ? await pendingQuery.maybeSingle() : { data: null, error: null };
  if (pendingError) return reply({ error: "기존 주문을 확인하지 못했습니다. 다시 시도해 주세요." }, 503);
  if (existing) {
    const { error } = await service.from("saju_inputs").update(inputRow).eq("order_id", existing.id);
    if (error) return reply({ error: "사주 정보를 저장하지 못했습니다. 다시 시도해 주세요." }, 503);
    // 회원이 이메일을 고쳐 적고 다시 누른 경우 — 결과 메일은 마지막에 적은 주소로 간다(비회원은 이 주소로 찾은 주문이라 같다).
    if (user && email) await service.from("orders").update({ guest_email: email }).eq("id", existing.id);
    await capturePurchaseContext(service, request, existing.id, false, undefined, xsell);
    return reply({ orderId: existing.order_id, amount: existing.amount, addon: quote.addon });
  }

  const orderId = `ord_${nanoid(20)}`;
  const { data: order, error: orderErr } = await service.from("orders").insert({
    order_id: orderId, user_id: user?.id ?? null,
    // 회원은 계정 주소로 메일을 받는다. 비회원은 결제 뒤에 적는다 — 그때까지는 표시 주소(no-email.ts).
    guest_email: email ?? (user ? null : noEmailFor(orderId)), product_id: product.id, amount: price.amount, status: "pending",
  }).select("id").single();
  if (orderErr || !order) return reply({ error: "주문을 만들지 못했습니다. 다시 시도해 주세요." }, 500);

  const { error: inputErr } = await service.from("saju_inputs").insert({ order_id: order.id, ...inputRow });
  if (inputErr) {
    await service.from("orders").delete().eq("id", order.id);
    return reply({ error: "사주 정보를 저장하지 못했습니다. 다시 시도해 주세요." }, 500);
  }
  await capturePurchaseContext(service, request, order.id, false, { id: order.id, order_id: orderId, status: "pending" }, xsell);
  return reply({ orderId, amount: price.amount, addon: quote.addon });
}
