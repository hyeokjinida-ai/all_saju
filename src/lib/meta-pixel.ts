export function metaPixelEnabled(): boolean {
  if (typeof window === "undefined" || process.env.NODE_ENV !== "production" ||
      !/^\d+$/.test(process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "") ||
      process.env.NEXT_PUBLIC_VERCEL_ENV === "preview" ||
      location.pathname.startsWith("/dev/") ||
      ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return false;
  if (["gate_qa", "detail_qa", "cta_qa", "demo"].some(k => new URLSearchParams(location.search).has(k))) return false;
  try {
    if (["mr_cta_qa", "mr_gate_qa", "mr_detail_qa"].some(k => sessionStorage.getItem(k) === "1")) return false;
  } catch { /* blocked storage */ }
  return true;
}
