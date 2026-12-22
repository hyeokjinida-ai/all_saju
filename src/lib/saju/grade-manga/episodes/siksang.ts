// 식상 갈래 · 여자 손님(남자 도사) — 「웃고 온 날」(W38 콘티 → 조판 2 manga2.py, 12/23 형님 「ㄱㄱ」 · 대장 「판 바뀜」).
// manga2.py 를 한 줄씩 그대로 옮겼다(같이 쓰는 ①·⑧ 은 common.ts). 대사·순서는 한 글자도 바꾸지 않는다(형님 말 세 줄 포함).
// 바꾼 것: ⑥ 여백 글 첫 줄은 손님 사주값(ground 자리 — 「네 사주엔 식신이 셋이야.」),
//          맨 앞 컷 42(m42)와 맨 뒤 컷 43(m43)·「▼ 여기에 부적(符) 카드」 표시는 이음매를 보려고 붙인 것이라 뺀다 —
//          실제 화면에선 컷 42 → 「겉 다르고 속 다른 세 가지」 카드 → 이 만화 → 바로 符 매듭 카드.
// 그림: public/products/saju-grade/webtoon/mind/siksang/<이름>.webp(가로 780) = 마음컷_W43/webp(대장 12/23 그림체 확정).
//   H4 만 채도 0.8(여기 sat), 나머지는 원래 색. 다시 그린 그림은 같은 이름·같은 원본 크기로 갈아 끼우면 풍선 자리·크기는 그대로.
import { MangaPen, type MangaImageSizes } from "../layout";
import { opening, SHARED, turn } from "./common";

export const SIKSANG_DIR = "/products/saju-grade/webtoon/mind/siksang";

/** 원본 크기(1170 폭) — manga2.py 가 칸 높이를 잰 PNG 와 같다 */
export const SIKSANG_SIZES: MangaImageSizes = {
  N1: [1170, 780], H2: [1170, 1755], H3b: [1170, 780], N2: [1170, 780], N3: [1170, 1170],
  H4: [1170, 1755], H5: [1170, 1755], H6: [1170, 780], N5: [1170, 780], N6: [1170, 780], H7b: [1170, 1755],
};

function draw(m: MangaPen) {
  let h: number;
  // ① 찌르는 첫마디
  opening(m, "웃고 온 날이\n더 힘들지?", "그날도 그랬잖아.");
  // ② 그 밤
  h = m.cut("N1", { sl: [18, -14] }); m.sfx("짠—", 20, 20, 56, -12); m.sfx("하하하!", 216, h - 70, 46, 8); m.Y += h - 8;
  h = m.cut("H2", { sl: [-14, 20], crop: [0, 0.1, 1, 0.84] }); m.sfx("왁자지껄", 14, 20, 34, -8);
  m.bub(["역시 네가 있어야", "재밌다니까!"], h - 52, { l: 14, tail: "t", th: "l" }); m.Y += h + 72;
  // ③ 말 없는 얼굴
  h = m.cut("H3b", { x: 22, w: 338, sl: [-12, 14] }); m.sfx("하하…", 250, h - 8, 38, 6, 0.85); m.Y += h + 96;
  // ④ 다 갔다
  h = m.cut("N2", { sl: [0, 18] }); m.sfx("드르륵", 16, 16, 46, -10); m.sfx("탁.", 284, h - 64, 54, 6); m.Y += h + 90;
  h = m.cut("N3", { x: 186, w: 160, sl: [8, -8] }); m.sfx("후…", 128, 30, 42, -6, 0.85); m.Y += h + 90;
  h = m.cut("H4", { crop: [0, 0.1, 1, 0.84], sat: 0.8 }); m.Y += h;
  m.caps(["다들 실컷 떠들다 갔네."], 104);
  // ⑤ 서서 먹는 밥
  h = m.cut("H5", { sl: [18, -16], crop: [0, 0.02, 1, 0.94] }); m.sfx("달그락", 14, h - 170, 36, -14);
  m.bub(["남 입에 들어갈 건", "다 해 놓고"], -6, { l: 12, th: "r" });
  m.bub(["네 밥은 이제야,", "서서 대충."], h - 54, { r: 14, tail: "t", th: "l" }); m.Y += h + 76;
  h = m.cut("H6", { sl: [-12, 12] }); m.sfx("멈칫", 270, 14, 44, 10); m.Y += h;
  m.focus(-8, 210, 60, 0.4); m.bub(["그러고 보니 오늘,"], 18, { l: 22, tail: null });
  m.bub(["“넌 어때?”", "묻는 사람이 없었네."], 84, { r: 22, tail: null }); m.Y += 206;
  // ⑥ 들킨 눈 — 여백 글 첫 줄이 손님 사주값(ground)
  h = m.cut("N5", { sl: [12, -12] }); m.bub(["……"], h - 18, { l: 24, tail: "t", th: "r" }); m.Y += h + 46;
  m.caps([{ slot: "ground" }, "주는 건 잘하는데\n달란 말은 못 하는 글자지."], 160);
  // ⑦ 자리를 내준다
  m.Y += 20; h = m.cut("N6", { w: 322, sl: [14, -10] }); m.sfx("톡톡", 240, -20, 50, 8); m.Y += h + 30;
  h = m.cut("H7b", { sl: [-16, 18] }); m.bub(["앉아 봐."], 10, { l: 18, th: "r" });
  m.bub(["이제 네 얘기 하자."], h - 46, { r: 16, tail: "t", th: "l" }); m.Y += h + 110;
  // ⑧ 돌아서는 말 (형님 말 그대로)
  turn(m);
}

export function siksangEpisode() {
  const m = new MangaPen(SIKSANG_SIZES, SIKSANG_DIR, SHARED);
  draw(m);
  return m.done("siksang");
}
