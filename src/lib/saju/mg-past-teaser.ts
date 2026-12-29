// 명과학 권하기 카드의 「지나온 해」 두 줄(12/29) — 서버에서만. 사주 등급 결과지에 저장된 만세력 응답(raw_analysis)으로 센다.
// 해·장면·쪽은 명과학 리포트가 쓰는 바탕(mgPastByVolume 평생운 → mgYearBases)과 같은 값이라, 결제 뒤 글과 어긋나지 않는다.
// AI 호출 0회 · 저장 0회. 2027년 달은 여기서 넘기지 않는다(화면엔 가린 칸만). 값이 모자라거나 깨지면 null → 한 줄 링크로 돌아간다.
import { mgPastByVolume, mgYearBases, type MgPastSide, type MgPastYear, type MgScene } from "./myeonggwa-facts";
import type { SajuAnalysisResponse } from "./saju-api";

export type MgPastTeaser = { year: number; age: number; line: string; why: string }[];

/** 장면 × 쪽 한 줄 — 사주 등급 도사 말투. 해를 꾸미는 말이라 모두 「해」로 끝난다. */
export const MG_PAST_LINES: Record<MgScene, Record<MgPastSide, string>> = {
  일터: { 좋은: "맡은 일이 커지고 네 이름이 서기 시작한 해", 무거운: "일은 늘었는데 알아주는 사람은 없던 해", 바뀌는: "하던 일이 흔들려서 옮길까 말까 했던 해" },
  집: { 좋은: "집이나 서류 일이 풀리고 도와주는 사람이 붙은 해", 무거운: "집안일, 서류 일로 속을 끓인 해", 바뀌는: "사는 집이나 살림이 한 번 바뀐 해" },
  돈: { 좋은: "손에 쥐는 돈이 달라지기 시작한 해", 무거운: "들어온 돈보다 나간 돈이 많던 해", 바뀌는: "돈 들어오는 길이 한 번 바뀐 해" },
  식구: { 좋은: "곁에 사람이 들어오고 집안에 좋은 일이 있던 해", 무거운: "가까운 사람 때문에 마음고생한 해", 바뀌는: "가까운 사람과 부딪히고 사이가 달라진 해" },
};
/** 식구 장면은 어느 기둥인지까지 — 짝(일)인지 자식(시)인지 말해야 「누구에게나 할 말」이 안 된다(12/29 뮤즈) */
const MATE: Record<MgPastSide, string> = { 좋은: "짝이나 제일 가까운 사람이 힘이 돼 준 해", 무거운: "짝이나 제일 가까운 사람 때문에 속 썩은 해", 바뀌는: "짝이나 제일 가까운 사람과 크게 어긋난 해" };
const CHILD: Record<MgPastSide, string> = { 좋은: "자식이나 아랫사람 일로 웃은 해", 무거운: "자식이나 아랫사람 일로 속 썩은 해", 바뀌는: "자식이나 아랫사람 일로 집안이 바빴던 해" };
export function mgPastLine(p: MgPastYear): string {
  const w = p.why[0] ?? "";
  if (p.scene === "식구" && w.includes("나와 배우자")) return MATE[p.side];
  if (p.scene === "식구" && w.includes("자녀")) return CHILD[p.side];
  return MG_PAST_LINES[p.scene][p.side];
}
/** 왜 그 해인지 한 줄 — 명과학 바탕값(why 첫 줄)을 손님 말로 */
export function mgPastWhy(p: MgPastYear): string {
  const w = p.why[0] ?? "";
  if (w.includes("(대운)")) return "10년마다 바뀌는 큰 운이 이해에 바뀌었어";
  const who = w.includes("배우자") ? "짝" : w.includes("일터") ? "일터" : w.includes("집안") ? "집안" : w.includes("자녀") ? "자식" : "";
  if (who && w.includes("맞물림")) return `${who}${who === "일터" ? "와" : "과"} 엮이는 운이 들어온 해야`;
  if (who) return ({ 짝: "가까운 사람과 부딪히기 쉬운 해야", 일터: "일터가 흔들리는 운이 들어온 해야", 집안: "집안이 흔들리는 운이 들어온 해야", 자식: "자식 걱정이 드는 운이 들어온 해야" } as Record<string, string>)[who];
  return p.side === "좋은" ? "그해 들어온 운이 네 편이었어" : p.side === "무거운" ? "그해 들어온 운이 너를 눌렀어" : "그해 들어온 운이 오르락내리락했어";
}
/** 이 나이 전의 해는 일·돈·짝 이야기가 안 맞아 쓰지 않는다 */
const MIN_AGE = 22;

/** 가장 가까운 해 하나 + 느낌이 다른(쪽 → 장면 차례로) 해 하나. 평생운이 고른 해를 먼저, 모자라면 다른 해로 채운다. */
export function pickPastYears(chosen: MgPastYear[], rest: MgPastYear[]): MgPastYear[] {
  const ok = (p: MgPastYear) => p.age >= MIN_AGE;
  const byNew = (l: MgPastYear[]) => l.filter(ok).sort((x, y) => y.year - x.year);
  const pool = [...byNew(chosen), ...byNew(rest.filter((r) => !chosen.some((c) => c.year === r.year)))];
  const first = pool[0];
  if (!first) return [];
  const others = pool.slice(1).filter((p) => p.side !== first.side || p.scene !== first.scene);
  const second = others.find((p) => p.side !== first.side && p.scene !== first.scene) ?? others.find((p) => p.scene !== first.scene) ?? others[0];
  return second ? [first, second].sort((x, y) => x.year - y.year) : [];
}

export function mgPastTeaserFor(gender: string | null | undefined, analysis: unknown): MgPastTeaser | null {
  if (!analysis || (gender !== "male" && gender !== "female")) return null;
  try {
    const a = analysis as SajuAnalysisResponse;
    const picked = pickPastYears(mgPastByVolume(a, gender).get("mg-life") ?? [], [...mgYearBases(a).values()]);
    return picked.length === 2 ? picked.map((p) => ({ year: p.year, age: p.age, line: mgPastLine(p), why: mgPastWhy(p) })) : null;
  } catch {
    return null;
  }
}
