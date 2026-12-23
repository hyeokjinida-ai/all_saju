"use client";

// W61 B6 — 손님 화면에서 잡히지 않은 오류 · 못 불러온 그림을 자체 DB 로만 남긴다(메타·Clarity 안 감).
// 싣는 것: 종류(js|promise|img) · 화면 이름(주소의 번호·토큰은 :id) · 짧은 코드(오류 이름:글 해시 여섯 자) · 파일 이름 · 줄.
// 오류 글 자체·주소의 물음표 뒤·입력 값은 싣지 않는다. 한 페이지에 같은 것은 한 번, 모두 다섯 건까지.
import { useEffect } from "react";
import { trackOwn } from "@/lib/analytics";
import { screenPath } from "@/lib/funnel-track";

const MAX = 5;

/** 짧은 해시(같은 오류끼리 묶으려고 — 글은 안 남긴다) */
export function shortHash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36).slice(0, 6);
}
/** 파일 주소 → 파일 이름만(물음표·# 뒤는 지움). next/image 주소면 원래 그림 이름. */
export function fileName(url: string): string {
  try {
    const u = new URL(url, "https://x.invalid");
    const inner = u.pathname.startsWith("/_next/image") ? u.searchParams.get("url") ?? "" : "";
    const path = inner ? new URL(inner, "https://x.invalid").pathname : u.pathname;
    return (path.split("/").pop() ?? "").slice(0, 60);
  } catch { return ""; }
}
/** 확장 프로그램·남의 스크립트(글이 가려진 「Script error.」)·크기 관찰 경고는 우리 화면 오류가 아니다 */
export function errorNoise(message: string, file: string): boolean {
  return /^Script error\.?$/i.test(message) || /ResizeObserver loop/i.test(message) || /^(chrome|moz|safari)-extension:/i.test(file);
}

export function ErrorBeacon() {
  useEffect(() => {
    const seen = new Set<string>();
    const report = (kind: "js" | "promise" | "img", code: string, src: string, ln?: number) => {
      if (location.pathname.startsWith("/admin")) return;
      const key = `${kind}|${code}|${src}`;
      if (seen.size >= MAX || seen.has(key)) return;
      seen.add(key);
      const screen = screenPath(location.pathname);
      try { trackOwn("client_error", { kind, screen, code: code.slice(0, 60), src: src || undefined, ln }, screen); } catch { /* 기록 실패는 무시 */ }
    };
    const onError = (ev: Event) => {
      const t = ev.target;
      if (t instanceof HTMLImageElement) { report("img", "img", fileName(t.currentSrc || t.src)); return; }
      if (!(ev instanceof ErrorEvent)) return;
      const message = String(ev.message ?? "");
      if (errorNoise(message, ev.filename ?? "")) return;
      const name = ev.error instanceof Error ? ev.error.name : "Error";
      report("js", `${name}:${shortHash(message)}`, fileName(ev.filename ?? ""), ev.lineno || undefined);
    };
    const onRejection = (ev: PromiseRejectionEvent) => {
      const r = ev.reason;
      const name = r instanceof Error ? r.name : typeof r;
      const message = r instanceof Error ? r.message : String(r ?? "");
      if (errorNoise(message, "")) return;
      report("promise", `${name}:${shortHash(message)}`, "");
    };
    window.addEventListener("error", onError, true); // 그림 오류는 거품이 안 올라와 잡는 단계에서
    window.addEventListener("unhandledrejection", onRejection);
    return () => { window.removeEventListener("error", onError, true); window.removeEventListener("unhandledrejection", onRejection); };
  }, []);
  return null;
}
