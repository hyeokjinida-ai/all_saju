// 결제한 풀이로 돌아오는 길 — 이 휴대폰에만 적어 둔다(12/23, 이메일을 결제 뒤로 옮기면서).
// 이메일을 안 적고 풀이가 나오기 전에 창을 닫아도, 같은 휴대폰으로 상품 화면에 다시 오면 바로 열 수 있게 한다.
const KEY = "myeongun-paid:";
const KEEP_MS = 30 * 86_400_000;

export function savePaidReturn(slug: string, href: string) {
  try { localStorage.setItem(KEY + slug, JSON.stringify({ href, at: Date.now() })); } catch { /* 저장 불가 — 주소 복사·메일이 남는다 */ }
}
export function clearPaidReturn(slug: string) {
  try { localStorage.removeItem(KEY + slug); } catch { /* noop */ }
}
export function readPaidReturn(slug: string): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY + slug) ?? "null") as { href?: unknown; at?: unknown } | null;
    if (!v || typeof v.href !== "string" || !/^\/(results|checkout\/success)[/?]/.test(v.href)) return null;
    return Date.now() - Number(v.at) < KEEP_MS ? v.href : null;
  } catch { return null; }
}
