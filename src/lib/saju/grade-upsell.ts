/** Shared display/server quote. The wealth reading is a preview, never an order SKU yet. */
export const GRADE_SINGLE_SKU = "saju-grade";
export const GRADE_PACK_SKU = "saju-grade-wealth-pack";
export const GRADE_WEALTH_SKU = "saju-grade-wealth-placeholder";
export const GRADE_PACK_NOTICE = "재물운 풀이 준비 중이에요 — 지금은 사주 등급만 결제할 수 있어요.";
export type GradePackSelection = "saju" | "wealth";
export type GradeUpsellVariant = "control" | "variant";

export const GRADE_UPSELL_CATALOG = {
  saju: { sku: GRADE_SINGLE_SKU, name: "사주 등급 전체 풀이", price: 34900, compareAtPrice: 54600 },
  wealth: { sku: GRADE_WEALTH_SKU, name: "재물운 사주", price: 14900, available: false },
  pack: { sku: GRADE_PACK_SKU, additionalDiscount: 5000, available: false },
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
    available: !isPack,
  };
}

/** Stable, non-security allocation: a visitor keeps their group when the page reloads. */
export function assignGradeUpsell(unit: string): GradeUpsellVariant {
  let bucket = 0;
  for (let i = 0; i < unit.length; i++) bucket = (bucket * 31 + unit.charCodeAt(i)) >>> 0;
  return bucket % 2 === 0 ? "control" : "variant";
}

export function resolveGradeUpsell(enabled: boolean, override: string | null, unit: string): GradeUpsellVariant {
  if (!enabled) return "control";
  if (override === "variant" || override === "control") return override;
  return enabled && unit ? assignGradeUpsell(unit) : "control";
}

/** Run before schema stripping, auth, product lookup, or any database operation. */
export function isGradePackRequest(input: unknown, url?: string): boolean {
  const body = input && typeof input === "object" ? input as Record<string, unknown> : {};
  const reserved = new Set<string>([GRADE_PACK_SKU, GRADE_WEALTH_SKU]);
  const fields = ["checkoutSku", "sku", "packCode", "packageCode", "productSlug", "productId"];
  if (fields.some(field => typeof body[field] === "string" && reserved.has(body[field] as string))) return true;
  if (body.sajuGradeSelection === "wealth" || body.pkg === "wealth") return true;
  if (url) {
    const query = new URL(url).searchParams;
    if (query.get("pkg") === "wealth" || fields.some(field => reserved.has(query.get(field) ?? ""))) return true;
  }
  return false;
}
