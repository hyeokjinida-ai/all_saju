// 관성 갈래 · 여자 손님(남자 도사) — 「문 닫고 주저앉은 날」(몸살 난 하루). 콘티 W42(대장 12/23) 글 그대로.
// 컷 이름과 글만 쓴다 — 칸·풍선 자리는 여덟 컷 틀(eight.ts). "\n" 은 풍선 안 줄바꿈(띄어쓰기 자리).
import type { MangaScript } from "./eight";

export const GWANSEONG: MangaScript = {
  key: "gwanseong", title: "문 닫고 주저앉은 날",
  ready: false, // G1~G8 그림이 mind/gwanseong/ 에 다 오면 true
  cuts: ["G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8"],
  h1: "아픈 날도\n티 안 냈지?", opening: "열나던 날도 그랬잖아.",
  sfx1: "뚝", crowd: "너까지 이러면\n어떡해!",
  sfx3: "하하…", sfx4: ["드르륵", "탁."],
  under: "문 닫고 나서야\n다리가 풀렸네.",
  six: ["열이 펄펄 나는데", "내일 입을 옷부터 챙겨."],
  sfx7: "멈칫", seven: ["그러고 보니 오늘,", "이마 짚어 준 것도\n네 손이네."],
  ground: "남 앞에선\n주저앉지 못하는 글자지.",
  sfx8: "포옥", eight: ["좀 흐트러져도 돼.", "여긴 나밖에 없어."],
};
