// W26 — 유료 결과지 「잠겨 있던 네 가지」. 무료 결제 직전 칸의 잠긴 넷(= /pay 표, grade-paywall.ts)을 같은 말로 받고,
// 답은 새로 쓰지 않고 15장에서 그 질문에 답하는 대목을 골라 짧게 보여 준다(AI 호출 0 · 옛 저장본도 같은 화면).
//   ① 네 손끝 돈, 언제 터지는지      → 4장 한 줄 결론·직언 + 「앞으로 5년, 해마다 할 일」
//   ② 그 사람이 누군지              → (W49) 맨 위에 10장 「네 줄을 쥔 사람」 + 10장 한 줄 결론·직언·인연의 결 + 11장(만나는 해) 한 줄 결론·때
//   ③ 남은 매듭 세 줄, 푸는 순서     → 무료 符 카드에서 흐려 뒀던 四~六. 계산된 매듭이 모자라 채움 줄이던 자리는
//                                   5장(돈이 새는 해) · 12장(되풀이되는 갈등) · 14장(살이 움직일 때) 결론으로 열고,
//                                   푸는 순서 = 15장 「○년에 할 한 가지」 세 단계 + 10년 로드맵
//   ④ ○ 기운을 어떻게 채우는지       → 13장 한 줄 결론·직언·「그래서 이렇게」 + 채워야 할 기운 카드(색·방향)
import { KNOT_FILLER_CHAPTERS, KNOT_NO } from "@/lib/saju/grade-knots";
import { gradeFocusYear, gradeLockedHeads } from "@/lib/saju/grade-paywall";
import { gradeLockLines, type GradeLockLine } from "@/lib/saju/grade-lock-lines";
import type { GradeFreeSide } from "./free-side";
import type { GradeCard, GradeChapter, GradeExtra, GradePaidResult, GradeTodo } from "./types";

export type GradeBinderExtra = Extract<GradeExtra, { kind: "binder" }>;
export type GradePromiseKey = "money" | "person" | "knot" | "fill";
export type GradePromiseLine = { no: number; label: string; text: string; strong?: boolean };
export type GradePromiseKnot = { no: string; title: string; line: string; ch?: number };
export type GradePromise = {
  key: GradePromiseKey;
  /** 무료 잠긴 줄 머리 = /pay 표 */
  head: string;
  /** 도사 한마디 — 코드 고정 */
  dosa: string;
  /** 장에서 고른 대목(한 줄 결론·직언) */
  lines: GradePromiseLine[];
  knots?: GradePromiseKnot[];
  todo?: GradeTodo;
  extra?: GradeExtra;
  /** W49 ② 맨 위에 크게 — 10장 「네 줄을 쥔 사람」. 옛 저장본엔 없다(그때는 예전 화면 그대로). */
  binder?: GradeBinderExtra;
  /** W49 머리 줄 자리에 무료·/pay 와 같은 「잠긴 네 줄」(앞은 읽히고 핵심만 가림). 10장에 binder 가 있는 새 결과만 — 옛 저장본은 head 그대로 */
  lock?: GradeLockLine;
  cards: GradeCard[];
  /** 「→ N장」 바로가기 */
  chapters: number[];
  pending?: boolean;
};

/** 무료 매듭 줄이 채움 줄이던 자리를 여는 장 — grade-knots.ts KNOT_FILLER_CHAPTERS(무료 符 카드가 같은 차례로 그 장의 목차 질문을 보여 준다). */
const KNOT_FROM_CHAPTER = KNOT_FILLER_CHAPTERS;

export function buildGradePromises(result: GradePaidResult, free: GradeFreeSide | null | undefined): GradePromise[] {
  const all = result.parts.flatMap((p) => p.chapters);
  const ch = (no: number): GradeChapter | undefined => all.find((c) => c.no === no && !c.pending);
  const heads = free?.heads ?? gradeLockedHeads("");
  const fillTarget = free?.fillTarget ?? "";
  const line = (c: GradeChapter | undefined, label: "한 줄 결론" | "도사의 직언", strong = false): GradePromiseLine[] => {
    const text = c ? (label === "한 줄 결론" ? c.one_line : c.jikeon) : "";
    return c && text ? [{ no: c.no, label, text, ...(strong ? { strong } : {}) }] : [];
  };
  const cards = (...cs: (GradeCard | null | undefined)[]) => cs.filter((c): c is GradeCard => !!c);

  // ① 돈 — 4장
  const c4 = ch(4);
  const money: GradePromise = {
    key: "money", head: heads[0], dosa: "언제 터지는지, 해마다 짚어 줄게.",
    lines: [...line(c4, "한 줄 결론", true), ...line(c4, "도사의 직언")],
    extra: c4?.extra?.kind === "yearPlan" ? c4.extra : undefined,
    cards: c4?.extra?.kind === "yearPlan" ? [] : cards(c4?.card),
    chapters: [4], pending: !c4,
  };

  // ② 사람 — 10장 · 11장
  const c10 = ch(10);
  const c11 = ch(11);
  const binder = c10?.extra?.kind === "binder" ? c10.extra : undefined;
  const person: GradePromise = {
    key: "person", head: heads[1],
    dosa: binder ? "이런 말 하는 사람이 네 줄을 쥐고 있어. 풀어 줄 사람이 오는 해도 알려 줄게." : "곁에 둘 사람, 만나는 해까지 알려 줄게.",
    ...(binder ? { binder } : {}),
    lines: [...line(c10, "한 줄 결론", true), ...line(c10, "도사의 직언"), ...line(c11, "한 줄 결론", true)],
    cards: cards(c10?.card, c11?.card),
    chapters: [c10, c11].filter((c): c is GradeChapter => !!c).map((c) => c.no), pending: !c10 && !c11,
  };

  // ③ 매듭 — 흐려 뒀던 四~六(+ 보이던 줄 중 채움 줄) · 푸는 순서는 15장
  const fromCh = KNOT_FROM_CHAPTER.filter((k) => ch(k.no)?.one_line);
  const used: number[] = [];
  const knots: GradePromiseKnot[] = [];
  let fillerNo = 0;
  (free?.knots ?? []).forEach((k, i) => {
    if (k.filler) fillerNo++;
    if (i < 3 && !k.filler) return; // 一~三 은 무료에서 이미 보였다
    if (!k.filler) { knots.push({ no: KNOT_NO[i], title: k.title, line: k.line }); return; }
    // W41 — 무료 符 카드가 이 자리에 보여 준 목차 질문(같은 차례의 장)을 먼저 연다. 그 장이 비었으면 남은 장에서.
    const want = KNOT_FROM_CHAPTER[(fillerNo - 1) % KNOT_FROM_CHAPTER.length];
    const pick = fromCh.find((c) => c.no === want.no && !used.includes(c.no)) ?? fromCh.find((c) => !used.includes(c.no));
    if (!pick) return;
    used.push(pick.no);
    knots.push({ no: KNOT_NO[i], title: pick.title, line: ch(pick.no)!.one_line, ch: pick.no });
  });
  if (!free) {
    // 무료 쪽 값을 못 다시 셌을 때(옛 원국 누락 등) — 장 대목으로 세 줄을 채운다
    for (const [i, k] of fromCh.filter((c) => !used.includes(c.no)).slice(0, 3).entries()) {
      used.push(k.no);
      knots.push({ no: KNOT_NO[3 + i], title: k.title, line: ch(k.no)!.one_line, ch: k.no });
    }
  }
  const c15 = ch(15);
  const knot: GradePromise = {
    key: "knot", head: heads[2], dosa: "흐려 뒀던 세 줄, 이제 열게. 푸는 순서까지.",
    knots, lines: line(c15, "한 줄 결론", true),
    extra: c15?.extra?.kind === "steps" ? c15.extra : undefined,
    todo: c15?.extra?.kind === "steps" ? undefined : c15?.todo,
    cards: cards(c15?.card),
    chapters: [...used.sort((a, b) => a - b), ...(c15 ? [15] : [])], pending: !knots.length && !c15,
  };

  // ④ 채울 기운 — 13장
  const c13 = ch(13);
  const fill: GradePromise = {
    key: "fill", head: heads[3], dosa: `${fillTarget || "부족한"} 기운, 매일 채우는 법이야.`,
    lines: [...line(c13, "한 줄 결론", true), ...line(c13, "도사의 직언")],
    todo: c13?.todo,
    cards: cards(c13?.card),
    chapters: [13], pending: !c13,
  };

  // W49 — 새 결과(10장에 「네 줄을 쥔 사람」)는 머리 줄을 무료·/pay 와 같은 잠긴 네 줄로. 셋째 줄 해는 15장 「○년에 할 한 가지」의 해.
  if (c10?.extra?.kind === "binder") {
    const y15 = c15?.extra?.kind === "steps" ? Number(/(20\d\d)년/.exec(c15.extra.title)?.[1]) : NaN;
    const lines = gradeLockLines({ binderFront: free?.binderFront ?? c10.extra.front, focusYear: Number.isFinite(y15) ? y15 : gradeFocusYear(), fillTarget });
    [money, person, knot, fill].forEach((p, i) => { p.lock = lines[i]; });
  }
  return [money, person, knot, fill];
}
