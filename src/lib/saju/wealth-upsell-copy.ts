// 재물운 업셀 카드 글(W29) — 자리·크기·손님 값으로 말풍선과 잠긴 미리보기를 고른다.
// 화면(WealthUpsellCard, 클라이언트)과 흐름 검사(scripts/test-grade-wealth-upsell.ts)가 같이 쓴다. 서버 전용 모듈을 불러오지 않는다.
//
// 말투: 사주 등급 결과지 도사 반말. 미리보기 한 줄은 재물운 결과지 본문 그대로(존댓말)라 따옴표 대신 형광펜으로 보인다.
// 숫자는 저장된 계산값만 — 해(4장 「돈이 크게 붙는 해」)·1부 한 줄 결론. 할인율·마감 시각은 쓰지 않는다.
import { WEALTH_TOC } from "./wealth-toc";

/** 줄 끝에서 「몇 / 월」「열두 / 달」로 갈라지지 않게 붙여 쓰는 공백 */
const NB = "\u00A0";
const MONTH = `몇${NB}월에`;
const TWELVE = `열두${NB}달`;

export type WealthUpsellVariant = "full" | "mid";

/** 카드 첫 줄을 「네 거」로 만드는 손님 값. 결과 화면이 저장된 사주 등급 결과에서 꺼내 넘긴다. */
export type WealthUpsellHook = {
  /** 사주 등급 4장 「돈이 크게 붙는 해」 — 없으면 안 쓴다 */
  year?: number | null;
  /** 사주 등급 유형 이름(예: 자산가형) */
  typeName?: string | null;
  /** 사주 등급 5장 「새는 해」 — 가운데 카드(5장 바로 뒤) 첫 줄이 받는다. 없으면 숫자 없이 */
  leakYears?: number[] | null;
};

/** 잠긴 미리보기에 펼쳐 둘 재물운 1부 한 줄 결론(결제하면 결과지 첫 형광펜으로 그대로 나온다). 없으면 1부도 잠근다. */
export type WealthUpsellTeaser = { first?: string | null };

/** 말풍선 두 줄 — 첫 줄에 손님 값(해 → 유형 순). */
export function wealthUpsellBubble(opts: { placement: string; variant: WealthUpsellVariant; hook?: WealthUpsellHook | null }): [string, string] {
  const year = opts.hook?.year ?? null;
  const type = opts.hook?.typeName?.trim() || "";
  if (opts.placement === "grade-wait") {
    return ["15장은 지금 쓰는 중이야. 하나만 더 말해 둘게.", `앞으로 ${TWELVE}, 돈이 ${MONTH} 들어오고 ${MONTH} 새는지는 재물운에서 짚어 줘.`];
  }
  if (opts.variant === "mid") {
    // 바로 위 5장(조심할 해)을 받는다 — 4장 「붙는 해」를 여기 쓰면 5장이 같은 해를 새는 해로 말할 때 손님이 헷갈린다(12/22 대장).
    const leak = (opts.hook?.leakYears ?? []).filter((y) => Number.isFinite(y)).map((y) => `${y}년`).join("·");
    return [
      leak ? `${leak}, 새는 해는 방금 봤지.` : "새는 해는 방금 봤지.",
      `근데 앞으로 ${TWELVE}, ${MONTH} 들어오고 ${MONTH} 새는지는 아직이야.`,
    ];
  }
  if (year) return [`4장에서 ${year}년에 돈이 크게 붙는다 했지.`, `그 전에, 앞으로 ${TWELVE} 중 ${MONTH} 들어오고 ${MONTH} 새는지 봐야 해.`];
  return [type ? `${type}, 네 그릇은 다 봤어.` : "네 그릇은 다 봤어.", `이제 앞으로 ${TWELVE}, 돈이 ${MONTH} 들어오고 ${MONTH} 새는지 볼 차례야.`];
}

/** 훑어 읽는 숫자 칸 — 재물운 결과지에 실제로 있는 칸(들어오는 달 TOP3 · 열두 달 달력 · 8부). */
export const WEALTH_UPSELL_TILES: [string, string][] = [
  ["TOP 3", "돈 들어오는 달"],
  ["12달", "돈 달력"],
  ["8부", "재물운 풀이"],
];

export type WealthLockRow = {
  no: number;
  /** 줄 머리 표시(1부 · 3~8부) */
  mark: string;
  title: string;
  /** open = 한 줄 펼침(형광펜) · blur = 흐린 한 줄 · lock = 제목만 */
  state: "open" | "blur" | "lock";
  line?: string;
};

// 흐린 줄은 재물운 결과지 한 줄 결론과 같은 꼴이되 달은 ○로 가린다 — 흐림 아래에도 손님 값은 싣지 않는다.
const BLUR_LINES: Record<number, string> = {
  2: "돈이 들어오는 달은 ○월·○월·○월이에요.",
  7: "돈이 새는 달은 ○월·○월·○월이에요.",
};

/** 잠긴 미리보기 줄. full = 8부 전부 · mid = 1·2부 + 「3~8부」 한 줄. */
export function wealthLockRows(variant: WealthUpsellVariant, teaser?: WealthUpsellTeaser | null): WealthLockRow[] {
  const first = teaser?.first?.trim() || "";
  const rows: WealthLockRow[] = WEALTH_TOC.map((title, i) => {
    const no = i + 1;
    const mark = `${no}부`;
    if (no === 1 && first) return { no, mark, title, state: "open", line: first };
    if (BLUR_LINES[no]) return { no, mark, title, state: "blur", line: BLUR_LINES[no] };
    return { no, mark, title, state: "lock" };
  });
  if (variant === "full") return rows;
  return [...rows.slice(0, 2), { no: 3, mark: "3~8부", title: "돈 새는 데부터 열두 달 달력까지", state: "lock" }];
}
