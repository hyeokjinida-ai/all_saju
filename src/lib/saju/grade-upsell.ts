/** Shared display/server quote. */
import { GRADE_FAMILY_SET_PRICE, gradeCouponPrice } from "@/config/saju-grade-checkout";

export const GRADE_SINGLE_SKU = "saju-grade";
export const GRADE_PACK_SKU = "saju-grade-wealth-pack";
export const GRADE_WEALTH_SKU = "saju-grade-wealth";
export type GradePackSelection = "saju" | "wealth";
export type GradeUpsellVariant = "control" | "variant";

export const GRADE_UPSELL_CATALOG = {
  saju: { sku: GRADE_SINGLE_SKU, name: "사주 등급 전체 풀이", price: 34900, compareAtPrice: 54600 },
  wealth: { sku: GRADE_WEALTH_SKU, name: "재물운 사주", price: 14900, available: true },
  pack: { sku: GRADE_PACK_SKU, additionalDiscount: 5000, available: true },
} as const;

export function gradeUpsellQuote(selection: GradePackSelection) {
  const { saju, wealth, pack } = GRADE_UPSELL_CATALOG;
  const isPack = selection === "wealth";
  const regularTotal = saju.compareAtPrice + (isPack ? wealth.price : 0);
  const saleDiscount = saju.compareAtPrice - saju.price;
  const packDiscount = isPack ? pack.additionalDiscount : 0;
  const totalDiscount = saleDiscount + packDiscount;
  return {
    sku: isPack ? pack.sku : saju.sku,
    regularTotal, saleDiscount, packDiscount, totalDiscount,
    price: regularTotal - totalDiscount,
    discountPercent: Math.round(totalDiscount / regularTotal * 100),
    wealthPrice: isPack ? wealth.price - packDiscount : 0,
    available: true,
  };
}

/** W63 등급 결제 화면 「재물운 같이」 — 재물운에 얹는 값 9,900원 = 재물운 단품 14,900 − 묶음 추가 할인 5,000(위 묶음 견적과 같은 값). */
export const GRADE_WEALTH_ADDON_PRICE = GRADE_UPSELL_CATALOG.wealth.price - GRADE_UPSELL_CATALOG.pack.additionalDiscount;

/**
 * W63 묶음 견적 — 등급 값(서버가 쿠폰 토큰으로 정한 34,900 · 24,900 · 19,900)에 재물운을 얹은 합계.
 * 쿠폰은 등급 값에만 걸리고 재물운은 언제나 +9,900원이다. 화면과 서버(/api/saju-grade/order)가 같은 함수를 쓴다.
 */
/** 12/26 세트 — 가족 풀이(19,900)에 「내(산 손님) 재물운」을 얹는 값 10,000원 → 29,900원. */
export const GRADE_OWN_WEALTH_PRICE = GRADE_FAMILY_SET_PRICE - gradeCouponPrice("family");
/** addon: true = 풀이 주인의 재물운(+9,900) · "own" = 가족 풀이를 사는 손님 본인의 재물운(+10,000, 가족 쿠폰 값에만) */
export function gradeWealthAddonQuote(gradeAmount: number, addon: boolean | "own") {
  const wealth = addon === "own" ? GRADE_OWN_WEALTH_PRICE : addon ? GRADE_WEALTH_ADDON_PRICE : 0;
  return { addon: !!addon, grade: gradeAmount, wealth, wealthListPrice: GRADE_UPSELL_CATALOG.wealth.price, total: gradeAmount + wealth };
}

/** Stable, non-security allocation: a visitor keeps their group when the page reloads. */
export function assignGradeUpsell(unit: string): GradeUpsellVariant {
  let bucket = 0;
  for (let i = 0; i < unit.length; i++) bucket = (bucket * 31 + unit.charCodeAt(i)) >>> 0;
  return bucket % 2 === 0 ? "control" : "variant";
}

export function resolveGradeUpsell(enabled: boolean, override: string | null, unit: string): GradeUpsellVariant {
  // QA 강제 파라미터는 롤아웃 플래그가 꺼져 있어도 변형을 보여 준다(일반 방문자는 항상 control).
  if (override === "variant" || override === "control") return override;
  return enabled && unit ? assignGradeUpsell(unit) : "control";
}

/** Resolve all supported request identifiers before schema stripping or DB access. */
export function gradeRequestQuote(input: unknown, url?: string) {
  const body = input && typeof input === "object" ? input as Record<string, unknown> : {};
  const query = url ? new URL(url).searchParams : new URLSearchParams();
  const fields = ["checkoutSku", "sku", "packCode", "packageCode", "productSlug", "productId"];
  const values = fields.flatMap(field => [body[field], query.get(field)]);
  const skus = [...new Set(values.filter(v => v === GRADE_SINGLE_SKU || v === GRADE_PACK_SKU || v === GRADE_WEALTH_SKU))];
  if (skus.length > 1) return { conflict: true as const };
  const sku = skus[0] ?? (body.sajuGradeSelection === "wealth" || body.pkg === "wealth" || query.get("pkg") === "wealth" ? GRADE_PACK_SKU : null);
  if (!sku) return null;
  const quote = sku === GRADE_WEALTH_SKU
    ? { ...gradeUpsellQuote("saju"), sku: GRADE_WEALTH_SKU, regularTotal: 14900, saleDiscount: 0, packDiscount: 0, totalDiscount: 0, price: 14900, discountPercent: 0, wealthPrice: 14900 }
    : gradeUpsellQuote(sku === GRADE_PACK_SKU ? "wealth" : "saju");
  return { conflict: false as const, ...quote };
}
