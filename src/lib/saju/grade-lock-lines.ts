// W49 3번 — 「잠긴 네 줄」(무료 총평 뒤 카드 · /pay 표 · 유료 앞머리 「잠겨 있던 네 가지」 머리 줄).
// 제목만으로는 뭐가 잠겼는지 몰라서, 앞은 읽히고 핵심만 가린다. 글·줄바꿈은 시안 `D:\saju_funnel_1222\W49\잠긴네줄_시안.py`(왼쪽 A) 그대로.
// ★ 이 파일엔 답이 없다 — 화면(클라이언트)이 import 한다. 가림(mask)은 답 길이와 상관없는 고정 폭(em)이다.
//   둘째 줄 앞 토막(binderFront)만 서버가 유형 표(grade-binder.ts — 클라이언트에서 import 금지)에서 골라 넘긴다.
//   셋째 줄 해 = 기준 해(gradeFocusYear, 유료 15장 「○년에 할 한 가지」와 같은 해). 넷째 줄 = 채울 기운(gradeFillTarget, 유료 13장).

export type GradeLockPart = string | { mask: number };
/** parts 안의 "\n" 은 줄바꿈 */
export type GradeLockLine = { no: "하나" | "둘" | "셋" | "넷"; parts: GradeLockPart[] };

export const GRADE_LOCK_HEAD = "네 줄,\n여기 다 묶여 있어.";
export const GRADE_LOCK_CTA = "묶인 줄 풀어 보기";
/** 가림 폭(em) — 시안 값 그대로. 답 글자 수와 상관없다 */
export const GRADE_LOCK_MASK = { year: 1.3, before: 3, say: 2.4, sayUnknown: 3.4, knot: 4, habit: 2.6 } as const;

const PLAIN: Record<string, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };
function hasBatchim(word: string) {
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}
/** 「화(火)」「화(火)·수(水)」 → 「불」「불과 물」. 모르면 "" */
export function gradeLockFillWord(fillTarget: string | null | undefined): string {
  const els = [...new Set([...(fillTarget ?? "")].filter((c) => PLAIN[c]))].slice(0, 2).map((c) => PLAIN[c]);
  if (els.length < 2) return els[0] ?? "";
  return `${els[0]}${hasBatchim(els[0]) ? "과" : "와"} ${els[1]}`;
}

/**
 * 네 줄. binderFront = 유형별 앞 토막(「급한데」 등, 없으면 가림만) · focusYear = 기준 해 · fillTarget = gradeFillTarget().target
 */
export function gradeLockLines(args: { binderFront?: string | null; focusYear: number; fillTarget?: string | null }): GradeLockLine[] {
  const M = GRADE_LOCK_MASK;
  const fill = gradeLockFillWord(args.fillTarget);
  const front = (args.binderFront ?? "").trim();
  return [
    { no: "하나", parts: ["큰돈은", "\n", "20", { mask: M.year }, "년에 붙어.", "\n", "그 전까진", "\n", { mask: M.before }, "부터", "\n", "해 둬."] },
    { no: "둘", parts: ["네 줄 쥔 사람,", "\n", "이 말을 자주 해.", "\n", "“", ...(front ? [`${front} `, { mask: M.say }] : [{ mask: M.sayUnknown }]), "”"] },
    { no: "셋", parts: ["매듭은", "\n", `${args.focusYear}년에 풀려.`, "\n", { mask: M.knot }, "만", "\n", "끝내면 돼."] },
    { no: "넷", parts: [fill ? `부족한 건 ${fill}.` : "부족한 기운도", "\n", "매일 ", { mask: M.habit }, "\n", "하나면 채워져."] },
  ];
}

/** 한 줄 글(가림은 ██…) — /pay 표·읽기 프로그램·시험용. 줄바꿈은 띄어쓰기로 */
export function gradeLockLineText(line: GradeLockLine): string {
  return line.parts.map((p) => (typeof p === "string" ? (p === "\n" ? " " : p) : "█".repeat(Math.max(2, Math.round(p.mask * 2))))).join("").replace(/\s+/g, " ").trim();
}
