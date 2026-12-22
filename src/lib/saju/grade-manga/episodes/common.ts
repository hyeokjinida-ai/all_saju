// 다섯 편이 같이 쓰는 컷과 박자 — 콘티 W42 「같이 쓰는 컷: H1(이쪽을 빤히 보는 얼굴), T1·T2·끝 칸(형님 말 세 마디)」.
// 자리·크기는 manga2.py(식상 편 조판)의 ①·⑧ 그대로, 끝 칸만 t4pick.py 의 T4a 쪽(대장 12/23 「마지막 컷 확정: T4a 막힌 길」).
// 그림은 public/products/saju-grade/webtoon/mind/common/.
import type { MangaPen, MangaShared } from "../layout";

/** 끝 칸 그림 이름 — 붉은 실이 감긴 바위가 길을 막고 있다(마음컷_W44 T4a, 1170×1463).
 *  그림을 바꾸면 common/<이름>.webp 를 넣고 이 이름만 바꾼다(같은 크기면 자리 그대로). */
export const KNOT_CUT: string = "T4a";

export const SHARED: MangaShared = {
  dir: "/products/saju-grade/webtoon/mind/common",
  sizes: { H1: [1170, 1463], T1: [1170, 1755], T2: [1170, 780], [KNOT_CUT]: [1170, 1463] },
};

/** 문자열 한 덩이 → 풍선 줄(“\n” 에서 나눔) */
export const L = (t: string) => t.split("\n");

/** ① 찌르는 첫마디 — H1 「근데 너,」 + 편마다 다른 둘째 풍선 → 여백 글 한 줄 */
export function opening(m: MangaPen, second: string, caps: string) {
  const h = m.cut("H1", { sl: [0, 22] }); m.bub(["근데 너,"], 18, { l: 16 });
  m.bub(L(second), h - 58, { r: 16, tail: "t", th: "l" }); m.Y += h + 56;
  m.caps([caps], 116);
}

/** ⑧ 돌아서는 말(형님 말 그대로) — T1 → T2 → 막힌 길(끝 칸), 바로 뒤가 符 매듭 카드 */
export function turn(m: MangaPen) {
  let h = m.cut("T1", { sl: [14, -12], crop: [0, 0.05, 1, 0.95] }); m.sfx("저벅", 20, 250, 34, -8, 0.85); m.sfx("저벅", 38, 212, 24, -8, 0.6);
  m.bub(["근데 이렇게", "타고났는데"], -10, { l: 14, th: "r" });
  m.bub(["왜 남들보다", "뒤처지는 것 같지?"], h - 60, { r: 14, tail: "t", th: "l" }); m.Y += h + 64;
  h = m.cut("T2", { sl: [-12, 14] }); m.bub(["누구는 집 샀다는데"], -14, { l: 14, th: "r" });
  m.bub(["넌 작년이랑 똑같고."], h - 26, { r: 16, tail: "t", th: "l" }); m.Y += h + 84;
  // 끝 칸 — t4pick.py T4a: 「턱—」은 오른쪽 아래 바위 앞, 풍선은 왼쪽 위·오른쪽 아래
  h = m.cut(KNOT_CUT, { sl: [16, 0] }); m.sfx("턱—", 244, h - 150, 62, -8);
  m.bub(["꽉 막힌 데가", "있어서야."], -34, { l: 14, th: "r" }); m.bub(["이거 봐."], h - 30, { r: 20, tail: "t", th: "l" }); m.Y += h + 56;
  // (manga2.py: 「▼ 여기에 부적(符) 카드」 + 60 → m43 — 실제 화면에선 이 자리에 바로 符 매듭 카드가 온다)
}
