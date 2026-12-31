// 12/30 산 뒤 카드 세기 — 자리(살 때 · 등급 결과지 끝 · 재물운 결과지 끝 …) × 카드마다 본 사람 · 누른 사람 · 산 사람 · 매출.
//
// 왜 따로 세나: 자식 카드로 산 가족 풀이는 등급 상품(saju-grade)이라 그냥 두면 두 길 비교·등급 새 손님 수에 섞이고,
// 등급 결과지에서 권한 귀신사주(24,900원)는 귀신 광고 매출에 섞인다. 그래서 주문 때 서버가 구매 장부(purchase_tracking.context)에
// {xsell, xsellAt}를 남기고, 이 표는 그 표시로만 센다. 두 길·계단·광고 매출은 이 표시가 붙은 주문을 세지 않는다(funnel-aggregate.ts).
//
// 사람 = 방문자(visitor_id, 없으면 세션). 이 기간에 그 사건이 있었던 사람(랜딩 도착과 상관없이 — 결과지는 며칠 뒤에도 연다). 시험 방문은 뺀다.
// 산 사람 = 이 기간에 결제된 주문 수(운영·시험 아님). 「살 때」 재물운은 더 받은 돈(9,900·10,000)만 매출로 센다.
import { GRADE_OWN_WEALTH_PRICE, GRADE_WEALTH_ADDON_PRICE, GRADE_WEALTH_SKU } from "@/lib/saju/grade-upsell";
import { isMgPack } from "@/config/myeonggwa";
import { SAJU_GRADE_PRICE } from "@/config/saju-grade-checkout";
import type { FunnelEventRow, FunnelPurchaseRow } from "@/lib/funnel-aggregate";

export type XsellCardKey = "wealth" | "wealth-cp" | "own" | "family" | "guisin" | "mg";
export type FunnelXsellRow = {
  at: string; atLabel: string; card: XsellCardKey; cardLabel: string;
  /** big 큰 카드 · more 한 줄(누르면 펼침) · fixed 늘 그 자리(재물운 카드) · pay 결제 화면 묻는 창 */
  size: "big" | "more" | "fixed" | "pay";
  view: number;
  /** 한 줄을 눌러 펼친 사람(한 줄 자리만) */
  open: number | null;
  click: number;
  /** 산 사람(주문 수) — 셀 수 없는 칸(명과학: 명과학 화면에서 따로 산다)은 null */
  buy: number | null;
  revenue: number | null;
};
export type FunnelXsell = {
  rows: FunnelXsellRow[];
  /** 자식 카드를 눌러 가족 풀이로 들어온 방문(세션 첫 도착이 가족 방문) — 등급 새 손님 수에서 뺐다 */
  famVisits: number;
  /** 이 상품 주문 중 산 뒤 카드로 판 것(귀신 화면에서: 등급 결과지에서 권한 귀신사주) — 광고 매출·계단에서 뺐다 */
  out: { orders: number; revenue: number };
};

const AT_LABEL: Record<string, string> = {
  pay: "살 때(결제 화면)",
  "grade-result-end": "등급 결과지 끝",
  "grade-result-more": "등급 결과지 끝 · 한 줄",
  "grade-result-past": "등급 결과지 끝(명과학 지나온 해 카드)",
  "grade-result-line": "등급 결과지 끝(명과학 한 줄)",
  "grade-result-mid": "등급 결과지 5장 뒤",
  "grade-wait": "등급 기다리는 화면",
  "wealth-result-end": "재물운 결과지 끝",
  "wealth-result-more": "재물운 결과지 끝 · 한 줄",
};
const CARD_LABEL: Record<XsellCardKey, string> = {
  wealth: "재물운(제값 손님)", "wealth-cp": "재물운(할인 손님)", own: "내 재물운 세트(가족 쿠폰)",
  family: "자식·가족", guisin: "귀신사주", mg: "명과학",
};
/** 늘 보이는 줄(0명이어도). 그 밖의 자리·카드는 기록이 있을 때만 줄이 생긴다. */
const FIXED_ROWS: [string, XsellCardKey, FunnelXsellRow["size"]][] = [
  ["pay", "wealth", "pay"], ["pay", "wealth-cp", "pay"], ["pay", "own", "pay"],
  ["grade-result-end", "wealth", "fixed"], ["grade-result-end", "family", "big"], ["grade-result-end", "guisin", "big"],
  ["grade-result-more", "family", "more"], ["grade-result-more", "guisin", "more"],
  ["wealth-result-end", "family", "big"], ["wealth-result-end", "guisin", "big"],
  ["wealth-result-more", "family", "more"], ["wealth-result-more", "guisin", "more"],
];
const sizeOf = (at: string, card: XsellCardKey): FunnelXsellRow["size"] =>
  at === "pay" ? "pay" : card === "wealth" ? "fixed" : at.endsWith("-more") ? "more" : "big";
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function buildXsell(input: {
  product: string;
  events: FunnelEventRow[];
  purchases: FunnelPurchaseRow[];
  inPeriod: (iso: string) => boolean;
  /** 시험 세션·방문자(집계 본문에서 이미 가려 둔 것) */
  isQa: (e: FunnelEventRow) => boolean;
  famVisits: number;
}): FunnelXsell {
  const { product, inPeriod } = input;
  const live = (row: FunnelPurchaseRow) => {
    const ctx = (row.context ?? {}) as Record<string, unknown>;
    return !!row.paid_at && inPeriod(row.paid_at) && ctx.qa !== true && ctx.environment === "production";
  };
  // 귀신 화면 — 등급 결과지에서 판 귀신사주는 따로 한 줄만
  if (product !== "saju-grade") {
    const out = { orders: 0, revenue: 0 };
    for (const row of input.purchases) {
      const ctx = (row.context ?? {}) as Record<string, unknown>;
      if (row.product_slug !== product || !live(row) || !str(ctx.xsell)) continue;
      out.orders++; out.revenue += row.amount ?? 0;
    }
    return { rows: [], famVisits: 0, out };
  }

  type Cell = { view: Set<string>; open: Set<string>; click: Set<string>; buy: number; revenue: number };
  const cells = new Map<string, Cell>();
  const cell = (at: string, card: XsellCardKey) => {
    const k = `${at}|${card}`;
    let c = cells.get(k);
    if (!c) { c = { view: new Set(), open: new Set(), click: new Set(), buy: 0, revenue: 0 }; cells.set(k, c); }
    return c;
  };
  for (const [at, card] of FIXED_ROWS) cell(at, card);
  // 카드가 보낸 「봄」·「누름」. 한 줄 자리의 「봄」은 줄 사건(after_more_view)으로만 센다 — 펼친 뒤 카드가 보낸 「봄」은 펼친 사람이라 세지 않는다.
  const mark = (at: string, card: XsellCardKey, view: boolean, who: string) => {
    const c = cell(at, card);
    if (!view) c.click.add(who);
    else if (!at.endsWith("-more")) c.view.add(who);
  };

  for (const e of input.events) {
    if (!inPeriod(e.created_at) || input.isQa(e)) continue;
    const who = e.visitor_id || e.session_id;
    if (!who) continue;
    const p = (e.props ?? {}) as Record<string, unknown>;
    const slug = str(p.slug), at = str(p.placement);
    switch (e.event) {
      case "family_upsell_view": case "family_upsell_click":
        if (slug !== product) break;
        mark(at || "grade-result-end", "family", e.event.endsWith("view"), who);
        break;
      case "guisin_xsell_view": case "guisin_xsell_click":
        // 12/30 전 기록엔 자리가 없다 — 그때는 등급 결과지 끝 한 곳뿐이었다
        if (slug !== product) break;
        mark(at || "grade-result-end", "guisin", e.event.endsWith("view"), who);
        break;
      case "wealth_upsell_view": case "wealth_upsell_click":
        if (slug !== GRADE_WEALTH_SKU || !at) break;
        mark(at, "wealth", e.event.endsWith("view"), who);
        break;
      case "mg_upsell_view": case "mg_upsell_click":
        if (!at) break;
        mark(at, "mg", e.event.endsWith("view"), who);
        break;
      case "after_more_view": case "after_more_open": {
        const card = str(p.card) as XsellCardKey;
        if (slug !== product || !at || !(card in CARD_LABEL)) break;
        const c = cell(at, card);
        // 한 줄 자리: 「봄」은 줄이 보인 사람, 「펼침」은 눌러 연 사람. 펼친 뒤 카드 안 단추를 누르면 위 카드 사건이 같은 자리 「누름」에 들어간다.
        (e.event === "after_more_view" ? c.view : c.open).add(who);
        break;
      }
      case "funnel_pay": {
        if (slug && slug !== product) break;
        const s = str(p.s);
        if (s !== "addon_view" && s !== "addon_on") break;
        const c = cell("pay", p.set === 1 || p.set === true ? "own" : str(p.cp) ? "wealth-cp" : "wealth");
        (s === "addon_view" ? c.view : c.click).add(who);
        break;
      }
    }
  }
  for (const row of input.purchases) {
    if (!live(row)) continue;
    const ctx = (row.context ?? {}) as Record<string, unknown>;
    const xsell = str(ctx.xsell), at = str(ctx.xsellAt) || "(자리 모름)";
    const amount = row.amount ?? 0;
    if (row.product_slug === product) {
      if (row.family || xsell === "family") {
        const c = cell(at, "family");
        c.buy++; c.revenue += row.addon ? amount - GRADE_OWN_WEALTH_PRICE : amount;
        if (row.addon) { const o = cell("pay", "own"); o.buy++; o.revenue += GRADE_OWN_WEALTH_PRICE; }
      } else if (row.addon) {
        const c = cell("pay", amount === SAJU_GRADE_PRICE + GRADE_WEALTH_ADDON_PRICE ? "wealth" : "wealth-cp");
        c.buy++; c.revenue += GRADE_WEALTH_ADDON_PRICE;
      }
    } else if (row.product_slug === GRADE_WEALTH_SKU && xsell === "wealth") {
      const c = cell(at, "wealth"); c.buy++; c.revenue += amount;
    } else if (row.product_slug === "guisin-saju" && xsell === "guisin") {
      const c = cell(at, "guisin"); c.buy++; c.revenue += amount;
    } else if (row.product_slug && isMgPack(row.product_slug) && xsell === "mg") {
      const c = cell(at, "mg"); c.buy++; c.revenue += amount;
    }
  }

  const order = Object.keys(AT_LABEL);
  const rows: FunnelXsellRow[] = [...cells.entries()].map(([k, c]) => {
    const [at, card] = k.split("|") as [string, XsellCardKey];
    const size = sizeOf(at, card);
    const noBuy = card === "mg" && c.buy === 0;
    return {
      at, atLabel: AT_LABEL[at] ?? at, card, cardLabel: CARD_LABEL[card] ?? card, size,
      view: c.view.size, open: size === "more" ? c.open.size : null, click: c.click.size,
      buy: noBuy ? null : c.buy, revenue: noBuy ? null : c.revenue,
    };
  }).sort((a, b) => ((order.indexOf(a.at) + 1 || 99) - (order.indexOf(b.at) + 1 || 99)) || a.card.localeCompare(b.card));
  return { rows, famVisits: input.famVisits, out: { orders: 0, revenue: 0 } };
}
