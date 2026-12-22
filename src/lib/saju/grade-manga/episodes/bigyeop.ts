// 비겁 갈래 · 여자 손님(남자 도사) — 「다 들어 준 날」(남의 짐을 나르는 하루). 콘티 W42(대장 12/23) 글 그대로.
// 컷 이름과 글만 쓴다 — 칸·풍선 자리는 여덟 컷 틀(eight.ts). "\n" 은 풍선 안 줄바꿈(띄어쓰기 자리).
import type { MangaScript } from "./eight";

export const BIGYEOP: MangaScript = {
  key: "bigyeop", title: "다 들어 준 날",
  ready: false, // B1~B8 그림이 mind/bigyeop/ 에 다 오면 true
  cuts: ["B1", "B2", "B3", "B4", "B5", "B6", "B7", "B8"],
  h1: "힘들단 말,\n언제 마지막으로 했어?", opening: "그날도 네가 들었잖아.",
  sfx1: "번쩍", crowd: "넌 알아서 잘하잖아!",
  sfx3: "하하…", sfx4: ["끼익", "쿵."],
  under: "고맙단 말보다\n문 닫히는 소리가 빨랐네.",
  six: ["남의 짐은\n다 날라 주고", "네 짐은 이제야 들어."],
  sfx7: "멈칫", seven: ["그러고 보니 오늘,", "“무겁지?”\n묻는 사람이 없었네."],
  ground: "뭐든 제 손으로 해야\n마음이 놓이는 글자지.",
  sfx8: "휙", eight: ["이리 줘.", "오늘은 내가 들게."],
};
