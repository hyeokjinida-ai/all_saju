// W50 — 「아직 안 푼 네 가지」(무료 총평 뒤 카드 · /pay 표 · 유료 앞머리 「잠겨 있던 네 가지」 머리 줄).
// 제목만으로는 뭐가 잠겼는지 몰라서, 앞은 읽히고 핵심만 가린다. 글은 작업서 W50 2번(D:\saju_paid_1222\작업서_W50_원래그림_막은사람.md).
//   「줄」「묶여」「쥔」 말은 쓰지 않는다(밧줄 그림을 안 쓰기로 해서, 12/23 형님).
// ★ 이 파일엔 답이 없다 — 화면(클라이언트)이 import 한다. 가림(mask)은 답 길이와 상관없는 고정 폭(em)이다.
//   하나 = 돈 장면과 같은 문장이 되지 않게 「네 큰돈은 20██년.」 · 둘 = 무료 장면에서 말버릇은 이미 보여 줬으니 새 힌트(어디서 만난 사람인지, 유료 10장 where)를 가린다.
//   셋 해 = 기준 해(gradeFocusYear, 유료 15장 「○년에 할 한 가지」와 같은 해) · 넷 = 채울 기운(gradeFillTarget, 유료 13장).

export type GradeLockPart = string | { mask: number };
/** parts 안의 "\n" 은 줄바꿈 */
export type GradeLockLine = { no: "하나" | "둘" | "셋" | "넷"; parts: GradeLockPart[] };

export const GRADE_LOCK_HEAD = "아직 안 푼 네 가지";
export const GRADE_LOCK_CTA = "네 가지 다 풀어 보기";
/** 가림 폭(em) — 답 글자 수와 상관없다 */
export const GRADE_LOCK_MASK = { year: 1.3, before: 3, where: 3.6, knot: 4, habit: 2.6 } as const;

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

/** 네 줄. focusYear = 기준 해 · fillTarget = gradeFillTarget().target */
export function gradeLockLines(args: { focusYear: number; fillTarget?: string | null }): GradeLockLine[] {
  const M = GRADE_LOCK_MASK;
  const fill = gradeLockFillWord(args.fillTarget);
  return [
    { no: "하나", parts: ["네 큰돈은 20", { mask: M.year }, "년.", "\n", "그 전까진 ", { mask: M.before }, "부터 해 둬."] },
    { no: "둘", parts: ["네 앞 막은 사람은", "\n", { mask: M.where }, " 쪽 사람이야."] },
    { no: "셋", parts: [`매듭은 ${args.focusYear}년에 풀려.`, "\n", { mask: M.knot }, "만 끝내면 돼."] },
    { no: "넷", parts: [fill ? `부족한 건 ${fill}.` : "부족한 기운도", "\n", "매일 ", { mask: M.habit }, " 하나면 채워져."] },
  ];
}

/** 한 줄 글(가림은 ██…) — /pay 표·읽기 프로그램·시험용. 줄바꿈은 띄어쓰기로 */
export function gradeLockLineText(line: GradeLockLine): string {
  return line.parts.map((p) => (typeof p === "string" ? (p === "\n" ? " " : p) : "█".repeat(Math.max(2, Math.round(p.mask * 2))))).join("").replace(/\s+/g, " ").trim();
}
