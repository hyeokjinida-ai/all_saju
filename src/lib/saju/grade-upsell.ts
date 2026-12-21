/** Shared display/server quote. */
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
