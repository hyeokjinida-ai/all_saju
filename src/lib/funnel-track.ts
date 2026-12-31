"use client";

// W53 — 이탈 지점 기록(브라우저 쪽). 사건 이름·뜻은 funnel-points.ts 맨 위.
// 전부 trackOwn(자체 DB 전용)으로 보낸다 — 메타 픽셀·Clarity 로는 한 건도 안 나간다.
// /api/track 은 손님(세션)마다 1분 60건 한도라(W61 전엔 IP마다 80건) 컷마다 쏘지 않는다: 무료 결과 지점은 처음 한 건만 바로, 그 뒤는 6초에 한 건으로 묶는다.
// 스크롤은 IntersectionObserver 하나로만 본다(스크롤 이벤트를 걸지 않는다).
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { trackOwn, trackSlotWait } from "@/lib/analytics";
import { FUNNEL_POINTS, type FunnelBuyAt, type FunnelPayStep, type FunnelPoint, type FunnelSlug, type FunnelTrackSlug, BUY_AT } from "@/lib/funnel-points";

type Params = Record<string, string | number | boolean | undefined>;

export type FunnelEvent =
  | "funnel_land" | "funnel_start" | "funnel_step" | "funnel_close" | "funnel_submit" | "funnel_fail"
  | "funnel_reach" | "funnel_leave" | "funnel_buy" | "funnel_pay"
  // W61 — 뜻은 funnel-points.ts 맨 위
  | "funnel_land_leave" | "funnel_input_leave" | "funnel_block" | "funnel_wait" | "funnel_dwell" | "funnel_paylook" | "funnel_after";

/** 로컬·개발 미리보기에서는 trackOwn 이 안 나가므로 콘솔에만 남긴다(화면 검사용) */
function devLog(event: string, p: Params) {
  if (typeof window !== "undefined" && (location.pathname.startsWith("/dev/") || ["localhost", "127.0.0.1"].includes(location.hostname))) {
    console.info(`[funnel] ${event}`, JSON.stringify(p));
  }
}

/** W61 — 주소를 화면 이름으로: 결과지·주문 번호, 긴 토큰 같은 칸은 :id 로 지운다(물음표 뒤·# 뒤는 원래 안 실린다). */
export function screenPath(pathname: string): string {
  return pathname.split("/").map(seg =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seg) || /\d{4,}/.test(seg) || (seg.length >= 16 && /\d/.test(seg) && /[a-z]/i.test(seg)) ? ":id" : seg,
  ).join("/").slice(0, 120);
}

export function funnel(event: FunnelEvent, slug: FunnelTrackSlug, params: Params = {}): void {
  const p: Params = { slug, ...params };
  try {
    devLog(event, p);
    trackOwn(event, p, screenPath(location.pathname));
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

/** 결제 단계 기록. 상품을 안 주면 사주 등급(/products/saju-grade/pay) — W56 부터 귀신사주 결제 시트도, 12/28 부터 명과학 주문서도 같은 단계 이름을 쓴다. */
export function funnelPay(step: FunnelPayStep, params: Params = {}, slug: FunnelTrackSlug = "saju-grade"): void {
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
// W61 C — 이 페이지가 1분에 보낸 기록이 이만큼이면 지점 묶음은 자리가 날 때까지 기다린다(떠날 때 기록 몫을 남겨 손님당 1분 20건 안)
const REACH_BUDGET = 14;

/**
 * 무료 결과 깊이 기록. root 안에서 FUNNEL_POINTS[slug] 지점과(있으면) 컷(cutAttr)을 본다.
 *  - 지점: 화면에 들어오거나 이미 위로 지나간 첫 순간 한 번 → funnel_reach 로 묶어 보낸다.
 *  - 떠남: visibilitychange(hidden)·pagehide 때 funnel_leave(화면 가운데 컷·제일 깊은 지점·본 초·내린 %). 값이 같으면 다시 안 보낸다.
 */
export function useFunnelDepth(rootRef: RefObject<HTMLElement | null>, { slug, on, cutAttr, points = FUNNEL_POINTS[slug] }: { slug: FunnelSlug; on: boolean; cutAttr?: string; points?: readonly FunnelPoint[] }) {
  useEffect(() => {
    const root = rootRef.current;
    if (!on || !root || typeof window === "undefined" || typeof IntersectionObserver === "undefined") return;

    type Target = { kind: "p"; code: string; n: number } | { kind: "c"; idx: number; no: string };
    const targets = new Map<Element, Target>();
    const pointEls: { code: string; el: Element }[] = [];
    points.forEach((p, i) => {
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
      const now = Date.now();
      timer = window.setTimeout(flush, Math.max(lastSent ? lastSent + FLUSH_MS - now : 0, trackSlotWait(REACH_BUDGET, now)));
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
  }, [rootRef, slug, on, cutAttr, points]);
}

/** W61 B2 — 입력 창 시계: 창을 연 뒤 탭이 보이는 동안 흐른 초(t)와 지금 단계에 머문 초(st). 떠나면(숨김·닫힘) funnel_input_leave 한 번.
 *  miss() = 아직 빈 칸 이름(쉼표) — 값이 아니라 칸 이름만. 기다리는 중(loading)에는 입력 떠남이 아니라 funnel_wait 가 센다. */
const inputClocks = new Map<FunnelSlug, () => number>();
export function useInputClock(slug: FunnelSlug, { on, step, loading, miss }: { on: boolean; step: number; loading: boolean; miss: () => string }) {
  const clock = useRef({ ms: 0, since: 0, stepAt: 0, step: 0, lastKey: "" });
  const missRef = useRef(miss); missRef.current = miss;
  const loadingRef = useRef(loading); loadingRef.current = loading;
  const tNow = useCallback(() => {
    const c = clock.current;
    return Math.round((c.ms + (c.since ? Date.now() - c.since : 0)) / 1000);
  }, []);
  useEffect(() => {
    const c = clock.current;
    if (step !== c.step) { c.step = step; c.stepAt = c.ms + (c.since ? Date.now() - c.since : 0); }
  }, [step]);
  useEffect(() => {
    if (!on || typeof window === "undefined") return;
    const c = clock.current;
    if (document.visibilityState === "visible") c.since = Date.now();
    const pause = () => { if (c.since) { c.ms += Date.now() - c.since; c.since = 0; } };
    const leave = (how: "hide" | "pagehide") => {
      pause();
      if (loadingRef.current) return;
      const t = Math.round(c.ms / 1000), st = Math.max(0, Math.round((c.ms - c.stepAt) / 1000)), miss = missRef.current() || undefined;
      const key = `${c.step}|${t}|${miss ?? ""}`;
      if (key === c.lastKey) return;
      c.lastKey = key;
      funnel("funnel_input_leave", slug, { how, n: c.step, t, st, miss });
    };
    const onVisibility = () => { if (document.visibilityState === "hidden") leave("hide"); else if (!c.since) c.since = Date.now(); };
    const onPageHide = () => leave("pagehide");
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => { pause(); document.removeEventListener("visibilitychange", onVisibility); window.removeEventListener("pagehide", onPageHide); };
  }, [on, slug]);
  useEffect(() => { inputClocks.set(slug, tNow); }, [slug, tNow]);
  /** 지금 단계에 머문 초 */
  const stNow = useCallback(() => Math.max(0, tNow() - Math.round(clock.current.stepAt / 1000)), [tNow]);
  return { t: tNow, st: stNow };
}

/** W61 B2 — 마지막 단추 뒤 기다림. 결과가 뜨면 done=1(기다린 초), 기다리다 숨기거나 닫으면 done=0. 시계는 벽시계(숨겨도 기다림은 흐른다).
 *  t = 입력에 쓴 초(있으면). 돌아와 결과를 보면 done=1 로 다시 — 집계는 손님당 마지막 것. */
export function useWaitClock(slug: FunnelSlug | null, { loading, ready, t }: { loading: boolean; ready: boolean; t?: () => number }) {
  const w = useRef({ at: 0, input: 0, sentLeft: false });
  const tRef = useRef(t); tRef.current = t;
  useEffect(() => {
    if (!slug || typeof window === "undefined") return;
    const s = w.current;
    if (loading && !s.at) { s.at = Date.now(); s.input = (tRef.current ?? inputClocks.get(slug))?.() ?? 0; s.sentLeft = false; }
    if (!loading && s.at) {
      const sec = Math.round((Date.now() - s.at) / 1000);
      funnel("funnel_wait", slug, { sec, done: ready ? 1 : 0, how: ready ? undefined : "fail", t: s.input || undefined });
      s.at = 0;
    }
  }, [slug, loading, ready]);
  useEffect(() => {
    if (!slug || !loading || typeof window === "undefined") return;
    const s = w.current;
    const left = (how: "hide" | "pagehide") => {
      if (!s.at || s.sentLeft) return;
      s.sentLeft = true;
      funnel("funnel_wait", slug, { sec: Math.round((Date.now() - s.at) / 1000), done: 0, how, t: s.input || undefined });
    };
    const onVisibility = () => { if (document.visibilityState === "hidden") left("hide"); };
    const onPageHide = () => left("pagehide");
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => { document.removeEventListener("visibilitychange", onVisibility); window.removeEventListener("pagehide", onPageHide); };
  }, [slug, loading]);
}

/** W61 B1 — 화면이 뜰 때까지(초, 소수 한 자리): tf = 첫 응답, ld = 지금(화면이 다 그려져 움직이는 때). 브라우저가 못 주면 빈 값. */
export function loadTiming(): { tf?: number; ld?: number } {
  try {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const r1 = (ms: number) => Math.round(ms / 100) / 10;
    return { tf: nav && nav.responseStart > 0 ? r1(nav.responseStart) : undefined, ld: r1(performance.now()) };
  } catch { return {}; }
}
