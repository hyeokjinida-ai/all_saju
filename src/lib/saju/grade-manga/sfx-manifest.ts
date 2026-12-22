// 자동 생성 — python scripts/gen-grade-manga-sfx.py <YeonSung-Regular.ttf> (손으로 고치지 않는다)
// 효과음 글자선 SVG 목록. 글꼴: Yeon Sung — Copyright 2018 The BM YEONSUNG Project Authors, SIL Open Font License 1.1.
// w·h = 글자 상자(폭 360 기준 px, 높이 1.2em) · px·py = 테두리·삐침이 들어갈 둘레 여백(상자 가운데가 돌리는 축)
export type MangaSfxArt = { src: string; w: number; h: number; px: number; py: number };
export const MANGA_SFX: Record<string, MangaSfxArt> = {
  "siksang:짠—@56": { src: "/products/saju-grade/webtoon/mind/siksang/sfx-01.svg", w: 90.66, h: 67.2, px: 4, py: 4 },
  "siksang:하하하!@46": { src: "/products/saju-grade/webtoon/mind/siksang/sfx-02.svg", w: 117.81, h: 55.2, px: 4, py: 4 },
  "siksang:왁자지껄@34": { src: "/products/saju-grade/webtoon/mind/siksang/sfx-03.svg", w: 95.2, h: 40.8, px: 4, py: 4 },
  "siksang:하하…@38": { src: "/products/saju-grade/webtoon/mind/siksang/sfx-04.svg", w: 91.12, h: 45.6, px: 4, py: 4 },
  "siksang:드르륵@46": { src: "/products/saju-grade/webtoon/mind/siksang/sfx-05.svg", w: 89.52, h: 55.2, px: 4, py: 4 },
  "siksang:탁.@54": { src: "/products/saju-grade/webtoon/mind/siksang/sfx-06.svg", w: 51.52, h: 64.8, px: 4, py: 4 },
  "siksang:후…@42": { src: "/products/saju-grade/webtoon/mind/siksang/sfx-07.svg", w: 61.74, h: 50.4, px: 4, py: 4 },
  "siksang:달그락@36": { src: "/products/saju-grade/webtoon/mind/siksang/sfx-08.svg", w: 77.54, h: 43.2, px: 4, py: 4 },
  "siksang:멈칫@44": { src: "/products/saju-grade/webtoon/mind/siksang/sfx-09.svg", w: 60.68, h: 52.8, px: 4, py: 4 },
  "siksang:톡톡@50": { src: "/products/saju-grade/webtoon/mind/siksang/sfx-10.svg", w: 61, h: 60, px: 4, py: 4 },
  "siksang:저벅@34": { src: "/products/saju-grade/webtoon/mind/siksang/sfx-11.svg", w: 47.02, h: 40.8, px: 4, py: 4 },
  "siksang:저벅@24": { src: "/products/saju-grade/webtoon/mind/siksang/sfx-12.svg", w: 33.19, h: 28.8, px: 4, py: 4 },
  "siksang:꽈악—@58": { src: "/products/saju-grade/webtoon/mind/siksang/sfx-13.svg", w: 137.05, h: 69.6, px: 4, py: 4 },
};

export const sfxKey = (episode: string, text: string, fs: number) => `${episode}:${text}@${fs}`;
