// 사주 등급 무료 결과 — 마음 구간 만화(W41). 칭찬 끝(컷 42) → 「겉 다르고 속 다른 세 가지」 카드 → 만화 → 符 매듭 카드.
// 여자 손님(남자 도사) 다섯 편: 식상 「웃고 온 날」(manga2.py 조판) + 콘티 W42 네 편(여덟 컷 틀 eight.ts + 편마다 데이터).
// 그림이 다 온 편(ready)만 손님에게 나온다. 그 밖의 손님은 만화 없이 돌아서는 말 세 줄(형님 말) → 符 로 간다(지금 화면 그대로).
// 네 편 켜는 법: mind/<갈래>/ 에 그림 여덟 장 → episodes/<갈래>.ts 의 ready: true → 효과음 다시 뽑기 → 테스트.
import type { MindGroup } from "../grade-mind";
import { BIGYEOP } from "./episodes/bigyeop";
import { eightEpisode, type MangaScript } from "./episodes/eight";
import { GWANSEONG } from "./episodes/gwanseong";
import { INSEONG } from "./episodes/inseong";
import { JAESEONG } from "./episodes/jaeseong";
import { siksangEpisode } from "./episodes/siksang";
import type { MangaEpisode } from "./layout";

export type { MangaEpisode } from "./layout";

/** 갈래별 한 편 — 여자 손님(남자 도사 그림)용. ready = 그림이 다 왔는가 */
const eight = (s: MangaScript) => ({ make: () => eightEpisode(s), ready: s.ready });
const EPISODES: Record<MindGroup, { make: () => MangaEpisode; ready: boolean }> = {
  siksang: { make: siksangEpisode, ready: true },
  bigyeop: eight(BIGYEOP), jaeseong: eight(JAESEONG), gwanseong: eight(GWANSEONG), inseong: eight(INSEONG),
};
export const MANGA_SCRIPTS: readonly MangaScript[] = [BIGYEOP, JAESEONG, GWANSEONG, INSEONG];
const built = new Map<MindGroup, MangaEpisode>();
function build(group: MindGroup): MangaEpisode {
  if (!built.has(group)) built.set(group, EPISODES[group].make());
  return built.get(group)!;
}
/** 손님에게 보일 편 — 그림이 아직 없는 편은 null */
export function gradeMangaEpisode(group: MindGroup): MangaEpisode | null {
  return EPISODES[group]?.ready ? build(group) : null;
}
/** 켜진 편의 갈래 */
export const GRADE_MANGA_GROUPS = (Object.keys(EPISODES) as MindGroup[]).filter(g => EPISODES[g].ready);
/** 다섯 편 모두(꺼진 편 포함) — 효과음 글자선 뽑기·검사용 */
export function allMangaEpisodes(): { group: MindGroup; ready: boolean; episode: MangaEpisode }[] {
  return (Object.keys(EPISODES) as MindGroup[]).map(group => ({ group, ready: EPISODES[group].ready, episode: build(group) }));
}

/** 갈래 안의 두 십성 — 여백 글 첫 줄 「네 사주엔 ○○이 N이야.」를 실제 개수로 */
export const MANGA_MEMBERS: Record<MindGroup, readonly [string, string]> = {
  bigyeop: ["비견", "겁재"], siksang: ["식신", "상관"], jaeseong: ["정재", "편재"], gwanseong: ["정관", "편관"], inseong: ["정인", "편인"],
};

const COUNT_WORD = ["", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟"];
function hasBatchim(word: string) {
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}
const countWord = (n: number) => COUNT_WORD[n] ?? String(n);
const subj = (name: string) => `${name}${hasBatchim(name) ? "이" : "가"}`;

/** 「네 사주엔 식신이 셋이야.」 · 「네 사주엔 상관이 둘이야.」 · 「네 사주엔 식신이 둘, 상관이 하나야.」
 *  counts 는 원국 표(년·월·일·시의 간·지, 일간 빼고)에서 센 낱개 십성 개수. 둘 다 0 이면 빈 문자열. */
export function mangaGroundLine(counts: readonly (readonly [string, number])[]): string {
  const has = counts.filter(([, n]) => n > 0);
  if (!has.length) return "";
  const last = has[has.length - 1];
  const lastWord = countWord(last[1]);
  const tail = `${subj(last[0])} ${lastWord}${hasBatchim(lastWord) ? "이야" : "야"}.`;
  const head = has.slice(0, -1).map(([name, n]) => `${subj(name)} ${countWord(n)}, `).join("");
  return `네 사주엔 ${head}${tail}`;
}

/** 원국 표(chartRows)에서 갈래 두 십성 개수를 센다. 표가 없으면 희소 카드 값(가장 많은 낱개 하나)으로. */
export function mangaMemberCounts(group: MindGroup, args: {
  chartRows?: readonly { ganSip: string; jiSip: string }[] | null;
  rarity?: { sipseong: string; sipseongCount: number } | null;
}): [string, number][] {
  const members = MANGA_MEMBERS[group];
  const cells = (args.chartRows ?? []).flatMap(r => [r.ganSip, r.jiSip]);
  const fromChart = members.map(name => [name, cells.filter(c => c === name).length] as [string, number]);
  if (fromChart.some(([, n]) => n > 0)) return fromChart;
  const r = args.rarity;
  return r && r.sipseongCount > 0 ? [[r.sipseong, r.sipseongCount]] : [];
}

/** 이 손님에게 만화가 나오는가 — 여자 손님(남자 도사)이고, 많은 십성 갈래가 원국 값으로 정해졌고(신강약으로 넘겨짚은 갈래가 아니고),
 *  그 갈래 편의 그림이 다 왔고(ready), 여백 글 첫 줄을 실제 개수로 쓸 수 있을 때만. 아니면 null. */
export function pickGradeManga(args: {
  gender?: string | null;
  group: MindGroup;
  /** buildGradeMind 의 ground.member — 비었으면 갈래를 신강약으로 넘겨짚은 것 */
  groundMember: string;
  chartRows?: readonly { ganSip: string; jiSip: string }[] | null;
  rarity?: { sipseong: string; sipseongCount: number } | null;
}): { episode: MangaEpisode; ground: string } | null {
  if (args.gender !== "female" || !args.groundMember) return null;
  const episode = gradeMangaEpisode(args.group);
  if (!episode) return null;
  const ground = mangaGroundLine(mangaMemberCounts(args.group, args));
  return ground ? { episode, ground } : null;
}
