// W36 마음 구간 — 무료 웹툰 칭찬(컷 42 「이 정도면 복 많다는 소리 들어도 되지?」) 끝과 돌아서는 말 사이.
// 순서: 사주 근거 한 줄 → 속마음 한 방 → 사람 대하는 버릇 둘 → 「겉 다르고 속 다른 세 가지」 카드
//       → 자주 들어 온 말 · 그때 속마음 · 듣고 싶었던 말 → 어릴 때 한 줄 → (태어난 시를 알 때만) 아이 자리 한 줄.
// 고르는 값은 원국뿐이다: 일간(10) · 가장 많은 십성 갈래(5, 희소 카드와 같은 무리) · 신강약 · 신살 · 시주 천간.
// 이름·생일 숫자로 섞지 않으므로 같은 원국이면 늘 같은 글이 나온다.
// 질문은 한 사람에게 최대 둘(비겁 갈래만 둘, 나머지는 하나). 병·이혼·사별·자식 유무·빚은 단정하지 않는다(아이는 「있다면」).
import type { ElementKey } from "./result-view";

export type MindGroup = "bigyeop" | "siksang" | "jaeseong" | "gwanseong" | "inseong";

const MEMBER_GROUP: Record<string, MindGroup> = {
  비견: "bigyeop", 겁재: "bigyeop", 비겁: "bigyeop",
  식신: "siksang", 상관: "siksang", 식상: "siksang",
  정재: "jaeseong", 편재: "jaeseong", 재성: "jaeseong",
  정관: "gwanseong", 편관: "gwanseong", 관성: "gwanseong",
  정인: "inseong", 편인: "inseong", 인성: "inseong",
};

type GroupCopy = {
  /** 근거 한 줄 뒤에 붙는 말 — 그 글자가 무엇인지 + 그래서 어떤지 */
  ground: string;
  /** 속마음 한 방 */
  inner: string;
  /** 사람 대하는 버릇 ① */
  habit: string;
  /** 카드 첫 줄 [겉, 속] */
  face: [string, string];
  /** 들어 온 말 → 그때 속마음 → 듣고 싶었던 말 */
  heard: [string, string, string];
};

const GROUP: Record<MindGroup, GroupCopy> = {
  bigyeop: {
    ground: "너랑 같은 글자라,\n남한테 기대질 않아.",
    inner: "힘들다는 말,\n마지막으로 한 게 언제야?",
    habit: "남 부탁은 다 들어주면서\n네 부탁은 세 번 삼키고 말아.",
    face: ["“괜찮아, 내가 할게” 해 놓고", "누가 좀 말려 주길 바라"],
    heard: ["“넌 알아서 잘하잖아.”\n그 말 들을 때마다 조금 서운했지?", "안 힘들어서가 아닌데.", "그냥 “고생했다” 한마디면 됐는데."],
  },
  siksang: {
    ground: "네가 내놓는 글자라,\n생각보다 손이 먼저 나가.",
    inner: "남 입에 들어갈 건 다 해 놓고\n네 밥은 서서 대충 먹지.",
    habit: "좋은 데 다녀오면\n꼭 아끼는 사람 데리고 다시 가.",
    face: ["농담은 제일 잘 받아 주는데", "그 농담 하나를 며칠씩 곱씹어"],
    heard: ["“너랑 있으면 시간 가는 줄 몰라.”\n그 말 들으면 웃고 말지만", "다들 실컷 떠들다 간 자리에\n네 얘긴 한마디도 없었어.", "“오늘은 네 얘기 좀 해 봐.” 그거면 됐는데."],
  },
  jaeseong: {
    ground: "네가 쥐고 굴리는 글자라,\n셈 하나는 누구보다 빨라.",
    inner: "장 볼 때 식구들 건 다 담고\n네 건 들었다 놨다 하다 내려놓지.",
    habit: "모임 날짜 잡고 회비 걷는 건\n어느새 네 몫이 돼 있어.",
    face: ["셈은 칼같이 하면서", "정 붙은 사람 앞에선 계산을 놓쳐"],
    heard: ["“너는 형편이 좀 낫잖아.”\n그 말에 웃고 넘겼지만", "너도 빠듯한데\n계산은 늘 네가 먼저 했어.", "“이번엔 내가 살게.” 그 말 한 번 듣고 싶었는데."],
  },
  gwanseong: {
    ground: "널 다잡는 글자라,\n남 앞에서 흐트러질 줄을 몰라.",
    inner: "몸살이 와도\n할 일 다 끝내 놓고서야 누워.",
    habit: "약속 장소엔\n늘 네가 10분 먼저 와 있어.",
    face: ["남 앞에선 흐트러진 적 없는데", "혼자 있을 땐 양말도 짝짝이야"],
    heard: ["“너까지 왜 그래.”\n그 말이 제일 아팠지?", "한 번도 제대로\n무너져 본 적 없는 사람한테.", "“너도 힘들 땐 힘들다 해.” 그 말이 듣고 싶었어."],
  },
  inseong: {
    ground: "널 받쳐 주는 글자라,\n속으로 삭이는 게 버릇이 됐어.",
    inner: "걱정은 밤에 혼자 다 하고\n아침엔 아무 일 없는 얼굴로 나와.",
    habit: "누가 고민 털어놓으면\n전화 끊을 때까지 다 들어 줘.",
    face: ["남 사정은 다 봐주면서", "네 사정은 말도 안 꺼내"],
    heard: ["“왜 진작 말 안 했어?”\n그 소리 들으면 할 말이 없어.", "말해 봐야\n걱정만 얹을까 봐 그랬지.", "“말 안 해도 알아.” 그 한마디면 됐는데."],
  },
};

/** 사람 대하는 버릇 ② — 원국 신살(드문 것부터 정한 순서로 첫째) → 없으면 신강약. 도화살은 흔해서 뒤로 뺐다. */
const SINSAL_HABIT: [string, string][] = [
  ["역마살", "주말에 집에만 있으면\n좀이 쑤셔서 어디든 나가."],
  ["화개살", "혼자 하는 취미 하나는\n꼭 붙들고 살아."],
  ["홍염살", "한번 정 준 사람 일은\n어느새 네 일이 돼 있어."],
  ["도화살", "처음 간 미용실에서도\n단골처럼 얘기가 길어져."],
  ["천을귀인", "급할 때마다 이상하게\n손 내미는 누가 꼭 나타나."],
];
const STRENGTH_HABIT: Record<"strong" | "balanced" | "weak", string> = {
  strong: "남이 대신 해 준 일은\n꼭 한 번 더 손봐.",
  balanced: "누구 편 들어 달라는 전화가\n유독 너한테 많이 와.",
  weak: "싫은 부탁도 “그래” 해 놓고\n집에 와서 후회해.",
};

/** 카드 둘째 줄 — 일간 열 글자 */
const STEM_FACE: Record<string, [string, string]> = {
  甲: ["앞장서라면 앞장서는데", "앞에 서면 손에 땀이 나"],
  乙: ["순하단 소리 듣는데", "속으론 할 말이 한 보따리야"],
  丙: ["남 생일은 다 챙기면서", "네 생일은 조용히 넘어가길 바라"],
  丁: ["작은 일에도 잘 웃는데", "서운한 건 날짜까지 기억해"],
  戊: ["다 받아 줄 것처럼 보이는데", "선 넘으면 그날로 문 닫아"],
  己: ["싫은 소리 못 할 것 같은데", "마음속 명단 정리는 벌써 끝났어"],
  庚: ["한번 정하면 뒤도 안 보면서", "옷장 정리는 몇 년째 못 해"],
  辛: ["까다롭단 소리 듣는데", "정작 네 건 대충 넘어가"],
  壬: ["뭐든 시원하게 넘기는 것 같은데", "자기 전에 그날 한 말을 다 되감아 봐"],
  癸: ["눈치 없는 척 넘어가는데", "방 안 공기는 네가 제일 먼저 읽어"],
};
const ELEMENT_STEM: Record<ElementKey, string> = { wood: "甲", fire: "丙", earth: "戊", metal: "庚", water: "壬" };

/** 카드 셋째 줄 — 신강약 */
const STRENGTH_FACE: Record<"strong" | "balanced" | "weak" | "", [string, string]> = {
  strong: ["혼자서도 잘 밀고 가면서", "“같이 하자” 소리엔 마음이 약해져"],
  balanced: ["어느 편도 안 드는 것 같은데", "누가 맞는지는 속으로 벌써 정해 놨어"],
  weak: ["남한텐 “천천히 해” 하면서", "너한텐 하루도 안 봐줘"],
  "": ["말로는 “아무거나” 하면서", "먹을 메뉴는 벌써 정해 놨어"],
};

/** 어릴 때 한 줄 — 일간 오행 */
const CHILDHOOD: Record<ElementKey, string> = {
  wood: "어릴 때 키 재는 날이면\n몰래 발뒤꿈치부터 들던 아이야.",
  fire: "어릴 때 칭찬 스티커 하나에\n하루 종일 신나던 아이야.",
  earth: "어릴 때 소풍 가면\n남의 도시락 뚜껑까지 열어 주던 아이야.",
  metal: "어릴 때 억울하면\n밥상 앞에서 숟가락 안 들고 버티던 아이야.",
  water: "어릴 때 불 끄고 누우면\n혼자 이야기를 지어내던 아이야.",
};

/** 아이 자리 — 시주 천간이 일간에게 무엇인지(갈래). 태어난 시를 알 때만, 「있다면」으로만. */
const CHILD_SEAT: Record<MindGroup, string> = {
  bigyeop: "아이가 있다면,\n고집 센 것까지 너를 닮았을 거야.",
  siksang: "아이가 있다면,\n잔소리보다 같이 해 보는 게 잘 먹혀.",
  jaeseong: "아이가 있다면,\n용돈 쓰는 법부터 같이 짚어 주는 쪽이야.",
  gwanseong: "아이가 있다면,\n들어오는 시간 하나는 꼭 지키게 하는 쪽이야.",
  inseong: "아이가 있다면,\n숙제보다 아이 표정을 먼저 봐.",
};

const MAKES: Record<ElementKey, ElementKey> = { wood: "fire", fire: "earth", earth: "metal", metal: "water", water: "wood" };
const BEATS: Record<ElementKey, ElementKey> = { wood: "earth", earth: "water", water: "fire", fire: "metal", metal: "wood" };
function groupOf(day: ElementKey, other: ElementKey): MindGroup {
  if (day === other) return "bigyeop";
  if (MAKES[day] === other) return "siksang";
  if (BEATS[day] === other) return "jaeseong";
  if (BEATS[other] === day) return "gwanseong";
  return "inseong";
}

function strengthKind(strength: string): "strong" | "balanced" | "weak" | "" {
  if (/강|왕/.test(strength)) return "strong";
  if (/중화/.test(strength)) return "balanced";
  if (/약/.test(strength)) return "weak";
  return "";
}

function hasBatchim(word: string) {
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}
const COUNT_WORD = ["", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟"];

export type GradeMind = {
  group: MindGroup;
  /** 근거 줄 — member(십성 이름)만 굵게 그린다 */
  ground: { member: string; rest: string; after: string };
  /** 근거 다음 캡슐: 속마음 · 버릇 ① · 버릇 ② · 어릴 때(일간 오행을 알 때) */
  lead: string[];
  card: { title: string; rows: [string, string][] };
  /** 카드 다음 캡슐: (아이 자리 — 태어난 시를 알 때만) · 자주 듣는 말 · 그때 속마음 · 듣고 싶던 한마디.
   *  W36 대장: 제일 뭉클한 「듣고 싶던 한마디」가 마지막이고, 바로 「근데 이렇게 타고났는데」로 돌아선다. */
  tail: string[];
};

export function buildGradeMind(args: {
  /** grade.rarity — 희소 카드와 같은 「가장 많은 십성」(낱개 이름·개수) */
  rarity?: { sipseong: string; sipseongCount: number } | null;
  /** 희소 값이 없을 때만 — 원국 표에서 센 갈래 중 가장 많은 것 */
  topSip?: { label: string; count: number } | null;
  strength: string;
  sinsal: readonly string[];
  /** 일간 한자(甲~癸) */
  dayStem: string;
  dayElement?: ElementKey;
  /** 시주 천간 오행 — 태어난 시를 모르면 없음 */
  hourStemElement?: ElementKey | null;
}): GradeMind {
  const kind = strengthKind(args.strength);
  const fromRarity = args.rarity && args.rarity.sipseongCount > 0 ? { member: args.rarity.sipseong, count: args.rarity.sipseongCount } : null;
  const fromChart = !fromRarity && args.topSip && args.topSip.count > 0 ? { member: args.topSip.label, count: args.topSip.count } : null;
  const top = fromRarity ?? fromChart;
  const group: MindGroup = (top && MEMBER_GROUP[top.member])
    ?? (kind === "strong" ? "bigyeop" : kind === "weak" ? "inseong" : "siksang");
  const copy = GROUP[group];
  const countWord = top ? COUNT_WORD[top.count] ?? String(top.count) : "";
  const ground = top
    ? { member: top.member, rest: `${hasBatchim(top.member) ? "이" : "가"} ${countWord}${hasBatchim(countWord) ? "이야" : "야"}.`, after: copy.ground }
    : { member: "", rest: "", after: copy.ground };
  const sinsalHabit = SINSAL_HABIT.find(([name]) => args.sinsal.includes(name))?.[1];
  const lead = [copy.inner, copy.habit, sinsalHabit ?? STRENGTH_HABIT[kind || "balanced"]];
  if (args.dayElement) lead.push(CHILDHOOD[args.dayElement]);
  const stem = STEM_FACE[args.dayStem] ? args.dayStem : args.dayElement ? ELEMENT_STEM[args.dayElement] : "";
  const rows: [string, string][] = [copy.face, stem ? STEM_FACE[stem] : STRENGTH_FACE[""], STRENGTH_FACE[kind || "balanced"]];
  const tail: string[] = [];
  // 카드 바로 뒤라 「하나 더」가 카드 넷째 줄처럼 읽혀서, 시 자리를 따로 봤다는 말로 연다
  if (args.dayElement && args.hourStemElement) tail.push(`태어난 시 자리도 봤어.\n${CHILD_SEAT[groupOf(args.dayElement, args.hourStemElement)]}`);
  tail.push(...copy.heard);
  return { group, ground, lead, card: { title: "겉 다르고 속 다른 세 가지", rows }, tail };
}
