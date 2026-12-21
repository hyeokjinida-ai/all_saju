// 사주 등급 유료 결과지 — 그림 설정 표(한 곳).
// 장·칸마다 고정 그림을 쓴다. 손님마다 같고, 도사 성별(m/f)만 바뀐다(손님 성별의 반대).
// 새 컷(W5 `새컷_목록_v3.md`)이 나오면 이 표의 값만 바꾼다 — 화면·생성기는 손대지 않는다.
//
// 값의 모양:
//  - "55"            → 무료 웹툰 컷 번호. 도사 성별 접두사가 붙는다: /products/saju-grade/webtoon/v11/{m|f}55.webp
//  - "prop:coins"    → 사람 없는 소품 컷(남녀 공용): /products/saju-grade/paid/props/coins.webp
//  - "new:ch04-2"    → 새 도사 컷(남녀 판): /products/saju-grade/paid/cuts/{m|f}/ch04-2.webp
// 지금은 새 컷이 없어 전부 무료 웹툰 컷을 임시로 넣었다(2026-12-22).

export type ArtRef = string;
export type ChapterArt = { cover: ArtRef; panels: [ArtRef, ArtRef, ArtRef] };

/** 1~15장. cover = 장 표지(어두운 띠 옆 도사 컷), panels = 말풍선 장면 칸 1·2·3(slot 번호와 같다). */
export const CHAPTER_ART: Record<number, ChapterArt> = {
  1: { cover: "55", panels: ["02", "05", "08"] },
  2: { cover: "16", panels: ["09", "10", "11"] },
  3: { cover: "13", panels: ["12", "14", "15"] },
  4: { cover: "45", panels: ["17", "18", "19"] },
  5: { cover: "24", panels: ["20", "21", "22"] },
  6: { cover: "03", panels: ["25", "26", "27"] },
  7: { cover: "59", panels: ["28", "30", "31"] },
  8: { cover: "04", panels: ["32", "33", "34"] },
  9: { cover: "29", panels: ["36", "37", "38"] },
  10: { cover: "35", panels: ["40", "41", "42"] },
  11: { cover: "46", panels: ["43", "44", "47"] },
  12: { cover: "54", panels: ["48", "49", "53"] },
  13: { cover: "50", panels: ["56", "57", "58"] },
  14: { cover: "39", panels: ["60", "07", "06"] },
  15: { cover: "51", panels: ["23", "52", "61"] },
};

export const INTRO_ART: ChapterArt = { cover: "01", panels: ["01", "02", "05"] };
export const SECRETS_ART: ArtRef = "62";
export const LETTER_ART: [ArtRef, ArtRef] = ["63", "64"];

/** 그림 경로. dosa = "m"(남자 도사) | "f"(여자 도사). */
export function artSrc(ref: ArtRef, dosa: "m" | "f"): string {
  if (ref.startsWith("prop:")) return `/products/saju-grade/paid/props/${ref.slice(5)}.webp`;
  if (ref.startsWith("new:")) return `/products/saju-grade/paid/cuts/${dosa}/${ref.slice(4)}.webp`;
  return `/products/saju-grade/webtoon/v11/${dosa}${ref}.webp`;
}

/** 손님 성별의 반대 도사. 성별을 모르면 여자 손님과 같이 남자 도사(m) — 무료 웹툰과 같은 규칙. */
export function dosaFor(gender: string | null | undefined): "m" | "f" {
  return gender === "male" ? "f" : "m";
}
