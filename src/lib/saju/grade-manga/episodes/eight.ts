// 콘티 W42 네 편(비겁·재성·관성·인성)이 같이 쓰는 「여덟 컷」 틀 — 「웃고 온 날」(식상)과 같은 박자, 다른 밤.
//   H1 → 여백 글 → 1(3:2 소리) → 2(2:3 사람들 한마디) → 3(3:2 말 없음·소리) → 4(3:2 소리 한둘) → 5(2:3, 그림 아래 글)
//   → 6(2:3 풍선 둘) → 7(3:2 「멈칫」 + 집중선 풍선 둘) → 여백 글(사주값 + 두 줄) → 8(2:3 소리 + 풍선 둘, 도사로 돌아옴) → T1 T2 끝 칸(막힌 길).
// 편마다 바꾸는 것은 컷 이름과 글뿐이다(episodes/<갈래>.ts 의 MangaScript). 칸·풍선·소리 자리는 식상 편(manga2.py)의
// 같은 박자 자리를 빌렸다 — 그림이 오면 manga2.py 처럼 한 번 보고, 풍선이 얼굴·손을 가리면 자리를 고친다.
import { MangaPen, type MangaImageSizes } from "../layout";
import { L, opening, SHARED, turn } from "./common";

/** 여덟 컷의 기본 크기(콘티 표의 3:2 · 2:3) — 다시 그린 그림 크기가 다르면 그 편 데이터의 sizes 로 덮는다 */
const R32 = [1170, 780] as const, R23 = [1170, 1755] as const;
export const EIGHT_ASPECT = [R32, R23, R32, R32, R23, R23, R32, R23] as const;

type Two = readonly [string, string];
/** 한 편의 데이터. 글의 "\n" 은 풍선 안 줄바꿈(띄어쓰기 자리에만 넣는다 — 글자는 콘티 그대로) */
export type MangaScript = {
  key: "bigyeop" | "jaeseong" | "gwanseong" | "inseong";
  title: string;
  /** 그림 여덟 장이 public/products/saju-grade/webtoon/mind/<key>/ 에 다 오면 true — 그 전엔 이 갈래 손님에게 만화가 안 나온다 */
  ready: boolean;
  /** 컷 이름 여덟 — 그림 파일 이름(<이름>.webp) */
  cuts: readonly [string, string, string, string, string, string, string, string];
  /** ① H1 둘째 풍선 · 그 뒤 여백 글 */
  h1: string; opening: string;
  /** ② 1 소리 · 2 사람들 한마디 */
  sfx1: string; crowd: string;
  /** ③ 3 소리(말 없음) · ④ 4 소리 — [왼쪽 위 큰 소리, 오른쪽 아래 끝소리], 없으면 "" */
  sfx3: string; sfx4: Two;
  /** ⑤ 5 그림 아래 글 */
  under: string;
  /** ⑥ 6 풍선 둘 */
  six: Two;
  /** ⑦ 7 소리 · 집중선 풍선 둘 */
  sfx7: string; seven: Two;
  /** 여백 글 — 첫 줄은 손님 사주값(「네 사주엔 비견이 넷이야.」), 그다음 이 글 */
  ground: string;
  /** ⑧ 8 소리 · 풍선 둘(도사로 돌아와 직접 해 주는 말) */
  sfx8: string; eight: Two;
  /** 그림 크기가 기본(3:2 · 2:3)과 다를 때만 */
  sizes?: MangaImageSizes;
};

export function eightEpisode(s: MangaScript) {
  const [c1, c2, c3, c4, c5, c6, c7, c8] = s.cuts;
  const sizes: MangaImageSizes = Object.fromEntries(s.cuts.map((c, i) => [c, s.sizes?.[c] ?? EIGHT_ASPECT[i]]));
  const m = new MangaPen(sizes, `/products/saju-grade/webtoon/mind/${s.key}`, SHARED);
  let h: number;
  // ① 찌르는 첫마디
  opening(m, s.h1, s.opening);
  // ② 그 하루 — 소리 컷 → 사람들 한마디
  h = m.cut(c1, { sl: [18, -14] }); m.sfx(s.sfx1, 20, 20, 56, -12); m.Y += h - 8;
  h = m.cut(c2, { sl: [-14, 20] }); m.bub(L(s.crowd), h - 52, { l: 14, tail: "t", th: "l" }); m.Y += h + 72;
  // ③ 말 없는 얼굴
  h = m.cut(c3, { x: 22, w: 338, sl: [-12, 14] }); m.sfx(s.sfx3, 250, h - 8, 38, 6, 0.85); m.Y += h + 96;
  // ④ 닫히는 소리
  h = m.cut(c4, { sl: [0, 18] });
  if (s.sfx4[0]) m.sfx(s.sfx4[0], 16, 16, 46, -10);
  if (s.sfx4[1]) m.sfx(s.sfx4[1], 284, h - 64, 54, 6);
  m.Y += h + 90;
  // ⑤ 혼자 남은 자리 — 그림 아래 글
  h = m.cut(c5); m.Y += h;
  m.caps([s.under], 104);
  // ⑥ 제 몫은 이제야
  h = m.cut(c6, { sl: [18, -16] }); m.bub(L(s.six[0]), -6, { l: 12, th: "r" });
  m.bub(L(s.six[1]), h - 54, { r: 14, tail: "t", th: "l" }); m.Y += h + 76;
  // ⑦ 멈칫
  h = m.cut(c7, { sl: [-12, 12] }); m.sfx(s.sfx7, 270, 14, 44, 10); m.Y += h;
  m.focus(-8, 210, 60, 0.4); m.bub(L(s.seven[0]), 18, { l: 22, tail: null });
  m.bub(L(s.seven[1]), 84, { r: 22, tail: null }); m.Y += 206;
  // 사주값 — 여백 글 첫 줄이 손님 사주값(ground)
  m.caps([{ slot: "ground" }, s.ground], 160);
  // ⑧ 도사로 돌아와 직접 해 주는 말
  m.Y += 20; h = m.cut(c8, { sl: [-16, 18] }); m.sfx(s.sfx8, 240, -20, 50, 8);
  m.bub(L(s.eight[0]), 10, { l: 18, th: "r" }); m.bub(L(s.eight[1]), h - 46, { r: 16, tail: "t", th: "l" }); m.Y += h + 110;
  // ⑨ 돌아서는 말 (형님 말 그대로)
  turn(m);
  return m.done(s.key);
}
