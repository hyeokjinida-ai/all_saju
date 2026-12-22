// 귀신사주 무료 결과 끝 A/B 기록(W24) — 지금 쓰는 방문 기록(/api/track → analytics_events)에 판 값을 붙인다.
//   guisin_ghost_view  무료 결과 귀신 칸을 봤다(화면에 들어온 첫 순간 한 번)
//   guisin_ghost_pay   결제로 갔다 — via: button(이어서 보기 단추) | mosaic(B판 이름 모자이크), at: 누른 자리
//   guisin_ghost_paid  결제 완료(결제 완료 화면에서 주문당 한 번)
// props: gv(a|b) · ghost(귀신 id) · gvf=1(?gv= 덮어쓰기로 본 것 — 셈에서 뺀다)
// ⚠ /api/track 은 props 의 variant·experiment·qa 같은 이름을 지워 버린다 — 그래서 「gv」라는 이름을 쓴다.
// 메타 픽셀로는 안 나간다(analytics.ts META_STANDARD 에 없는 이벤트).
import { track } from "@/lib/analytics";
import type { GuisinGv } from "@/lib/saju/guisin-ab";

const LAST_KEY = "mr_guisin_gv";

export type GuisinGvContext = { gv: GuisinGv; ghost: string; forced: boolean };

const props = (c: GuisinGvContext) => ({ slug: "guisin-saju", gv: c.gv, ghost: c.ghost, ...(c.forced ? { gvf: 1 } : {}) });

function dev(event: string, p: Record<string, unknown>) {
  if (typeof window !== "undefined" && (location.pathname.startsWith("/dev/") || ["localhost", "127.0.0.1"].includes(location.hostname))) {
    // 로컬에선 track() 이 안 나간다 — 화면 검사용으로 콘솔에만 남긴다.
    console.info(`[guisin-ab] ${event}`, JSON.stringify(p));
  }
}

export function trackGuisinGhostView(c: GuisinGvContext): void {
  const p = props(c);
  try { localStorage.setItem(LAST_KEY, JSON.stringify({ ...c, at: Date.now() })); } catch { /* 저장 막힘 — 결제 완료 이벤트만 빠진다 */ }
  dev("guisin_ghost_view", p);
  track("guisin_ghost_view", p);
}

export function trackGuisinGhostPay(c: GuisinGvContext, via: "button" | "mosaic", at: string): void {
  const p = { ...props(c), via, at };
  dev("guisin_ghost_pay", p);
  track("guisin_ghost_pay", p);
}

/** 결제 완료 화면 — 같은 기기에서 귀신 칸을 본 기록이 있으면 판 값을 붙여 한 번 보낸다 */
export function trackGuisinGhostPaid(orderId: string): void {
  try {
    const sentKey = `mr_guisin_paid_${orderId}`;
    if (localStorage.getItem(sentKey)) return;
    const raw = localStorage.getItem(LAST_KEY);
    const c = raw ? (JSON.parse(raw) as Partial<GuisinGvContext>) : null;
    const p = c && (c.gv === "a" || c.gv === "b")
      ? { ...props({ gv: c.gv, ghost: String(c.ghost ?? ""), forced: !!c.forced }), orderId }
      : { slug: "guisin-saju", gv: "unknown", orderId };
    dev("guisin_ghost_paid", p);
    track("guisin_ghost_paid", p);
    localStorage.setItem(sentKey, "1");
  } catch { /* 저장소가 막힌 브라우저 — SQL 의 방문자 잇기로 센다 */ }
}
