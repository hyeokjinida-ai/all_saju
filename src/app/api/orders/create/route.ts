import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { nanoid } from "nanoid";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { MIN_CHARGE, chargeFor } from "@/lib/pricing";
import { CTA_COOKIE } from "@/lib/cta-experiment";
import { GATE_COOKIE } from "@/lib/gate-experiment";
import { DETAIL_COOKIE } from "@/lib/detail-experiment";
import { recordGateOrder } from "@/lib/gate-order-attribution";
import { capturePurchaseContext } from "@/lib/purchase-tracking";
import { EMAIL_LATER_SLUGS, noEmailFor } from "@/lib/no-email";
import { mgPack, mgPickedSlugs } from "@/config/myeonggwa";
import { mgSwitchOn } from "@/lib/mg-sale";
import { gradeRequestQuote, GRADE_SINGLE_SKU, GRADE_WEALTH_SKU } from "@/lib/saju/grade-upsell";
import { afterBuyOn, xsellPlaceOf } from "@/config/after-buy";
import { guisinBuyerAmount } from "@/lib/saju-grade/coupon";
import { withoutAddonTags } from "@/lib/saju/grade-wealth-addon";
import { createPreviewOrder, previewEnabled, readPreviewChart, wealthInputSchema, PREVIEW_COOKIE } from "@/lib/saju/wealth-preview-store";

const bodySchema = z.object({
  productId: z.string().uuid(),
  displayedAmount: z.number().int().min(MIN_CHARGE).optional(),
  name: z.string().max(50).optional(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  birthTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable(), // HH:mm 또는 DB time 타입의 HH:mm:ss 둘 다 허용
  timeUnknown: z.boolean(),
  gender: z.enum(["male", "female"]),
  calendar: z.enum(["solar", "lunar"]),
  concerns: z.array(z.string().max(500)).max(20),
  email: z.string().email().optional(), // 비회원 결과 수령용
  buyerToken: z.string().max(600).optional(), // 등급 결과지에서 온 손님의 귀신사주 값(서버 서명)
  // 12/30 산 뒤 카드 자리(결과지 끝 큰 카드·작은 줄·가운데·대기 화면). 구매 장부에만 남겨 귀신 광고 매출·재물운 단품 매출과 따로 센다.
  xsellAt: z.unknown().transform(xsellPlaceOf), // 모르는 자리 이름은 버린다(주문은 그대로)
});

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  const timings: Record<string, number> = {};
  async function timed<Value>(name: string, operation: () => PromiseLike<Value>): Promise<Value> {
    const start = Date.now();
    try {
      return await operation();
    } finally {
      timings[name] = Math.max(0, Date.now() - start);
    }
  }
  const respond = (body: unknown, status = 200) => {
    timings.total = Math.max(0, Date.now() - startedAt);
    return NextResponse.json(body, { status, headers: {
      "Cache-Control": "no-store",
      "Server-Timing": Object.entries(timings).map(([name, duration]) => `${name};dur=${duration}`).join(", "),
    } });
  };
  const rawBody: unknown = await request.json().catch(() => null);
  const quote = gradeRequestQuote(rawBody, request.url);
  // 재물운 단품: 상품은 slug 로 서버가 고르고, 금액은 견적(quote.price) 그대로 — 회원 할인을 얹지 않는다.
  let fixedCharge: { productId: string; amount: number } | null = null;
  if (quote) {
    if (quote.conflict) return respond({ code: "SKU_CONFLICT", error: "상품 선택을 다시 확인해 주세요." }, 400);
    const raw = rawBody && typeof rawBody === 'object' ? rawBody as Record<string, unknown> : {};
    if (raw.displayedAmount !== quote.price) {
      return respond({ code: "PRICE_MISMATCH", error: "금액이 변경되었어요. 새 금액을 확인해 주세요.", quote }, 409);
    }
    if (previewEnabled()) {
      const input = wealthInputSchema.safeParse(raw);
      if (!input.success) return respond({ error: "생년월일과 시각을 확인해 주세요." }, 400);
      const snapshot = await readPreviewChart(input.data);
      if (!snapshot) return respond({ error: "먼저 명식을 분석해 주세요." }, 409);
      const order = await createPreviewOrder(snapshot, quote.sku, quote.price, request.cookies.get(PREVIEW_COOKIE)?.value);
      const response = respond({ orderId: order.id, amount: order.amount, preview: true,
        redirect: quote.sku === "saju-grade-wealth" ? `/results/wealth/${order.id}` : '/mypage/orders?preview=1' });
      response.cookies.set(PREVIEW_COOKIE, order.owner, { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === 'https:', path: '/', maxAge: 86400 });
      return response;
    }
    if (quote.sku === GRADE_WEALTH_SKU) {
      // 상품 행(0018 마이그레이션)이 켜져 있을 때만 판다. 꺼져 있거나 DB 를 못 읽으면 예전처럼 503.
      const productId = await activeProductId(GRADE_WEALTH_SKU);
      if (!productId) return respond({ code: "CHECKOUT_NOT_CONFIGURED", error: "현재 결제 접수를 받지 않아요." }, 503);
      // 결제 뒤 만세력 계산이 실패하지 않게 날짜·시각을 여기서 한 번 더 엄격히 본다.
      if (!wealthInputSchema.safeParse(raw).success) return respond({ error: "생년월일과 시각을 확인해 주세요." }, 400);
      fixedCharge = { productId, amount: quote.price };
    } else if (quote.sku !== GRADE_SINGLE_SKU) {
      // Production fulfillment is deliberately not enabled by an unapplied migration.
      return respond({ code: "CHECKOUT_NOT_CONFIGURED", error: "현재 결제 접수를 받지 않아요." }, 503);
    }
  }
  const parsed = bodySchema.safeParse(fixedCharge && rawBody && typeof rawBody === "object"
    ? { ...(rawBody as Record<string, unknown>), productId: fixedCharge.productId } : rawBody);
  if (!parsed.success) {
    return respond({ error: "잘못된 요청입니다", details: parsed.error.flatten() }, 400);
  }
  const body = parsed.data;

  // 회원이면 계정에, 비회원이면 이메일로 결과를 받는다.
  const service = createServiceClient();
  const [{ data: { user } }, { data: product, error: productErr }] = await timed("lookup", () => Promise.all([
    createClient().then(supabase => supabase.auth.getUser()),
    service.from("products").select("id, slug, price, is_active").eq("id", body.productId).maybeSingle(),
  ]));
  const guestEmail = user ? null : body.email?.trim() || null;


  // 가격은 서버에서만 (클라 변조 방지)
  if (productErr || !product || !product.is_active) {
    return respond({ error: "상품을 찾을 수 없습니다" }, 404);
  }
  // 명과학 묶음(12/28): 고른 권 꼬리표(「[권] 평생운,액운」)를 서버에서 검사한다 — 권수·이름이 틀리면 무엇을 쓸지 모른다.
  // 값은 서버 표(config/myeonggwa) 그대로 받는다(회원 1,900원 할인을 얹지 않는다 — 묶음 값이 이미 할인가다).
  const mg = mgPack(product.slug);
  if (mg && !mgSwitchOn()) return respond({ error: "상품을 찾을 수 없습니다" }, 404); // 판매 스위치(lib/mg-sale.ts)
  if (mg && !mgPickedSlugs(product.slug, body.concerns)) {
    return respond({ code: "BAD_PICK", error: `읽을 권을 ${mg.count}권 골라 주세요.` }, 400);
  }
  // 이메일을 결제 뒤에 받는 상품(귀신사주)만 비회원이 이메일 없이 주문한다.
  if (!user && !guestEmail && !EMAIL_LATER_SLUGS.includes(product.slug)) {
    return respond({ error: "로그인 또는 결과 받을 이메일이 필요합니다" }, 400);
  }

  // 12/26 이어 팔기 — 등급 결과지가 서명해 준 표가 있으면 귀신사주를 24,900원에(회원 할인은 안 얹는다).
  // W70 — 표의 끝 = 등급 결제 + 24시간. 지났거나 고친 표는 정가(39,900원)다. 화면이 24,900원을 보였으면(displayedAmount) 아래에서
  // 주문을 만들지 않고 새 값을 알린다(PRICE_CHANGED) — 손님이 모르는 값으로 결제창이 열리지 않는다. 다른 상품에 쓴 표는 거절.
  if (body.buyerToken !== undefined) {
    if (product.slug !== "guisin-saju" || !afterBuyOn("guisin")) {
      return respond({ code: "BUYER_PRICE_EXPIRED", error: "화면을 새로 열고 다시 눌러 주세요." }, 409);
    }
    fixedCharge = { productId: product.id, amount: guisinBuyerAmount(body.buyerToken, product.price) };
  }

  // 12/30 — 산 뒤 카드에서 온 주문 표시(귀신·재물운 단품·명과학). 금액과는 상관없다.
  const xsell = body.xsellAt
    ? { xsell: product.slug === "guisin-saju" ? "guisin" : product.slug === GRADE_WEALTH_SKU ? "wealth" : mg ? "mg" : product.slug, xsellAt: body.xsellAt }
    : undefined;

  // 회원 1,900원 할인(비회원은 정가). 금액은 서버에서만 산정.
  const amount = fixedCharge?.amount ?? (mg ? mg.price : chargeFor(product.price, !!user));
  // 토스 최소 결제금액 방어 — 가격/할인 오설정으로 0원 위젯 에러 방지.
  if (amount < MIN_CHARGE) {
    return respond({ error: "결제 금액이 올바르지 않습니다" }, 400);
  }
  // W70 — 귀신 카드가 보인 값과 서버 값이 다르면(24시간이 지남·고친 표) 만들다 만 주문을 다시 쓰기 전에 먼저 알린다.
  if (body.buyerToken !== undefined && body.displayedAmount !== undefined && body.displayedAmount !== amount) {
    return respond({ code: "PRICE_CHANGED", amount, error: "24시간이 지나 값이 바뀌었어요. 새 값을 보고 다시 눌러 주세요." }, 409);
  }

  const inputRow = {
    name: body.name ?? null,
    birth_date: body.birthDate,
    birth_time: body.birthTime,
    time_unknown: body.timeUnknown,
    gender: body.gender,
    calendar: body.calendar,
    // W63 — 묶음 표시(「같이 받는 풀이: 재물운」)는 손님이 못 넣는다(등급 결제 화면 서버만 쓴다)
    concerns: withoutAddonTags(body.concerns),
  };

  // 이중 결제 방지 — 같은 사용자/게스트 + 상품의 최근(30분) pending 주문이 있으면 재사용(새 주문 X).
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  // 이메일 없는 비회원은 같은 손님인지 알 수 없어 새로 만든다(화면이 방금 만든 주문을 기억해 다시 쓴다).
  const samePerson = !!user || !!guestEmail;
  let pendingQuery = service
    .from("orders")
    .select("id, order_id, amount")
    .eq("product_id", product.id)
    .eq("status", "pending")
    .eq(user ? "user_id" : "guest_email", user ? user.id : (guestEmail as string))
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1);
  if (!user) pendingQuery = pendingQuery.is("user_id", null);
  if (body.buyerToken) pendingQuery = pendingQuery.eq("amount", amount); // 정가로 만들다 만 주문을 다시 쓰지 않는다
  const { data: existing, error: pendingError } = samePerson
    ? await timed("pending", () => pendingQuery.maybeSingle()) : { data: null, error: null };
  if (pendingError) {
    return respond({ error: "기존 주문을 확인하지 못했습니다. 다시 시도해 주세요." }, 503);
  }

  if (existing) {
    if (!Number.isSafeInteger(existing.amount) || existing.amount < MIN_CHARGE) {
      return respond({ error: "기존 주문 금액을 확인해 주세요." }, 409);
    }
    // 입력이 바뀌었을 수 있으니 명식 정보만 갱신하고 같은 주문 재사용.
    const { error: inputError } = await timed("input", () => service.from("saju_inputs").update(inputRow).eq("order_id", existing.id));
    if (inputError) return respond({ error: "사주 정보를 저장하지 못했습니다. 다시 시도해 주세요." }, 503);
    await Promise.all([
      timed("gate", () => recordGateOrder(request.cookies.get(GATE_COOKIE)?.value, existing.order_id, product.slug, request.cookies.get(DETAIL_COOKIE)?.value, request.cookies.get(CTA_COOKIE)?.value)),
      timed("context", () => capturePurchaseContext(service, request, existing.id, false, undefined, xsell)),
    ]);
    return respond({ orderId: existing.order_id, amount: existing.amount });
  }

  // A quote is a comparison only. Never trust a client-supplied price for billing.
  // Existing pending orders above keep their saved amount even after a price change.
  if (body.displayedAmount !== undefined && body.displayedAmount !== amount) {
    return respond({ code: "PRICE_CHANGED", amount,
      error: "가격 또는 회원 할인이 변경되었습니다. 새 금액을 확인한 뒤 다시 눌러 주세요." }, 409);
  }

  const orderId = `ord_${nanoid(20)}`;
  const { data: order, error: orderErr } = await timed("order", () => service
    .from("orders")
    .insert({
      order_id: orderId,
      user_id: user?.id ?? null,
      guest_email: guestEmail ?? (user ? null : noEmailFor(orderId)),
      product_id: product.id,
      amount,
      status: "pending",
    })
    .select("id")
    .single());

  if (orderErr || !order) {
    return respond({ error: "주문 생성 실패", detail: orderErr?.message }, 500);
  }

  const [{ error: inputErr }] = await Promise.all([
    (async () => {
      const result = await timed("input", () => service.from("saju_inputs").insert({ order_id: order.id, ...inputRow }));
      if (!result.error) {
        await timed("gate", () => recordGateOrder(request.cookies.get(GATE_COOKIE)?.value, orderId, product.slug, request.cookies.get(DETAIL_COOKIE)?.value, request.cookies.get(CTA_COOKIE)?.value));
      }
      return result;
    })(),
    timed("context", () => capturePurchaseContext(service, request, order.id, false, { id: order.id, order_id: orderId, status: "pending" }, xsell)),
  ]);

  if (inputErr) {
    await service.from("orders").delete().eq("id", order.id);
    return respond({ error: "사주 정보 저장 실패", detail: inputErr.message }, 500);
  }

  return respond({ orderId, amount });
}

/** 켜진 상품의 id. 실패(키 없음·DB 장애·행 없음·비활성)는 전부 null — 호출부가 503 으로 막는다. */
async function activeProductId(slug: string): Promise<string | null> {
  try {
    const { data } = await createServiceClient().from("products").select("id, is_active").eq("slug", slug).maybeSingle();
    return data?.is_active ? data.id : null;
  } catch {
    return null;
  }
}
