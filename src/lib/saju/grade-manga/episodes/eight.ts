// 콘티 W42 네 편(비겁·재성·관성·인성)이 같이 쓰는 「여덟 컷」 틀 — 「웃고 온 날」(식상)과 같은 박자, 다른 밤.
//   H1 → 여백 글 → 1(3:2 소리) → 2(2:3 사람들 한마디) → 3(3:2 말 없음·소리) → 4(3:2 소리 한둘) → 5(2:3, 그림 아래 글)
//   → 6(2:3 풍선 둘) → 7(3:2 「멈칫」 + 집중선 풍선 둘) → 여백 글(사주값 + 두 줄) → 8(2:3 소리 + 풍선 둘, 도사로 돌아옴) → T1 T2 끝 칸(막힌 길).
// 편마다 바꾸는 것은 컷 이름과 글뿐이다(episodes/<갈래>.ts 의 MangaScript). 칸·풍선·소리 자리는 식상 편(manga2.py)의
// 같은 박자 자리를 빌렸다 — 그림이 오면 manga2.py 처럼 한 번 보고, 풍선이 얼굴·손을 가리면 그 편 데이터의 tune 으로 자리를 고친다.
import { MangaPen, type CutOpts, type MangaImageSizes } from "../layout";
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
  /** 그림을 보고 고친 자리 — 적은 것만 기본(식상 편 자리)을 덮는다 */
  tune?: EightTune;
};

/** 효과음 자리 — 칸 안 x·y(y 대신 yb 를 쓰면 칸 아래에서 위로 잰 값), 글자 크기 s, 기울기 r, 투명도 o */
type SfxAt = { x?: number; y?: number; yb?: number; s?: number; r?: number; o?: number };
/** 풍선 자리 — 칸 안 y(또는 칸 아래에서 잰 yb), 왼쪽 l 또는 오른쪽 r, 꼬리 방향 tail · 꼬리 쪽 th */
type BubAt = { y?: number; yb?: number; l?: number; r?: number; tail?: "b" | "t" | null; th?: "l" | "r" };
/** 편마다 그림에 맞춰 고친 자리. cut 은 1~8 번 칸 모양(자르기 crop·기울기 sl 등), sfx·bub 은 아래 이름의 자리 */
export type EightTune = {
  cut?: Partial<Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, CutOpts>>;
  sfx?: Partial<Record<"s1" | "s3" | "s4a" | "s4b" | "s7" | "s8", SfxAt>>;
  bub?: Partial<Record<"crowd" | "six0" | "six1" | "seven0" | "seven1" | "eight0" | "eight1", BubAt>>;
  /** 칸 사이 여백을 늘리거나 줄일 때(뒤 칸 앞에 더하는 px) — 키는 뒤 칸 번호 */
  gap?: Partial<Record<2 | 3 | 4 | 5 | 6 | 7 | 8, number>>;
};

export function eightEpisode(s: MangaScript) {
  const [c1, c2, c3, c4, c5, c6, c7, c8] = s.cuts;
  const sizes: MangaImageSizes = Object.fromEntries(s.cuts.map((c, i) => [c, s.sizes?.[c] ?? EIGHT_ASPECT[i]]));
  const m = new MangaPen(sizes, `/products/saju-grade/webtoon/mind/${s.key}`, SHARED);
  const t = s.tune ?? {};
  let h = 0;
  const cut = (no: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, name: string, d: CutOpts = {}) => (h = m.cut(name, { ...d, ...t.cut?.[no] }));
  const gap = (no: 2 | 3 | 4 | 5 | 6 | 7 | 8) => { m.Y += t.gap?.[no] ?? 0; };
  const sfx = (key: keyof NonNullable<EightTune["sfx"]>, text: string, x: number, y: number, sz: number, r: number, o = 1) => {
    const a = t.sfx?.[key];
    m.sfx(text, a?.x ?? x, a?.yb !== undefined ? h - a.yb : a?.y ?? y, a?.s ?? sz, a?.r ?? r, a?.o ?? o);
  };
  const bub = (key: keyof NonNullable<EightTune["bub"]>, text: string, y: number,
    d: { l?: number; r?: number; tail?: "b" | "t" | null; th?: "l" | "r" }) => {
    const a = t.bub?.[key];
    const side = a?.l !== undefined ? { l: a.l } : a?.r !== undefined ? { r: a.r } : d.l !== undefined ? { l: d.l } : { r: d.r };
    m.bub(L(text), a?.yb !== undefined ? h - a.yb : a?.y ?? y,
      { ...side, tail: a && "tail" in a ? a.tail : d.tail, th: a?.th ?? d.th });
  };
  // ① 찌르는 첫마디
  opening(m, s.h1, s.opening);
  // ② 그 하루 — 소리 컷 → 사람들 한마디
  cut(1, c1, { sl: [18, -14] }); sfx("s1", s.sfx1, 20, 20, 56, -12); m.Y += h - 8;
  gap(2); cut(2, c2, { sl: [-14, 20] }); bub("crowd", s.crowd, h - 52, { l: 14, tail: "t", th: "l" }); m.Y += h + 72;
  // ③ 말 없는 얼굴
  gap(3); cut(3, c3, { x: 22, w: 338, sl: [-12, 14] }); sfx("s3", s.sfx3, 250, h - 8, 38, 6, 0.85); m.Y += h + 96;
  // ④ 닫히는 소리
  gap(4); cut(4, c4, { sl: [0, 18] });
  if (s.sfx4[0]) sfx("s4a", s.sfx4[0], 16, 16, 46, -10);
  if (s.sfx4[1]) sfx("s4b", s.sfx4[1], 284, h - 64, 54, 6);
  m.Y += h + 90;
  // ⑤ 혼자 남은 자리 — 그림 아래 글
  gap(5); cut(5, c5); m.Y += h;
  m.caps([s.under], 104);
  // ⑥ 제 몫은 이제야
  gap(6); cut(6, c6, { sl: [18, -16] }); bub("six0", s.six[0], -6, { l: 12, tail: "b", th: "r" });
  bub("six1", s.six[1], h - 54, { r: 14, tail: "t", th: "l" }); m.Y += h + 76;
  // ⑦ 멈칫
  gap(7); cut(7, c7, { sl: [-12, 12] }); sfx("s7", s.sfx7, 270, 14, 44, 10); m.Y += h;
  m.focus(-8, 210, 60, 0.4); h = 0; bub("seven0", s.seven[0], 18, { l: 22, tail: null, th: "l" });
  bub("seven1", s.seven[1], 84, { r: 22, tail: null, th: "l" }); m.Y += 206;
  // 사주값 — 여백 글 첫 줄이 손님 사주값(ground)
  m.caps([{ slot: "ground" }, s.ground], 160);
  // ⑧ 도사로 돌아와 직접 해 주는 말
  m.Y += 20; gap(8); cut(8, c8, { sl: [-16, 18] }); sfx("s8", s.sfx8, 240, -20, 50, 8);
  bub("eight0", s.eight[0], 10, { l: 18, tail: "b", th: "r" }); bub("eight1", s.eight[1], h - 46, { r: 16, tail: "t", th: "l" }); m.Y += h + 110;
  // ⑨ 돌아서는 말 (형님 말 그대로)
  turn(m);
  return m.done(s.key);
}
