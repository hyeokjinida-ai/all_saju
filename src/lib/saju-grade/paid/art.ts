// 사주 등급 유료 결과지 — 그림 설정 표(한 곳).
// 장·칸마다 고정 그림을 쓴다. 손님마다 같고, 도사 성별(m/f)만 바뀐다(손님 성별의 반대).
// 새 컷(W5 `새컷_목록_v3.md`)이 나오면 이 표의 값만 바꾼다 — 화면·생성기는 손대지 않는다.
//
// 값의 모양:
//  - "55"            → 무료 웹툰 컷 번호. 도사 성별 접두사가 붙는다: /products/saju-grade/webtoon/v11/{m|f}55.webp
//  - "prop:coins"    → 사람 없는 소품 컷(남녀 공용): /products/saju-grade/paid/props/coins.webp
//  - "new:ch04-2"    → 새 도사 컷(남녀 판): /products/saju-grade/paid/cuts/{m|f}/ch04-2.webp
// 12/22 W17: 말풍선 칸·들어가며·잠긴 풀이·편지는 새 컷 D01~D33(W14 `새컷_목록_v3.md` 장 짝 그대로, 남녀 판),
// 장 표지만 무료 웹툰 컷을 다시 쓴다(목록 규칙). 얼굴 아이콘 A01 은 지금 화면에 자리가 없어 안 쓴다.

export type ArtRef = string;
/**
 * 장 하나의 그림 — 화면 위에서 아래 순서(W5 v3 시안 `export_v3/1N_N장.png`).
 *  - cover  : 장 표지 컷. 어두운 띠(第 N 章 + 제목) 아래에 깔리고, 말풍선 slot 1 이 이 위에 얹힌다.
 *  - scenes : 말풍선 칸 slot 2 · slot 3 의 도사 컷.
 * 소품 칸은 두지 않는다(대장 12/22 — 세로를 줄이려고). 장 틀: 표지+말풍선 → 말풍선 칸 2개 → 계산 카드 → 한 줄 → 직언 → 자세히 → 예고.
 */
export type ChapterArt = { cover: ArtRef; scenes: [ArtRef, ArtRef] };

/** 1~15장. 표지 = 무료 웹툰 v11 컷, 말풍선 칸 2·3 = 새 컷 D(2N+1)·D(2N+2) — 목록의 장면 설명과 장 짝 그대로. */
export const CHAPTER_ART: Record<number, ChapterArt> = {
  1: { cover: "55", scenes: ["new:D03", "new:D04"] },
  2: { cover: "16", scenes: ["new:D05", "new:D06"] },
  3: { cover: "13", scenes: ["new:D07", "new:D08"] },
  4: { cover: "45", scenes: ["new:D09", "new:D10"] },
  5: { cover: "24", scenes: ["new:D11", "new:D12"] },
  6: { cover: "03", scenes: ["new:D13", "new:D14"] },
  7: { cover: "59", scenes: ["new:D15", "new:D16"] },
  8: { cover: "04", scenes: ["new:D17", "new:D18"] },
  9: { cover: "29", scenes: ["new:D19", "new:D20"] },
  10: { cover: "35", scenes: ["new:D21", "new:D22"] },
  11: { cover: "46", scenes: ["new:D23", "new:D24"] },
  12: { cover: "54", scenes: ["new:D25", "new:D26"] },
  13: { cover: "50", scenes: ["new:D27", "new:D28"] },
  14: { cover: "39", scenes: ["new:D29", "new:D30"] },
  15: { cover: "51", scenes: ["new:D31", "new:D32"] },
};

/** 맨 위 히어로(「다 열었어」) 도사 컷 */
export const HERO_ART: ArtRef = "01";
/** 들어가며 — 말풍선 slot 1 은 cover, slot 2 는 scenes[0]. 둘이 같은 컷이면 한 칸에 말풍선을 모은다(새 컷 D01 한 장, 말풍선 3개 자리). */
export const INTRO_ART: ChapterArt = { cover: "new:D01", scenes: ["new:D01", "new:D01"] };
/** 잠긴 풀이 4종 머리 컷 */
export const SECRETS_ART: ArtRef = "new:D02";
/** 도사의 편지 컷 */
export const LETTER_ART: ArtRef = "new:D33";

/** 그림 비율(가로 / 세로) — 무료 웹툰 컷은 2:3, 새 컷은 W14 크기 그대로(말풍선 칸 780×800 · D01 780×1040 · D02 780×520 · D33 780×960). */
export function artRatio(ref: ArtRef): string {
  if (!ref.startsWith("new:")) return "2 / 3";
  const id = ref.slice(4);
  return id === "D01" ? "3 / 4" : id === "D02" ? "3 / 2" : id === "D33" ? "13 / 16" : "39 / 40";
}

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
