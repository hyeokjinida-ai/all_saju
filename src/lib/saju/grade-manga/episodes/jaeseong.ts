// 재성 갈래 · 여자 손님(남자 도사) — 「꽃신을 내려놓은 날」(장날 저녁). 콘티 W42(대장 12/23) 글 그대로.
// 컷 이름과 글만 쓴다 — 칸·풍선 자리는 여덟 컷 틀(eight.ts). "\n" 은 풍선 안 줄바꿈(띄어쓰기 자리).
import type { MangaScript } from "./eight";

export const JAESEONG: MangaScript = {
  key: "jaeseong", title: "꽃신을 내려놓은 날",
  ready: false, // J1~J8 그림이 mind/jaeseong/ 에 다 오면 true
  cuts: ["J1", "J2", "J3", "J4", "J5", "J6", "J7", "J8"],
  h1: "네 건 맨날\n내려놓지?", opening: "장날에도 그랬잖아.",
  sfx1: "짤랑", crowd: "네가 우리 중에\n제일 낫잖아!",
  sfx3: "하하…", sfx4: ["", "톡."],
  under: "바구니는 무거운데\n네 건 하나도 없네.",
  six: ["이거 하나 살까 하고", "세 번을 들었다 놨다."],
  sfx7: "멈칫", seven: ["너도 빠듯한데", "아무도 모르더라."],
  ground: "남 챙길 셈은 빠른데\n제 몫은 빼먹는 글자지.",
  sfx8: "스윽", eight: ["이건 네 거야.", "오늘은 내가 살게."],
};
