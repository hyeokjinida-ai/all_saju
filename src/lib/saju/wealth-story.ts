// =====================================================
// 재물운 사주 웹툰판(12/26) — 상단 주인이 손님 장부를 펴고 말해 주는 8부
// =====================================================
// 숫자·달·해·「어디로 새나」는 명식 값으로 정하고, 글은 사람이 유형마다 써 둔 것(wealth-lines.ts)을 골라 붙인다.
// AI를 부르지 않는다 — 원가 0, 결제한 손님이 빈 장을 보는 일 없음, 같은 명식이면 늘 같은 글.
import type { SajuAnalysisResponse } from "./saju-api";
import type { WealthFacts } from "./wealth-result";
import { WEALTH_TOC } from "./wealth-toc";
import {
  BEST_YEAR_LINES, BOWL_LINES, DOOR_LINES, GROUP_OF, HAND_LINES, IN_LINES, LACK_LINES, LEAK_LINES, MONTH_FALLBACK, MONTH_TALK,
  OUT_LINES, PEOPLE_LINES, TEMPER_LINES, WORK_LINES, YEAR_LATER, YEAR_SOON, YEAR_TALK, type WealthTone,
} from "./wealth-lines";

export type { WealthTone } from "./wealth-lines";
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const batchim = (w: string) => { const c = [...w].reverse().find((x) => x >= "가" && x <= "힣"); return !!c && (c.charCodeAt(0) - 0xac00) % 28 !== 0; };
const ieyo = (w: string) => `${w}${batchim(w) ? "이에요" : "예요"}`;
const shortM = (label: string) => `${Number(label.match(/(\d{1,2})월/)?.[1] ?? 0)}월`;

/** 달력·해 표 한 줄 */
export type WealthLine = { label: string; tone: WealthTone; what: string; todo: string };
type MonthLine = WealthLine & { key: string | null };

function monthLines(f: WealthFacts, analysis: SajuAnalysisResponse): MonthLine[] {
  const w = rec(analysis.weolun);
  const rows = new Map([w.currentWeolun, w.nextWeolun, ...(Array.isArray(w.upcomingWeoluns) ? w.upcomingWeoluns : [])].map(rec).map((m) => [String(m.monthLabel ?? ""), m]));
  const used = new Set<string>();
  return f.months.map((m) => {
    const rel = rec(rows.get(m.label)?.sipseongRelation);
    // 하늘 글자를 먼저 쓰고, 같은 말이 이미 나갔으면 땅 글자로 — 열두 줄이 서로 다르게 읽힌다
    const keys = [String(rel.gan ?? ""), String(rel.ji ?? "")].filter((k) => MONTH_TALK[k]);
    const key = keys.find((k) => !used.has(k + m.tone)) ?? keys[0] ?? null;
    if (key) used.add(key + m.tone);
    const [what, todo] = key ? MONTH_TALK[key][m.tone] : MONTH_FALLBACK[m.tone];
    return { label: m.label, tone: m.tone, what, todo, key };
  });
}

export type WealthBowl = "big" | "crack" | "small";
export const wealthBowl = (score: number): WealthBowl => (score >= 70 ? "big" : score >= 55 ? "crack" : "small");

/** 어디로 새나 — 가장 많은 묶음으로 정한다(같으면 앞이 먼저). */
function leakOf(f: WealthFacts) {
  const { bigyeop, siksang, jaeseong, gwanseong, inseong } = f.sip;
  const max = Math.max(bigyeop, siksang, jaeseong, gwanseong, inseong);
  if (!max) return LEAK_LINES.mood;
  if (bigyeop === max) return LEAK_LINES.person;
  if (siksang === max) return LEAK_LINES.want;
  if (jaeseong === max) return LEAK_LINES.spread;
  return gwanseong === max ? LEAK_LINES.face : LEAK_LINES.delay;
}
const inOrder = (f: WealthFacts, list: { label: string }[]) => {
  const at = new Map(f.months.map((m, i) => [m.label, i]));
  return [...list].sort((a, b) => (at.get(a.label) ?? 99) - (at.get(b.label) ?? 99));
};
const joinM = (list: { label: string }[]) => list.map((m) => shortM(m.label)).join("·");

/** 8부 한 줄 답 — 계산값만으로 정해진다. 1부 줄은 업셀 카드 미리보기와 같은 글이다. */
export function wealthAnswers(f: WealthFacts): string[] {
  const bowl = wealthBowl(f.score);
  const { bigyeop: b, gwanseong: g } = f.sip;
  return [
    `재물그릇 ${f.score}점. ${bowl === "big" ? "담을 데가 넉넉한 큰 그릇이에요." : bowl === "crack" ? "버는 힘은 있는데 옆으로 새는 그릇이에요." : "작아도 야무져서 한번 채우면 안 새는 그릇이에요."}`,
    f.top.length ? `돈은 ${joinM(inOrder(f, f.top))}에 들어와요. 제일 큰 달은 ${ieyo(shortM(f.top[0].label))}.` : "한 달에 몰리지 않고 다달이 고르게 들어와요.",
    `돈이 새는 데는 「${leakOf(f).where}」${batchim(leakOf(f).where) ? "이에요" : "예요"}.`,
    b > g ? "월급보다 내 일에서 돈이 붙는 사주예요." : g > b ? "내 일보다 월급과 직함에서 돈이 쌓이는 사주예요." : "월급을 받으면서 내 일을 작게 같이 하는 게 맞아요.",
    f.chung > f.hap ? "돈 나눌 때 말이 거칠어지는 사람을 조심하세요." : f.hap > f.chung ? "「같이 하자」고 먼저 다가오는 사람을 조심하세요." : "처음엔 잘 맞다가 돈 얘기에서 말이 바뀌는 사람을 조심하세요.",
    f.best ? `앞으로 다섯 해 중 돈이 제일 크게 벌리는 해는 ${f.best}년이에요.` : "다섯 해가 고르게 가요. 한 해에 몰아서 걸지 마세요.",
    f.bad.length ? `돈은 ${joinM(inOrder(f, f.bad))}에 새요. 제일 크게 새는 달은 ${ieyo(shortM(f.bad[0].label))}.` : "앞으로 열두 달 안에 크게 새는 달은 없어요.",
    "들어오는 달, 새는 달, 그 달에 할 일을 한 장에 적었어요.",
  ];
}

/** 다섯 해 표 — 같은 말이 두 번 나올 해는 땅 글자로 바꿔 읽는다. */
function yearLines(f: WealthFacts): WealthLine[] {
  const used = new Set<string>();
  return f.fiveYears.map((y) => {
    const says = [y.rel, y.rel2].map((r) => GROUP_OF[r]).filter(Boolean).map((g) => YEAR_TALK[g][y.tone]);
    const what = y.year === f.best ? "제일 크게 벌리는 해예요" : says.find((t) => !used.has(t)) ?? says[0] ?? MONTH_FALLBACK[y.tone][0].replace("다른 달", "다른 해");
    used.add(what);
    return { label: `${y.year}년`, tone: y.tone, what, todo: "" };
  });
}

export type WealthStoryChapter = { no: number; title: string; answer: string; bubble: string; paragraphs: string[]; lines: WealthLine[]; todo: string };

export function buildWealthStory(f: WealthFacts, analysis: SajuAnalysisResponse): WealthStoryChapter[] {
  const months = monthLines(f, analysis);
  const answers = wealthAnswers(f);
  const leak = leakOf(f);
  const bowl = wealthBowl(f.score);
  const { bigyeop: b, siksang: s, jaeseong: j, gwanseong: g } = f.sip;
  const temper = /약/.test(f.ilgan.strength) ? TEMPER_LINES.weak : /강|왕/.test(f.ilgan.strength) ? TEMPER_LINES.strong : TEMPER_LINES.mid;
  const lack = f.lack[0];
  const startYear = parseInt(f.months[0]?.label ?? "", 10) || 2026;

  /** 달마다 한 문단. 「[7월] 글」 — 화면이 달 표시를 떼어 크게 보여 준다. 같은 글이 두 번 나올 자리엔 달력 줄을 쓴다. */
  const monthParas = (list: { label: string }[], book: Record<string, string>) => {
    const seen = new Set<string>();
    return inOrder(f, list).map((m) => months.find((x) => x.label === m.label)).filter((m): m is MonthLine => !!m).map((m) => {
      const long = m.key && !seen.has(m.key) ? book[m.key] : null;
      if (m.key) seen.add(m.key);
      return `[${shortM(m.label)}] ${long ?? `${m.what}. ${m.todo}.`}`;
    });
  };
  const topLine = months.find((m) => m.label === f.top[0]?.label);
  const topM = f.top[0] ? shortM(f.top[0].label) : null;
  const badM = f.bad[0] ? shortM(f.bad[0].label) : null;
  const bestRow = f.fiveYears.find((y) => y.year === f.best);
  const bestGroup = GROUP_OF[bestRow?.rel ?? ""];

  const body: Omit<WealthStoryChapter, "no" | "title" | "answer">[] = [
    { bubble: bowl === "big" ? "이 그릇, 아직 한참 더 들어가요." : bowl === "crack" ? "여기 보여요? 이 금으로 새는 거예요." : "작다고 얕보지 마요. 이런 게 오래가요.",
      paragraphs: [BOWL_LINES[bowl], temper, DOOR_LINES[Math.min(j, 3)], HAND_LINES[s === 0 ? 0 : s <= 2 ? 1 : 2]], lines: [],
      todo: bowl === "small" ? "돈이 들어온 날, 쓰기 전에 먼저 떼어 두기" : bowl === "crack" ? "지난달에 두 번 넘게 나간 데 하나 막기" : "여기저기 노는 돈을 한 통장에 모아 두기" },
    { bubble: topM ? `${topM}, 여기 동그라미 쳐 둬요.` : "손님은 다달이 고르게 들어오네요.",
      paragraphs: f.top.length ? monthParas(f.top, IN_LINES) : ["한 달에 크게 들어오기보다 다달이 비슷하게 들어와요. 그래서 한 번에 크게 벌 생각보다, 새는 데를 막는 쪽이 훨씬 빨라요."], lines: [],
      todo: topM && topLine ? `${topM}엔 ${topLine.todo.replace("이 달에 ", "").replace(/세요$/, "기")}` : "다달이 같은 날에 같은 돈 떼어 두기" },
    { bubble: "큰돈이 아니라 여기로 솔솔 나갔네.",
      paragraphs: [...leak.lines, ...(lack && LACK_LINES[lack.ko] ? [`손님한테 제일 부족한 기운은 ${lack.ko}(${lack.hanja})${batchim(lack.ko) ? "이에요" : "예요"}. ${LACK_LINES[lack.ko]}`] : [])], lines: [], todo: leak.stop },
    { bubble: b > g ? "손님은 열쇠 쪽으로 기우네요." : g > b ? "손님은 출입증 쪽으로 기우네요." : "딱 가운데네. 둘 다 쥐고 가요.",
      paragraphs: b > g ? [...WORK_LINES.own, j <= 1 ? WORK_LINES.ownFew : WORK_LINES.ownMany] : g > b ? [...WORK_LINES.job] : [...WORK_LINES.both], lines: [],
      todo: b > g ? "하던 벌이는 두고, 쉬는 날에 작게 먼저 해 보기" : g > b ? "옮기기 전에 지금 받는 돈부터 다시 말해 보기" : "내 일은 한 달에 쓸 돈을 정해 놓고 해 보기" },
    { bubble: "이런 손은 정 때문에 못 뿌리치죠?",
      paragraphs: [f.chung > f.hap ? PEOPLE_LINES.clash : f.hap > f.chung ? PEOPLE_LINES.stick : PEOPLE_LINES.flip, PEOPLE_LINES.near[b === 0 ? 0 : b <= 2 ? 1 : 2], PEOPLE_LINES.signs], lines: [],
      todo: "돈이 오가기 전에 누가 얼마 갖는지 글로 남기기" },
    { bubble: f.best ? `${f.best}년엔 이 문을 활짝 열어요.` : "손님은 다섯 해가 고르네요.",
      paragraphs: f.best
        ? [bestGroup ? BEST_YEAR_LINES[bestGroup] : "다섯 해 중에 돈 될 일이 제일 많이 오는 해예요. 다른 해에 열 번 두드릴 문이, 이 해엔 한두 번이면 열려요.", f.best <= startYear + 1 ? YEAR_SOON : YEAR_LATER]
        : ["다섯 해가 크게 다르지 않아요. 한 해에 몰아서 걸지 말고, 해마다 같은 만큼 남기는 쪽이 끝에 가서 커요."],
      lines: yearLines(f),
      todo: !f.best ? "해마다 같은 돈을 떼어 두기" : f.best <= startYear + 1 ? `${f.best}년에 들어온 돈은 절반을 먼저 떼어 두기` : `${f.best}년이 오기 전에 쓸 밑돈 따로 모으기` },
    { bubble: badM ? `${badM}엔 이 손 꼭 멈춰요.` : "좋네. 크게 새는 달이 없어요.",
      paragraphs: f.bad.length ? monthParas(f.bad, OUT_LINES) : ["앞으로 열두 달 안에 크게 새는 달은 없어요. 드문 일이에요. 큰돈 쓸 일이 있으면 돈이 들어오는 달에 맞춰서 하세요. 그러면 써도 덜 비어요."], lines: [],
      todo: badM ? `${badM}에 큰돈 쓸 일이 있으면 지금 날짜 옮기기` : "큰돈 쓸 일은 들어오는 달에 맞추기" },
    { bubble: "이 장은 사진 찍어 두고 달마다 봐요.", paragraphs: [], lines: months, todo: "휴대폰 달력에 들어오는 달과 새는 달 적어 두기" },
  ];
  return body.map((c, i) => ({ no: i + 1, title: WEALTH_TOC[i], answer: answers[i], ...c }));
}

/** 저장 글(md). 말풍선은 「💬 」, 할 일은 「✔ 」, 달력·해 줄은 「📅 때|결|무슨 일|할 일」 — 화면(parseWealthMarkdown)이 다시 나눈다. */
export function buildWealthStoryMarkdown(title: string, chapters: WealthStoryChapter[]): string {
  return [`## ${title}`, ...chapters.map((c) => [
    `### ${c.no}. ${c.title}`, `> ${c.answer}`, `💬 ${c.bubble}`, ...c.paragraphs,
    ...c.lines.map((m) => `📅 ${m.label}|${m.tone}|${m.what}|${m.todo}`), `✔ ${c.todo}`,
  ].join("\n\n"))].join("\n\n");
}
