// =====================================================
// 귀신사주 무료 결과 글 — 귀신 12종 이야기 + 누런 종이 칭찬 줄 (12/24)
// =====================================================
// 글 원본: D:\saju_funnel_1222\무료점검_귀신_1224\12종_글.json (마케팅 대화가 쓰고 대장이 검수).
// · 서버에서만 부른다 — 화면엔 이 손님 몫 한 벌만 내려간다(귀신 이름·가린 답은 여기에도 없다).
// · 「\n」은 화면 줄바꿈. {chars} = 여덟|여섯(시 모름), {n} = 글자 수(한글 수).
// · 「꽉 찼데이」·「{n} 칸이나」는 세 칸 이상일 때만. 갈래는 guisin-ghost-rule.ts 가 센 값으로 고른다(guisinGhostCopy).
import type { ElementKey } from "./result-view";
import type { GhostFeatures, GhostId, SipGroup } from "./guisin-ghost-rule";

type Strength = "strong" | "neutral" | "weak";
type Gender = "male" | "female" | null | undefined;
type SipCopy = { full?: string; some: string; lines: string[]; linesMale?: string[] };
type GhostCopy = {
  /** 붉은 찌름 뒤 한 줄 */
  sting2: string;
  bridge: { open: string; red: string; back: string; backMale?: string };
  /** 왜 붙었나 — red 는 기본 갈래, 나머지는 pickRed 가 고른다 */
  why: { lead: string; red: string } & Partial<Record<"redFew" | "redYangin" | "redYeokma" | "redHwagae" | "redNone" | "redMany", string>>;
};

const SIP: Record<SipGroup | "none", SipCopy> = {
  siksang: {
    full: "니가 타고난 {chars} 글자 가운데\n{n} 칸이 한 기운으로 꽉 찼데이.\n먹이고 거두고 나눠 주는\n기운이라 카이.",
    some: "니가 타고난 {chars} 글자를 펴 보니\n먹이고 거두고 나눠 주는 기운이\n제일 먼저 눈에 띄데이.",
    lines: ["“니가 끓이믄 같은 된장도\n맛이 다르다” 소리,\n한 번은 들어 봤제?", "손님이든 식구든 빈손으로\n돌려보내는 꼴을 니는 몬 본다."],
    linesMale: ["“니 얘기 들으믄\n시간 가는 줄 모른다” 소리,\n한 번은 들어 봤제?", "손님이든 식구든 빈손으로\n돌려보내는 꼴을 니는 몬 본다."],
  },
  jaeseong: {
    full: "니가 타고난 {chars} 글자 가운데\n{n} 칸이 한 기운으로 꽉 찼데이.\n살림 일구고 돈 굴리는\n기운 아이가.",
    some: "니가 타고난 {chars} 글자를 펴 보니\n살림 일구고 돈 굴리는 기운이\n제일 먼저 눈에 띄데이.",
    lines: ["모임 총무는\n늘 니 차지제?", "뭘 사도 값을\n두세 군데는 물어보고 산다 카이."],
  },
  gwanseong: {
    full: "니가 타고난 {chars} 글자 가운데\n{n} 칸이 한 기운으로 꽉 찼데이.\n한번 맡으믄 끝을 보고 마는\n기운이라 카이.",
    some: "니가 타고난 {chars} 글자를 펴 보니\n맡으믄 끝을 내고 마는 기운이\n제일 먼저 눈에 띄데이.",
    lines: ["식구들 대소사는\n결국 니가 다 정리하제.", "달력에 적어 둔 날짜는\n한 번도 안 넘긴데이."],
  },
  inseong: {
    full: "니가 타고난 {chars} 글자 가운데\n{n} 칸이 한 기운으로 꽉 찼데이.\n보고 들은 걸 머리에\n착착 담아 두는 기운 아이가.",
    some: "니가 타고난 {chars} 글자를 펴 보니\n보고 들은 걸\n머리에 담아 두는 기운이\n제일 먼저 눈에 띄데이.",
    lines: ["“니는 우째 그런 것까지 아노”\n소리, 자주 듣제?", "모르는 기 생기믄\n기어이 캐내고 만데이."],
  },
  bigyeop: {
    full: "니가 타고난 {chars} 글자 가운데\n{n} 칸이 한 기운으로 꽉 찼데이.\n남한테 기대기 전에\n제 발로 서는 기운 아이가.",
    some: "니가 타고난 {chars} 글자를 펴 보니\n제 발로 서는 기운이\n제일 먼저 눈에 띄데이.",
    lines: ["한번 하겠다 카믄\n말리던 식구가 먼저 손을 들제.", "친구 일이믄\n니 일 제쳐 두고 달려간다 카이."],
  },
  none: {
    some: "니가 타고난 {chars} 글자를 펴 보니\n어느 한쪽으로 쏠린 데 없이\n고루 앉았데이.",
    lines: ["맡긴 일은\n어떻게든 해내고 온다 아이가.", "누구를 만나도\n말을 잘 트고 지낸다 카이."],
  },
};

const ELEMENT: Record<ElementKey, string> = {
  wood: "처음 해 보는 일도\n몇 달이믄 손에 익히제.",
  fire: "니가 오믄\n썰렁하던 자리도 금방 데워지제.",
  earth: "옆에서 난리가 나도\n니는 꿈쩍 않고 자리를 지키제.",
  metal: "한번 맺은 약속은\n손해를 봐도 지키제.",
  water: "누가 속 태우는 거,\n말 안 해도 니는\n눈치로 다 알아채제.",
};

const STRENGTH: Record<Strength, string> = {
  strong: "남들 다 지쳐 나가떨어져도\n니는 마지막까지 버틴데이.",
  neutral: "어디 데려다 놔도\n제 앞가림은 하고 산데이.",
  weak: "남 사정부터 헤아리니\n니 곁엔 사람이 모인데이.",
};

export const GUISIN_GHOST_COPY: Record<GhostId, GhostCopy> = {
  galgwi: {
    sting2: "숫자 하나 안 바뀐 줄 알믄서도\n그래야 다시\n눈이 감긴다 아이가.",
    bridge: {
      open: "장사가 되든 월급이 오르든\n니는 와\n하루도 맘 편히 못 쓰노.",
      red: "니 마당은 쩍쩍 갈라졌고\n장독은 죄다 금이 갔고\n그 틈에 엎드린 기 하나 있더라.",
      back: "니 등 뒤에서 그놈이\n“아직 멀었다, 아직 멀었다”\n밤마다 중얼거린다.",
    },
    why: {
      lead: "니 지갑 한번 열어 봐라.\n이놈은 거기부터 코를 박는다.",
      red: "할매가 손가락 꼽아 세 보니\n돈 쥐는 기운만 {n} 칸이더라.\n이놈한텐 차려 놓은 잔칫상이제.",
      redFew: "할매가 손가락 꼽아 세 보니\n돈 쥐는 기운이 맨 앞줄에 섰더라.\n이놈은 그 줄 꽁무니에 붙은 기라.",
    },
  },
  janggungwi: {
    sting2: "불 끄고 누워서도\n니 주먹은\n반쯤 쥐어져 있다 아이가.",
    bridge: {
      open: "남들은 쉬는 날에도\n니 마음은 와\n늘 비상이고.",
      red: "니 등 뒤 마른 갈대밭에서\n녹슨 쇠붙이 끄는 소리가\n밤새 서걱서걱 나더라.",
      back: "그놈은 니 어깨 뒤에 붙어 서서\n니가 숨 한 번 돌릴 틈을\n안 준다.",
    },
    why: {
      lead: "단단한 기둥엔\n무거운 기 먼저 걸린다 안 카나.",
      red: "니 팔자엔 누르고 다잡는 기운이\n{n} 칸이나 기둥처럼 섰데이.\n이놈이 등 기대기 딱 좋제.",
      redFew: "니 팔자엔 누르고 다잡는 기운이\n기둥처럼 꼿꼿이 섰데이.\n이놈은 그 기둥에 등을 붙인 기라.",
    },
  },
  yagwanggwi: {
    sting2: "“그 말은 와 했노” 싶어\n이불을 걷어찬 밤이\n한두 번이 아이다.",
    bridge: {
      open: "남들은 눕자마자 코를 고는데\n니 머리는 와\n밤만 되믄 더 바쁘노.",
      red: "니 툇마루 벽에 걸린 체를\n누가 밤새\n손끝으로 짚어 가며 세더라.",
      back: "그놈은 니가 접어 둔 생각을\n밤마다 하나씩\n도로 펼쳐 놓는다.",
    },
    why: {
      lead: "밤에 셈하는 놈한테는\n생각 많은 집이 젤 시끄럽다 카이.",
      red: "니 팔자엔 생각 굴리는 기운이\n{n} 칸이나 들어앉았데이.\n이놈이 밤새 셀 거리가 넉넉하제.",
      redFew: "니 팔자엔 생각 굴리는 기운이\n맨 앞에 나앉아 있데이.\n이놈한텐 그 하나로 족하다 카이.",
    },
  },
  agwi: {
    sting2: "남 잔치엔 봉투 두둑이 넣고\n니 옷 한 벌은\n몇 해째 미룬다 아이가.",
    bridge: {
      open: "손은 쉴 날이 없는데\n니 쌀독은 와\n늘 바닥이 보이노.",
      red: "니 부엌에\n니 말고 하나가 더\n쪼그려 앉아 있더라.",
      back: "니가 밥 퍼 줄 때마다\n그놈이 니 등 뒤에서\n빈 그릇을 내민다.",
      backMale: "니가 숟가락 들 때마다\n그놈이 니 등 뒤에서\n빈 그릇을 내민다.",
    },
    why: {
      lead: "밥 냄새 나는 집엔\n문지방 넘보는 놈이 꼭 있다 카데.",
      red: "니 팔자에 먹을 기운이\n{n} 칸이나 찼으니\n이놈 눈에 니가 제일 먼저 띈 기라.",
      redFew: "니 팔자엔 먹을 기운이\n유난히 앞에 나와 있으니\n이놈 눈에 니가 먼저 띈 기라.",
    },
  },
  yeogwi: {
    sting2: "그라고 나믄\n접시만 괜히\n더 세게 헹군다 아이가.",
    bridge: {
      open: "식구들한테 참은 말이\n니 속에\n몇 섬이나 쌓였노.",
      red: "니 방 문풍지 찢어진 구멍으로\n젖은 머리칼 사이 눈 하나가\n니를 빤히 보고 있더라.",
      back: "니가 삼킨 말은\n그놈이 하나도 안 버리고\n문 뒤에 차곡차곡 모아 둔다.",
    },
    why: {
      lead: "삼킨 말은 사라지는 기 아이다.\n어디 고였다가 쉰내를 피운다.",
      red: "니 팔자엔 할 말 하는 기운하고\n윗사람 기운이 한집에 살데이.\n그 부딪는 소리에 이놈이 깬 기라.",
      redYangin: "니 팔자엔 날 선 글자 하나가\n칼처럼 꽂혀 있데이.\n이놈은 그 서슬을 보고 온 기라.",
    },
  },
  dokgakgwi: {
    sting2: "무거운 짐도\n남 시키느니\n니가 지고 만다 아이가.",
    bridge: {
      open: "여태 니 힘으로 다 해 왔는데\n와 갈수록\n발밑이 위태롭노.",
      red: "니 집 앞 개울 징검돌마다\n젖은 자국이\n니보다 먼저 찍혀 있더라.",
      back: "그놈은 마른 나뭇가지 하나 쥐고\n니 옆에 누가 서기만 하믄\n휘휘 내젓는다.",
    },
    why: {
      lead: "고집 센 나무엔\n덩굴도 안 감긴다 카지만",
      red: "니 팔자엔 나를 세우는 기운이\n{n} 칸이나 고개를 쳐들고 있데이.\n이놈은 그런 나무만 골라 감긴다.",
      redFew: "니 팔자엔 나를 세우는 기운이\n맨 앞에서 고개를 쳐들고 있데이.\n이놈한텐 그거면 충분하제.",
    },
  },
  yeokgwi: {
    sting2: "그라고 나믄 며칠은\n이불 밖으로\n나오기도 싫다 아이가.",
    bridge: {
      open: "시작은 니가 제일 빠른데\n끝까지 간 일은 와\n몇 개 안 되노.",
      red: "돌담길 따라\n연기 피우는 화로 든 기 하나가\n니 집 대문 쪽으로 걸어가더라.",
      back: "그놈 화로는\n니 등 뒤에서\n꺼질 줄을 모른다.",
    },
    why: {
      lead: "할매가 이 일을 해 보니\n뜨거운 사람 등 뒤엔 꼭 이놈이다.",
      red: "니 팔자엔 뜨거운 글자가\n{n} 칸이나 달궈져 있데이.\n이놈이 손 녹이러 안 오겠나.",
      redFew: "니 팔자엔 뜨거운 글자가\n은근히 박혀 있데이.\n이놈은 그 온기 따라왔다 카이.",
    },
  },
  mulgwisin: {
    sting2: "괜찮다 카는 문자 받고도\n자기 전에 한 번 더\n걸어 본다 아이가.",
    bridge: {
      open: "남들 다 자는 밤에\n니 혼자 눈이 말똥말똥하제.",
      red: "한 장 한 장 넘길수록\n종이가 축축해지더니\n맨 밑엔 시커먼 우물이 있더라.",
      back: "그놈은 니 걱정을\n두레박으로 길어 올려\n밤새 니 머리맡에 붓는다.",
    },
    why: {
      lead: "이놈이 아무 집에나\n발 들이는 줄 아나?",
      red: "니 팔자엔 이놈 앉을 자리가\n{n} 칸이나 깊이 파여 있더라.\n이놈이 그 자리를 마다하겠나.",
      redFew: "니 팔자엔 이놈 앉을 자리가\n얕게나마 파여 있더라.\n이놈은 그거 하나 보고 왔다 카이.",
    },
  },
  sangsagwi: {
    sting2: "그 말 한마디를\n베갯머리까지 끌고 간다 아이가.",
    bridge: {
      open: "니는 누구 하나 마음에 들이믄\n쉽게 못 내보내제.",
      red: "니 어깨가 와 그리\n늘 무거운지 아나?\n흰 소매 두 짝이 칭칭 감겼더라.",
      back: "밤이 깊으믄\n이놈이 니 등에 착 붙어서\n그 사람 이름을 귀에 대고 부른다.",
    },
    why: {
      lead: "할매 클 적에, 꽃 핀 집 담엔\n밤마다 누가 서 있었데이.",
      red: "사람 끄는 꽃 한 송이가\n니 팔자에 피어 있다 카이.\n이놈이 그 내음 맡고 따라왔데이.",
    },
  },
  mujugohon: {
    sting2: "설거지 끝나믄\n제일 먼저\n신발 신고 나서는 기 니다.",
    bridge: {
      open: "아는 사람은 많은데\n니 속 털어놓을 데는\n와 한 군데도 없노.",
      red: "들판 갈림길 마른 나무에\n헝겊 쪼가리만 펄럭이는데\n그 밑에 쪼끄만 기 서성이더라.",
      back: "니 그림자 끝자락엔\n늘 그놈이\n매달려 있다.",
    },
    why: {
      lead: "“니는 어디 사노?” 물으믄\n대답이 한참 걸리제?",
      red: "니 팔자엔\n길 떠나는 말 한 마리도 있고\n문 닫고 혼자 앉는 방도 있데이.\n이놈한텐 둘 다 반가운 자리제.",
      redYeokma: "니 팔자엔 길 떠나는 말이\n한 마리 매여 있데이.\n이놈은 그 말 울음 듣고 온 기라.",
      redHwagae: "니 팔자엔 문 닫고\n혼자 앉는 방이 하나 있데이.\n이놈은 그 문틈으로 든 기라.",
    },
  },
  saengnyeong: {
    sting2: "그래 놓고\n“니는 와 안 묵노” 소리엔\n“벌써 묵었다” 칸다 아이가.",
    bridge: {
      open: "식구 챙기고 남 챙기다 보믄\n와 니 하루엔\n니가 없노.",
      red: "니가 잠든 이불 위로\n허연 기 하나가\n슬그머니 몸을 일으키더라.",
      back: "니 등에서 붉은 실 한 가닥이\n그놈 발목까지\n팽팽하게 당겨져 있다.",
    },
    why: {
      lead: "기름 졸아든 등잔은\n문틈 바람에도 흔들리제.",
      red: "니 팔자엔 니 편 들어 줄 글자가\n{n} 칸뿐이데이.\n이놈은 그 빈틈부터 파고든다.",
      redNone: "니 팔자엔 니 편 들어 줄 글자가\n한 칸도 안 보이더라.\n이놈은 그 빈자리로 스며든 기라.",
    },
  },
  dalgyalgwisin: {
    sting2: "그라고도 다음 날 친구가\n또 부탁하믄\n“그래, 그래” 칸다 아이가.",
    bridge: {
      open: "누구한테나 맞춰 주고 사는데\n니 맘대로 해 본 일은\n와 하나도 없노.",
      red: "니 경대 거울을 보니\n흰 옷 입은 기 하나\n니 따라 머리를 빗고 있더라.",
      back: "그놈은 거울 밖에서도\n니 웃음을 고대로\n흉내 낸다.",
    },
    why: {
      lead: "“니는 참 무던하다” 소리,\n그기 칭찬만은 아이다.",
      red: "니 팔자엔 부족한 기운이\n{n} 가지나 되데이.\n이놈은 거기 남의 색을 칠한다.",
      redMany: "니 팔자엔 부족한 기운이\n{n} 가지나 되데이.\n이놈한텐 칠할 데가 그만큼 넓제.",
    },
  },
};

const KO_NUM = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟"];
const FULL = 3;

/** 한 기운 묶음을 세서 붙는 귀신 → 그 묶음. 종이 첫 줄의 칸 수와 「왜 붙었나」의 칸 수가 같아야 한다. */
const GROUP_GHOST: Partial<Record<GhostId, SipGroup>> = {
  galgwi: "jaeseong", janggungwi: "gwanseong", yagwanggwi: "inseong", agwi: "siksang", dokgakgwi: "bigyeop",
};

/** 「왜 붙었나」 붉은 글 — 갈래와 {n}. f 가 없으면(미리 보기) 수를 말하지 않는 갈래를 쓴다. */
function pickRed(id: GhostId, f: GhostFeatures | null): { text: string; n: number } {
  const w = GUISIN_GHOST_COPY[id].why;
  const byCount = (n: number) => ({ text: n >= FULL ? w.red : w.redFew ?? w.red, n });
  const group = GROUP_GHOST[id];
  if (group) return byCount(f?.group[group] ?? 0);
  switch (id) {
    case "yeokgwi": return byCount(f?.el.fire ?? 0);
    case "mulgwisin": return byCount(f?.el.water ?? 0);
    case "yeogwi": {
      const clash = !f || (f.sip.sanggwan > 0 && f.sip.jeonggwan + f.sip.pyeongwan > 0);
      return { text: clash ? w.red : w.redYangin!, n: 0 };
    }
    case "mujugohon": return { text: !f || (f.yeokma && f.hwagae) ? w.red : f.yeokma ? w.redYeokma! : w.redHwagae!, n: 0 };
    case "saengnyeong": return f && f.support > 0 ? { text: w.red, n: f.support } : { text: w.redNone!, n: 0 };
    case "dalgyalgwisin": { const n = f?.missing.length ?? 2; return { text: n >= 3 ? w.redMany! : w.red, n }; }
    default: return { text: w.red, n: 0 };
  }
}

export type GuisinGhostFreeCopy = { sting2: string; bridge: { open: string; red: string; back: string }; why: { lead: string; red: string } };

/** 귀신 하나의 무료 이야기 — 이 손님 갈래 한 벌만 */
export function guisinGhostCopy(id: GhostId, f: GhostFeatures | null, gender?: Gender): GuisinGhostFreeCopy {
  const { sting2, bridge, why } = GUISIN_GHOST_COPY[id];
  const { text, n } = pickRed(id, f);
  return {
    sting2,
    bridge: { open: bridge.open, red: bridge.red, back: gender === "male" ? bridge.backMale ?? bridge.back : bridge.back },
    why: { lead: why.lead, red: text.replaceAll("{n}", KO_NUM[n] ?? String(n)) },
  };
}

/** 누런 종이 칭찬 — 제일 센 기운(또는 붙은 귀신의 기운) 한 줄 + 생활 두 줄 + 바탕 한 줄 + 세기 한 줄 */
export function guisinPraise(args: {
  counts: Record<SipGroup, number>; chars: number; ghostId?: GhostId | null; element: ElementKey; strength: Strength; gender?: Gender;
}): string[] {
  const { counts } = args;
  const keys: SipGroup[] = ["bigyeop", "siksang", "jaeseong", "gwanseong", "inseong"];
  const max = Math.max(...keys.map((k) => counts[k]));
  const top = (args.ghostId && GROUP_GHOST[args.ghostId]) || (max > 0 ? keys.find((k) => counts[k] === max)! : null);
  const copy = SIP[top ?? "none"];
  const n = top ? counts[top] : 0;
  const tied = !!top && keys.some((k) => k !== top && counts[k] === n);
  const head = (n >= FULL && !tied && copy.full) || copy.some;
  return [
    head.replaceAll("{chars}", KO_NUM[args.chars] ?? KO_NUM[8]).replaceAll("{n}", KO_NUM[n] ?? String(n)),
    ...(args.gender === "male" ? copy.linesMale ?? copy.lines : copy.lines),
    ELEMENT[args.element],
    STRENGTH[args.strength],
  ];
}

/** 검사기(scripts/guisin-ghost-check.ts)가 말투·겹침을 보는 칭찬 줄 전부 */
export const GUISIN_PRAISE_LINES: string[] = [
  ...Object.values(SIP).flatMap((s) => [s.full, s.some, ...s.lines, ...(s.linesMale ?? [])]).filter((t): t is string => !!t),
  ...Object.values(ELEMENT), ...Object.values(STRENGTH),
];
