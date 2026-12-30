// W70 — 자식(가족) 사주 풀이를 「부모(가족)가 읽는 글」로. 유료 결과지 끝 「자식 앞길은 언제 트일까?」 카드에서 넘어와 가족 쿠폰으로 산 주문만.
//
// 계산·장 수는 본인 풀이와 똑같다. 바뀌는 건 말하는 상대(읽는 사람 = 부모·식구)와 장마다 끝 「해 줄 한 가지」 한 줄뿐이다.
//   부르는 말: 아들·딸 = 「네 아이」 「이 아이」 · 남편 = 「네 남편」 · 아내·사위·며느리도 그 이름 · 관계를 모르면 「이 사람」
//   (단, 만 19세 아래면 관계를 몰라도 자식이다 — 「이 아이」)
//   만 나이 갈래: 만 19세 아래(미성년)는 연애·사업·돈벌이 이야기를 「어른이 된 뒤」 이야기로 읽히게 쓴다.
//
// 관계 값은 입력 창(가족 방문만)에서 고르고, 주문 때 서버가 saju_inputs.concerns 에 표시 한 줄로 남긴다(가족 쿠폰 주문만 — order route).
// 이 파일은 화면(클라이언트)과 서버가 같이 쓴다 — 노드 전용 모듈을 가져오지 않는다.
import { PROFILE_PREFIX } from "@/lib/saju/profile-tags";

export const FAMILY_RELATIONS = ["son", "daughter", "husband", "wife", "son_in_law", "daughter_in_law"] as const;
export type FamilyRelation = (typeof FAMILY_RELATIONS)[number];
export const FAMILY_RELATION_KO: Record<FamilyRelation, string> = {
  son: "아들", daughter: "딸", husband: "남편", wife: "아내", son_in_law: "사위", daughter_in_law: "며느리",
};
export const FAMILY_RELATION_GENDER: Record<FamilyRelation, "male" | "female"> = {
  son: "male", daughter: "female", husband: "male", wife: "female", son_in_law: "male", daughter_in_law: "female",
};
export const isFamilyRelation = (v: unknown): v is FamilyRelation => typeof v === "string" && (FAMILY_RELATIONS as readonly string[]).includes(v);

/** saju_inputs.concerns 표시 — 글자를 바꾸면 이미 산 주문을 못 알아본다. */
const RELATION_PREFIX = `${PROFILE_PREFIX} 가족 관계: `;
export const familyRelationTag = (r: FamilyRelation) => `${RELATION_PREFIX}${FAMILY_RELATION_KO[r]}`;
export const isFamilyRelationTag = (t: string) => t.trim().startsWith(RELATION_PREFIX.trim());
export function familyRelationOf(concerns: readonly string[] | null | undefined): FamilyRelation | null {
  const t = Array.isArray(concerns) ? concerns.find((c) => typeof c === "string" && c.startsWith(RELATION_PREFIX)) : undefined;
  const ko = t?.slice(RELATION_PREFIX.length).trim();
  return (FAMILY_RELATIONS.find((r) => FAMILY_RELATION_KO[r] === ko) ?? null);
}

/** 이 나이 아래면 미성년(민법 성년 19세). */
export const FAMILY_ADULT_AGE = 19;
/** 생일 → 만 나이(서울 날짜 기준). 형식이 틀리면 null */
export function manAge(birthDate: string, now: Date = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(birthDate ?? "");
  if (!m) return null;
  const kst = new Date(now.getTime() + 9 * 3600_000);
  const y = kst.getUTCFullYear(), mo = kst.getUTCMonth() + 1, d = kst.getUTCDate();
  let age = y - Number(m[1]);
  if (mo < Number(m[2]) || (mo === Number(m[2]) && d < Number(m[3]))) age--;
  return age >= 0 && age < 130 ? age : null;
}

export type FamilyVoice = {
  relation: FamilyRelation | null;
  /** child = 아들·딸(또는 관계 모름 + 미성년) · spouse = 남편·아내 · inlaw = 사위·며느리 · unknown = 관계 모름 어른 */
  kind: "child" | "spouse" | "inlaw" | "unknown";
  minor: boolean;
  ageMan: number | null;
  /** 도사 반말에서 「네 ○○」 — 네 아이 · 네 남편 · 네 사위 … / 관계 모름 = 이 사람 */
  ne: string;
  /** 「이 ○○」 — 이 아이 · 이 사람 */
  self: string;
  /** 해요체 글에서 부를 때 주어 — 아이 · 남편 · 사위 … / 관계 모름 = 이 사람 */
  topic: string;
  /** 장마다 끝 한 줄의 이름 */
  helpLabel: string;
  /** 「곁에서 보는 사람」 — 부모 · 식구 */
  reader: string;
};

const josaOf = (word: string, a: string, b: string) => {
  const c = word.charCodeAt(word.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? a : b;
};
/** 은/는 · 이/가 · 을/를 · 과/와 — 낱말 끝 받침으로 */
export const josa = (word: string, kind: "은" | "이" | "을" | "과") =>
  word + ({ 은: josaOf(word, "은", "는"), 이: josaOf(word, "이", "가"), 을: josaOf(word, "을", "를"), 과: josaOf(word, "과", "와") })[kind];

export function familyVoice(args: { relation?: FamilyRelation | null; birthDate: string; now?: Date }): FamilyVoice {
  const relation = args.relation ?? null;
  const ageMan = manAge(args.birthDate, args.now);
  const minor = ageMan != null && ageMan < FAMILY_ADULT_AGE;
  const kind: FamilyVoice["kind"] = relation === "son" || relation === "daughter" || (!relation && minor) ? "child"
    : relation === "husband" || relation === "wife" ? "spouse" : relation ? "inlaw" : "unknown";
  if (kind === "child") return { relation, kind, minor, ageMan, ne: "네 아이", self: "이 아이", topic: "아이", helpLabel: "부모가 해 줄 한 가지", reader: "부모" };
  if (relation) {
    const ko = FAMILY_RELATION_KO[relation];
    return { relation, kind, minor, ageMan, ne: `네 ${ko}`, self: "이 사람", topic: ko, helpLabel: "곁에서 해 줄 한 가지", reader: "식구" };
  }
  return { relation, kind, minor, ageMan, ne: "이 사람", self: "이 사람", topic: "이 사람", helpLabel: "곁에서 해 줄 한 가지", reader: "식구" };
}

/** 무료 목차 물음(GRADE_TOC_ASK) 가족판 — 부모가 묻는 꼴. {W} = 부르는 말(이 아이·이 사람) */
export const FAMILY_TOC_ASK: Record<string, string> = {
  "가장 큰 장점을 돈으로 바꾸는 자리": "{W} 장점은 어디서 돈이 될까?",
  "사람에게 지치지 않는 거리 두는 법": "{W}, 사람한테 덜 지치려면?",
  "스트레스가 터지는 패턴과 진정법": "{W}는 언제 터지고, 어떻게 가라앉힐까?",
  "가장 크게 오르는 대운과 세운": "{Y}년부터, {W} 돈이 크게 오르는 해는 언제?",
  "돈이 새는 해와 조심할 선택": "{W} 돈이 새는 해엔 무엇을 조심할까?",
  "시험·이직·계약에 좋은 달과 피할 달": "시험·이직·계약, 몇 월에 밀고 몇 월에 미룰까?",
  "맞는 일과 피해야 할 일": "{W}한테 맞는 일, 안 맞는 일은?",
  "사업이냐 조직이냐 — 어느 쪽이 남는가": "회사에 남을까, 제 판을 벌일까?",
  "돈이 새는 선택과 거래 습관": "{W} 돈은 어떤 거래에서 샐까?",
  "끌리는 상대의 유형과 피할 유형": "{W}는 누구에게 끌리고, 누구를 피해야 할까?",
  "만남과 결혼에 좋은 시기": "좋은 인연은 언제 만날까?",
  "관계에서 반복되는 갈등 패턴": "왜 늘 같은 일로 부딪힐까?",
  "지금 채워야 할 오행과 생활 습관": "{W}한테 필요한 기운, 매일 어떻게 채울까?",
  "흉살이 움직이는 해의 대처법": "살이 움직이는 해, 어떻게 넘길까?",
  "10년 단위 로드맵과 올해의 한 가지": "앞으로 10년, 그리고 {Y}년에 할 한 가지는?",
};
/** W70 2차 — 미성년(만 19세 아래)이면 일·돈벌이·연애 물음을 「커서」 물음으로. 여기 없는 장은 위 표 그대로. */
export const FAMILY_TOC_ASK_MINOR: Record<string, string> = {
  "가장 큰 장점을 돈으로 바꾸는 자리": "{W} 장점은 커서 어디서 빛날까?",
  "가장 크게 오르는 대운과 세운": "{Y}년부터, {W} 앞길이 크게 트이는 해는 언제?",
  "돈이 새는 해와 조심할 선택": "커서 {W} 돈이 새는 해엔 무엇을 조심할까?",
  "시험·이직·계약에 좋은 달과 피할 달": "시험 같은 큰일, 몇 월에 밀고 몇 월에 미룰까?",
  "맞는 일과 피해야 할 일": "커서 {W}한테 맞는 일, 안 맞는 일은?",
  "사업이냐 조직이냐 — 어느 쪽이 남는가": "커서 남 밑에서 클까, 제 판을 벌일까?",
  "돈이 새는 선택과 거래 습관": "커서 {W} 돈은 어디서 샐까?",
  "끌리는 상대의 유형과 피할 유형": "{W}는 커서 누구에게 끌리고, 누구를 피해야 할까?",
  "만남과 결혼에 좋은 시기": "{W} 곁에 좋은 사람은 언제 올까?",
};
export function familyTocAsk(title: string, v: FamilyVoice, focusYear: number): string | null {
  const t = (v.minor ? FAMILY_TOC_ASK_MINOR[title] : undefined) ?? FAMILY_TOC_ASK[title];
  return t ? t.replace("{Y}", String(focusYear)).replace(/\{W\}는/g, josa(v.self, "은")).replace(/\{W\}/g, v.self) : null;
}

/** W70 3차 — 결제 화면(/pay) 고정 글. fam = 가족 결제 화면(가족 카드에서 온 풀이 · 가족 쿠폰)일 때만.
 *  fam 이 없으면 본인 결제 화면 글 그대로 — 한 글자도 안 바뀐다(test-grade-family-voice 「본인 결제 화면」이 W70 전 글과 맞춰 본다).
 *  hook = 첫 그림 칸(금 간 항아리에서 돈이 쏟아지는 그림 · 「꼭 돈 쓸 데가 생기지?」). 가족판은 그림이 「막힌다」 글과 안 맞아 뺀다(새 그림은 안 만든다). */
export type GradePayVoice = {
  title: [string, string]; gapFoot: string; tierWho: string; tierRow: string; tierSeat: string; tierWhy: string;
  refundWho: string; sampleLead: string; leaveLead: string; hook: boolean;
};
export function gradePayVoice(fam: FamilyVoice | null): GradePayVoice {
  if (!fam) return {
    title: ["누구는 집 샀다는데", "넌 작년이랑 똑같지?"], gapFoot: "내 등급, 돈 새는 데, 곁에 둘 사람까지",
    // 12/29 5c19a5d 「자리」→「팔자」 · cac5b22 「왜 그럴까」 — 지금 운영(15b7a7b) 본인 결제 화면 글 그대로
    tierWho: "네가 타고난 건 이거야.", tierRow: "내 팔자", tierSeat: "팔자", tierWhy: "왜 그럴까",
    refundWho: "내 얘기", sampleLead: "내 사주로는", leaveLead: "용인지 호랑이인지", hook: true,
  };
  const ga = josa(fam.self, "이"); // 이 아이가 · 이 사람이
  return {
    title: fam.kind === "child" ? ["남의 집 애는 잘 풀린다는데", "우리 애는 언제 풀릴까?"] : [`${fam.self} 팔자는`, "언제 트일까?"],
    // 미성년이면 「돈 새는 데」 대신 앞날 말(유료 4장 미성년 물음 「앞길이 크게 트이는 해」)
    gapFoot: `${fam.topic} 등급, ${fam.minor ? "트이는 해" : "돈 새는 데"}, 곁에 둘 사람까지`,
    tierWho: `${ga} 타고난 건 이거야.`, tierRow: `${fam.topic} 팔자`, tierSeat: "팔자", tierWhy: "왜 그 팔자",
    refundWho: `${fam.topic} 얘기`, sampleLead: `${fam.topic} 사주로는`, leaveLead: `${ga} 용인지 호랑이인지`, hook: false,
  };
}

/** 符 매듭 줄(grade-knots.ts)은 손님 속말(「나랑」「내 편」「네 판」)이라 가족 풀이에선 풀이 주인 쪽 말로 바꾼다. */
export function familyKnotLine(t: string, v: FamilyVoice): string {
  const withRang = `${v.self}${josaOf(v.self, "이랑", "랑")}`;
  return t.replace(/^나랑 /, `${withRang} `).replace(/(^|\s)내가 /g, "$1제가 ").replace(/(^|\s)내 /g, "$1제 ").replace(/^네 /, `${v.ne} `);
}

/** 손님에게 하던 2인칭 표 글(「너를」「너한테」「네 일」)을 풀이 주인 쪽으로 — 가족 풀이 화면의 「앞을 막은 사람」 칸 */
export function familyYouLine(t: string, v: FamilyVoice): string {
  return t.replace(/너를/g, josa(v.self, "을")).replace(/너한테/g, `${v.self}한테`).replace(/(^|\s)네 /g, `$1${v.self} `);
}
