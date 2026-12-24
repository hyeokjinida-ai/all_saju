// =====================================================
// 귀신사주 귀신 열두 종 사전 (W24, 2026-12-22 형님 「어떤 귀신 붙어있는지 그런건?? 안해???」)
// =====================================================
// · 이름·한자는 민간에 내려오는 귀신 이름이라 그대로 쓴다(원조 토속사주와 같은 열둘).
// · 글은 전부 명운록이 새로 썼다 — 원조 사전·천기문 글·나무위키 100문서와 6글자 겹침 0(scripts/guisin-ghost-check.ts 가 센다).
// · W32(12/22): use·정체·언제부터 칸이 열두 종 다 한 틀(「그 ○○을 ○○에 쓰믄」 · 「니가 ~는 기 이놈 탓인 기라」 · 「니가 처음 ~부터 붙었데이」)이라
//   귀신마다 틀을 다르게 새로 썼다(할매 목격담·옛 직함·숫자·물음·카더라·남의 대사 …). 한 줄·버릇은 화면에 나가는 말이라 그대로 둔다.
// · 말투는 봉화 할매 경상도 입말(W18 말투 규칙·검사기 그대로). 귀신이 하는 「한 줄」도 사투리 입말로 끝낸다.
// · 무료 화면(A판): W35까지는 그림만. W36부터 귀신 「한 줄」과 언제부터(paid.since)의 장면 앞부분(free)이 보이고, 이름은 ██ 로 가린다.
//   이름·한자·버릇·정체는 무료 응답에 싣지 않는다(guisinGhostPublic). B판(2차)은 따로.
// · 유료 鬼 편(1편)·부리는 법(2편)은 이 사전 값을 생성 입력으로 받는다(guisin-prompt.ts buildGuisinFactsBlock).

import { GHOST_ORDER, type GhostId } from "./guisin-ghost-rule";

export type { GhostId } from "./guisin-ghost-rule";

export type GuisinGhost = {
  id: GhostId;
  /** 한글 이름 */
  name: string;
  hanja: string;
  /** 이름 뒤 조사 — 「아귀라」 / 「물귀신이라」 */
  particle: "라" | "이라";
  /** 귀신이 중얼거리는 한 줄 — B판 무료에 공개(「“…” 카는 놈이데이」) */
  line: string;
  /** 붙은 버릇 — 유료 「▶ {이름} : {버릇}」 줄 */
  habit: string;
  /** 부리는 법 한 줄 */
  use: string;
  /** 무엇이 넘쳐서 붙었나(할매 말, 사주 용어 없이) — 유료 생성 입력 */
  overflow: string;
  /** 유료 鬼 편 재료 */
  paid: {
    /** 정체 */
    identity: string;
    /** 언제부터 따라왔나 */
    since: string;
    /** 부리는 법 */
    howTo: string;
  };
  /** W36 무료 A판 — 언제부터(paid.since)의 장면만 보이고, lead 뒤는 가린다(유료 1편이 푼다). 이름·한자는 넣지 않는다. */
  free: { scene: string; lead: string; /** 결제창 「언제 붙었나」 줄 — 위 장면을 짧게(\n 뒤에 흐린 말이 붙는다) */ short: string };
  /** W55 무료 2번(장부 종이) 끝의 붉은 큰 글씨 「근데 …제?」 — 버릇·정체에서 나온 생활 모습. \n 은 화면 줄바꿈 — 뜻 단위로 끊고 한 줄 열 글자 안팎(360 폭에서 한 줄에 든다). 이름은 안 넣는다. */
  sting: string;
  /** W55 무료 5번 「이놈이 니 앞에서 막고 선 자리 셋」 — pre·post 는 화면에 나가고 ans 는 흐린 채움말로 가린다(무료 응답엔 글자 수와 채움말만).
   *  가린 답은 유료가 그대로 답한다(guisin-prompt.ts buildGuisinFactsBlock): money → 3편 「돈이 새는 구멍」 · people → 8편 「거리를 둘 사람」
   *  · time 뒤에 붙는 「20██년」 → 10편 [결론]의 해(할매 달력 ★ 해, guisin-year.ts). */
  seats: {
    money: { pre: string; ans: string; post: string };
    people: { pre: string; ans: string; post: string };
    time: string;
  };
  /** W55 무료 4번 그림 칸 — 그림 자리(object-position)와 귀신 목소리 줄 자리. 얼굴·손을 글자가 덮지 않게 그림마다 맞췄다. */
  frame: { pos: string; voice: "top" | "bottom"; zoom?: { scale: number; origin: string } };
  /** 선명한 그림 한 장(세로 2:3). 흐린 판·「?」 판은 화면이 코드로 만든다. */
  image: string;
  imageAlt: string;
};

const img = (id: GhostId) => `/products/guisin-saju/ghosts/${id}.webp`;


export const GUISIN_GHOSTS: Record<GhostId, GuisinGhost> = {
  galgwi: {
    id: "galgwi", name: "갈귀", hanja: "渴鬼", particle: "라",
    line: "통장이 차도 목은 와 이리 마르노",
    habit: "쥔 돈보다 놓친 돈을 더 세는 버릇",
    use: "이놈 붙은 사람치고 장사판에서 쫄딱 망한 꼴은 할매가 아직 몬 봤데이.",
    overflow: "돈 쥐는 기운",
    paid: {
      identity: "가뭄 든 해, 금 간 물독을 끌어안고 숨이 넘어간 넋이데이. 바가지로 퍼 부어도 늘 반 독인 줄 안다 카이. 그래서 통장이 차도 니 목은 마르제.",
      since: "첫 월급 받던 달, 통장 찍어 보고 한참 들여다봤제? 그날 이놈이 니 어깨에 올라탔데이.",
      howTo: "쫓을수록 더 목말라 하는 놈이데이. 달마다 들어온 돈을 공책에 적어 놓고 소리 내 읽어 봐라. 찬 독을 눈으로 봐야 이놈 목도 좀 축여진다 카이.",
    },
    free: { scene: "첫 월급 받던 달, 통장 찍어 보고 한참 들여다봤제?", lead: "그날 이놈이 니", short: "첫 월급 통장 보던\n그날 이놈이" },
    sting: "근데\n월급이 통장에 꽂혀도\n자다 깨믄\n잔고부터 다시 보제?",
    seats: {
      money: { pre: "버는 재주는 있는데, 꼭", ans: "놓친 거 메우려다", post: "더 새 나간다 카이." },
      people: { pre: "만나고 온 날이믄 유독 목이 타는 사람이 있제? 그 사람은", ans: "니 살림을 남하고 대 보는", post: "사람이데이." },
      time: "이놈 목이 한 번은 축여지는 해가 있데이.",
    },
    frame: { pos: "64% 50%", voice: "top" },
    image: img("galgwi"),
    imageAlt: "갈라진 마당에서 깨진 물독을 끌어안고 엎드린 갈귀를 먹으로 그린 낡은 그림",
  },
  janggungwi: {
    id: "janggungwi", name: "장군귀", hanja: "將軍鬼", particle: "라",
    line: "싸움은 끝났는데 갑옷을 우째 벗노",
    habit: "쉴 때도 어깨에 힘을 못 빼는 버릇",
    use: "옛날 같으믄 니는 동네 반장 감이데이. 궂은일 터지믄 다들 니 집 대문부터 두드린다 카이.",
    overflow: "누르고 다잡는 기운",
    paid: {
      identity: "싸움 끝난 줄도 모르고 녹슨 창 들고 보초 서는 장수 넋이데이. 해 지고 다들 집에 가도 이놈 혼자 성문 앞에 서 있제. 일요일 저녁만 되믄 니 어깨가 돌덩이 되제. 그기 이놈 보초 서는 소리데이.",
      since: "누구 밑에서 처음 꾸중 듣고 화장실 가서 이 악물던 날 있제? 할매 장부엔 그날로 적혀 있데이.",
      howTo: "이놈한테 보초 설 시간을 따로 정해 줘라. 하루 한 시간은 일 얘기 안 하는 때로 박아 두믄 된데이. 그라믄 쉴 땐 니가 쉬고, 싸울 땐 이놈이 앞장선다 카이.",
    },
    free: { scene: "누구 밑에서 처음 꾸중 듣고 화장실 가서 이 악물던 날 있제?", lead: "할매 장부엔 그날", short: "처음 꾸중 듣고\n이 악물던 날" },
    sting: "근데\n식구들 다 잠들고 나서야\n니 어깨에 힘이 빠지제?",
    seats: {
      money: { pre: "니 돈은 니 쓸 데서는 안 샌다. 꼭", ans: "남 대신 책임지는 데로", post: "나가제." },
      people: { pre: "니 어깨에 짐을 슬쩍 얹는 사람이 있데이. 입만 열믄 “", ans: "니만 믿는다", post: "” 카는 사람이다." },
      time: "이놈이 갑옷 끈을 푸는 해를 할매가 짚어 놨데이.",
    },
    frame: { pos: "56% 50%", voice: "bottom" },
    image: img("janggungwi"),
    imageAlt: "마른 갈대밭에 부러진 창을 짚고 선 녹슨 갑옷의 장군귀를 먹으로 그린 낡은 그림",
  },
  yagwanggwi: {
    id: "yagwanggwi", name: "야광귀", hanja: "夜光鬼", particle: "라",
    line: "구멍이 몇 갠지 세다 보믄 닭이 울데이",
    habit: "따지고 재다가 시작할 때를 놓치는 버릇",
    use: "장부 맡기믄 십 원 한 장 안 샌데이. 대신 니 밤잠이 샌다 카이.",
    overflow: "생각하고 따지는 기운",
    paid: {
      identity: "섣달그믐 밤에 남의 신 훔치러 왔다가 체 구멍 세느라 날 새는 놈이데이. 하나 세믄 또 하나가 궁금해서 손을 몬 뗀다 카이. 니 밤잠이 짧은 거, 그 셈이 아직 안 끝나서 그렇제.",
      since: "밤을 꼴딱 새운 겨울, 책상 불이 새벽까지 켜져 있었제. 이놈이 그 불빛 보고 들어왔데이.",
      howTo: "따질 거리는 자기 전에 공책에 몽땅 털어 놔라. 적힌 걸 보믄 이놈이 세던 손을 멈춘데이. 그중 하나만 골라서 내일 아침에 바로 손대 보래이.",
    },
    free: { scene: "밤을 꼴딱 새운 겨울, 책상 불이 새벽까지 켜져 있었제.", lead: "이놈이 그 불빛 보고", short: "밤을 꼴딱 새운\n그 겨울 이놈이" },
    sting: "근데 불 끄고 누우믄\n낮에 한 말을 곱씹느라\n잠이 달아나제?",
    seats: {
      money: { pre: "십 원짜리 하나도 아끼믄서,", ans: "재고 따지다 놓친 데서", post: "더 큰 돈이 샌데이." },
      people: { pre: "자기 전에 그 사람 말을 또 되짚고 있제? 일만 생기믄", ans: "뭐든 니한테 정하라 카는", post: "그 사람이데이." },
      time: "이놈이 셈을 접고 물러앉는 해가 있다 카이.",
    },
    frame: { pos: "62% 50%", voice: "top" },
    image: img("yagwanggwi"),
    imageAlt: "설날 밤 툇마루에서 벽에 걸린 체 구멍을 세는 야광귀를 먹으로 그린 낡은 그림",
  },
  agwi: {
    id: "agwi", name: "아귀", hanja: "餓鬼", particle: "라",
    line: "남의 숟가락 소리에 내 배가 꺼지데이",
    habit: "남이 가진 걸 보믄 내 것이 작아 보이는 버릇",
    use: "배고픈 놈이 밥상 차리믄 우째 되겠노? 반찬이 한 가지라도 더 올라오제. 니 일 욕심이 그 반찬이데이.",
    overflow: "먹고 누리고 펼치는 기운",
    paid: {
      identity: "제삿밥 냄새만 맡고 한 술도 몬 뜬 굶은 넋이데이. 지 그릇은 안 보고 옆 사람 그릇만 센다 카이. 니가 가진 걸 두고도 속이 허한 기 그 셈 때문이제.",
      since: "어릴 때 친구 집 밥상 보고 와서 괜히 숟가락 놨던 날, 기억나나? 그날부터 따라붙었데이.",
      howTo: "이놈은 굶길수록 사나워진데이. 한 달에 한 번은 니한테 제대로 한 상 차려 줘라. 그날 하루는 남 그릇 쳐다볼 일 없다 카이.",
    },
    free: { scene: "어릴 때 친구 집 밥상 보고 와서 괜히 숟가락 놨던 날, 기억나나?", lead: "그날부터 이놈이", short: "친구 집 밥상 본\n그날부터 이놈이" },
    sting: "근데\n남 잘된 얘기 들은 날은\n집에 와서\n통장부터 열어 보제?",
    seats: {
      money: { pre: "들어올 땐 멀쩡한데 꼭", ans: "남 하는 거 따라 하다", post: "새 나간데이." },
      people: { pre: "니 곁에 이놈 배를 더 곯게 하는 이가 있데이. 만날 때마다", ans: "자랑을 늘어놓는", post: "그 사람 말이데이." },
      time: "이놈이 숟가락을 내려놓는 해가 딱 한 번 있데이.",
    },
    frame: { pos: "28% 50%", voice: "top" },
    image: img("agwi"),
    imageAlt: "어두운 부엌 아궁이 옆 바닥에 쪼그려 빈 놋그릇을 든 아귀를 먹으로 그린 낡은 그림",
  },
  yeogwi: {
    id: "yeogwi", name: "여귀", hanja: "厲鬼", particle: "라",
    line: "그때 그 말, 내는 아직 안 잊었데이",
    habit: "서운한 말을 속에 쟁여 두는 버릇",
    use: "니한테 돈 빌린 사람은 꼭 갚는다 카더라. 니가 날짜까지 다 외우고 있으니께.",
    overflow: "할 말 하는 기운이 윗사람 기운하고 부딪는 자리",
    paid: {
      identity: "억울한 소리 듣고도 한마디 몬 하고 간 넋이데이. 삼킨 말이 목에 걸려서 니 입을 빌리려 든다 카이. 꾹 참다가 한 번에 쏟아지는 거, 그기 이놈 솜씨데이.",
      since: "“니가 참아라” 소리 듣고 이불 속에서 울던 밤. 이놈도 그 이불 속에 같이 있었데이.",
      howTo: "서운한 말은 사흘 넘기기 전에 짧게라도 꺼내 놔라. 쟁일수록 이놈 몫이 커진다 카이. 꺼낼 땐 니 속만 말하고 남 탓은 빼거래이.",
    },
    free: { scene: "“니가 참아라” 소리 듣고 이불 속에서 울던 밤.", lead: "이놈도 그 이불 속에", short: "이불 속에서 울던\n그 밤 이놈도" },
    sting: "근데 그때 못 한 말,\n설거지하다가\n혼잣말로 쏘아붙이제?",
    seats: {
      money: { pre: "평소엔 아끼다가도", ans: "속 끓인 날 홧김에", post: "한꺼번에 쓰제." },
      people: { pre: "니 속에 말을 자꾸 쟁이게 하는 사람이 곁에 있데이. 니가 무슨 말을 꺼내기만 하믄", ans: "중간에 자르는", post: "사람 말이다." },
      time: "이놈이 삼킨 말을 다 뱉고 떠나는 해, 그해가 따로 있데이.",
    },
    frame: { pos: "58% 50%", voice: "bottom" },
    image: img("yeogwi"),
    imageAlt: "찢어진 창호지 구멍 너머로 젖은 머리와 한쪽 눈만 보이는 여귀를 먹으로 그린 낡은 그림",
  },
  dokgakgwi: {
    id: "dokgakgwi", name: "독각귀", hanja: "獨脚鬼", particle: "라",
    line: "짐 나눠 들자 카믄 성부터 나데이",
    habit: "도와준다는 손을 먼저 뿌리치는 버릇",
    use: "남 밑에선 이놈이 성을 내고, 니 가게에선 일을 낸데이.",
    overflow: "나를 세우는 고집 기운",
    paid: {
      identity: "외다리로 개울 돌을 콩콩 건너던 도깨비데이. 넘어질까 봐 누구 손도 안 잡는다. 힘든 날에도 니 입에서 “괜찮다” 소리만 나오는 기 이놈 버릇이데이.",
      since: "혼자 정하고 혼자 뒷감당한 첫 일, 그기 이놈 들어온 문이데이.",
      howTo: "이놈한테 지팡이 하나 쥐여 줘라. 이레에 한 번은 작은 일이라도 남한테 넘겨 보믄 안다. 다리 하나 더 생긴 것맨치로 덜 지친다 카이.",
    },
    free: { scene: "혼자 정하고 혼자 뒷감당한 첫 일, 아직 안 잊었제?", lead: "그기 이놈", short: "혼자 다 뒷감당한\n첫 일, 그기" },
    sting: "근데 일이 생기믄\n남 부르는 것보다\n니 손으로 하는 기\n속 편하제?",
    seats: {
      money: { pre: "남 손 빌리믄 될 일을", ans: "니 돈 들여 혼자 막다가", post: "축낸다 카이." },
      people: { pre: "니가 남한테 손 못 내미는 데는 까닭이 있데이. 한 번 도와주고는", ans: "두고두고 생색내는", post: "그 사람 때문이제." },
      time: "이놈이 남의 손을 처음 잡는 해가 있데이.",
    },
    frame: { pos: "55% 50%", voice: "bottom" },
    image: img("dokgakgwi"),
    imageAlt: "개울 바위 위에 외발로 서서 마른 나뭇가지를 쥔 독각귀를 먹으로 그린 낡은 그림",
  },
  yeokgwi: {
    id: "yeokgwi", name: "역귀", hanja: "疫鬼", particle: "라",
    line: "불은 내가 붙이께, 끄는 건 니 몫이데이",
    habit: "한번 달아오르믄 끝장을 봐야 식는 버릇",
    use: "니가 들어서믄 식은 방도 데워진다 아이가. 모임 하나 맡겨 봐라, 사람이 끓는다.",
    overflow: "불 기운",
    paid: {
      identity: "질화로 들고 이 마을 저 마을 열병을 퍼뜨리던 놈이데이. 이놈 지나간 집은 구들장까지 뜨겁다 카더라. 니가 시작은 불같은데 끝에 가서 숯이 되는 거, 다 이놈 짓이제.",
      since: "뭔가에 미쳐 사흘 밤낮 매달렸던 해, 그해 봄 이놈이 따라붙었데이.",
      howTo: "불은 끄지 말고 아궁이에 가둬라. 하루에 벌이는 일은 세 가지까지만 하는 기라. 넷째가 생각나믄 공책 귀퉁이에 적어 두고 내일로 넘기래이.",
    },
    free: { scene: "뭔가에 미쳐 사흘 밤낮 매달렸던 해 있었제?", lead: "그해 봄 이놈이", short: "사흘 밤낮 매달린\n그해 봄 이놈이" },
    sting: "근데 한번 꽂히믄\n밥때도 잊고 매달리다가\n어느 날 뚝, 손을 놓제?",
    seats: {
      money: { pre: "벌 땐 화끈하게 버는데,", ans: "달아오른 김에 지르다가", post: "다 태워 먹는데이." },
      people: { pre: "이놈 불에 바람 넣는 사람이 곁에 있데이. 니만 보믄", ans: "한번 해 봐라 부추기는", post: "사람이다." },
      time: "이놈 불길이 잦아드는 해가 장부에 박혀 있데이.",
    },
    frame: { pos: "56% 50%", voice: "top" },
    image: img("yeokgwi"),
    imageAlt: "밤 돌담길을 따라 연기 나는 질화로를 들고 걸어가는 역귀의 뒷모습을 먹으로 그린 낡은 그림",
  },
  mulgwisin: {
    id: "mulgwisin", name: "물귀신", hanja: "水鬼", particle: "이라",
    line: "깊은 데만 보믄 발이 먼저 들어가데이",
    habit: "걱정 하나를 밤새 키우는 버릇",
    use: "한 가지만 십 년 파 봐라. 이웃 마을서도 니 이름 대고 물으러 온데이.",
    overflow: "물 기운",
    paid: {
      identity: "깊은 우물 바닥에 오래 잠겨 있던 넋이데이. 두레박 소리만 나도 지 부르는 줄 알고 고개를 쳐든다 카이. 작은 일 하나에 니 밤잠이 날아가는 기 그 고개 때문이제.",
      since: "집안 걱정을 니 걱정으로 처음 떠안던 해, 우물 뚜껑이 그때 열렸데이.",
      howTo: "걱정이 올라오믄 찬물 한 컵 마시고 종이에 한 줄로 적어라. 적은 건 아침 햇빛에 다시 보믄 된데이. 그때 보믄 반은 별일 아이다 카이.",
    },
    free: { scene: "집안 걱정을 니 걱정으로 처음 떠안던 해, 기억나제?", lead: "그해 니 발밑에서", short: "집안 걱정 떠안던\n그해 니 발밑에서" },
    sting: "근데 식구 하나\n전화를 안 받으믄\n니 속은 벌써\n저 끝까지 가 있제?",
    seats: {
      money: { pre: "모아 둔 돈이 꼭", ans: "집안 걱정 막는 데로", post: "슬금슬금 빠져나가제." },
      people: { pre: "니 걱정 우물을 더 깊게 파는 사람이 있데이. 무슨 일이 터지믄", ans: "니한테만 걱정을 들고 오는", post: "사람이다." },
      time: "이놈이 우물 바닥으로 도로 가라앉는 해가 있다 카이.",
    },
    frame: { pos: "46% 50%", voice: "top" },
    image: img("mulgwisin"),
    imageAlt: "돌우물 속을 내려다본 그림 — 검은 물 위로 풀어진 머리와 돌을 붙잡은 두 손",
  },
  sangsagwi: {
    id: "sangsagwi", name: "상사귀", hanja: "相思鬼", particle: "라",
    line: "답장 오기 전엔 숟가락을 못 들겠데이",
    habit: "마음 준 사람 말 한마디에 하루가 흔들리는 버릇",
    use: "“그 집 가믄 맘이 녹는다” 소리 들어 봤제? 이놈 데리고 장사하믄 손님 입에서 그 말이 나온데이.",
    overflow: "사람 끄는 도화 기운",
    paid: {
      identity: "님 기다리다 등잔 앞에서 굳어 버린 넋이데이. 한 사람한테 마음이 가믄 밥상도 일도 다 뒷전이다. 연애만 하믄 석 달은 불덩이제. 그 뒤로 녹초 되는 거, 이놈 짓이데이.",
      since: "답장 기다리며 폰을 엎었다 뒤집었다 한 첫 밤. 이놈이 그 밤 등잔불을 켰데이.",
      howTo: "답장은 바로 하지 말고 밥부터 묵어라. 니 하루 일을 다 끝내고 그 사람을 봐도 안 늦데이. 니 배가 불러야 이놈도 니 편 들어 사람을 데려온다 카이.",
    },
    free: { scene: "답장 기다리며 폰을 엎었다 뒤집었다 한 첫 밤.", lead: "이놈이 그 밤", short: "답장 기다리던\n첫 밤 이놈이" },
    sting: "근데 누가\n서운한 말 한마디 하믄\n그날 밥이 안 넘어가제?",
    seats: {
      money: { pre: "니 지갑은", ans: "마음 준 사람 앞에서", post: "제일 먼저 열린데이." },
      people: { pre: "니 하루를 쥐락펴락하는 이가 있제? 대답을", ans: "늘 미뤄 놓고 애태우는", post: "그 사람이데이." },
      time: "이놈 애간장이 풀리는 해가 딱 한 번 있데이.",
    },
    frame: { pos: "42% 50%", voice: "bottom" },
    image: img("sangsagwi"),
    imageAlt: "등잔 아래 엎드려 자는 선비를 뒤에서 끌어안은 여자 혼을 먹으로 그린 낡은 그림",
  },
  mujugohon: {
    id: "mujugohon", name: "무주고혼", hanja: "無主孤魂", particle: "이라",
    line: "어느 제사상에도 내 이름은 없데이",
    habit: "어디 있어도 내 자리 아닌 것 같은 버릇",
    use: "장돌뱅이 팔자라 카제? 장터 다섯 군데 돌믄 다섯 군데서 니 몫이 나온데이.",
    overflow: "떠도는 역마살하고 홀로 도는 화개살",
    paid: {
      identity: "제사 지내 줄 집도, 불러 줄 이름도 몬 얻은 넋이데이. 잔칫집 구석에 서 있어도 아무도 술 한 잔 안 권하제. 사람 많은 데서 니 혼자 섬 같은 기 이놈 그림자데이.",
      since: "처음 짐 싸서 남의 동네에 방 얻던 날, 이놈이 보따리에 끼어 왔데이.",
      howTo: "이놈한테 이름을 하나 불러 줘라. 아침마다 가는 단골집 하나, 주마다 보는 얼굴 하나믄 된데이. 불러 주는 데가 생기믄 이놈도 떠돌기를 그친다 카이.",
    },
    free: { scene: "처음 짐 싸서 남의 동네에 방 얻던 날 생각나나?", lead: "이놈이 그날", short: "처음 방 얻어 나온\n그날 이놈이" },
    sting: "근데\n식구들 다 모인 명절에도\n니 혼자 남의 집 같제?",
    seats: {
      money: { pre: "벌어 놓은 기", ans: "판 옮길 때마다", post: "조금씩 흩어진데이." },
      people: { pre: "그 사람 옆에만 있으믄 니가 더 남 같제?", ans: "니를 손님 대하듯 하는", post: "바로 그 사람이데이." },
      time: "떠돌던 이놈이 발 붙일 데를 찾는 해가 있데이.",
    },
    // 혼이 들판에 점처럼 작아 있는 그림을 2.4배 당긴다 — 사람이 칸 가운데쯤(가로 52%·세로 56%)에 오게(3배 넘기면 뭉개짐)
    frame: { pos: "46% 50%", voice: "top", zoom: { scale: 2.4, origin: "66.9% 76.1%" } },
    image: img("mujugohon"),
    imageAlt: "넓은 들판 갈림길 서낭당 나무 아래 아주 작게 선 혼 하나를 먹으로 그린 낡은 그림",
  },
  saengnyeong: {
    id: "saengnyeong", name: "생령", hanja: "生靈", particle: "이라",
    line: "몸은 집에 왔는데 넋은 회사에 두고 왔데이",
    habit: "남 일 챙기다 내 밥때를 놓치는 버릇",
    use: "“제 코가 석 자”라 캤다. 니 코부터 닦아야 남 코도 오래 닦아 준데이.",
    overflow: "몸 기운이 부족해 넋이 자꾸 집을 비우는 자리",
    paid: {
      identity: "산 사람 넋이 남 걱정 따라 먼저 나가 버린 기데이. 몸은 밥상 앞에 있는데 넋은 회사 책상에 앉아 있제. 이틀을 쉬어도 쉰 것 같지 않은 거, 이놈 탓이데이.",
      since: "남 뒷바라지를 니 일보다 앞에 둔 첫해, 넋이 처음 집을 나갔데이.",
      howTo: "자기 전에 오늘 니 몸이 한 일을 하나만 짚어 봐라. 밥은 한 끼라도 앉아서 묵는 기라. 넋이 몸 따라 집에 들어와야 이놈이 잠잠해진데이.",
    },
    free: { scene: "남 뒷바라지를 니 일보다 앞에 둔 첫해 있제?", lead: "그해 니 넋이", short: "남 뒷바라지한\n첫해 니 넋이" },
    sting: "근데\n식구들 밥 다 차려 주고\n니는 서서\n남은 거 대충 묵제?",
    seats: {
      money: { pre: "니 몫으로 쓴 건 없는데,", ans: "남 뒷바라지로", post: "다 나갔제?" },
      people: { pre: "니 넋을 자꾸 집 밖으로 불러내는 사람이 있데이.", ans: "고맙단 말 없이 바라기만 하는", post: "그 사람이데이." },
      time: "나갔던 넋이 니 몸으로 돌아오는 해가 있데이.",
    },
    frame: { pos: "42% 50%", voice: "bottom" },
    image: img("saengnyeong"),
    imageAlt: "이불 덮고 자는 사람 몸에서 같은 모습의 혼이 상체를 일으키는 먹 그림",
  },
  dalgyalgwisin: {
    id: "dalgyalgwisin", name: "달걀귀신", hanja: "卵鬼", particle: "이라",
    line: "니가 바라는 얼굴로 바꿔 끼우믄 되제",
    habit: "싫다는 말을 삼키고 웃어 주는 버릇",
    use: "손님마다 다른 낯으로 웃어 주는 재주, 장사판에선 그기 밥줄이데이.",
    overflow: "부족한 기운이 둘이나 되는 자리",
    paid: {
      identity: "얼굴 판이 삶은 달걀맨치로 매끈한 넋이데이. 남이 바라는 눈코입을 그때그때 붙이고 다닌다 카이. 사람 만나고 오믄 니가 녹초 되는 기 그 붙인 낯값이제.",
      since: "싫다는 말을 꿀꺽 삼키고 처음 웃어 준 날. 이놈이 그날 니 낯을 한 장 떼 갔데이.",
      howTo: "하루 한 번은 싫은 걸 싫다고 짧게 말해 봐라. 거절도 웃으면서 하믄 된데이. 니 낯이 하나씩 그려지믄 이놈이 힘을 몬 쓴다 카이.",
    },
    free: { scene: "싫다는 말을 꿀꺽 삼키고 처음 웃어 준 날.", lead: "이놈이 그날 니", short: "싫단 말 꿀꺽 삼킨\n그날 이놈이" },
    sting: "근데\n싫은 부탁 웃으며 들어주고\n집에 와서\n혼자 녹초가 되제?",
    seats: {
      money: { pre: "싫은 소리를 못 해서 꼭", ans: "거절 못 한 자리에서", post: "돈이 나간데이." },
      people: { pre: "니가 낯을 하나 더 붙이게 되는 사람이 있데이.", ans: "니가 웃으믄 괜찮은 줄 아는", post: "그 사람 말이데이." },
      time: "떼 간 니 낯을 이놈이 돌려주는 해가 있다 카이.",
    },
    frame: { pos: "52% 50%", voice: "top" },
    image: img("dalgyalgwisin"),
    imageAlt: "낡은 경대 앞에 앉은 흰 소복 여자의 뒷모습과 거울 속 눈코입 없는 얼굴을 먹으로 그린 그림",
  },
};

export const GUISIN_GHOST_LIST: GuisinGhost[] = GHOST_ORDER.map((id) => GUISIN_GHOSTS[id]);

/** 이름 + 조사(라/이라) — 받침으로 다시 확인한다 */
export function ghostNameWithParticle(g: Pick<GuisinGhost, "name">): string {
  const c = g.name.charCodeAt(g.name.length - 1);
  const batchim = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0;
  return `${g.name}${batchim ? "이라" : "라"}`;
}

/** 「아귀데이」 / 「물귀신이데이」 — 할매 입말 끝맺음 */
export function ghostNameDeyi(g: Pick<GuisinGhost, "name">): string {
  const c = g.name.charCodeAt(g.name.length - 1);
  const batchim = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0;
  return `${g.name}${batchim ? "이데이" : "데이"}`;
}

/** 무료 화면에 내려보내는 값 — 이름·한자·버릇은 빼고 보낸다(A판엔 그림만, B판엔 한 줄·이름 길이만). */
export type GuisinGhostPublic = {
  id: GhostId;
  image: string;
  line: string;
  /** W36 — 언제부터의 장면 앞부분(뒤는 화면이 ███ 로 가린다). 가린 뒷말은 응답에 싣지 않는다. */
  since: { scene: string; lead: string; /** 결제창용 짧은 장면(옛 저장 응답엔 없다) */ short?: string };
  particle: "라" | "이라";
  nameLength: number;
  /** B판 「{어릴 때 기운}이 {곁 기운}과 만나는 길목」 쉬운 말 */
  young: string;
  near: string;
  /** W55 — 2번 찌르는 말(화면에 나간다) */
  sting: string;
  /** W55 — 5번 막고 선 자리 셋. 가린 답(ans)은 싣지 않고 글자 수(len)와 흐린 칸에 깔 채움말(fill, 옛 저장 응답엔 없다)만. time 은 할매 달력 ★ 해가 있을 때만(해 숫자는 싣지 않는다). */
  seats: {
    money: { pre: string; len: number; fill?: string; post: string };
    people: { pre: string; len: number; fill?: string; post: string };
    time: string | null;
  };
  /** W55 — 4번 그림 자리·목소리 줄 자리 */
  frame: { pos: string; voice: "top" | "bottom"; zoom?: { scale: number; origin: string } };
  /** 12/24 — 귀신마다 다른 이야기(guisin-free-copy.ts). 옛 저장 응답엔 없어서 화면은 없으면 옛 공통 줄로 그린다. */
  sting2?: string;
  bridge?: { open: string; red: string; back: string };
  why?: { lead: string; red: string };
};
