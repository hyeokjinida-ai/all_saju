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
/**
 * 장 하나의 그림 — 화면 위에서 아래 순서(W5 v3 시안 `export_v3/1N_N장.png`).
 *  - cover  : 장 표지 컷. 어두운 띠(第 N 章 + 제목) 아래에 깔리고, 말풍선 slot 1 이 이 위에 얹힌다.
 *  - scenes : 말풍선 칸 slot 2 · slot 3 의 도사 컷.
 * 소품 칸은 두지 않는다(대장 12/22 — 세로를 줄이려고). 장 틀: 표지+말풍선 → 말풍선 칸 2개 → 계산 카드 → 한 줄 → 직언 → 자세히 → 예고.
 */
export type ChapterArt = { cover: ArtRef; scenes: [ArtRef, ArtRef] };

/** 1~15장. 지금은 전부 무료 웹툰 v11 컷 재사용 — 새 컷이 오면 값만 바꾼다. */
export const CHAPTER_ART: Record<number, ChapterArt> = {
  1: { cover: "55", scenes: ["02", "05"] },
  2: { cover: "16", scenes: ["09", "10"] },
  3: { cover: "13", scenes: ["12", "14"] },
  4: { cover: "45", scenes: ["17", "18"] },
  5: { cover: "24", scenes: ["20", "21"] },
  6: { cover: "03", scenes: ["25", "26"] },
  7: { cover: "59", scenes: ["28", "30"] },
  8: { cover: "04", scenes: ["32", "33"] },
  9: { cover: "29", scenes: ["36", "37"] },
  10: { cover: "35", scenes: ["40", "41"] },
  11: { cover: "46", scenes: ["43", "44"] },
  12: { cover: "54", scenes: ["48", "49"] },
  13: { cover: "50", scenes: ["56", "57"] },
  14: { cover: "39", scenes: ["60", "07"] },
  15: { cover: "51", scenes: ["23", "52"] },
};

/** 맨 위 히어로(「다 열었어」) 도사 컷 */
export const HERO_ART: ArtRef = "01";
/** 들어가며 — 말풍선 slot 1 은 cover, slot 2 는 scenes[0] */
export const INTRO_ART: ChapterArt = { cover: "02", scenes: ["05", "08"] };
/** 잠긴 풀이 4종 머리 컷 */
export const SECRETS_ART: ArtRef = "62";
/** 도사의 편지 컷 */
export const LETTER_ART: ArtRef = "63";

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
