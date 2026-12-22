// W49·W50 — 유료 10장 「네 앞을 막은 사람」. 무료 장면 「근데 네 앞을 / 누가 막고 서 있네」 · 「이 말을 자주 해. “{front} ██”」의 답.
// 근거(비겁·재성·관성·인성 개수, 성별로 갈리는 짝의 별, 짝의 결)로 코드가 유형을 고른다 — 같은 사주면 늘 같은 유형.
// 칸 글은 전부 이 표 그대로다. AI는 10장 말풍선·한 줄·직언·자세히만 이 유형에 맞춰 쓴다(12/23 다듬기 시험 → 꺾쇠 빠짐·손님 이름 섞임).
// 특정 인물을 짚지 않는다(이름·외모·가족 호칭 없음) — 「이런 말을 자주 하는 사람」으로만. 관계를 끊으라고 하지 않는다.
// 서버 전용 답 표 — 무료는 route 가 앞 토막(front)만 grade.binderFront 로 보내고, 화면 파일은 이 파일을 import 하지 않는다. 유료가 같이 쓴다 — saju-api 를 import 하지 않는다(무료 쪽 import 고리·번들).

export type GradeBinderKey = "borrow" | "elder" | "boss" | "money" | "flame" | "steady" | "praise";

export type GradeBinderType = {
  key: GradeBinderKey;
  /** 표에 쓰는 짧은 이름 */
  name: string;
  /** 어떤 사람인지 한 줄 */
  who: string;
  /** 어디서 만난 사람 쪽인지 */
  where: string;
  /** 자주 하는 말 셋 — 카톡에 실제로 오는 말. says[0] 은 front 로 시작한다 */
  says: [string, string, string];
  /** 비켜서게 하는 법 — 먼저 할 말 한 줄(따옴표 없이) */
  first: string;
  /** 비켜서게 하는 법 — 하지 말 것 한 가지 */
  dont: string;
  /** W50 무료 장면 4번 칸 큰 글자 「“{front} ██”」에 보이는 앞 토막 */
  front: string;
  /** 근거(표·사실 묶음용) */
  basis: string;
};

export const GRADE_BINDER_TYPES: Record<GradeBinderKey, GradeBinderType> = {
  borrow: {
    key: "borrow", name: "급할 때만 너를 찾는 사람",
    who: "어려울 때마다 제일 먼저 너한테 손 내미는 사람",
    where: "학교·동네·첫 직장처럼 오래 알고 지낸 사이 쪽",
    says: ["급한데 이번 한 번만", "우리 사이에 뭘 그렇게 따져", "다음 달엔 진짜 줄게"],
    first: "이번엔 나도 빠듯해서 어려워",
    dont: "그 자리에서 바로 「응」이라고 답하지 않아요",
    front: "급한데",
    basis: "비겁(내 편·경쟁자)이 가장 많다 — 내 편도 많고 손 벌리는 사람도 많은 사주",
  },
  elder: {
    key: "elder", name: "걱정을 핑계로 붙잡는 사람",
    who: "널 아끼는 마음으로 새 출발을 자꾸 늦추는 윗사람",
    where: "어릴 때부터 너를 봐 온 어른이나 오래 챙겨 준 선배 쪽",
    says: ["다 너 걱정돼서 하는 말이야", "그거 해서 뭐 하게", "조금만 더 있다가 해"],
    first: "걱정해 줘서 고마워요. 이건 제가 정해 볼게요",
    dont: "다 정하기 전에 계획부터 털어놓지 않아요",
    front: "다 너",
    basis: "인성(배움·도와주는 어른)이 가장 많다",
  },
  boss: {
    key: "boss", name: "일을 자꾸 얹는 윗사람",
    who: "너를 믿는다며 일을 계속 얹어 주는 사람",
    where: "회사·모임처럼 위아래가 있는 자리 쪽",
    says: ["이건 너 아니면 안 돼", "이번 것만 끝나면 챙겨 줄게", "다들 그렇게 해"],
    first: "이번 건 언제까지인지 먼저 정하고 할게요",
    dont: "말로 한 약속만 믿고 일을 더 받지 않아요",
    front: "이건 너",
    basis: "관성(규칙·직장·자리)이 가장 많다 — 남자 손님",
  },
  money: {
    key: "money", name: "돈 되는 얘기를 들고 오는 사람",
    who: "좋은 기회라며 같이 돈을 넣자고 하는 사람",
    where: "일·거래로 엮이거나 모임에서 알게 된 사이 쪽",
    says: ["이거 지금 아니면 늦어", "너만 믿고 시작한 거야", "일단 넣고 나중에 나누자"],
    first: "숫자부터 종이에 적어서 같이 보자",
    dont: "말로만 정하고 돈부터 보내지 않아요",
    front: "이거 지금",
    basis: "재성(돈 들어오는 문)이 가장 많다 — 여자 손님",
  },
  flame: {
    key: "flame", name: "만나면 다른 걸 다 미루게 하는 사람",
    who: "만나기만 하면 네 일이 다 뒤로 밀리는 사람",
    where: "우연히 마주친 자리에서 처음부터 끌린 쪽",
    says: ["오늘 잠깐만 나와", "나만 보면 안 돼?", "너 없으면 안 되는 거 알잖아"],
    first: "오늘은 내 일 먼저 끝내고 연락할게",
    dont: "그 사람 기분 따라 내 약속을 미루지 않아요",
    front: "오늘",
    basis: "짝의 별(여자는 관성·남자는 재성)이 가장 많고, 짝의 결이 강렬하게 끌리는 쪽",
  },
  steady: {
    key: "steady", name: "곁에 오래 있으면서 발을 묶는 사람",
    who: "늘 곁에 있어 고마운데, 새로 뭘 하려 하면 말리는 사람",
    where: "오래 알고 지내 편해진 사이 쪽",
    says: ["지금도 괜찮은데 뭘 또 해", "안 하던 거 하면 탈 나", "그냥 하던 대로 해"],
    first: "이번 한 번은 내 뜻대로 해 볼게",
    dont: "그 사람이 괜찮다고 할 때까지 미루지 않아요",
    front: "지금도",
    basis: "짝의 별(여자는 관성·남자는 재성)이 가장 많고, 짝의 결이 오래 가는 쪽",
  },
  praise: {
    key: "praise", name: "칭찬으로 네 손을 빌려 가는 사람",
    who: "잘한다고 추켜세우면서 네 재주를 공짜로 쓰는 사람",
    where: "취미·일 모임에서 네 솜씨를 먼저 알아본 쪽",
    says: ["역시 너밖에 없다", "이것만 잠깐 봐 줄래?", "다음에 크게 한턱낼게"],
    first: "이건 일로 받을게. 얼마면 될지 말해 줄게",
    dont: "「잠깐만」 부탁을 공짜로 계속 받지 않아요",
    front: "역시",
    basis: "비겁·재성·관성·인성이 모두 1개 이하 — 말재주·손재주 쪽이 큰 사주",
  },
};

/** 무료 잠긴 줄의 가림 — 답 길이와 상관없이 늘 같은 길이(W49-3). */
export const GRADE_BINDER_MASK = "████ ██";

export type GradeBinderBasis = {
  gender: "male" | "female";
  counts: { bigyeop: number; jaeseong: number; gwanseong: number; inseong: number };
  /** 짝의 결 — 짝의 별 정(正)이 있으면 정, 편(偏)만 있으면 편, 둘 다 없으면 정(인연 계산 computeInyeonFacts 와 같다) */
  spouseType: "정" | "편";
};

/**
 * 유형 고르기 — 비겁·인성·짝의 별·다른 별 가운데 가장 많은 무리(동점이면 이 차례 앞쪽).
 * 넷 다 1개 이하면 praise(식상이 크거나 고르게 퍼진 사주).
 * 짝의 별 = 여자 관성 · 남자 재성(computeInyeonFacts 의 이성 인연 기준).
 */
export function pickGradeBinder(b: GradeBinderBasis): GradeBinderKey {
  const partner = b.gender === "female" ? "gwanseong" : "jaeseong";
  const other = b.gender === "female" ? "jaeseong" : "gwanseong";
  const order = ["bigyeop", "inseong", partner, other] as const;
  const max = Math.max(...order.map((k) => b.counts[k] ?? 0));
  if (max <= 1) return "praise";
  const k = order.find((x) => (b.counts[x] ?? 0) === max)!;
  if (k === "bigyeop") return "borrow";
  if (k === "inseong") return "elder";
  if (k === partner) return b.spouseType === "편" ? "flame" : "steady";
  return b.gender === "female" ? "money" : "boss";
}

const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const n = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);

/** 저장된 원국(raw_analysis)에서 근거 셈 — 유료 facts.ts 와 무료(잠긴 줄)가 같은 함수를 쓴다. */
export function gradeBinderBasis(analysis: unknown, gender: "male" | "female"): GradeBinderBasis {
  const sip = rec(rec(analysis).sipseong);
  const sum = rec(sip.summary);
  const cells = Array.isArray(sip.sipseongs) ? (sip.sipseongs as unknown[]).map((c) => String(rec(c).sipseong ?? "")) : [];
  const [main, sub] = gender === "female" ? ["정관", "편관"] : ["정재", "편재"];
  return {
    gender,
    counts: { bigyeop: n(sum.bigyeop), jaeseong: n(sum.jaeseong), gwanseong: n(sum.gwanseong), inseong: n(sum.inseong) },
    spouseType: !cells.includes(main) && cells.includes(sub) ? "편" : "정",
  };
}

export function gradeBinderType(analysis: unknown, gender: "male" | "female"): GradeBinderType {
  return GRADE_BINDER_TYPES[pickGradeBinder(gradeBinderBasis(analysis, gender))];
}

const norm = (s: string) => s.replace(/[\s「」"'“”‘’?!.,~…·]/g, "");
/** 5장 「멈출 제안」이 줄 쥔 사람의 말과 겹치는지 — 다섯 글자 이상 같은 토막, 또는 같은 첫머리(앞 토막). */
export function binderOverlap(text: string, t: GradeBinderType): string | null {
  const a = norm(text);
  if (norm(t.front).length >= 3 && a.startsWith(norm(t.front))) return t.front; // 「오늘」「역시」처럼 두 글자 첫머리는 흔한 말이라 안 본다
  for (const s of t.says) {
    const b = norm(s);
    for (let i = 0; i + 5 <= b.length; i++) if (a.includes(b.slice(i, i + 5))) return b.slice(i, i + 5);
  }
  return null;
}
