/** 「~을/~를」 — 마지막 한글 음절의 받침으로 고른다(기질을 · 때를 · 자리를). 한글이 없으면 「를」. */
export function objectJosa(word: string): "을" | "를" {
  const last = [...word].reverse().find((c) => c >= "가" && c <= "힣");
  return last && (last.charCodeAt(0) - 0xac00) % 28 !== 0 ? "을" : "를";
}
