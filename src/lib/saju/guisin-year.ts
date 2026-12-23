// W55 — 할매 달력의 「★ 몇 해 안에 제일 좋은 해」 하나를 고르는 순수 함수(가져오는 모듈 없음).
// 유료 [할매 달력](guisin-plain.ts)의 ★ 해와 무료 「막고 선 자리 셋 — 때」 칸이 가린 해(20██년)가
// 같은 값이 되도록 둘 다 이 함수 하나만 쓴다. 해 숫자는 무료 응답에 싣지 않는다(있다/없다만).
// 브라우저 묶음에 실려도 되는 파일이다(만세력 값 읽기만 한다).

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);

/** 올해부터 6해 뒤까지(할매 달력 「해마다」 줄과 같은 범위) — 종합점수가 가장 높은 해. 같은 점수면 앞선 해. 값이 없으면 null. */
export function guisinStarYear(analysis: unknown): number | null {
  const a = rec(analysis);
  const seun = rec(a.seun);
  const cs = rec(seun.currentSeun);
  const curYear = num(cs.year) || new Date().getFullYear();
  const ups = Array.isArray(seun.upcomingSeuns) ? (seun.upcomingSeuns as unknown[]).map(rec) : [];
  const years = [cs, ...ups].filter((y) => num(y.year) && num(y.year) <= curYear + 6);
  if (!years.length) return null;
  const best = years.reduce<Rec | null>((b, y) => (b == null || num(rec(y.yongsinJudgment).종합점수) > num(rec(b.yongsinJudgment).종합점수) ? y : b), null);
  const year = best ? num(best.year) : 0;
  return year >= 2000 && year < 2100 ? year : null;
}
