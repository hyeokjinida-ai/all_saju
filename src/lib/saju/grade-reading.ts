// 「사주 등급」 무료 결과지 — 긴 풀이 본문(5장)과 결제 직전 설득 구간(갈리는 변수 3 · 손해 보는 시점 · 5파트 미리보기)의
// 문장을 만든다. 모든 문장은 판정에 이미 쓰인 결정론적 재료(일간·강약·십성·오행·신살·합충·등급·대운 시작 연도)에서만
// 고르므로 같은 사주에는 같은 글이 나온다. 확인되지 않은 연도·수치·사실은 지어내지 않는다.
import { ELEMENT_META, type ElementKey } from "./result-view";

// 무료 결과지에 쓰는 7가지 유형명 (1~7티어 순, 모두 긍정형). 결과지 화면에는 숫자 등급·동물 이름을 쓰지 않는다.
export const GRADE_TYPE_NAMES = ["천하대부형", "자산가형", "전략가형", "개척자형", "대기만성형", "숨은보석형", "반전잠재형"] as const;

export type GradeStrengthBucket = "strong" | "balanced" | "weak" | "unknown";

export type SajuGradeReading = {
  key: "nature" | "self" | "wealth" | "crisis" | "daeun";
  hanja: string;
  title: string;
  /** 제목 아래에 굵게 서는 한 줄 팩폭 */
  hook: string;
  /** "확인된 6글자 중 3글자가 …" */
  lead: string;
  focusElements: ElementKey[];
  chancePercent: number;
  chanceNote: string;
  paragraphs: string[];
  mask: string;
};

export type SajuGradeVariable = {
  no: number;
  tag: string;
  title: string;
  body: string;
  locked: string;
};

export type SajuGradePivot = {
  when: string;
  title: string;
  body: string;
  locked: string;
  kind: "current" | "next" | "risk";
};

export type SajuGradePartPreview = {
  no: number;
  title: string;
  hook: string;
  solved: string[];
  locked: string;
};

/**
 * 유료 결과지 「5부 15장」 목차 — 무료 결과의 잠긴 목차(reportParts)와 유료 15장 생성기가 **같은 표**를 본다.
 * 글자 하나라도 다르면 결제 전에 본 제목과 결제 후 받은 제목이 어긋난다(W10).
 */
export const GRADE_REPORT_OUTLINE = [
  { title: "나를 알아보기", solved: ["가장 큰 장점을 돈으로 바꾸는 자리", "사람에게 지치지 않는 거리 두는 법", "스트레스가 터지는 패턴과 진정법"] },
  { title: "타이밍의 기술", solved: ["가장 크게 오르는 대운과 세운", "돈이 새는 해와 조심할 선택", "시험·이직·계약에 좋은 달과 피할 달"] },
  { title: "재물과 직업", solved: ["맞는 일과 피해야 할 일", "사업이냐 조직이냐 — 어느 쪽이 남는가", "돈이 새는 선택과 거래 습관"] },
  { title: "관계와 연애", solved: ["끌리는 상대의 유형과 피할 유형", "만남과 결혼에 좋은 시기", "관계에서 반복되는 갈등 패턴"] },
  { title: "실천 전략", solved: ["지금 채워야 할 오행과 생활 습관", "흉살이 움직이는 해의 대처법", "10년 단위 로드맵과 올해의 한 가지"] },
] as const;

export type SajuGradeNarrative = {
  freeReadings: SajuGradeReading[];
  variables: SajuGradeVariable[];
  pivots: SajuGradePivot[];
  reportParts: SajuGradePartPreview[];
  tierNote: string;
};

// 본문 20문단의 짧은 핵심 절만 표시한다. 원문·판정 재료와 보조 문구는 바꾸지 않는다.
const READING_EMPHASIS: Record<SajuGradeReading["key"], readonly RegExp[]> = {
  nature: [
    /스스로 세운 기준|살아남는 법|분위기를 바꾸는 힘|온 힘을 쏟고|끝까지 버티려는 기질|매일 반복해서 쌓는 신뢰|기준이 선명하고 결단이 빠르며|작은 차이와 완성도|하나의 방향으로 모을 때|자기 몫을 챙겨야|눈치와 세심함|모든 풀이의 출발점/,
    /없는 기운은 약점이 아니라|다섯 기운이 모두 갖춰져/,
    /일의 몫을 나누는|내가 틀릴 수 있다|한 가지에 힘을 모으는|버티는 힘의 크기는 단정하지/,
    /과신|방향을 정하면 오래 빛나고|혼자 지려는 고집|남의 속도와 비교|그릇을 미리 키워야|매일의 반복|부족한 기운을 채우는 사람/,
  ],
  self: [
    /비교당하거나 무시당한 순간|알아봐 줘야 한다는 마음|그 계산이 멈추지 않습니다|남의 기대를 하나라도|쉽게 결정하지 못합니다/,
    /내 몫을 지키려는 힘|말과 결과물로 꺼내는 통로|현실의 성과로 바뀌는 힘|조직 안에서 신뢰|결정을 서두르지 않게|실수도 같은 자리에서/,
    /도움을 거절하다 혼자 지는 순간|나를 채워 주는 사람을 곁에/,
    /제대로 대접받는 것|스스로를 인정해 주는 기준|돈과 사람을 분리해서|내 몫의 경계를 긋는 일|작게라도 먼저 시작/,
  ],
  wealth: [
    /성과를 만드는 습관|대운과 함께 살펴야|돈이 어디로 새는지|머물게 할 자리가 아직 협소|내 통장에 머무는 구조|그 계산이 꺼지지 않아|지키는 쪽에서 승부/,
    /개수가 확인되지 않아|팔고 회수하는 단계|내 몫과 상대의 몫|기록이 첫 단추|소비와 책임의 범위|값으로 바꾸고 회수하는 단계|실제 거래의 몫은 문서|수입과 지출의 흐름|내가 책임지는 범위|수입으로 이어지는 통로|손익을 문서로|한 곳을 깊게 파는/,
    /키워서 불리는 쪽|월 단위로 잠가 두는 장치|꾸준한 저축|숫자가 애매하게 남는 거래|댐을 하나는 만들어야/,
    /지킬 돈의 범위|실력을 쌓는 쪽|혼자 버티려다 지치는 순간|남의 속도와 비교|그릇을 미리 키워 두는|새는 돈을 막는 습관|부족한 기운을 채우며/,
  ],
  crisis: [
    /보증·동업·급한 투자|계약서와 증빙|플랜 B|정착의 이점|한 박자 늦게 믿으십시오|조급하게 바꾸면 더 꼬입니다|말을 조심해야|무리한 일정과 늦은 약속|첫발을 미루는 순간|냉정하다고 오해|중간에 정리하며 손해|인연과 거래를 끊지 못해|몸이 신호를 보낼 때까지|뿌리내리는 힘|한 박자 늦게 말하십시오|거절할 말을 미리|같은 실수를 크게 반복|의무로 남는 관계|반복되는 작은 선택/,
    /보증·동업·급한 투자|계약서와 증빙|플랜 B|정착의 이점|한 박자 늦게 믿으십시오|조급하게 바꾸면 더 꼬입니다|말을 조심해야|무리한 일정과 늦은 약속|첫발을 미루는 순간|냉정하다고 오해|중간에 정리하며 손해|인연과 거래를 끊지 못해|몸이 신호를 보낼 때까지|뿌리내리는 힘|한 박자 늦게 말하십시오|거절할 말을 미리|같은 실수를 크게 반복|의무로 남는 관계|반복되는 작은 선택|방심하기 쉬운 자리/,
    /아직 괜찮다|손해가 아니라 전환점/,
    /과신|기대를 다 짊어지려는 순간|꼭 쥘 한 가지에 집중|조급함|문이 열리기 전에|작고 매일 하는 일|나는 안 된다/,
  ],
  daeun: [
    /10년마다 삶의 중심 기운이 바뀌는|준비한 사람과 아닌 사람의 차이/,
    /예전 방식이 통하지 않는 순간|지금이 어느 문 안인지/,
    /새 문 안에서 설 자리를 놓칩니다|준비한 사람에게는 기회/,
    /작은 진전을 매주|밖에 꺼내고|흔들리지 않는 중심|끝낼 것은 끝내는|흘려보내는 법/,
  ],
};

export type GradeNarrativeInput = {
  hanja: string;
  dayRead: string;
  elementKey: ElementKey;
  strength: string;
  sp: { bigyeop: number; siksang: number; jaeseong: number; gwanseong: number; inseong: number };
  jaeseongKnown: boolean;
  letterElements: ElementKey[];
  knownCharCount: number;
  lucky: { name: string; count: number }[];
  harmful: { name: string; count: number }[];
  yeokma: number;
  chungCount: number;
  hapCount: number;
  tier: number;
  score: number;
  rankPercent?: number;
  gender?: "male" | "female";
  daeunYears: number[];
  yongsinKey: ElementKey | null;
  nowYear?: number;
};

type SipseongKey = "bigyeop" | "siksang" | "jaeseong" | "gwanseong" | "inseong";

const SUPPORT: Record<ElementKey, ElementKey> = { wood: "water", fire: "wood", earth: "fire", metal: "earth", water: "metal" };
const WEALTH: Record<ElementKey, ElementKey> = { wood: "earth", fire: "metal", earth: "water", metal: "wood", water: "fire" };

const SIPSEONG_LABEL: Record<SipseongKey, string> = {
  bigyeop: "비겁", siksang: "식상", jaeseong: "재성", gwanseong: "관성", inseong: "인성",
};

// ────────────────────────────── 일간 10종 ──────────────────────────────
const ILGAN_DEEP: Record<string, { hook: string; nature: string; shadow: string }> = {
  甲: {
    hook: "겉은 하늘로 뻗는 큰 나무, 속은 ‘내가 맞다’는 기준이 서야 움직이는 사람.",
    nature: "큰 나무가 위로 가지를 뻗듯, 스스로 세운 기준을 따라 자라려는 기질입니다. 밑에서 시키는 일보다 내가 의미를 둔 일이어야 오래 힘을 씁니다. 남들이 목표라 부르는 것도 당신 손에 들어오면 ‘내 방식’으로 다시 써야 직성이 풀립니다.",
    shadow: "다만 그 뿌리는 생각보다 예민합니다. 체면이나 위신이 걸리면 한 번도 굽히지 못하고, 마음이 식은 사람에게는 좀처럼 다시 기대지 않습니다. 당신에게 필요한 건 더 세게 미는 힘이 아니라, 넘어질 때 받쳐 줄 사람을 미리 곁에 두는 일입니다.",
  },
  乙: {
    hook: "바람이 불면 휘어 보여도, 결국 자리를 찾아 뻗어 나가는 사람.",
    nature: "풀꽃이 바람을 따라 휘듯, 상황을 읽고 다른 길을 찾는 유연함이 있습니다. 사람과 환경의 작은 변화도 먼저 알아차리고, 부딪히기보다 돌아가는 쪽을 택합니다. 남들이 보기에 부드러워 보여도, 속으로는 이미 몇 번이고 길을 바꿔 가며 살아남는 법을 압니다.",
    shadow: "문제는 그 유연함을 남에게 다 써 버린다는 것입니다. 거절을 잘 못 해서 부탁이 겹겹이 쌓이고, 속으로는 ‘나는 왜 늘 마지막에 챙겨지나’ 하고 서운해합니다. 한 번 상처받으면 말없이 연결을 끊는 것도 이 때문입니다.",
  },
  丙: {
    hook: "방 안에 갇혀 있으면 답답해하는 사람 — 밖으로 꺼내고 드러낼 때 살아나는 사주.",
    nature: "태양이 주변을 밝히듯, 생각과 마음을 밖으로 드러내는 기질입니다. 함께 움직일 사람이 있을 때 활기가 살아나고, 어둡고 답답한 분위기에서는 금방 기가 죽습니다. 당신이 있는 자리는 유난히 환해지고, 말 한마디로 분위기를 바꾸는 힘이 있습니다.",
    shadow: "다만 태양은 가까이 있는 것도 함께 태웁니다. 기분이 식는 속도가 빠르고, 싫은 소리를 참는 대신 얼굴에 다 씁니다. 바쁘게 움직이다 정작 자기 감정은 뒤로 미루기 때문에, 혼자 조용히 식히는 시간을 일부러 만들어야 오래 빛납니다.",
  },
  丁: {
    hook: "한 사람, 한 가지에 깊이 타는 불 — 넓게보다 깊게 꽂힐 때 가장 강한 사람.",
    nature: "등불이 한곳을 비추듯, 마음이 향한 대상에 깊이 집중하는 기질입니다. 여러 곳에 흩어지기보다 내가 아끼는 사람과 일에 온 힘을 쏟고, 그 대상 앞에서는 누구보다 섬세해집니다. 가까운 사람의 작은 반응에도 오래 마음을 쓰는 편입니다.",
    shadow: "등불은 바람 한 점에도 흔들립니다. 가까운 사람의 말 한마디에 하루 전체가 뒤집히고, 서운해도 끝까지 말하지 않고 속에 담아 둡니다. 밝히는 데만 쓰지 말고, 그 불이 꺼지지 않게 감싸 줄 사람과 시간을 확보해야 합니다.",
  },
  戊: {
    hook: "겉은 느긋한 큰 산, 속은 이미 계산을 다 끝내 놓은 사람.",
    nature: "큰 산이 제자리를 지키듯, 맡은 일을 끝까지 버티려는 기질입니다. 쉽게 흔들리지 않고 사람들이 당신을 ‘믿을 만한 사람’으로 기억합니다. 다만 한 번 내린 결정을 바꾸는 데 오래 걸리고, 내키지 않는 변화는 끝까지 미루는 편입니다.",
    shadow: "산처럼 보이는 사람일수록 속은 조용히 삭습니다. 부탁을 들어주는 척하다가 마음의 문을 닫아 버리고, 화가 나면 말 대신 그냥 자리를 뜹니다. 그 침묵이 주변에는 차갑게 보여서, 속마음을 한 마디라도 먼저 꺼내는 연습이 필요합니다.",
  },
  己: {
    hook: "남이 안 보는 곳에서 다 키워 놓고, 공은 남에게 가는 사람.",
    nature: "밭이 씨앗을 품듯, 일을 돌보고 차근차근 키우는 기질입니다. 눈에 띄는 한 번의 성과보다 매일 반복해서 쌓는 신뢰에 힘이 있고, 사람들이 기대어도 기댈 만큼 든든해집니다. 속으로는 누구보다 야무지게 손익을 따집니다.",
    shadow: "그런데 인정받고 싶은 마음을 먼저 말하지 않습니다. 뒤에서 다 해 놓고 ‘나는 왜 늘 손해 보는 쪽이지’ 하는 서운함이 쌓입니다. 그 서운함을 말로 꺼내지 않으면 어느 날 갑자기, 아무 일도 아닌 일로 크게 지쳐 버립니다.",
  },
  庚: {
    hook: "복잡한 걸 못 참고 결론부터 내는 사람 — 칼은 맞는데, 베일 때가 문제.",
    nature: "무쇠를 벼려 도구를 만들듯, 복잡한 문제를 정리하고 결론을 내리려는 기질입니다. 기준이 선명하고 결단이 빠르며, 사람들이 어려운 일 앞에서 가장 먼저 떠올리는 사람이 당신입니다. 감정보다는 옳고 그름이 먼저 보입니다.",
    shadow: "칼은 필요할 때만 써야 합니다. 다른 사람의 속도를 기다리지 못하고 기준으로 사람을 재단하면, 옳은 말이어도 상대 속에는 상처로 남습니다. 틀릴 수 있다는 걸 인정하기 전까지 멈추지 않는 성질도 함께 살펴야 합니다.",
  },
  辛: {
    hook: "나에게 가장 엄격한 사람 — 남이 90점이라 해도 혼자 95점을 찾습니다.",
    nature: "보석의 결을 다듬듯, 작은 차이와 완성도를 살피는 기질입니다. 남들이 지나치는 부분을 먼저 보고, ‘이 정도면 됐다’는 말을 자기에게만은 허락하지 않습니다. 스스로 세운 기준이 높은 만큼 결과물의 밀도도 높습니다.",
    shadow: "그 결벽은 자기 결과물에도 그대로 향합니다. 시작하기 전에 완벽을 따지다 때를 놓치고, 칭찬을 들어도 먼저 ‘아쉬운 점’이 눈에 들어옵니다. 남의 결점을 보는 눈이 날카로운 것도 같은 뿌리라, 그 눈을 사람과 거래에 돌리면 손해를 봅니다.",
  },
  壬: {
    hook: "가능성이 너무 많아서, 오히려 한곳으로 못 모으는 사람.",
    nature: "큰 강물이 물길을 넓히듯, 한 가지 관점에 머물기보다 여러 가능성을 살피는 기질입니다. 어디에나 적응하고 무엇이든 일단 해보는 힘이 있습니다. 폭넓게 본 것을 하나의 방향으로 모을 때 당신의 힘이 가장 세게 살아납니다.",
    shadow: "풀어놓기만 하고 정리하지 않으면 얕은 물이 됩니다. 재능이 여러 갈래라 하나를 고르는 순간 나머지를 잃을 것 같아 결정을 미루고, 그러다 가장 중요한 시기를 그냥 흘려보냅니다. 강물은 댐을 만나야 발전이 됩니다.",
  },
  癸: {
    hook: "조용히 다 읽어 놓고, 말은 한 줄만 하는 사람.",
    nature: "이슬비가 땅을 적시듯, 드러나지 않는 분위기와 사정을 읽는 기질입니다. 남들이 놓치는 눈치와 세심함이 있고, 충분히 살핀 뒤에 움직이기 때문에 조용해 보여도 속으로는 많은 생각을 합니다.",
    shadow: "분위기를 너무 잘 읽어서 남의 감정까지 내가 다 책임지려 듭니다. 남이 묻지 않은 것까지 챙기고 지치며, 정작 자기 얘기는 마지막까지 꺼내지 않습니다. 당신의 조용함을 ‘괜찮다’는 뜻으로 읽지 말고, 먼저 자기 몫을 챙겨야 합니다.",
  },
};

// ────────────────────────────── 오행별 자아(일간의 땅) ──────────────────────────────
const ELEMENT_MASTER: Record<ElementKey, { title: string; body: string }> = {
  wood: {
    title: "나무의 자아",
    body: "목(木) 일간은 ‘본이 되어 자라는’ 자아입니다. 앞으로 뻗어야 직성이 풀리기 때문에 끝이 보이는 일보다 자라는 일에 오래 붙어 있습니다. 아래가 받쳐 주지 않으면 위가 시드는 법이라, 당신의 기세는 주변 사람과 환경이 나를 얼마나 받쳐 주는가에 달려 있습니다.",
  },
  fire: {
    title: "불의 자아",
    body: "화(火) 일간은 ‘태워서 밝히는’ 자아입니다. 결과가 눈에 보여야 열심이 나고, 알아봐 주지 않으면 금방 식습니다. 사람 앞에서 빛날수록 좋은 기운이 살아나지만, 안으로만 끓이면 연기만 남습니다.",
  },
  earth: {
    title: "땅의 자아",
    body: "토(土) 일간은 ‘담고 기르는 땅의 자아’입니다. 사람과 책임을 품어 안고, 한 번 자리 잡으면 쉽게 옮기지 않습니다. 속도는 느려 보여도 마지막까지 남아 있는 쪽은 늘 이 기운입니다.",
  },
  metal: {
    title: "쇠의 자아",
    body: "금(金) 일간은 ‘베어내고 매듭짓는’ 자아입니다. 옳고 그름이 분명하고, 맺을 때 깔끔하게 맺어야 마음이 편합니다. 애매하게 남은 일이 많아지면 생각의 칼날이 자기에게 먼저 향합니다.",
  },
  water: {
    title: "물의 자아",
    body: "수(水) 일간은 ‘흐르고 통과시키는’ 자아입니다. 상대에게 맞춰 물길을 틀 수 있고, 어디에도 오래 갇히기 싫어합니다. 다만 흘러가는 대로 두면 어느새 정작 내가 원하는 방향을 잃습니다.",
  },
};

// ────────────────────────────── 십성 최다 — 겉과 속 ──────────────────────────────
const SIPSEONG_SHADOW: Record<SipseongKey, { hook: string; p1: string; p2: string }> = {
  bigyeop: {
    hook: "겉으로는 쿨하고 독립적으로 보이지만, 속으로는 ‘누가 나를 인정하는가’에 가장 예민합니다.",
    p1: "겉으로는 누가 뭐라 해도 흔들리지 않고 혼자서도 잘 삽니다. 부탁도 먼저 하지 않고, 신세 지는 걸 무엇보다 싫어합니다. 그런데 속은 정반대에 가깝습니다. ‘나만은 다르다’는 자존심이 센 만큼, 비교당하거나 무시당한 순간을 오래 기억합니다.",
    p2: "그래서 협업에서는 내 몫을 분명히 해 두는 편이 좋습니다. 참다가 한 번에 폭발하거나, 반대로 말없이 손을 놓는 쪽으로 기웁니다. 당신이 진짜 원하는 건 이기는 게 아니라, 제대로 대접받는 것입니다.",
  },
  siksang: {
    hook: "겉으로는 말도 붙고 재주도 있어 보이지만, 속으로는 ‘이 정도면 알아줘야 하는데’라는 기대를 달고 삽니다.",
    p1: "겉으로는 재기 넘치고 표현이 살아 있습니다. 생각을 말이나 결과물로 꺼내는 힘이 있어서 남들이 당신을 ‘재주 있는 사람’으로 기억합니다. 그런데 속에는 기대가 숨어 있습니다. 이만큼 했으면 알아봐 줘야 한다는 마음이 은근히 강합니다.",
    p2: "알아봐 주지 않으면 표현이 갑자기 차가워지거나, 가까운 사람에게 더 쓰게 됩니다. 당신에게 필요한 건 더 많이 보여 주는 게 아니라, 스스로를 인정해 주는 기준 하나입니다.",
  },
  jaeseong: {
    hook: "겉으로는 현실적이고 야무져 보이지만, 속으로는 머릿속 계산기가 꺼지지 않아 잠도 편치 않습니다.",
    p1: "겉으로는 현실적이고 알뜰합니다. 돈과 시간을 헛되이 쓰는 걸 못 견뎌 하고, 주변에서도 당신을 ‘맡기면 알아서 잘하는 사람’으로 봅니다. 그런데 속은 그 계산이 멈추지 않습니다. 이득이 될지, 손해가 될지를 계속 따지느라 쉬는 순간에도 머리가 바쁩니다.",
    p2: "그래서 사람에게까지 계산을 켜면 정이 식고, 계산을 끄면 불안해집니다. 돈과 사람을 분리해서 볼 줄 알아야 이 기질이 무기가 됩니다.",
  },
  gwanseong: {
    hook: "겉으로는 단단하고 책임감 있어 보이지만, 속으로는 남의 기대를 하나도 떨어뜨리지 못해 불안해합니다.",
    p1: "겉으로는 기준이 분명하고 맡은 일을 해냅니다. 약속이 있으면 지키고, 사람들이 당신을 ‘믿고 맡길 수 있는 사람’으로 봅니다. 그런데 속은 늘 긴장해 있습니다. 남의 기대를 하나라도 어기면 큰 잘못을 한 것처럼 느낍니다.",
    p2: "그래서 거절을 못 하고 일을 떠안고, 남이 틀린 것까지 내가 책임집니다. 당신에게 필요한 건 더 잘하기가 아니라, 내 몫의 경계를 긋는 일입니다.",
  },
  inseong: {
    hook: "겉으로는 차분하고 여유 있어 보이지만, 속으로는 생각과 의심이 서너 갈래로 돌고 있습니다.",
    p1: "겉으로는 차분하고 배울 줄 아는 사람으로 보입니다. 눈치가 빠르고, 남이 말하지 않은 배경까지 읽어냅니다. 그런데 속은 생각이 많아 쉽게 결정하지 못합니다. 이 길이 맞을까, 저 사람은 무슨 속셈일까 하고 서너 갈래로 시뮬레이션을 돌립니다.",
    p2: "준비만 하다가 문이 닫히는 걸 보게 되니, 작게라도 먼저 시작해 보는 쪽이 이 기질을 살립니다.",
  },
};

const SECOND_EFFECT: Record<SipseongKey, string> = {
  bigyeop: "내 몫을 지키려는 힘이 더해져 남에게 쉽게 휘둘리지 않습니다",
  siksang: "그 생각을 말과 결과물로 꺼내는 통로가 열립니다",
  jaeseong: "머릿속 생각이 현실의 성과로 바뀌는 힘이 뒤를 받칩니다",
  gwanseong: "책임과 기준이 더해져 조직 안에서 신뢰를 얻기 쉽습니다",
  inseong: "배움과 생각이 더해져 결정을 서두르지 않게 됩니다",
};

// ────────────────────────────── 일간 강약 ──────────────────────────────
function strengthBucket(s: string): GradeStrengthBucket {
  if (/약/.test(s)) return "weak";
  if (/강|왕/.test(s)) return "strong";
  if (/중화/.test(s)) return "balanced";
  return "unknown";
}

function strengthReading(bucket: GradeStrengthBucket, strength: string): string {
  if (bucket === "weak") return `일간의 강약은 ${strength || "약"}입니다. 주변의 도움과 쉴 자리가 갖춰질 때 제 힘을 오래 씁니다. 무리하게 혼자 감당하기보다, 믿을 만한 사람과 일의 몫을 나누는 편이 좋습니다.`;
  if (bucket === "strong") return `일간의 강약은 ${strength || "강"}입니다. 기운이 넘칠 때는 밀고 나가는 힘이 또렷하지만, 다른 사람의 속도와 기준을 받아들이는 데 시간이 걸립니다. 1년에 한 번은 ‘내가 틀릴 수 있다’고 열어 두는 연습이 강점을 가장 오래 지켜 줍니다.`;
  if (bucket === "balanced") return `일간의 강약은 ${strength || "중화"}입니다. 밀 때와 물러설 때를 조율할 바탕이 있습니다. 다만 여러 역할을 한꺼번에 떠안기 시작하면 균형이 먼저 무너지므로, 지금 꼭 해야 할 한 가지에 힘을 모으는 것이 좋습니다.`;
  return "일간의 강약이 확인되지 않아 버티는 힘의 크기는 단정하지 않습니다. 확인된 글자의 기질부터 차근차근 살펴보세요.";
}

// ────────────────────────────── 재물 ──────────────────────────────
const WEALTH_STYLE: Record<ElementKey, string> = {
  wood: "목(木) 재성은 ‘자라서 커지는 돈’입니다. 월급처럼 정해진 쪽보다 사람·콘텐츠·브랜드·사업처럼 키워서 불리는 쪽이 성향에 맞습니다. 다만 씨앗을 너무 많이 뿌리면 아무것도 크지 못합니다.",
  fire: "화(火) 재성은 ‘빨리 들어오고 빨리 나가는 돈’입니다. 버는 순간은 짧고 강하지만 쓰는 속도도 불처럼 빠릅니다. 통장을 쪼개고 월 단위로 잠가 두는 장치가 없으면 벌어도 남지 않습니다.",
  earth: "토(土) 재성은 ‘쌓아서 묻어 두는 돈’입니다. 급하게 불리기보다 오래 버티는 쪽, 단단한 자산과 꾸준한 저축에 강합니다. 다만 묻어 두기만 하고 갈아엎지 않으면 굳어 버립니다.",
  metal: "금(金) 재성은 ‘정산하고 매듭짓는 돈’입니다. 회수·계약·조직·권한처럼 정확하게 떨어지는 쪽에서 힘이 납니다. 숫자가 애매하게 남는 거래는 당신에게 독이 됩니다.",
  water: "수(水) 재성은 ‘흐르며 넓어지는 돈’입니다. 유동적인 현금, 여러 갈래의 수익, 정보가 흐르는 쪽에 강합니다. 다만 흘려보내기만 하면 모이지 않으니 댐을 하나는 만들어야 합니다.",
};

// ────────────────────────────── 비어 있는 오행 / 흉살 ──────────────────────────────
const MISSING_RISK: Record<ElementKey, string> = {
  wood: "목(木)이 비어 있어 ‘시작하는 힘과 방향’이 약합니다. 하고 싶은 건 많은데 어디서부터 쥐어야 할지 몰라 첫발을 미루는 순간이 반복됩니다.",
  fire: "화(火)가 비어 있어 ‘표현과 열정’이 잘 올라오지 않습니다. 속은 뜨거운데 겉으로 내비치지 않아, 사람들이 당신을 냉정하다고 오해합니다.",
  earth: "토(土)가 비어 있어 ‘중심과 마무리’가 약합니다. 벌여놓은 일을 끝까지 붙잡는 힘이 부쳐 중간에 정리하며 손해를 봅니다.",
  metal: "금(金)이 비어 있어 ‘정리·결단·기준’이 약합니다. 끊어야 할 인연과 거래를 끊지 못해 계속 피를 흘립니다.",
  water: "수(水)가 비어 있어 ‘흐름·휴식·정보’가 부족합니다. 생각을 멈추지 못하고 몸이 신호를 보낼 때까지 밀어붙입니다.",
};

const MISSING_HOOK: Record<ElementKey, string> = {
  wood: "벌이기만 하고 방향을 못 잡는 사주",
  fire: "속은 끓는데 밖으로 못 내보내는 사주",
  earth: "중심이 흔들리면 기댈 곳이 없는 사주",
  metal: "끊어야 할 걸 못 끊어서 손해 보는 사주",
  water: "멈추지 못하고 부서질 때까지 밀고 가는 사주",
};

const SINSAL_RISK: Record<string, { hook: string; text: string }> = {
  겁살: { hook: "예고 없이 내 것을 잃는 순간이 오는 사주", text: "겁살 {n}개 — 예고 없이 돈이나 자리를 뺏기는 자리입니다. 보증·동업·급한 투자에서 크게 다칩니다." },
  재살: { hook: "다른 힘 앞에서 판정받는 순간이 오는 사주", text: "재살 {n}개 — 다툼·관재·수술처럼 다른 힘으로 해결해야 하는 일이 옵니다. 계약서와 증빙을 가까이 두십시오." },
  천살: { hook: "의외의 변수 하나에 계획이 꺾이는 사주", text: "천살 {n}개 — 생각지 못한 자리에서 발목을 잡는 변수가 옵니다. 계획에는 늘 플랜 B를 붙여 두십시오." },
  지살: { hook: "뿌리내리지 못하고 떠도는 사주", text: "지살 {n}개 — 한곳에 붙어 있지 못하고 떠도는 기운입니다. 정착의 이점을 의식적으로 챙겨야 합니다." },
  년살: { hook: "감정에 속아 사람을 잘못 읽는 사주", text: "년살 {n}개 — 감정에 휩쓸려 사람을 잘못 볼 때가 있습니다. 화려한 인연일수록 한 박자 늦게 믿으십시오." },
  월살: { hook: "한번 막히면 오래 갇히는 사주", text: "월살 {n}개 — 흐름이 막혀 답답한 구간이 옵니다. 그때 조급하게 바꾸면 더 꼬입니다." },
  망신살: { hook: "말 한마디로 판을 잃는 사주", text: "망신살 {n}개 — 말 한마디로 체면을 잃는 자리입니다. 술자리와 공식 자리에서의 말을 조심해야 합니다." },
  육해살: { hook: "몸과 기력이 먼저 꺾이는 사주", text: "육해살 {n}개 — 몸과 마음의 기력이 꺾이는 자리입니다. 무리한 일정과 늦은 약속을 줄여야 합니다." },
};

// ────────────────────────────── 등급(1~7)별 결 ──────────────────────────────
const TIER_NOTE: Record<number, string> = {
  1: "천하대부형 — 하늘로 오르는 기운이 열려 있으나, 정상에서 가장 무서운 건 적이 아니라 과신입니다.",
  2: "자산가형 — 재능과 조화를 함께 갖췄습니다. 방향을 정하면 오래 빛나고, 조급하면 날개를 접습니다.",
  3: "전략가형 — 판을 키우는 힘이 있습니다. 다만 혼자 지려는 고집이 인연을 멀리합니다.",
  4: "개척자형 — 쌓을수록 단단해집니다. 남의 속도와 비교할 때 가장 크게 흔들립니다.",
  5: "대기만성형 — 때를 만나면 도약합니다. 준비 없이 문이 열리면 놓치므로 그릇을 미리 키워야 합니다.",
  6: "숨은보석형 — 작은 실천으로 자리를 넓힙니다. 한 번의 큰 횡재보다 매일의 반복이 무기입니다.",
  7: "반전잠재형 — 아직 잠겨 있습니다. 부족한 기운을 채우는 사람이 먼저 이깁니다.",
};

const TIER_WEALTH: Record<number, string> = {
  1: "천하대부형의 재물은 한 번에 크게 잡는 힘이 있습니다. 다만 판을 키우는 속도보다 지킬 사람과 지킬 돈의 범위를 먼저 정해야 오래 갑니다.",
  2: "자산가형의 재물은 나의 빛을 알아봐 주는 자리에서 커집니다. 이름값을 좇기보다 실력을 쌓는 쪽이 결국 더 크게 돌아옵니다.",
  3: "전략가형의 재물은 내 영역을 넓힐 때 불어납니다. 혼자 버티려다 지치는 순간이 가장 위험합니다.",
  4: "개척자형의 재물은 서두르지 않을 때 단단해집니다. 남의 속도와 비교하는 순간 돈도 마음도 흔들립니다.",
  5: "대기만성형의 재물은 때를 만나야 트입니다. 물길이 열렸을 때를 대비해 그릇을 미리 키워 두는 쪽이 유리합니다.",
  6: "숨은보석형의 재물은 작게 반복할 때 커집니다. 한 번의 큰 횡재보다 새는 돈을 막는 습관이 더 큰 차이를 만듭니다.",
  7: "반전잠재형의 재물은 아직 잠겨 있습니다. 부족한 기운을 채우며 준비하는 시간이 곧 재물이 됩니다.",
};

const TIER_RISK: Record<number, string> = {
  1: "천하대부형은 잃을 게 많아지는 순간이 함정입니다. 정상에서 가장 무서운 건 적이 아니라 과신입니다.",
  2: "자산가형은 빛이 커질수록 주변의 기대가 무거워집니다. 그 기대를 다 짊어지려는 순간 날개가 꺾입니다.",
  3: "전략가형은 판을 너무 크게 벌릴 때 무너집니다. 일은 줄이고, 꼭 쥘 한 가지에 집중하십시오.",
  4: "개척자형은 남과 속도를 비교할 때 가장 크게 흔들립니다. 당신의 적은 남이 아니라 조급함입니다.",
  5: "대기만성형은 준비 없는 문 앞에서 기회를 놓칩니다. 문이 열리기 전에 무엇을 해 둘지가 전부입니다.",
  6: "숨은보석형은 흐트러진 루틴 하나가 전체를 무너뜨립니다. 작고 매일 하는 일이 당신의 무기입니다.",
  7: "반전잠재형은 스스로 ‘나는 안 된다’고 단정할 때 가장 위험합니다. 채우면 오르는 사주를 먼저 믿어야 합니다.",
};

// 용신·보완 오행을 채우는 문장
const ELEMENT_SUPPORT: Record<ElementKey, string> = {
  wood: "결정하기 전에 초안을 쓰고, 새로 시작하는 일에 작은 진전을 매주 남기십시오. 방향이 보이면 당신의 다른 기운이 따라옵니다.",
  fire: "생각을 말과 글로 밖에 꺼내고, 사람 앞에 드러내는 자리를 의도적으로 만드십시오. 드러낼 때 기운이 붙습니다.",
  earth: "생활의 리듬과 저축처럼 흔들리지 않는 중심을 하나 만들어 두십시오. 중심이 서면 다른 기운이 기대어 섭니다.",
  metal: "기준과 마감을 정하고, 끝낼 것은 끝내는 연습이 운을 불러옵니다. 매듭을 지어야 다음이 열립니다.",
  water: "쉬는 시간과 정보의 흐름을 만들고, 혼자 감당하지 말고 흘려보내는 법을 배우십시오. 비울 때 채워집니다.",
};

const EXTRA_LUCKY_LINE: Record<string, string> = {
  천을귀인: "천을귀인(막힐 때 손을 잡아주는 인연)",
  금여성: "금여성(생활의 안정과 주변의 도움)",
  화개살: "화개살(혼자 깊이 파고드는 재능)",
  도화살: "도화살(사람의 시선을 모으는 기운)",
  홍염살: "홍염살(가까운 사이에서 드러나는 매력)",
};

function era(knownCharCount: number) {
  return knownCharCount === 8 ? "사주팔자" : `확인된 ${knownCharCount}글자`;
}

function clampTier(tier: number) {
  return Math.min(7, Math.max(1, Math.round(Number.isFinite(tier) ? tier : 4)));
}

export function buildGradeNarrative(input: GradeNarrativeInput): SajuGradeNarrative {
  const { hanja, elementKey, strength, sp } = input;
  const dayLabel = `${input.dayRead}${ELEMENT_META[elementKey].ko}(${hanja}${ELEMENT_META[elementKey].hanja})`;
  const elKo = ELEMENT_META[elementKey].ko;
  const elHanja = ELEMENT_META[elementKey].hanja;
  const extent = era(input.knownCharCount);
  const bucket = strengthBucket(strength);
  const tier = clampTier(input.tier);
  const RANK_BY_TIER = [4.2, 11, 22, 38, 56, 76, 94] as const;
  const tierRank = typeof input.rankPercent === "number" && input.rankPercent > 0 ? input.rankPercent : (RANK_BY_TIER[tier - 1] ?? 56);
  const chanceFor = (focus: ElementKey[]) => {
    const focusCount = Math.max(1, input.letterElements.filter(e => focus.includes(e)).length);
    const pct = Math.round(Math.min(99.9, Math.max(0.1, tierRank * focusCount / Math.max(1, input.knownCharCount))) * 10) / 10;
    const chanceNote = pct <= 1 ? "이 조합을 타고난 사람은 손에 꼽을 만큼 드뭅니다."
      : pct <= 5 ? "이 조합을 타고난 사람은 극히 드뭅니다."
      : pct <= 15 ? "이 조합을 타고난 사람은 흔하지 않습니다."
      : pct <= 35 ? "이 조합은 아무에게나 주어지지 않습니다."
      : "이 조합은 흔한 편이지만, 쓰는 방식은 사람마다 다릅니다.";
    return { chancePercent: pct, chanceNote };
  };
  const nowYear = input.nowYear ?? new Date().getFullYear();
  const years = input.daeunYears.slice(0, 5);
  const curYear = [...years].filter(y => y <= nowYear).pop() ?? null;
  const nextYear = years.find(y => y > nowYear) ?? null;

  const countOf = (keys: ElementKey[]) => input.letterElements.filter(e => keys.includes(e)).length;
  const leadFor = (n: number, subject: string) => `${extent} 중 ${n}글자가 ${subject}에 큰 영향을 끼칩니다.`;

  const support = SUPPORT[elementKey];
  const wealth = WEALTH[elementKey];
  const wealthMeta = ELEMENT_META[wealth];
  const wealthCount = countOf([wealth]);
  const supMeta = ELEMENT_META[support];
  const yongsinKey = input.yongsinKey ?? support;
  const yongsinMeta = ELEMENT_META[yongsinKey];

  // 오행 분포(확인된 글자 기준)
  const elementCounts = (Object.keys(ELEMENT_META) as ElementKey[]).map(key => ({
    key, ko: ELEMENT_META[key].ko, hanja: ELEMENT_META[key].hanja, count: countOf([key]),
  }));
  const missing = elementCounts.filter(o => o.count === 0);
  const strongest = elementCounts.reduce((a, b) => (b.count > a.count ? b : a), elementCounts[0]);

  // 십성 우선순위
  const spKeys: SipseongKey[] = ["bigyeop", "siksang", "jaeseong", "gwanseong", "inseong"];
  const ranked = [...spKeys].sort((a, b) => sp[b] - sp[a]);
  const domKey = ranked[0];
  const domCount = sp[domKey];
  const secondKey = ranked[1];
  const secondCount = sp[secondKey];
  const shadow = SIPSEONG_SHADOW[domKey];

  // ── 1. 타고난 기질 ─────────────────────────────────────────────
  const ilgan = ILGAN_DEEP[hanja] ?? {
    hook: `${elKo}(${elHanja}) 일간 — 타고난 결을 먼저 읽어야 하는 사주.`,
    nature: `일간 ${hanja}${elHanja}의 기질이 모든 풀이의 출발점입니다.`,
    shadow: "다만 타고난 결은 환경과 선택에 따라 드러나는 방식이 달라집니다. 강점을 쓰는 자리와 조심할 자리를 함께 보십시오.",
  };
  const luckyNote = input.lucky
    .map(l => EXTRA_LUCKY_LINE[l.name])
    .filter((v): v is string => !!v)
    .slice(0, 2);
  const blessingTail = luckyNote.length ? ` 다행히 이 사주에는 ${luckyNote.join(", ")}이 버팀목으로 있습니다. 관건은 그 기운을 언제 열고 언제 닫느냐입니다.` : "";
  const master = ELEMENT_MASTER[elementKey];
  const selfCount = countOf([elementKey, support]);
  const ohaengLine = elementCounts.map(o => `${o.ko} ${o.count}`).join(" · ");
  const natureParagraphs = [
    `${ilgan.nature} ${master.body}`,
    `${extent}의 오행을 세어 보면 ${ohaengLine}입니다. ${strongest.count > 0 ? `가장 많은 기운은 ${strongest.ko}(${strongest.hanja}) ${strongest.count}글자이고, ` : ""}${missing.length ? `${missing.map(o => `${o.ko}(${o.hanja})`).join("·")} 기운은 아예 보이지 않습니다. 없는 기운은 약점이 아니라 앞으로 무엇을 채워야 하는지를 알려주는 빈칸입니다.` : "다섯 기운이 모두 갖춰져 있어 어느 한쪽으로 크게 기울지 않은 사주입니다."}`,
    strengthReading(bucket, strength),
    `${TIER_NOTE[tier]}${blessingTail}`,
  ];

  // ── 2. 자아와 기질 (겉과 속) ───────────────────────────────────
  const secondEffect = secondCount > 0 ? SECOND_EFFECT[secondKey] : "";
  const selfParagraphs = [
    `${shadow.p1}`,
    secondCount > 0
      ? `십성을 세어 보면 ${SIPSEONG_LABEL[domKey]} ${domCount}개, 그다음이 ${SIPSEONG_LABEL[secondKey]} ${secondCount}개입니다. ${SIPSEONG_LABEL[domKey]}이 앞에 나서고 ${SIPSEONG_LABEL[secondKey]}이 뒤에서 받쳐 주는 구조라, ${secondEffect}.`
      : `십성에서 두드러지는 것은 ${SIPSEONG_LABEL[domKey]} ${domCount}개입니다. 한 가지 기운이 또렷하게 앞에 서 있는 구조라, 장점도 그 기운에서 나오고 실수도 같은 자리에서 나옵니다.`,
    `나와 같은 ${elKo}(${elHanja}) 기운과 나를 돕는 ${supMeta.ko}(${supMeta.hanja}) 기운을 함께 보면 ${extent} 중 ${selfCount}글자입니다. ${selfCount * 2 >= input.knownCharCount ? "자기 중심이 충분히 받쳐 주는 편이라, 남에게 기대기보다 스스로 해결하려는 쪽으로 기웁니다. 그 힘이 고마울 때도 있지만, 도움을 거절하다 혼자 지는 순간이 옵니다." : "자기 안에 힘을 비축할 자리가 좁은 편이라, 사람과 환경이 받쳐 줄 때 실력이 배로 납니다. 혼자 버티기보다 나를 채워 주는 사람을 곁에 두는 것이 중요합니다."}`,
    `${shadow.p2}`,
  ];

  // ── 3. 재물 흐름 ───────────────────────────────────────────────
  const jae = sp.jaeseong;
  const jaeKnown = input.jaeseongKnown;
  const sik = sp.siksang;
  const bi = sp.bigyeop;
  let wealthHook: string;
  let wealthP1: string;
  let wealthP2: string;
  if (!jaeKnown) {
    wealthHook = "돈의 그릇은 아직 확인되지 않았지만, 재물이 머무는 자리는 따로 있습니다.";
    wealthP1 = `일간 ${dayLabel}에게 재물에 해당하는 오행은 ${wealthMeta.ko}(${wealthMeta.hanja})입니다. ${extent} 안에서 이 기운은 ${wealthCount}글자입니다. ${wealthCount === 0 ? "이 기운이 없다고 재물이 없다는 뜻은 아닙니다. 성과를 만드는 습관과 앞으로 들어오는 흐름을 함께 봐야 합니다." : "이 기운이 어느 자리에 놓였는지를 대운과 함께 살펴야 합니다."}`;
    wealthP2 = `재성의 개수가 확인되지 않아 재물 성향의 강약은 단정하지 않습니다. 다만 확인된 글자에서 본 ${wealthMeta.ko} 기운과 앞으로 들어오는 대운·세운을 겹쳐 읽어야 합니다.`;
  } else if (wealthCount === 0 && jae === 0) {
    wealthHook = "이 사주는 돈이 없는 게 아니라, 돈이 머물러야 할 자리가 비어 있는 사주입니다.";
    wealthP1 = `일간 ${dayLabel}에게 재물에 해당하는 오행은 ${wealthMeta.ko}(${wealthMeta.hanja})입니다. 그런데 ${extent} 안에 ${wealthMeta.ko} 기운이 한 글자도 없고, 십성에서도 재성이 0개입니다. 이 조합은 돈을 못 번다는 뜻이 아니라, 버는 쪽보다 돈이 어디로 새는지가 본론이라는 뜻입니다.`;
    wealthP2 = `십성에서 재성은 0개입니다. ${sik > 0 ? `식상 ${sik}개의 표현과 생산 능력을 실제 수입으로 잇는 과정이 중요합니다. 만드는 것만으로는 돈이 되지 않고, 팔고 회수하는 단계가 빠지면 공든 탑을 남에게 넘겨주게 됩니다.` : bi > 0 ? `비겁 ${bi}개의 자기 주도성을 살리되, 거래에서는 내 몫과 상대의 몫을 분명히 하는 것이 좋습니다. 말로만 정한 약속은 당신에게 오지 않습니다.` : "수입과 지출을 눈으로 보게 만드는 기록이 첫 단추입니다. 돈이 어디로 가는지 모르면 재물이 돌아올 자리도 보이지 않습니다."}`;
  } else if (wealthCount === 0 && jae > 0) {
    wealthHook = `재성은 ${jae}개로 보이는데 원국의 ${wealthMeta.ko}(${wealthMeta.hanja})가 비어 있는 사주 — 들어오는 돈을 받아 줄 자리가 아직 없습니다.`;
    wealthP1 = `일간 ${dayLabel}에게 재물에 해당하는 오행은 ${wealthMeta.ko}(${wealthMeta.hanja})입니다. 글자로는 보이지 않는데 십성에는 재성이 ${jae}개 잡혀 있습니다. 돈이 들어오는 문은 열려 있는데, 받아서 머물게 할 자리가 아직 협소하다는 뜻입니다.`;
    wealthP2 = `재성이 ${jae}개입니다. 들어오는 돈은 있으나 머무는 곳이 없다 보니, 소비와 책임의 범위를 먼저 종이에 적어 분리해야 합니다. 그래야 다음에 들어오는 돈이 지금의 빚이나 습관으로 새지 않습니다.`;
  } else if (jae === 0 && wealthCount > 0) {
    wealthHook = `원국에 ${wealthMeta.ko} 글자는 있는데 십성으로 재성이 드러나지 않습니다. 돈은 보이는데 아직 내 통제 밑에 들어오지 않은 사주.`;
    wealthP1 = `일간 ${dayLabel}에게 재물에 해당하는 오행은 ${wealthMeta.ko}(${wealthMeta.hanja})입니다. ${extent} 안에 이 기운이 ${wealthCount}글자 보이지만 십성으로는 재성이 드러나지 않습니다. 돈이 주변을 지나가는 것은 보이는데, 내 통장에 머무는 구조가 아직 없다는 뜻입니다.`;
    wealthP2 = `십성에서 재성은 0개입니다. ${sik > 0 ? `식상 ${sik}개가 재능을 꺼내는 힘은 주지만, 그것을 값으로 바꾸고 회수하는 단계가 빠져 있습니다.` : bi > 0 ? `비겁 ${bi}개가 내 몫을 지키려는 힘은 주지만, 실제 거래의 몫은 문서로 남겨야 합니다.` : "수입과 지출의 흐름을 먼저 눈에 보이게 만들어야 합니다."} 들어오는 돈을 붙잡아 둘 장치를 하나만 만들어도 결과가 달라집니다.`;
  } else if (jae >= 3) {
    wealthHook = `재성이 ${jae}개 — 돈 계산이 머리에서 꺼지지 않아, 쉬는 것도 일이 되는 사주.`;
    wealthP1 = `일간 ${dayLabel}에게 재물에 해당하는 오행은 ${wealthMeta.ko}(${wealthMeta.hanja})입니다. ${extent} 안에 ${wealthMeta.ko} 글자가 ${wealthCount}개, 십성의 재성은 ${jae}개입니다. 돈에 대한 감각이 남보다 빠르고 계산도 잘합니다. 다만 그 계산이 꺼지지 않아 쉬는 순간에도 머리가 바쁘고, 작은 손실에도 마음이 흔들립니다.`;
    wealthP2 = `재성이 ${jae}개로 많은 편입니다. 들어오는 돈보다 나가는 돈을 더 깊게 의식하게 되고, 가족이나 가까운 사람의 일에 돈이 따라갑니다. 내 소비와 내가 책임지는 범위를 종이에 적어 분리해야 합니다.`;
  } else {
    wealthHook = `재성 ${jae}개 — 돈을 잡는 손은 있는데, 쥐는 법을 배워야 오래 남는 사주.`;
    wealthP1 = `일간 ${dayLabel}에게 재물에 해당하는 오행은 ${wealthMeta.ko}(${wealthMeta.hanja})입니다. ${extent} 안에 ${wealthMeta.ko} 글자가 ${wealthCount}개, 십성의 재성은 ${jae}개입니다. 돈을 보는 눈과 쥐는 손이 모두 있어, 버는 것보다 지키는 쪽에서 승부가 갈립니다.`;
    wealthP2 = `재성이 ${jae}개에 ${sik > 0 ? `식상 ${sik}개가 받쳐 주어 생각과 재능이 수입으로 이어지는 통로가 있습니다.` : bi > 0 ? `비겁 ${bi}개가 함께 있어 내 몫을 지키려는 힘이 강합니다. 거래에서는 손익을 문서로 남기십시오.` : "재성 하나가 알차게 쓰이는 구조라, 수입원을 늘리기보다 한 곳을 깊게 파는 편이 유리합니다."}`;
  }
  const strengthWealthLine = bucket === "strong"
    ? `일간이 ${strength}이라 재물을 감당할 힘은 충분합니다. 다만 그 힘으로 밀어붙이다 사람과 돈을 같이 잃지 않도록, 회수 조건을 먼저 정하십시오.`
    : bucket === "weak"
      ? `일간이 ${strength}이라 재물이 보여도 감당하다 지치기 쉽습니다. 돈이 들어오는 속도보다 내 체력과 관리 범위를 먼저 정하십시오.`
      : bucket === "balanced"
        ? "일간이 중화라 들어오는 돈과 감당하는 힘의 균형이 좋은 편입니다. 다만 여러 곳에 동시에 손대면 그 균형이 먼저 깨집니다."
        : "돈이 들어오는 속도와 내가 감당하는 범위를 함께 보아야 합니다.";
  const wealthParagraphs = [
    wealthP1,
    wealthP2,
    `${WEALTH_STYLE[wealth]} ${strengthWealthLine}`,
    TIER_WEALTH[tier],
  ];

  // ── 4. 숨은 위기 (리스크) ─────────────────────────────────────
  type Risk = { weight: number; hook: string; text: string; label: string };
  const risks: Risk[] = [];
  for (const h of input.harmful) {
    const name = h.name === "연살" ? "년살" : h.name;
    const table = SINSAL_RISK[name];
    if (!table) continue;
    risks.push({ weight: 30 + h.count * 4, hook: table.hook, text: table.text.replace("{n}", String(h.count)), label: `${name} ${h.count}개` });
  }
  for (const m of missing) {
    risks.push({ weight: 22, hook: MISSING_HOOK[m.key], text: MISSING_RISK[m.key], label: `${m.ko}(${m.hanja}) 없음` });
  }
  if (input.yeokma > 0) {
    risks.push({ weight: 14 + input.yeokma * 2, hook: "움직일수록 트이지만 뿌리내리지는 못하는 사주", text: `역마살 ${input.yeokma}개 — 움직일수록 트이는 기운입니다. 다만 한곳에 뿌리내리는 힘도 함께 키워야 합니다.`, label: `역마살 ${input.yeokma}개` });
  }
  if (input.chungCount > 0) {
    risks.push({ weight: 24 + input.chungCount * 2, hook: "합과 충이 부딪혀 예고 없이 판이 갈아엎어지는 사주", text: `원국에 충이 ${input.chungCount}개 있습니다. 삶에 예고 없이 판을 갈아엎는 사건이 반복되는 자리라, 갈아엎어질 때를 전환으로 쓰느냐 붕괴로 쓰느냐가 갈림길입니다.`, label: `충 ${input.chungCount}개` });
  }
  if (bucket === "strong") {
    risks.push({ weight: 18, hook: "힘이 넘쳐서 이기는 대신 사람을 잃기 쉬운 사주", text: `일간이 ${strength}으로 힘이 넘칩니다. 밀고 나가는 힘은 크지만, 화가 나면 사람을 정리해 버리는 쪽으로 기웁니다. 세게 미는 순간일수록 한 박자 늦게 말하십시오.`, label: `일간 ${strength}` });
  }
  if (bucket === "weak") {
    risks.push({ weight: 18, hook: "다 들어주다 한 번에 무너지는 사주", text: `일간이 ${strength}으로 기운이 가볍습니다. 기대고 싶은데 기댈 곳을 못 찾아 남의 부탁을 다 들어주다 먼저 지칩니다. 의지할 사람과 거절할 말을 미리 정해 두십시오.`, label: `일간 ${strength}` });
  }
  if (strongest && strongest.count >= 3) {
    risks.push({ weight: 16 + strongest.count, hook: `${strongest.ko}(${strongest.hanja}) 기운이 몰린 사주 — 무기가 가장 큰 약점으로 돌변하는 순간이 있습니다`, text: `원국의 ${strongest.ko} 기운이 ${strongest.count}글자로 쏠려 있습니다. 쏠린 오행은 무기가 되지만, 그 기운이 과해질 때는 같은 실수를 크게 반복합니다.`, label: `${strongest.ko} ${strongest.count}글자 쏠림` });
  }
  if (input.hapCount >= 2) {
    risks.push({ weight: 12 + input.hapCount, hook: "인연이 끌어주는 만큼 얽히면 끊기 어려운 사주", text: `원국에 합이 ${input.hapCount}개 있습니다. 인연이 끌어주는 만큼 얽히면 끊기 어렵습니다. 정이 아니라 의무로 남는 관계를 경계해야 합니다.`, label: `합 ${input.hapCount}개` });
  }
  if (risks.length === 0) {
    risks.push({ weight: 5, hook: "기운이 고른 사주 — 큰 위기보다 반복되는 작은 새는 곳이 문제입니다", text: "원국에서 두드러지는 흉살이나 치우친 기운이 확인되지 않습니다. 다만 흉이 없다고 위기가 없다는 뜻은 아니며, 생활 속에서 반복되는 작은 선택이 결과를 가릅니다.", label: "뚜렷한 흉살 없음" });
  }
  risks.sort((a, b) => b.weight - a.weight);
  const topRisk = risks[0];
  const riskLabels = risks.slice(0, 3).map(r => r.label);
  const riskP1 = [risks[0].text, risks[1]?.text].filter(Boolean).join(" ");
  const riskP2 = [risks[2]?.text, risks[3]?.text].filter(Boolean).join(" ") || "이 기운들은 평소에는 조용합니다. 문제는 일이 잘 풀리는 해, 사람이 다 떠난 뒤, 결정을 서둘러야 하는 순간처럼 방심하기 쉬운 자리에서 함께 터진다는 것입니다.";
  const riskP3 = "이 사주가 가장 위험해지는 순간은 위험 신호가 와도 ‘아직 괜찮다’며 지나칠 때입니다. 같은 사건도 미리 알고 있으면 손해가 아니라 전환점이 됩니다.";
  const crisisParagraphs = [riskP1, riskP2, riskP3, TIER_RISK[tier]];
  const crisisLead = missing.length
    ? `${extent}에서 ${missing.map(o => `${o.ko}(${o.hanja})`).join("·")} ${missing.length}가지 기운이 비어 있습니다. 그 빈자리가 가장 먼저 흔들립니다.`
    : `${extent}에서 가장 강한 ${strongest.ko}(${strongest.hanja}) 기운 ${strongest.count}글자가 어디로 쏠리는지 보십시오.`;

  // ── 5. 대운 해석 ──────────────────────────────────────────────
  const daeunHook = "같은 노력도 10년마다 값이 달라지는 사주 — 지금 어느 문 안에 서 있는지가 절반입니다.";
  const daeunP1 = years.length
    ? `대운은 10년마다 삶의 중심 기운이 바뀌는 큰 문입니다. 이 사주는 ${years.map(y => `${y}년`).join(" · ")}에 그 문이 열립니다. 같은 성격, 같은 능력이라도 어느 문 안에 서 있느냐에 따라 결과가 두 배로 갈리는 이유가 여기에 있습니다.`
    : "대운은 10년마다 삶의 중심 기운이 바뀌는 큰 문입니다. 이 사주는 만세력에서 대운 시작 연도가 확인되지 않아 연도를 단정하지 않습니다. 다만 중심 기운이 바뀌는 문 앞에서 준비한 사람과 아닌 사람의 차이는 어느 사주에서나 똑같이 벌어집니다.";
  const daeunP2 = curYear
    ? `지금은 ${curYear}년에 열린 대운 구간에 서 있습니다. 이 10년은 앞서 지나온 기간과 다른 기운으로 밀어붙이는 구간이라, 예전 방식이 통하지 않는 순간이 옵니다. 그때를 ‘내가 틀렸다’로 읽지 말고 ‘문이 바뀌었다’로 읽어야 합니다.`
    : "지금 서 있는 대운 구간의 중심 기운을 모르고 지나가면, 같은 노력을 하고도 원하는 자리에 못 미칩니다. 지금이 어느 문 안인지부터 확인해야 합니다.";
  const daeunP3 = nextYear
    ? `다음 문은 ${nextYear}년에 열립니다. 문이 열리기 1~2년 전부터 사람과 일이 먼저 정리되는 징후가 옵니다. 그때를 ‘잘못됐다’고 오해하고 붙잡으면 새 문 안에서 설 자리를 놓칩니다.`
    : "대운이 바뀌는 해에는 사람과 일이 먼저 정리되고 그다음에 새 자리가 들어옵니다. 준비 없이 맞으면 흔들리고, 준비한 사람에게는 기회가 됩니다.";
  const daeunP4 = `${input.yongsinKey ? "용신으로 잡힌 오행" : "나를 돕는 오행"}은 ${yongsinMeta.ko}(${yongsinMeta.hanja})입니다. ${ELEMENT_SUPPORT[yongsinKey]}`;
  const daeunParagraphs = [daeunP1, daeunP2, daeunP3, daeunP4];
  const daeunLead = years.length
    ? `${years.map(y => `${y}년`).join(" · ")} — 대운이 바뀌는 해입니다.`
    : "대운 시작 연도가 확인되지 않아 연도를 단정하지 않습니다.";

  const freeReadings: SajuGradeReading[] = [
    {
      key: "nature", hanja: "性 氣 質", title: "타고난 기질",
      hook: ilgan.hook,
      lead: leadFor(countOf([elementKey]), "타고난 기질"),
      focusElements: [elementKey],
      ...chanceFor([elementKey]),
      paragraphs: natureParagraphs,
      mask: "이 기질이 가장 크게 빛나는 자리는 ███입니다.",
    },
    {
      key: "self", hanja: "自 我", title: "겉과 속 — 자아와 기질",
      hook: shadow.hook,
      lead: leadFor(selfCount, "자기 중심을 지키는 힘"),
      focusElements: [elementKey, support],
      ...chanceFor([elementKey, support]),
      paragraphs: selfParagraphs,
      mask: "이 성향이 관계에서 반복되는 순간은 ███입니다.",
    },
    {
      key: "wealth", hanja: "財 物", title: "재물 흐름",
      hook: wealthHook,
      lead: wealthCount ? leadFor(wealthCount, "재물을 다루는 감각") : `${extent}에서 재물에 해당하는 ${wealthMeta.ko}(${wealthMeta.hanja}) 기운은 보이지 않습니다.`,
      focusElements: [wealth],
      ...chanceFor([wealth]),
      paragraphs: wealthParagraphs,
      mask: "재물이 열리는 시기와 지켜야 할 해는 ███입니다.",
    },
    {
      key: "crisis", hanja: "危 機", title: "숨은 위기 — 흔들리는 자리",
      hook: topRisk.hook,
      lead: crisisLead,
      focusElements: missing.length ? missing.map(m => m.key) : [strongest.key],
      ...chanceFor(missing.length ? missing.map(m => m.key) : [strongest.key]),
      paragraphs: crisisParagraphs,
      mask: "이 기운이 가장 크게 흔들리는 해는 ███년입니다.",
    },
    {
      key: "daeun", hanja: "大 運", title: "대운 해석 — 10년마다 바뀌는 문",
      hook: daeunHook,
      lead: daeunLead,
      focusElements: [yongsinKey],
      ...chanceFor([yongsinKey]),
      paragraphs: daeunParagraphs,
      mask: nextYear ? `${nextYear}년 문이 열리기 전에 손에 쥐고 있어야 할 것은 ███입니다.` : "가장 크게 뚫리는 해는 ███년입니다.",
    },
  ];

  // ── 결제 직전 설득 구간 ────────────────────────────────────────
  const variables: SajuGradeVariable[] = [
    {
      no: 1, tag: "돈이 갈리는 자리", title: wealthHook,
      body: `${extent}에 ${wealthMeta.ko}(${wealthMeta.hanja}) 글자 ${wealthCount}개, 십성의 재성 ${jaeKnown ? `${jae}개` : "미확인"}. 이 조합은 돈이 들어오는 문과 나가는 문이 따로 놀 때 가장 크게 흔들립니다. 같은 수입이라도 어느 해에 들어오고 어느 해에 새는지를 모르면, 번 만큼 돌려막기만 하게 됩니다.`,
      locked: "돈이 트이는 해와 새는 해는 ███년입니다.",
    },
    {
      no: 2, tag: "모르고 지나치면 손해 보는 순간", title: topRisk.hook,
      body: `원국에서 확인된 위험 신호는 ${riskLabels.join(", ")}입니다. 이 기운은 평소에는 조용하지만 대운·세운이 겹치는 해에 한 번에 터집니다. 문제는 그 순간이 오기 전에는 아무도 알려주지 않는다는 것입니다.`,
      locked: "그 해가 오기 전에 정리해야 할 것은 ███입니다.",
    },
    {
      no: 3, tag: "10년마다 문이 바뀌는 시점",
      title: nextYear ? `${nextYear}년, 문이 바뀌기 전에 준비해야 할 것` : "대운이 바뀌는 문 앞에서 준비해야 할 것",
      body: curYear
        ? `지금은 ${curYear}년에 열린 대운 구간에 서 있고, ${nextYear ? `다음 문은 ${nextYear}년에 열립니다` : "다음 문의 해는 아직 확인되지 않았습니다"}. 대운이 바뀌는 해에는 재물·직업·관계가 한꺼번에 재배열되는 일이 잦습니다. 그 전에 무엇을 손에 쥐고 있느냐가 다음 10년을 정합니다.`
        : "대운이 바뀌는 해에는 재물·직업·관계가 한꺼번에 재배열되는 일이 잦습니다. 그 전에 무엇을 손에 쥐고 있느냐가 다음 10년을 정합니다.",
      locked: `${nextYear ? `${nextYear}년` : "문이 열리기"} 전에 손에 쥐고 있어야 할 것은 ███입니다.`,
    },
  ];

  const pivots: SajuGradePivot[] = [];
  if (curYear) {
    pivots.push({
      when: `${curYear}년 ~ 지금`, kind: "current",
      title: "지금 서 있는 10년의 문",
      body: "지금 지나고 있는 대운 구간입니다. 이 문 안에서 만든 습관과 사람이 다음 10년까지 따라옵니다. 모르고 지나치면 같은 10년을 두 번 손해 보게 됩니다.",
      locked: "이 10년 안에 돈이 열리는 해와 조심할 해는 ███입니다.",
    });
  }
  if (nextYear) {
    pivots.push({
      when: `${nextYear}년`, kind: "next",
      title: "다음 문이 열리는 해",
      body: "대운이 바뀌는 해에는 일과 관계가 먼저 정리되고, 그다음에 새 자리가 들어옵니다. 준비 없이 맞으면 흔들리고, 준비한 사람에게는 기회가 됩니다.",
      locked: "문이 열리기 전에 손에 쥐고 있어야 할 것은 ███입니다.",
    });
  }
  pivots.push({
    when: "겹치는 해", kind: "risk",
    title: topRisk.hook,
    body: `${topRisk.text} 이 기운은 평소엔 조용하지만 대운·세운이 겹치는 해에 가장 크게 움직입니다. 그 한 해로 몇 년 치가 뒤집힙니다.`,
    locked: "그 해에 절대 하지 말아야 할 선택은 ███입니다.",
  });

  const dohwa = input.lucky.find(l => l.name === "도화살")?.count ?? 0;
  const hongyeom = input.lucky.find(l => l.name === "홍염살")?.count ?? 0;
  const charm = dohwa + hongyeom;
  const relKey: SipseongKey = input.gender === "male" ? "jaeseong" : "gwanseong";
  const relCount = sp[relKey];
  const relHook = charm > 0
    ? `도화·홍염 ${charm}개 · ${SIPSEONG_LABEL[relKey]} ${relCount}개 — 끌리는 인연과 조심해야 할 인연은 누구인가`
    : `${SIPSEONG_LABEL[relKey]} ${relCount}개 — 끌리는 인연과 조심해야 할 인연은 누구인가`;

  const reportParts: SajuGradePartPreview[] = [
    {
      no: 0, title: GRADE_REPORT_OUTLINE[0].title, hook: shadow.hook,
      solved: [...GRADE_REPORT_OUTLINE[0].solved],
      locked: "가장 빛나는 자리와 지치는 지점은 ███입니다.",
    },
    {
      no: 1, title: GRADE_REPORT_OUTLINE[1].title,
      hook: nextYear ? `${nextYear}년 문이 열리기 전에 — 내 돈이 열리는 해는 몇 년도인가` : "내 돈이 열리는 해는 몇 년도인가",
      solved: [...GRADE_REPORT_OUTLINE[1].solved],
      locked: "가장 크게 오르는 해와 조심할 해는 ███년입니다.",
    },
    {
      no: 2, title: GRADE_REPORT_OUTLINE[2].title, hook: wealthHook,
      solved: [...GRADE_REPORT_OUTLINE[2].solved],
      locked: "가장 돈이 되는 자리와 피할 자리는 ███입니다.",
    },
    {
      no: 3, title: GRADE_REPORT_OUTLINE[3].title, hook: relHook,
      solved: [...GRADE_REPORT_OUTLINE[3].solved],
      locked: "나를 흔드는 인연은 ███입니다.",
    },
    {
      no: 4, title: GRADE_REPORT_OUTLINE[4].title,
      hook: missing.length
        ? `${missing.map(o => `${o.ko}(${o.hanja})`).join("·")}가 빈 이 사주 — 무엇을 채우면 10년이 한 칸 트이는가`
        : "오행이 고른 이 사주 — 어디에 힘을 몰아야 10년이 한 칸 트이는가",
      solved: [...GRADE_REPORT_OUTLINE[4].solved],
      locked: "지금 채워야 할 기운은 ███입니다.",
    },
  ];

  return {
    freeReadings: freeReadings.map(reading => ({ ...reading,
      paragraphs: reading.paragraphs.map((text, i) => text.replace(READING_EMPHASIS[reading.key][i], "**$&**")),
    })),
    variables, pivots, reportParts, tierNote: TIER_NOTE[tier],
  };
}

