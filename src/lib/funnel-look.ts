"use client";

// W61 — 「보기 기록」: 한 화면을 얼마나(탭이 보이는 동안 본 초) · 어디까지(닿은 지점) · 어디를 보다(떠날 때 화면 가운데 지점) · 어떻게 떠났나.
// 첫 화면(funnel_land_leave) · 무료 결과 지점별 초(funnel_dwell) · 결제칸(funnel_paylook) · 유료 결과지 읽기(funnel_after s=read)가 같이 쓴다.
// 전부 funnel() → trackOwn(자체 DB 전용) — 메타 픽셀·Clarity 로는 한 건도 안 나간다. 화면에는 아무것도 더하지 않는다(스크롤 이벤트도 안 건다).
// 값은 지점 코드·초·번 수뿐 — 입력 값·이메일·결제 키는 이 파일 어디에도 없다.
import { useEffect, useRef, type RefObject } from "react";
import { funnel, type FunnelEvent } from "@/lib/funnel-track";
import { FUNNEL_POINTS, LANDING_POINTS, LOCK_SEL, PAY_LOOK_POINTS, READ_POINTS, type FunnelPoint, type FunnelSlug, type LookPoint } from "@/lib/funnel-points";

type Params = Record<string, string | number | boolean | undefined>;
export type LookHow = "start" | "close" | "back" | "pay" | "nav" | "hide" | "pagehide";
export type LookFound = { code: string; el: Element };

const PACK = 110; // /api/track 값 길이 120 안
/** 「코드:값」 묶음을 값 길이 한도 안에서 이름 여럿(d, d2, d3)으로 나눈다. 자리가 모자라면 뒤쪽은 버린다(앞이 화면 앞). */
export function packPairs(pairs: [string, number][], names: readonly string[]): Params {
  const out: Params = {};
  let i = 0, cur = "";
  for (const [k, v] of pairs) {
    const item = `${k}:${v}`;
    if (cur && cur.length + 1 + item.length > PACK) {
      out[names[i]] = cur; i++; cur = "";
      if (i >= names.length) return out;
    }
    cur = cur ? `${cur},${item}` : item;
  }
  if (cur && i < names.length) out[names[i]] = cur;
  return out;
}

/** 지점 표 → 이 화면에 있는 요소(없는 지점은 뺀다). prev 는 고른 것 바로 앞 형제. 한 요소가 두 지점이 되지 않게 한다. */
export function findPoints(root: Element, points: readonly LookPoint[]): LookFound[] {
  const out: LookFound[] = [];
  const used = new Set<Element>();
  for (const p of points) {
    let el: Element | null = null;
    try { el = root.querySelector(p.sel); } catch { el = null; }
    if (el && p.prev) el = el.previousElementSibling;
    if (!el || used.has(el)) continue;
    used.add(el);
    out.push({ code: p.code, el });
  }
  return out;
}

const INTERACTIVE = "a, button, input, select, textarea, label, summary, [role=button], [role=link], [contenteditable], video[controls]";
const START_MS = 300;

/** 한 화면에서 쌓는 값 — 같은 화면을 다시 열면(결제 시트를 닫았다 다시 엶 · 입력 창을 닫고 첫 화면으로 옴) 이어서 센다(페이지 수명 동안) */
type Store = { visibleMs: number; reached: Set<string>; ms: Map<string, number>; taps: Map<string, number>; locks: Map<string, number>; maxPct: number; lastKey: string; lastHow: string };
const stores = new Map<string, Store>();
function storeOf(key: string): Store {
  let s = stores.get(key);
  if (!s) { s = { visibleMs: 0, reached: new Set(), ms: new Map(), taps: new Map(), locks: new Map(), maxPct: 0, lastKey: "", lastHow: "" }; stores.set(key, s); }
  return s;
}
const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);

export type ScreenLookOptions = {
  event: Extract<FunnelEvent, "funnel_land_leave" | "funnel_paylook" | "funnel_after" | "funnel_dwell">;
  slug: FunnelSlug;
  on: boolean;
  /** 화면 뿌리(깊이 % · 누름 자리를 이 안에서 본다) */
  root: () => Element | null;
  points: (root: Element) => LookFound[];
  /** 늘 붙는 값(예: s: "read") */
  extra?: Params;
  /** 같은 사건을 화면마다 따로 셀 때의 열쇠 */
  scope?: string;
  /** 무료 결과처럼 지점이 많으면 pts·at·pct 는 다른 사건(funnel_reach·leave)이 이미 실어 빼고, 초를 셋으로 나눠 싣는다 */
  slim?: boolean;
};
export type ScreenLook = {
  /** 곧 닫힐 때 그 방법을 먼저 적어 둔다(닫힘·뒤로·시작) — 닫힐 때 한 번 보낸다 */
  how: (h: LookHow) => void;
  /** 결제수단을 눌렀다 — 지금 값으로 how=pay 한 번 보내고, 결제창으로 넘어가는 동안 숨김·닫힘은 「나감」으로 안 보낸다 */
  pay: () => void;
  /** 결제창에서 돌아왔다(창 닫음·실패) — 다시 나감을 센다 */
  resume: () => void;
};

export function useScreenLook(opts: ScreenLookOptions): ScreenLook {
  const o = useRef(opts); o.current = opts;
  const pendingHow = useRef<LookHow | null>(null);
  const paying = useRef(false);
  const live = useRef<{ send: (how: LookHow) => void; snap: () => void } | null>(null);
  const api = useRef<ScreenLook>({
    // 닫힘·뒤로는 화면이 내려간 뒤에 보낸다 — 그때는 지점 자리를 못 재니, 누른 순간의 가운데 지점을 먼저 적어 둔다
    how: (h) => { pendingHow.current = h; try { live.current?.snap(); } catch { /* 기록 실패가 닫기·결제를 막지 않는다 */ } },
    pay: () => { paying.current = true; try { live.current?.send("pay"); } catch { /* 위와 같음 */ } },
    resume: () => { paying.current = false; },
  });
  const { on, event, slug, scope } = opts;

  useEffect(() => {
    if (!on || typeof window === "undefined" || typeof IntersectionObserver === "undefined") return;
    const st = storeOf(`${event}|${slug}|${scope ?? ""}`);
    let rootEl: Element | null = null;
    let found: LookFound[] = [];
    const byEl = new Map<Element, string>();
    const intersecting = new Set<string>();
    const since = new Map<string, number>();
    let visibleSince = document.visibilityState === "visible" ? Date.now() : 0;
    let io: IntersectionObserver | null = null;
    let tries = 0;
    let timer = 0;
    let lastAt = "";

    const pctNow = () => {
      if (!rootEl) return 0;
      const sc = rootEl as HTMLElement;
      if (sc.scrollHeight > sc.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(sc).overflowY)) {
        return Math.min(100, Math.round(((sc.scrollTop + sc.clientHeight) / sc.scrollHeight) * 100));
      }
      const r = rootEl.getBoundingClientRect();
      if (r.height <= 0) return 0;
      return Math.max(0, Math.min(100, Math.round(((window.innerHeight - r.top) / r.height) * 100)));
    };
    const pause = () => {
      const t = Date.now();
      if (visibleSince) { st.visibleMs += t - visibleSince; visibleSince = 0; }
      for (const [code, s] of since) st.ms.set(code, (st.ms.get(code) ?? 0) + t - s);
      since.clear();
    };
    const resume = () => {
      if (visibleSince) return;
      const t = Date.now();
      visibleSince = t;
      for (const code of intersecting) since.set(code, t);
    };
    /** 화면 가운데 줄 위에 머리가 걸린 지점 중 가장 아래 것(아래 붙은 결제 바처럼 순서와 자리가 다른 것도 맞게).
     *  아래에서 올라온 결제 시트처럼 전부 가운데 줄 밑에 있으면, 화면에 보이는 것 중 가장 위 것. */
    const atMiddle = () => {
      const mid = window.innerHeight / 2;
      let best = "", bestTop = -Infinity, low = "", lowTop = Infinity;
      for (const f of found) {
        const r = f.el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) continue;
        if (r.top <= mid && r.top > bestTop) { bestTop = r.top; best = f.code; }
        if (r.top > mid && r.top < window.innerHeight && r.top < lowTop) { lowTop = r.top; low = f.code; }
      }
      return best || low;
    };
    const placeOf = (target: Element, y: number) => {
      let best: LookFound | null = null, area = Infinity;
      for (const f of found) {
        if (!f.el.contains(target)) continue;
        const r = f.el.getBoundingClientRect();
        if (r.width * r.height < area) { area = r.width * r.height; best = f; }
      }
      if (best) return best.code;
      let code = "top", bestTop = -Infinity;
      for (const f of found) {
        const r = f.el.getBoundingClientRect();
        if (r.top <= y && r.top > bestTop) { bestTop = r.top; code = f.code; }
      }
      return code;
    };
    const send = (how: LookHow) => {
      const t = Date.now();
      st.maxPct = Math.max(st.maxPct, pctNow());
      const sec = Math.round((st.visibleMs + (visibleSince ? t - visibleSince : 0)) / 1000);
      const msOf = (code: string) => (st.ms.get(code) ?? 0) + (since.has(code) ? t - since.get(code)! : 0);
      const codes = found.map(f => f.code);
      const pts = codes.filter(c => st.reached.has(c)).join(",");
      const at = atMiddle() || lastAt;
      const d = codes.map(c => [c, Math.round(msOf(c) / 1000)] as [string, number]).filter(([, s]) => s >= 1);
      const tap = packPairs([...st.taps], ["tap"]).tap;
      const lock = packPairs([...st.locks], ["lock"]).lock;
      const key = JSON.stringify([sec, pts, at, d, tap, lock, st.maxPct]);
      const passive = how === "hide" || how === "pagehide";
      // 숨김 뒤 바로 오는 pagehide 처럼 값이 같으면 한 번만. 닫음·뒤로·결제는 방법이 바뀌었으면 다시.
      if (key === st.lastKey && (passive || how === st.lastHow)) return;
      st.lastKey = key; st.lastHow = how;
      const slim = !!o.current.slim;
      funnel(event, slug, {
        ...o.current.extra, how, sec,
        ...(slim ? {} : { pct: st.maxPct, pts: pts || undefined, at: at || undefined }),
        ...packPairs(d, slim ? ["d", "d2", "d3"] : ["d", "d2"]),
        tap, lock,
      });
    };
    const snap = () => { st.maxPct = Math.max(st.maxPct, pctNow()); lastAt = atMiddle() || lastAt; };
    live.current = { send, snap };

    const observe = () => {
      timer = 0;
      rootEl = o.current.root();
      found = rootEl ? o.current.points(rootEl) : [];
      if (!found.length) {
        if (++tries < 10) timer = window.setTimeout(observe, START_MS);
        return;
      }
      for (const f of found) byEl.set(f.el, f.code);
      io = new IntersectionObserver(entries => {
        const t = Date.now();
        for (const e of entries) {
          const code = byEl.get(e.target);
          if (!code) continue;
          if (e.isIntersecting) {
            st.reached.add(code);
            intersecting.add(code);
            if (visibleSince && !since.has(code)) since.set(code, t);
          } else {
            if (e.boundingClientRect.bottom < 0) st.reached.add(code); // 이미 위로 지나감
            intersecting.delete(code);
            const s = since.get(code);
            if (s !== undefined) { st.ms.set(code, (st.ms.get(code) ?? 0) + t - s); since.delete(code); }
          }
        }
        snap();
      }, { threshold: 0 });
      for (const f of found) io.observe(f.el);
    };
    timer = window.setTimeout(observe, START_MS);

    const onClick = (ev: MouseEvent) => {
      const target = ev.target instanceof Element ? ev.target : null;
      if (!target || !rootEl || !rootEl.contains(target) || target.closest(INTERACTIVE)) return;
      const place = placeOf(target, ev.clientY);
      bump(target.closest(LOCK_SEL) ? st.locks : st.taps, place);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") { pause(); if (!paying.current) send("hide"); }
      else resume();
    };
    const onPageHide = () => { pause(); if (!paying.current) send("pagehide"); };
    // 결제창으로 넘어갔다가 뒤로 가기로 이 화면이 그대로 돌아오면(bfcache) 다시 나감을 센다
    const onPageShow = (e: PageTransitionEvent) => { if (e.persisted) paying.current = false; if (document.visibilityState === "visible") resume(); };
    const onPop = () => { pendingHow.current = "back"; snap(); };
    document.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("popstate", onPop);

    return () => {
      if (timer) window.clearTimeout(timer);
      pause();
      io?.disconnect();
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("popstate", onPop);
      if (found.length && !paying.current) send(pendingHow.current ?? "nav");
      pendingHow.current = null;
      live.current = null;
    };
  }, [on, event, slug, scope]);

  return api.current;
}

/** 시험용 — 쌓인 값 비우기 */
export function resetScreenLooks(): void { stores.clear(); }

/** W61 B3 — 무료 결과 지점마다 화면에 보인 초 · 단추 아닌 곳/잠긴 칸 누름(funnel_dwell). 닿음·가운데·%는 funnel_reach·leave 가 이미 싣는다. */
export function useFunnelDwell(rootRef: RefObject<HTMLElement | null>, { slug, on, points = FUNNEL_POINTS[slug] }: { slug: FunnelSlug; on: boolean; points?: readonly FunnelPoint[] }) {
  useScreenLook({ event: "funnel_dwell", slug, on, slim: true, root: () => rootRef.current, points: r => findPoints(r, points) });
}

/** W61 B4 — 결제칸 보기 기록(funnel_paylook). 결제수단을 누르면 .pay(), 결제창에서 돌아오면 .resume(). */
export function usePayLook(slug: FunnelSlug, on: boolean, root: () => Element | null, extra?: Params): ScreenLook {
  // extra — 12/31 강의 판 시험이면 pv(어느 판을 봤나). 보낼 때 읽으니 화면이 열린 뒤 정해져도 실린다.
  return useScreenLook({ event: "funnel_paylook", slug, on, root, points: r => findPoints(r, PAY_LOOK_POINTS[slug]), extra });
}

/** W61 B1 — 첫 화면 보기 기록(funnel_land_leave). 시작 단추를 누르면 .how("start") 뒤 화면을 바꾼다. */
export function useLandingLook(slug: FunnelSlug, on: boolean, rootSel: string): ScreenLook {
  return useScreenLook({ event: "funnel_land_leave", slug, on, root: () => document.querySelector(rootSel), points: r => findPoints(r, LANDING_POINTS[slug]) });
}

/** W61 B5 — 유료 결과지를 읽다 떠남(funnel_after s=read): 장마다 보인 초 · 어디까지 · 마지막에 보던 장 */
export function useResultReadLook(slug: FunnelSlug, on = true) {
  useScreenLook({
    event: "funnel_after", slug, on, extra: { s: "read" }, root: () => document.body,
    points: r => {
      const { fixed, chapterAttr } = READ_POINTS[slug];
      const chapters = Array.from(r.querySelectorAll(`[${chapterAttr}]`))
        .map(el => ({ code: `ch${String(el.getAttribute(chapterAttr) ?? "").replace(/\D/g, "").slice(0, 3)}`, el }))
        .filter(f => f.code !== "ch");
      const seen = new Set<string>();
      return [...findPoints(r, fixed), ...chapters].filter(f => !seen.has(f.code) && !!seen.add(f.code));
    },
  });
}

/** W61 B5 — 결제 뒤 풀이가 뜨기까지(funnel_after s=wait): 결과가 나오면 done=ready(아직 만드는 중 pending · 오류 error), 기다리다 떠나면 left. */
export function useAfterWait(slug: string | null, state: "loading" | "ready" | "ok" | "error") {
  const w = useRef({ at: 0, done: "", left: false });
  const s = slug === "saju-grade" || slug === "guisin-saju" ? slug : null;
  useEffect(() => {
    if (!s || typeof window === "undefined") return;
    const r = w.current;
    if (!r.at) r.at = Date.now();
    if (state === "loading" || r.done) return;
    r.done = state === "ready" ? "ready" : state === "ok" ? "pending" : "error";
    funnel("funnel_after", s, { s: "wait", sec: Math.round((Date.now() - r.at) / 1000), done: r.done });
  }, [s, state]);
  useEffect(() => {
    if (!s || state !== "loading" || typeof window === "undefined") return;
    const r = w.current;
    const left = (how: "hide" | "pagehide") => {
      if (r.left || r.done || !r.at) return;
      r.left = true;
      funnel("funnel_after", s, { s: "wait", sec: Math.round((Date.now() - r.at) / 1000), done: "left", how });
    };
    const onVisibility = () => { if (document.visibilityState === "hidden") left("hide"); };
    const onPageHide = () => left("pagehide");
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => { document.removeEventListener("visibilitychange", onVisibility); window.removeEventListener("pagehide", onPageHide); };
  }, [s, state]);
}
