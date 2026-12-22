// =====================================================
// 귀신사주 귀신 열두 종 사전 (W24, 2026-12-22 형님 「어떤 귀신 붙어있는지 그런건?? 안해???」)
// =====================================================
// · 이름·한자는 민간에 내려오는 귀신 이름이라 그대로 쓴다(원조 토속사주와 같은 열둘).
// · 글은 전부 명운록이 새로 썼다 — 원조 사전·천기문 글과 8글자 겹침 0(scripts/guisin-ghost-check.ts 가 센다).
// · 말투는 봉화 할매 경상도 입말(W18 말투 규칙·검사기 그대로). 귀신이 하는 「한 줄」도 사투리 입말로 끝낸다.
// · 무료 화면(A판)에는 그림 말고 아무것도 안 보인다. B판(2차)에는 「한 줄」만 보이고 이름은 모자이크다.
// · 유료 鬼 편(1편)·부리는 법(2편)은 이 사전 값을 생성 입력으로 받는다(guisin-prompt.ts buildGuisinFactsBlock).

import { GHOST_ORDER, type GhostId } from "./guisin-ghost-rule";

export type { GhostId } from "./guisin-ghost-rule";

export type GuisinGhost = {
  id: GhostId;
  /** 한글 이름 */
  name: string;
  hanja: string;
  /** 이름 뒤 조사 — 「옛사람들은 이놈을 아귀라 불렀다」 / 「물귀신이라」 */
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
    use: "돈 냄새 맡는 그 코를 장사 눈으로 돌리믄 돈 길은 니가 먼저 찾제.",
    overflow: "돈 쥐는 기운",
    paid: {
      identity: "가뭄 든 해에 깨진 물독을 끌어안고 숨이 끊어진 넋이데이. 물을 떠 놔도 늘 모자란 줄만 알제. 그 목마름이 니 돈 욕심에 들러붙은 기라.",
      since: "니가 처음 제 손으로 번 돈을 만져 본 그 무렵부터 붙었데이.",
      howTo: "쫓으믄 더 목말라 하는 놈이데이. 한 달에 한 번 들어온 돈을 종이에 적어 놓고 쳐다봐라. 찬 걸 눈으로 봐야 이놈 목이 좀 축여진다 카이.",
    },
    image: img("galgwi"),
    imageAlt: "갈라진 마당에서 깨진 물독을 끌어안고 엎드린 갈귀를 먹으로 그린 낡은 그림",
  },
  janggungwi: {
    id: "janggungwi", name: "장군귀", hanja: "將軍鬼", particle: "라",
    line: "싸움은 끝났는데 갑옷을 우째 벗노",
    habit: "쉴 때도 어깨에 힘을 못 빼는 버릇",
    use: "그 버티는 힘을 남 지키는 데 쓰믄 사람들이 니 뒤로 줄을 서제.",
    overflow: "누르고 다잡는 기운",
    paid: {
      identity: "옛 싸움터에서 끝내 창을 못 내려놓은 장수 넋이데이. 이긴 줄도 모르고 아직 보초를 서고 있제. 니가 편할 틈만 나믄 이놈이 등을 떠미는 기라.",
      since: "니가 처음 누구 밑에서 꾸중 듣고 이 악물고 버티던 그때부터 따라왔데이.",
      howTo: "이놈한테 보초 설 자리를 따로 내 줘라. 하루 한 시간은 일 생각 안 하는 때로 박아 둬라. 그라믄 쉴 때는 니가 쉬고, 싸울 때만 이놈이 나선데이.",
    },
    image: img("janggungwi"),
    imageAlt: "마른 갈대밭에 부러진 창을 짚고 선 녹슨 갑옷의 장군귀를 먹으로 그린 낡은 그림",
  },
  yagwanggwi: {
    id: "yagwanggwi", name: "야광귀", hanja: "夜光鬼", particle: "라",
    line: "구멍이 몇 갠지 세다 보믄 닭이 울데이",
    habit: "따지고 재다가 시작할 때를 놓치는 버릇",
    use: "세고 따지는 그 눈을 장부에 쓰믄 남들 못 본 구멍을 니가 먼저 찾제.",
    overflow: "생각하고 따지는 기운",
    paid: {
      identity: "설날 밤에 남의 집 신을 가지러 왔다가 체 구멍만 세던 놈이데이. 하나를 알믄 또 하나가 궁금해서 손을 못 떼제. 니 밤잠이 짧은 것도 이놈 탓이 크다 카이.",
      since: "니가 처음 책상 앞에서 밤을 꼬박 새운 그 해부터 붙었데이.",
      howTo: "따질 거리는 자기 전에 종이에 다 적어 놔라. 적어 두믄 이놈이 머리맡에서 세는 걸 멈춘데이. 그라고 셋 중 하나만 골라서 내일 바로 손대 봐라.",
    },
    image: img("yagwanggwi"),
    imageAlt: "설날 밤 툇마루에서 벽에 걸린 체 구멍을 세는 야광귀를 먹으로 그린 낡은 그림",
  },
  agwi: {
    id: "agwi", name: "아귀", hanja: "餓鬼", particle: "라",
    line: "남의 숟가락 소리에 내 배가 꺼지데이",
    habit: "남이 가진 걸 보믄 내 것이 작아 보이는 버릇",
    use: "그 입맛을 일 욕심으로 돌리믄 손대는 일마다 한 그릇 더 담아 온데이.",
    overflow: "먹고 누리고 펼치는 기운",
    paid: {
      identity: "목은 바늘귀만 하고 배는 장독만 한 굶은 넋이데이. 아무리 묵어도 남의 상이 더 푸짐해 보이제. 니가 가진 걸 두고도 허전한 기 이놈 짓인 기라.",
      since: "니가 어릴 적 남의 집 밥상을 처음 부러워한 그날부터 따라왔데이.",
      howTo: "이놈은 굶기믄 더 사나워진데이. 한 달에 한 번은 니한테 제대로 한 상 차려 줘라. 그날만큼은 남 그릇 쳐다보지 마라.",
    },
    image: img("agwi"),
    imageAlt: "어두운 부엌 아궁이 옆 바닥에 쪼그려 빈 놋그릇을 든 아귀를 먹으로 그린 낡은 그림",
  },
  yeogwi: {
    id: "yeogwi", name: "여귀", hanja: "厲鬼", particle: "라",
    line: "그때 그 말, 내는 아직 안 잊었데이",
    habit: "서운한 말을 속에 쟁여 두는 버릇",
    use: "안 잊는 그 힘을 약속 챙기는 데 쓰믄 니 말이 곧 도장이데이.",
    overflow: "할 말 하는 기운이 윗사람 기운하고 부딪는 자리",
    paid: {
      identity: "억울한 일을 당하고도 말 한마디 못 하고 간 넋이데이. 못 한 말이 목에 걸려서 니 입을 빌려 쓰려 카제. 니가 꾹 참다가 한 번에 터지는 기 이놈 때문인 기라.",
      since: "니가 처음 억울한 소리 듣고 혼자 운 그날부터 붙었데이.",
      howTo: "서운한 말은 사흘 안에 짧게라도 꺼내 놔라. 쟁여 둘수록 이놈 몫이 커진데이. 꺼낼 때는 니 마음만 말하고 남 탓은 빼거래이.",
    },
    image: img("yeogwi"),
    imageAlt: "찢어진 창호지 구멍 너머로 젖은 머리와 한쪽 눈만 보이는 여귀를 먹으로 그린 낡은 그림",
  },
  dokgakgwi: {
    id: "dokgakgwi", name: "독각귀", hanja: "獨脚鬼", particle: "라",
    line: "짐 나눠 들자 카믄 성부터 나데이",
    habit: "도와준다는 손을 먼저 뿌리치는 버릇",
    use: "혼자 버티는 그 다리 힘을 내 일 벌이는 데 쓰믄 누구 밑에도 안 서제.",
    overflow: "나를 세우는 고집 기운",
    paid: {
      identity: "다리 하나로 개울 돌을 건너뛰던 외발 도깨비데이. 넘어질까 봐 누구 손도 안 잡제. 니가 힘들어도 힘들다 소리 못 하는 기 이놈 버릇인 기라.",
      since: "니가 처음 혼자 정하고 혼자 책임진 그 무렵부터 따라왔데이.",
      howTo: "이놈한테 지팡이 하나 쥐여 줘라. 이레에 한 번은 작은 일이라도 남한테 맡겨 봐라. 맡겨 보믄 다리 하나 더 생긴 거맨치로 덜 지친데이.",
    },
    image: img("dokgakgwi"),
    imageAlt: "개울 바위 위에 외발로 서서 마른 나뭇가지를 쥔 독각귀를 먹으로 그린 낡은 그림",
  },
  yeokgwi: {
    id: "yeokgwi", name: "역귀", hanja: "疫鬼", particle: "라",
    line: "불은 내가 붙이께, 끄는 건 니 몫이데이",
    habit: "한번 달아오르믄 끝장을 봐야 식는 버릇",
    use: "그 열을 사람 모으는 데 쓰믄 니 가는 데마다 판이 벌어진데이.",
    overflow: "불 기운",
    paid: {
      identity: "질화로를 들고 마을을 돌며 열병을 옮기던 놈이데이. 이놈 지나간 자리는 다 뜨거워지제. 니가 시작은 잘하는데 끝에 가서 지치는 기 이놈 탓인 기라.",
      since: "니가 처음 밤새 뭔가에 미쳐 본 그 해부터 붙었데이.",
      howTo: "불은 끄지 말고 아궁이에 가둬라. 하루에 벌이는 일은 세 가지까지만 해라. 넷째는 내일로 미루는 기 이놈 다루는 법이데이.",
    },
    image: img("yeokgwi"),
    imageAlt: "밤 돌담길을 따라 연기 나는 질화로를 들고 걸어가는 역귀의 뒷모습을 먹으로 그린 낡은 그림",
  },
  mulgwisin: {
    id: "mulgwisin", name: "물귀신", hanja: "水鬼", particle: "이라",
    line: "깊은 데만 보믄 발이 먼저 들어가데이",
    habit: "걱정 하나를 밤새 키우는 버릇",
    use: "파고드는 그 성미를 기술 하나에 쓰믄 한 우물 파는 장인이 된데이.",
    overflow: "물 기운",
    paid: {
      identity: "깊은 우물 바닥에 오래 잠겨 있던 넋이데이. 위에서 무슨 소리만 나도 다 제 일인 줄 알고 귀를 세우제. 니가 작은 일에도 밤잠을 설치는 기 이놈 짓인 기라.",
      since: "니가 처음 집안 걱정을 니 걱정으로 떠안은 그 무렵부터 붙었데이.",
      howTo: "걱정이 올라오믄 물 한 컵 마시고 종이에 한 줄로 적어라. 적은 건 내일 아침에 다시 봐라. 아침에 보믄 반은 별일 아이데이.",
    },
    image: img("mulgwisin"),
    imageAlt: "돌우물 속을 내려다본 그림 — 검은 물 위로 풀어진 머리와 돌을 붙잡은 두 손",
  },
  sangsagwi: {
    id: "sangsagwi", name: "상사귀", hanja: "相思鬼", particle: "라",
    line: "답장 오기 전엔 숟가락을 못 들겠데이",
    habit: "마음 준 사람 말 한마디에 하루가 흔들리는 버릇",
    use: "마음 쏟는 그 힘을 손님한테 쓰믄 사람 얻는 데는 니가 으뜸이데이.",
    overflow: "사람 끄는 도화 기운",
    paid: {
      identity: "님 기다리다 등잔 앞에서 굳어 버린 넋이데이. 한 사람한테 마음이 가믄 딴 건 눈에 안 들어오제. 니 연애가 늘 뜨겁다가 지치는 기 이놈 탓인 기라.",
      since: "니가 처음 누구를 밤새 기다려 본 그날부터 따라왔데이.",
      howTo: "답장은 바로 하지 말고 밥부터 묵어라. 니 하루 일을 먼저 끝내고 그 사람을 봐라. 그라믄 이놈이 니 편이 돼서 사람 마음을 끌어다 준데이.",
    },
    image: img("sangsagwi"),
    imageAlt: "등잔 아래 엎드려 자는 선비를 뒤에서 끌어안은 여자 혼을 먹으로 그린 낡은 그림",
  },
  mujugohon: {
    id: "mujugohon", name: "무주고혼", hanja: "無主孤魂", particle: "이라",
    line: "어느 제사상에도 내 이름은 없데이",
    habit: "어디 있어도 내 자리 아닌 것 같은 버릇",
    use: "떠도는 그 발을 길 위 일에 쓰믄 남 못 간 데서 니 몫을 찾아온데이.",
    overflow: "떠도는 역마살하고 홀로 도는 화개살",
    paid: {
      identity: "모셔 줄 집도 불러 줄 이름도 없이 떠도는 넋이데이. 사람 많은 데서도 혼자 서 있는 것 같제. 니가 정 붙일 데를 못 찾는 기 이놈 탓인 기라.",
      since: "니가 처음 집을 떠나 남의 동네에서 잠든 그 무렵부터 붙었데이.",
      howTo: "이놈한테 이름을 하나 불러 줘라. 아침마다 가는 단골집 하나, 매주 보는 얼굴 하나를 만들어 둬라. 불러 주는 데가 생기믄 이놈도 떠돌기를 그친데이.",
    },
    image: img("mujugohon"),
    imageAlt: "넓은 들판 갈림길 서낭당 나무 아래 아주 작게 선 혼 하나를 먹으로 그린 낡은 그림",
  },
  saengnyeong: {
    id: "saengnyeong", name: "생령", hanja: "生靈", particle: "이라",
    line: "몸은 집에 왔는데 넋은 회사에 두고 왔데이",
    habit: "남 일 챙기다 내 밥때를 놓치는 버릇",
    use: "남 살피는 그 눈을 니 몸에도 한 번씩 돌리믄 오래 가는 사람이 된데이.",
    overflow: "기운이 여려서 넋이 쉬 빠져나가는 자리",
    paid: {
      identity: "산 사람 몸에서 빠져나온 제 넋이데이. 남 걱정에 넋이 먼저 가 있으니 몸만 빈집이제. 니가 쉬어도 쉰 것 같지 않은 기 이놈 때문인 기라.",
      since: "니가 처음 남 뒷바라지를 니 일보다 앞에 둔 그 무렵부터 따라왔데이.",
      howTo: "자기 전에 오늘 니 몸이 한 일을 하나만 짚어 봐라. 밥은 한 끼라도 앉아서 묵어라. 넋이 몸 따라 집에 들어와야 이놈이 잠잠해진데이.",
    },
    image: img("saengnyeong"),
    imageAlt: "이불 덮고 자는 사람 몸에서 같은 모습의 혼이 상체를 일으키는 먹 그림",
  },
  dalgyalgwisin: {
    id: "dalgyalgwisin", name: "달걀귀신", hanja: "卵鬼", particle: "이라",
    line: "니가 바라는 얼굴로 바꿔 끼우믄 되제",
    habit: "싫다는 말을 삼키고 웃어 주는 버릇",
    use: "맞춰 주는 그 재주를 손님 상대에 쓰믄 어디 가도 반기는 사람이 된데이.",
    overflow: "비어 있는 기운이 둘이나 되는 자리",
    paid: {
      identity: "눈도 코도 입도 없이 맨얼굴로 떠도는 넋이데이. 남이 바라는 얼굴만 빌려 쓰고 다니제. 니가 남 앞에서 맞춰 주다 지치는 기 이놈 짓인 기라.",
      since: "니가 처음 눈치 보며 싫다는 말을 삼킨 그날부터 붙었데이.",
      howTo: "하루 한 번은 싫은 걸 싫다고 짧게 말해 봐라. 거절도 웃으면서 하믄 된데이. 니 얼굴이 하나씩 그려지믄 이놈이 힘을 못 쓴다 카이.",
    },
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
  particle: "라" | "이라";
  nameLength: number;
  /** B판 「{어릴 때 기운}이 {곁 기운}과 만나는 길목」 쉬운 말 */
  young: string;
  near: string;
};
