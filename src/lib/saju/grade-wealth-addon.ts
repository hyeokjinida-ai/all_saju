// W63 — 등급 결제 화면에서 「재물운 같이 보기」를 체크하고 산 주문(묶음 주문)을 알아보는 규칙.
//
// 왜 상품 행(saju-grade-wealth-pack)을 안 쓰나(2026-12-24 운영 DB 읽기 실측):
//   그 행은 꺼져 있고 bundle_slugs 가 비어 있다. 켜려면 운영 DB 를 고쳐야 하고, 주문 상품이 묶음 상품으로 바뀌면
//   대기 화면·구매 신호(content_ids)·이메일 뒤로·손익처럼 「saju-grade」 slug 를 보는 곳이 전부 갈라진다.
//   그래서 주문은 등급 상품(saju-grade) 그대로 두고, 서버가 주문을 만들 때 saju_inputs.concerns 에 표시 한 줄을 남긴다.
//   concerns 는 이미 「[프로필] 키: 값」 꼴의 표시를 실어 나르는 칸이고(profile-tags.ts), 결과 화면은 이 접두사를 손님에게 안 보인다.
//   표 변경 없음 · 운영 DB 쓰기 없음.
//
// 이 표시는 서버(/api/saju-grade/order)만 쓴다. 금액도 같은 자리에서 서버 견적(gradeWealthAddonQuote)으로 정하므로
// 표시가 있는 주문 = 재물운 값까지 낸 주문이다.
//
// 쓰는 곳: 결과 생성(generate-result) · 자동 복구(recover-results) · 결과 메일(result-mail) · 대기 화면 · 결과지 · 이탈 화면.
import { PROFILE_PREFIX } from "./profile-tags";
import { GRADE_WEALTH_SKU } from "./grade-upsell";
import { GRADE_PAID_SLUG } from "@/lib/saju-grade/shared-flow";
import { isFamilyRelationTag } from "@/lib/saju-grade/family-voice";

/** saju_inputs.concerns 에 남기는 표시. 글자를 바꾸면 이미 산 주문을 못 알아본다 — 바꾸지 말 것. */
export const GRADE_WEALTH_ADDON_TAG = `${PROFILE_PREFIX} 같이 받는 풀이: 재물운`;

// 12/26 세트(가족 풀이 + 내 재물운) — 주문의 생일은 가족 것이고 재물운만 산 손님 것이라, 손님의 등급 주문(uuid)을 표시에 같이 적는다.
const OWN_WEALTH_PREFIX = `${PROFILE_PREFIX} 같이 받는 풀이: 내 재물운 `;
export const ownWealthTag = (gradeOrderUuid: string) => `${OWN_WEALTH_PREFIX}${gradeOrderUuid}`;
/** 재물운을 풀 사주가 들어 있는 주문(산 손님의 등급 주문). 세트가 아니면 null */
export function ownWealthOrder(concerns: readonly string[] | null | undefined): string | null {
  const t = Array.isArray(concerns) ? concerns.find((c) => typeof c === "string" && c.startsWith(OWN_WEALTH_PREFIX)) : undefined;
  return t?.slice(OWN_WEALTH_PREFIX.length).trim() || null;
}
/** 가족 쿠폰으로 산 풀이 — 이 결과지에서는 「네 재물운 세트」·귀신사주를 권하지 않는다(산 사람 사주가 아니다). */
export const GRADE_FAMILY_TAG = `${PROFILE_PREFIX} 가족 풀이: 네`;
export const isFamilyReading = (concerns: readonly string[] | null | undefined) => Array.isArray(concerns) && concerns.includes(GRADE_FAMILY_TAG);

export function hasGradeWealthAddon(concerns: readonly string[] | null | undefined): boolean {
  return Array.isArray(concerns) && (concerns.includes(GRADE_WEALTH_ADDON_TAG) || !!ownWealthOrder(concerns));
}

/** 손님이 보낸 concerns 에서 묶음 표시를 뺀다 — 표시는 서버(/api/saju-grade/order)만 쓴다.
 *  공용 주문(/api/orders/create)이 손님 값을 그대로 저장하므로, 표시를 직접 넣어 재물운을 공짜로 받는 길을 막는다. */
export function withoutAddonTags(concerns: readonly string[]): string[] {
  return concerns.filter((c) => { const t = c.trim(); return t !== GRADE_WEALTH_ADDON_TAG && t !== GRADE_FAMILY_TAG && !t.startsWith(OWN_WEALTH_PREFIX.trim()) && !isFamilyRelationTag(t); });
}

/**
 * 주문 한 건이 받아야 할 풀이(saju_results.product_slug) 목록. [0] 이 대표(결제 뒤 먼저 여는 풀이).
 * DB 묶음 상품(bundle_slugs)은 예전 그대로, 등급 묶음 주문은 등급 → 재물운 순서.
 */
export function orderResultSlugs(
  product: { slug: string; bundle_slugs?: string[] | null },
  concerns?: readonly string[] | null,
): string[] {
  const base = product.bundle_slugs?.length ? [...product.bundle_slugs] : [product.slug];
  return product.slug === GRADE_PAID_SLUG && hasGradeWealthAddon(concerns) ? [...base, GRADE_WEALTH_SKU] : base;
}

/** 등급 묶음 주문에서 「따로 덧붙인」 풀이(재물운) — 이쪽이 실패해도 등급 풀이는 먼저 내보낸다. */
export function addonResultSlugs(product: { slug: string }, concerns?: readonly string[] | null): string[] {
  return product.slug === GRADE_PAID_SLUG && hasGradeWealthAddon(concerns) ? [GRADE_WEALTH_SKU] : [];
}

/** 묶음 표시가 붙을 수 있는 상품인가(등급 상품만) — 아니면 손님 입력(concerns)을 읽을 필요가 없다 */
export function canHaveAddon(product: { slug?: string | null } | null | undefined): boolean {
  return product?.slug === GRADE_PAID_SLUG;
}

/** 메일·대기 화면에서 덧붙인 풀이를 부르는 이름 */
export const ADDON_LABEL: Record<string, string> = { [GRADE_WEALTH_SKU]: "재물운 풀이" };

/**
 * 주문 목록(마이페이지·관리자)용 — 주문마다 대표 결과지 하나 + 등급과 한 주문으로 산 재물운.
 * 예전엔 주문당 마지막 행 하나만 남겨, 등급 묶음 주문이면 재물운 쪽으로 이어질 수 있었다.
 */
export function resultLinksByOrder(rows: readonly { id: string; order_id: string; product_slug?: string | null }[]): Map<string, { main: string; wealth?: string }> {
  const byOrder = new Map<string, { id: string; slug: string }[]>();
  for (const r of rows) {
    const list = byOrder.get(r.order_id) ?? [];
    list.push({ id: r.id, slug: r.product_slug ?? "" });
    byOrder.set(r.order_id, list);
  }
  const out = new Map<string, { main: string; wealth?: string }>();
  for (const [order, list] of byOrder) {
    const grade = list.find((r) => r.slug === GRADE_PAID_SLUG);
    const wealth = list.find((r) => r.slug === GRADE_WEALTH_SKU);
    if (grade && wealth) out.set(order, { main: grade.id, wealth: wealth.id });
    else out.set(order, { main: list[list.length - 1].id }); // 그 밖은 예전 그대로(마지막 행)
  }
  return out;
}
