// 인성 갈래 · 여자 손님(남자 도사) — 「하려다 만 말」(비 오는 밤). 콘티 W42(대장 12/23) 글 그대로.
// 컷 이름과 글만 쓴다 — 칸·풍선 자리는 여덟 컷 틀(eight.ts). "\n" 은 풍선 안 줄바꿈(띄어쓰기 자리).
import type { MangaScript } from "./eight";

export const INSEONG: MangaScript = {
  key: "inseong", title: "하려다 만 말",
  ready: false, // I1~I8 그림이 mind/inseong/ 에 다 오면 true
  cuts: ["I1", "I2", "I3", "I4", "I5", "I6", "I7", "I8"],
  h1: "말하려다\n만 거 있지?", opening: "그 밤에도 그랬잖아.",
  sfx1: "저기…", crowd: "너한테 말하니까\n속이 다 시원하다!",
  sfx3: "꿀꺽", sfx4: ["쏴아—", ""],
  under: "다들 속이 시원해져서 갔는데\n네 속은 그대로네.",
  six: ["밤새 써 놓고", "아침엔 다 구겨 버렸지."],
  sfx7: "꾸깃", seven: ["괜히 걱정할까 봐,", "이번에도\n“아무 일 없어.”"],
  ground: "남 얘긴 다 담아 주면서\n제 말은 삼키는 글자지.",
  sfx8: "바스락", eight: ["네가 구긴 거,", "내가 다 읽었어."],
};
