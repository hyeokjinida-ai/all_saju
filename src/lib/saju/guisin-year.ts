// W55 — 할매 달력의 「★ 몇 해 안에 제일 좋은 해」 하나를 고르는 순수 함수(가져오는 모듈 없음).
// 유료 [할매 달력](guisin-plain.ts)의 ★ 해와 무료 「막고 선 자리 셋 — 때」 칸이 가린 해(20██년)가
// 같은 값이 되도록 둘 다 이 함수 하나만 쓴다. 해 숫자는 무료 응답에 싣지 않는다(있다/없다만).
// 브라우저 묶음에 실려도 되는 파일이다(만세력 값 읽기만 한다).

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);

/** 이 달부터는 올해를 ★ 후보에서 뺀다(W55 · 12/23 대장) — 돈 내고 가린 「20██년」을 열었는데 몇 주 남은 올해가 나오면 안 된다. */
export const GUISIN_STAR_DROP_THIS_YEAR_FROM_MONTH = 11;

export type GuisinYearAt = Date | string | number | null | undefined;

/** 한국 시간(UTC+9, 서머타임 없음) 기준 연·월(1~12). 값이 없거나 못 읽으면 지금. */
export function kstYearMonth(at?: GuisinYearAt): { year: number; month: number } {
  const t = at == null ? NaN : new Date(at).getTime();
  const k = new Date((Number.isFinite(t) ? t : Date.now()) + 9 * 3600_000);
  return { year: k.getUTCFullYear(), month: k.getUTCMonth() + 1 };
}

/**
 * 올해부터 6해 뒤까지(할매 달력 「해마다」 줄과 같은 범위) — 종합점수가 가장 높은 해. 같은 점수면 앞선 해. 후보가 없으면 null.
 * at = 기준 시각(유료는 주문 결제 시각 paid_at, 무료 화면은 지금). 한국 날짜로 11월 이후면 올해를, 언제든 이미 지난 해는 후보에서 뺀다.
 * 같은 주문이면 언제 다시 만들어도(복구·추가질문) 같은 해가 나오게 결제 시각을 넘긴다.
 */
export function guisinStarYear(analysis: unknown, at?: GuisinYearAt): number | null {
  const a = rec(analysis);
  const seun = rec(a.seun);
  const cs = rec(seun.currentSeun);
  const curYear = num(cs.year) || new Date().getFullYear();
  const ups = Array.isArray(seun.upcomingSeuns) ? (seun.upcomingSeuns as unknown[]).map(rec) : [];
  const kst = kstYearMonth(at);
  const minYear = kst.month >= GUISIN_STAR_DROP_THIS_YEAR_FROM_MONTH ? kst.year + 1 : kst.year;
  const years = [cs, ...ups].filter((y) => num(y.year) >= minYear && num(y.year) <= curYear + 6);
  if (!years.length) return null;
  const best = years.reduce<Rec | null>((b, y) => (b == null || num(rec(y.yongsinJudgment).종합점수) > num(rec(b.yongsinJudgment).종합점수) ? y : b), null);
  const year = best ? num(best.year) : 0;
  return year >= 2000 && year < 2100 ? year : null;
}
