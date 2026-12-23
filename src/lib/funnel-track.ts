"use client";

// W53 — 이탈 지점 기록(브라우저 쪽). 사건 이름·뜻은 funnel-points.ts 맨 위.
// 전부 trackOwn(자체 DB 전용)으로 보낸다 — 메타 픽셀·Clarity 로는 한 건도 안 나간다.
// /api/track 은 IP마다 1분 80건이라 컷마다 쏘지 않는다: 무료 결과 지점은 처음 한 건만 바로, 그 뒤는 6초에 한 건으로 묶는다.
// 스크롤은 IntersectionObserver 하나로만 본다(스크롤 이벤트를 걸지 않는다).
import { useEffect, type RefObject } from "react";
import { trackOwn } from "@/lib/analytics";
import { FUNNEL_POINTS, type FunnelBuyAt, type FunnelPayStep, type FunnelSlug, BUY_AT } from "@/lib/funnel-points";

type Params = Record<string, string | number | boolean | undefined>;

export type FunnelEvent =
  | "funnel_land" | "funnel_start" | "funnel_step" | "funnel_close" | "funnel_submit" | "funnel_fail"
  | "funnel_reach" | "funnel_leave" | "funnel_buy" | "funnel_pay";

/** 로컬·개발 미리보기에서는 trackOwn 이 안 나가므로 콘솔에만 남긴다(화면 검사용) */
function devLog(event: string, p: Params) {
  if (typeof window !== "undefined" && (location.pathname.startsWith("/dev/") || ["localhost", "127.0.0.1"].includes(location.hostname))) {
    console.info(`[funnel] ${event}`, JSON.stringify(p));
  }
}

export function funnel(event: FunnelEvent, slug: FunnelSlug, params: Params = {}): void {
  const p: Params = { slug, ...params };
  try {
    devLog(event, p);
    trackOwn(event, p);
  } catch { /* 기록 실패가 손님 흐름을 막지 않는다 */ }
}

/** 메타 광고를 눌러 온 손님인지 — 주소에 fbclid 가 있으면 1. 값 자체는 남기지 않는다(심사·미리보기 방문을 가르려는 표시, W53 A2) */
export function fromAdClick(): 0 | 1 {
  try { return new URLSearchParams(window.location.search).has("fbclid") ? 1 : 0; } catch { return 0; }
}

/** 단추 자리 이름을 정해진 값으로만(클릭 이벤트 객체 등이 섞여 들어와도 「other」) */
export function buyAt(at: unknown): FunnelBuyAt {
  return typeof at === "string" && (BUY_AT as readonly string[]).includes(at) ? (at as FunnelBuyAt) : "other";
}

/** 결제 단계 기록. 상품을 안 주면 사주 등급(/products/saju-grade/pay) — W56 부터 귀신사주 결제 시트도 같은 단계 이름을 쓴다. */
export function funnelPay(step: FunnelPayStep, params: Params = {}, slug: FunnelSlug = "saju-grade"): void {
  funnel("funnel_pay", slug, { s: step, ...params });
}

/** 같은 화면 수명 동안 한 번만(같은 열쇠로 다시 부르면 무시) */
export function funnelOnce(seen: Set<string>, key: string, send: () => void): void {
  if (seen.has(key)) return;
  seen.add(key);
  send();
}

const FLUSH_MS = 6000;
const PTS_MAX = 110; // /api/track 의 값 길이 120 안
const START_DELAY_MS = 500; // 결과가 뜨면 부모가 맨 위로 올린다 — 그 전 자리로 「이미 지나침」을 세지 않게 잠깐 뒤 시작

/**
 * 무료 결과 깊이 기록. root 안에서 FUNNEL_POINTS[slug] 지점과(있으면) 컷(cutAttr)을 본다.
 *  - 지점: 화면에 들어오거나 이미 위로 지나간 첫 순간 한 번 → funnel_reach 로 묶어 보낸다.
 *  - 떠남: visibilitychange(hidden)·pagehide 때 funnel_leave(화면 가운데 컷·제일 깊은 지점·본 초·내린 %). 값이 같으면 다시 안 보낸다.
 */
export function useFunnelDepth(rootRef: RefObject<HTMLElement | null>, { slug, on, cutAttr }: { slug: FunnelSlug; on: boolean; cutAttr?: string }) {
  useEffect(() => {
    const root = rootRef.current;
    if (!on || !root || typeof window === "undefined" || typeof IntersectionObserver === "undefined") return;

    type Target = { kind: "p"; code: string; n: number } | { kind: "c"; idx: number; no: string };
    const targets = new Map<Element, Target>();
    const pointEls: { code: string; el: Element }[] = [];
    FUNNEL_POINTS[slug].forEach((p, i) => {
      let el: Element | null = null;
      try { el = root.querySelector(p.sel); } catch { el = null; }
      if (!el) return; // 이 손님 화면에 없는 지점(만화·말버릇 등)
      targets.set(el, { kind: "p", code: p.code, n: i + 1 });
      pointEls.push({ code: p.code, el });
    });
    const cutEls = cutAttr ? Array.from(root.querySelectorAll(`[${cutAttr}]`)) : [];
    const cutNo = (el: Element) => String(Number(el.getAttribute(cutAttr!)) || "");
    cutEls.forEach((el, idx) => { if (!targets.has(el)) targets.set(el, { kind: "c", idx: idx + 1, no: cutNo(el) }); });

    const reached = new Set<string>();
    let pending: string[] = [];
    let deepN = 0;
    let deepCode = "";
    let deepCutIdx = 0;
    let deepCutNo = "";
    let maxPct = 0;
    let visibleMs = 0;
    let visibleSince = document.visibilityState === "visible" ? Date.now() : 0;
    let lastSent = 0;
    let timer = 0;
    let lastLeave = "";

    const sec = () => Math.round((visibleMs + (visibleSince ? Date.now() - visibleSince : 0)) / 1000);
    const pctNow = () => {
      const r = root.getBoundingClientRect();
      if (r.height <= 0) return 0;
      return Math.max(0, Math.min(100, Math.round(((window.innerHeight - r.top) / r.height) * 100)));
    };
    const send = () => {
      if (!pending.length) return;
      let pts = "";
      const rest: string[] = [];
      for (const code of pending) {
        if (!rest.length && (pts ? pts.length + 1 : 0) + code.length <= PTS_MAX) pts = pts ? `${pts},${code}` : code;
        else rest.push(code);
      }
      pending = rest;
      lastSent = Date.now();
      funnel("funnel_reach", slug, { pts, deep: deepCode, n: deepN, cut: deepCutNo || undefined, sec: sec() });
    };
    const flush = () => {
      timer = 0;
      send();
      if (pending.length) schedule();
    };
    function schedule() {
      if (timer) return;
      timer = window.setTimeout(flush, lastSent ? Math.max(0, lastSent + FLUSH_MS - Date.now()) : 0);
    }

    const io = new IntersectionObserver(entries => {
      let fresh = false;
      for (const e of entries) {
        if (!e.isIntersecting && e.boundingClientRect.bottom >= 0) continue; // 아직 아래에 있음
        const t = targets.get(e.target);
        io.unobserve(e.target);
        if (!t) continue;
        if (t.kind === "p") {
          if (reached.has(t.code)) continue;
          reached.add(t.code);
          pending.push(t.code);
          fresh = true;
          if (t.n > deepN) { deepN = t.n; deepCode = t.code; }
        } else if (t.idx > deepCutIdx) { deepCutIdx = t.idx; deepCutNo = t.no; }
      }
      maxPct = Math.max(maxPct, pctNow());
      if (fresh) schedule();
    }, { threshold: 0 });
    const start = window.setTimeout(() => { for (const el of targets.keys()) io.observe(el); }, START_DELAY_MS);

    /** 화면 가운데 줄 위에 머리가 걸린 마지막 컷·지점 — 「마지막으로 보던 곳」 */
    const atMiddle = () => {
      const mid = window.innerHeight / 2;
      let cut = "";
      for (const el of cutEls) { if (el.getBoundingClientRect().top <= mid) cut = cutNo(el); else break; }
      let at = "";
      for (const p of pointEls) { if (p.el.getBoundingClientRect().top <= mid) at = p.code; else break; }
      return { cut, at };
    };
    const leave = (how: "hide" | "pagehide") => {
      if (visibleSince) { visibleMs += Date.now() - visibleSince; visibleSince = 0; }
      if (timer) { window.clearTimeout(timer); timer = 0; }
      while (pending.length) send(); // 떠나기 전에 묶음은 기다리지 않고 바로
      maxPct = Math.max(maxPct, pctNow());
      const mid = atMiddle();
      const s = sec();
      const key = `${deepN}|${deepCutIdx}|${s}|${mid.cut}|${mid.at}`;
      if (key === lastLeave) return; // visibilitychange 뒤 바로 오는 pagehide 는 같은 값 — 한 번만
      lastLeave = key;
      funnel("funnel_leave", slug, { how, last: mid.cut || undefined, at: mid.at || undefined, deep: deepCode || undefined, n: deepN,
        cut: deepCutNo || undefined, sec: s, pct: maxPct });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") leave("hide");
      else if (!visibleSince) visibleSince = Date.now();
    };
    const onPageHide = () => leave("pagehide");
    const onPageShow = () => { if (document.visibilityState === "visible" && !visibleSince) visibleSince = Date.now(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);

    return () => {
      window.clearTimeout(start);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      if (timer) window.clearTimeout(timer);
      while (pending.length) send();
    };
  }, [rootRef, slug, on, cutAttr]);
}
