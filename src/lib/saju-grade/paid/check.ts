// 사주 등급 유료 결과지 v3 — 검사기.
// AI가 쓴 글을 저장하기 전에 기계로 확인한다. 「hard」가 하나라도 있으면 그 장(또는 앞부분)을 다시 쓴다(generate.ts).
//  ① 모양(스키마)  ② 말풍선 40자 이하·칸별 분량  ③ 금지어(지어낸 후기·통계·단정)  ④ 사실 묶음 밖 숫자·연도
//  ⑤ 값 대조(「재성 3개」가 사실과 같은가)  ⑥ 가족 단정  ⑦ 말투(도사 반말 / 본문 존댓말 / 손님 해요체)
//  ⑧ 굵게 낱말이 본문에 글자 그대로 있는가  ⑨ 전체 분량 9,500~11,000자(결과지 단위 — 경고)
//  W15: ⑩ 글 칸의 사주 용어(hard) ⑪ AI 티 나는 말(한 칸에 2개부터 hard — 다시 쓰기) ⑫ ★장 분량 500~700자
//       ⑬ 「그래서 이렇게」 세 줄 ⑭ 한 줄 결론에 해·달 숫자(4·5·6·11·15장) ⑮ 「○년 ○월」은 사실 묶음의 12달 안에서만
// 금지어·말투·숫자 대조 항목은 W5의 check_content_v2.py 를 옮겨 온 것이다.
import { binderOverlap } from "@/lib/saju/grade-binder";
import { findFamilyAssertions } from "@/lib/saju/quality-gate";
import { FAMILY_RELATION_KO } from "@/lib/saju-grade/family-voice";
import type { GradeFacts } from "./facts";
import { DATED_ONE_LINE, hasTodo, isDeep, PAPER_MAX, YEAR_CHAPTERS } from "./outline";
import type { Bubble, GradeChapter, GradePaidResult } from "./types";

/** 「아들」이 글자로 들어 있지만 가족이 아닌 동사 — 받아들이다·알아듣다·찾아들다·날아들다·몰아들다·모아들이다·잡아들이다·빨아들이다 */
export const VERB_ADEUL = /(받|알|찾|날|몰|모|잡|빨)아들/g;

export type CheckResult = { hard: string[]; warn: string[] };

/** 분량 기준. 「하한·상한」은 hard(다시 쓴다), 「목표」는 warn. */
export const LIMITS = {
  bubble: { max: 40 },
  bubbles: [3, 5] as const, // W59 — 세 칸 모두 도사가 말한다(그림 칸이 안 비게)
  oneLine: { max: 40, target: [14, 32] as const },
  jikeon: { min: 12, max: 60 },
  detail: { min: 220, target: [270, 440] as const, max: 490 }, // W59 — 첫 문단은 펼쳐 보이고 나머지만 접으니 조금 길어도 된다(1차 시험에서 420을 넘겨 다시 쓰기만 늘었다)
  deep: { min: 450, target: [500, 700] as const, max: 780 }, // ★ 4·5·15장과 9장(W15)
  todo: { min: 8, target: [14, 30] as const, max: 36 },
  next: { max: 40 },
  skim: { max: 48 },
  secret: { min: 130, target: [150, 200] as const, max: 240 },
  why: { min: 14, max: 90 }, // W59 맨 위 물음의 답 말풍선 하나
  letter: { min: 180, target: [200, 300] as const, max: 340 },
  total: [10000, 11000] as const, // 12/22 형님: 한 사람당 1만 자 이상(산군 수준) — 미만이면 hard
};

export const BANNED = ["반드시", "100%", "무조건", "틀림없", "명이 봤", "명이 선택", "판매량", "후기", "만 명", "천 명", "보장합", "확실히 됩"];

const sum = (xs: string[]) => xs.reduce((n, x) => n + x.length, 0);

// ── W15 말투 — 사주 용어·AI 티 나는 말 ──────────────────────────
/** 글 칸(말풍선·한 줄·직언·자세히·세 줄·바쁘면 여기만·편지)에 쓰면 안 되는 사주 용어. 카드·잠긴 풀이는 예외.
 *  「식상하다」「관성적」「기준을 세운」 같은 보통 말은 빼고 잡는다. */
const JARGON_RE = /비겁|비견|겁재|식상(?![하한해했])|재성|관성(?!적)|인성|십성|신강|신약|태왕|용신|대운|(?<![을를] )세운(?=[이은에의과와을]|으로)|원국/g;
const COUNT_RE = /(?<![가-힣])(목|화|토|금|수|비겁|비견|겁재|식상|식신|상관|재성|편재|정재|관성|편관|정관|인성|편인|정인)(?:\([^)]{1,3}\))?\s?(?:기운\s?)?(?:이|가|은|는)?\s?\d+\s?개/g;
export function jargonIn(text: string): string[] {
  const hits = [...text.matchAll(JARGON_RE)].map((m) => m[0]);
  for (const m of text.matchAll(COUNT_RE)) hits.push(m[0].replace(/\s+/g, ""));
  return [...new Set(hits)];
}
/** AI가 쓴 티가 나는 말(형님 12/22) — 한 칸에 하나는 경고, 둘부터 그 칸을 다시 쓴다. 「돈의 흐름」 카드 제목은 카드라 검사 밖. */
const STIFF: [string, RegExp][] = [
  ["구조", /구조/g], ["틀", /(?<![가-힣])틀(?=[을이은로에만]|부터|\s|[.,]|$)/g], ["기반", /기반/g], ["흐름", /흐름/g], ["짜임", /짜임/g],
  ["장치", /장치/g], ["장면", /장면/g], ["선명하게", /선명하게/g], ["맞이할 수 있어요", /맞이할 수 있/g], ["~하는 편이 안전해요·좋아요", /편이 (?:안전|좋)/g],
  ["살펴보세요", /살펴\s?보세요/g], ["의식적", /의식적/g], ["방향성", /방향성/g], ["균형", /균형/g], ["에너지", /에너지/g],
];
export function stiffIn(texts: string[]): string[] {
  const hits: string[] = [];
  for (const t of texts) {
    for (const [label, re] of STIFF) for (const _ of t.matchAll(re)) hits.push(label);
    const tryIt = t.split(/(?<=[.?!])\s+/).filter((x) => /보세요[.!]?$/.test(x.trim())).length;
    if (tryIt >= 2) hits.push(`「~해 보세요」 ${tryIt}번`);
  }
  return hits;
}
/** W33 「사람 결」 — 뒤집기 공식. 「A가 아니라 B」 「A가 아니고 B」와 그 변장 「A하기보다 B」 「A보다는 B」 「A 말고 B」.
 *  「아니라면·아니라고·아니고서야」와 금지 명령 「~지 말고」는 뒤집기로 치지 않는다.
 *  12/22 W33 전 실측(A·B·C): 「아니라」는 1만 자당 0~3번이지만 「기보다·말고」까지 치면 19~25번(나무위키 100문서 「아니라」 5.4번). 장 하나에 2번부터 다시 쓴다. */
const FLIP_RE = /아니라(?![면고])|아니고(?!서)|기보다|보다는|(?<!지 )말고/g;
export const flipCount = (texts: string[]) => texts.reduce((n, t) => n + ((t ?? "").match(FLIP_RE)?.length ?? 0), 0);
/** W33 — 프롬프트 예시·견본 문장이 결과지에 글자 그대로 옮겨지면 다시 쓴다(prompt.ts 예시를 바꾸면 여기도 맞춘다).
 *  「이번 한 번만」처럼 누구나 쓰는 말은 넣지 않는다 — 예시에만 있는 구절만. */
const PROMPT_ECHOES = ["빈손으로 가면 그냥 지나가", "웃고 있을 때 제일 화", "두 쪽 다 쥐고 있으니까", "여기 하나만 둬", "남이 깐 판에서", "박수는 옆 사람이",
  "옷도 안 갈아입고 한참", "백 점을 받아도 배가 안", "석 달이면 또 똑같이", "판이 안 맞았어요", "그때부터 얼굴이 달라져요", "너 요즘 좋은 일 있어", "이제 그쳤어. 나가", "오늘은 여기까지. 아무도", "남의 생일은 다 챙기고", "오는 길엔 아무 말도 안 했죠",
  "제일 많이 웃고, 집에 오는 길", "고맙다는 말에 일을 더", "어디까지인지 먼저 물어요", "하나만 골라. 그건 처음부터"];
export const promptEchoes = (texts: string[]) => { const all = texts.join("\n"); return PROMPT_ECHOES.filter((x) => all.includes(x)); };

// ── W59 「임팩트」 규칙 — 종이·통장 이야기 · 해 숫자 · 괄호 농담 · 큰돈이 들어오는 해 · 겹친 문장 ─────────
/** 종이·통장 이야기 문장. 전 판은 A 238문장 중 77문장이 이 이야기였다(12/23 실측). 「적어도」·「기록적」은 빼고 잡는다. */
export const PAPER_RE = /계약서|서류|문서|통장|카드값|카드 내역|영수증|명세서|(?<!답)장부|파일|도장|가계부|엑셀|적어 (?:두|둬|놓|봐)|적어(?:두|둬|놔)|종이에/;
const sentencesOf = (texts: string[]) => texts.flatMap((t) => (t ?? "").split(/(?<=[.?!…])\s+|\n+/)).map((x) => x.trim()).filter(Boolean);
export const paperSentences = (texts: string[]) => sentencesOf(texts).filter((x) => PAPER_RE.test(x));
/** 괄호 농담 「(...)」 「(?)」 */
export const PAREN_JOKE = /\((?:\.{2,}|…+|\?+|웃음|농담)\)/;
/** 직업을 정해 놓고 쓰는 말 — 손님 직업은 모른다(52세 손님에게 「팀장이…」가 나왔다) */
export const JOB_RE = /팀장|부장님|과장님|상사|대리님|회식|퇴근 버스/;
/** 「큰돈」을 가장 큰 해가 아닌 다른 해에 붙인 문장 */
export function wrongMoneyYear(texts: string[], best: number | null | undefined): string[] {
  if (!best) return [];
  return sentencesOf(texts).filter((x) => /큰돈|돈이 (?:제일|가장) 크게|(?:제일|가장) 큰 돈|돈이 크게/.test(x))
    .filter((x) => { const ys = [...x.matchAll(/(20\d\d)년/g)].map((m) => Number(m[1])); return ys.length > 0 && !ys.includes(best); });
}
const normSentence = (x: string) => x.replace(/[^가-힣0-9a-zA-Z]/g, "");
/** 한 장 자세히 보기 안에서 같은 문장이 또 나오면 뒤엣것을 지운다(A 실측: 1장 「맡는 범위를 먼저 말해요」 두 번). 코드가 지우고, 짧아지면 분량 검사가 다시 쓰게 한다. */
export function dropRepeats(paras: string[]): string[] {
  const seen: Set<string>[] = [];
  const grams = (x: string) => { const g = new Set<string>(); for (let i = 0; i + 2 <= x.length; i++) g.add(x.slice(i, i + 2)); return g; };
  return paras.map((p) => p.split(/(?<=[.?!…]["”]?)\s+/).filter((x) => {
    const n = normSentence(x);
    if (n.length < 8) return true;
    const g = grams(n);
    const dup = seen.some((o) => { let k = 0; for (const y of g) if (o.has(y)) k++; return k / Math.max(g.size, o.size) >= 0.82; });
    if (!dup) seen.push(g);
    return !dup;
  }).join(" ")).filter(Boolean);
}
/** 장 하나의 W59 규칙(다시 쓰기 대상) */
export function impactIssues(c: GradeChapter, f: GradeFacts): string[] {
  const where = `${c.no}장`;
  const hard: string[] = [];
  const binderSays = f.binder ? [...f.binder.says, f.binder.first, f.binder.dont] : [];
  const texts = [...c.bubbles.map((b) => b.text), c.one_line, c.jikeon, ...c.detail, c.next, ...extraTexts(c)]
    .map((t) => binderSays.reduce((x, s) => x.split(s).join(""), t));
  const paper = paperSentences(texts);
  const max = PAPER_MAX[c.no] ?? 0;
  if (paper.length > max) hard.push(`${where} 종이·통장 이야기 ${paper.length}문장(${max ? `${max}문장까지` : "금지"}) — 버리고 겪은 일이나 몸으로 하는 일로: ${paper.slice(0, 3).map((x) => x.slice(0, 22)).join(" / ")}`);
  const all = texts.join("\n");
  const years = [...all.matchAll(/20\d\d년/g)].map((m) => m[0]);
  if (!(YEAR_CHAPTERS as readonly number[]).includes(c.no)) {
    if (years.length > 2) hard.push(`${where} 해 숫자 ${years.length}번(이 장은 한 번까지) — 「그해」도 말고 겪은 일로`);
  } else {
    const n = new Map<string, number>();
    for (const y of years) n.set(y, (n.get(y) ?? 0) + 1);
    const cap = c.no === 6 || c.no === 11 ? 8 : 5; // 6·11장은 달마다 해가 붙는다
    const over = [...n].filter(([, k]) => k > cap);
    if (over.length) hard.push(`${where} 「${over[0][0]}」 ${over[0][1]}번(${cap}번까지) — 두 번째부터 「그해」 「그때」로`);
  }
  if (PAREN_JOKE.test(all)) hard.push(`${where} 괄호 농담 「(...)」 「(?)」`);
  const job = JOB_RE.exec(all);
  if (job) hard.push(`${where} 직업을 정해 놓고 쓴 말 「${job[0]}」 — 직업은 모른다`);
  const wrong = wrongMoneyYear(texts, f.wealth.best?.year);
  if (wrong.length) hard.push(`${where} 「큰돈」은 ${f.wealth.best!.year}년에만: ${wrong[0].slice(0, 30)}`);
  if (c.no === 4 && f.wealth.best && !c.one_line.includes(`${f.wealth.best.year}년`)) hard.push(`${where} 한 줄 결론에 가장 큰돈이 들어오는 해(${f.wealth.best.year}년) 빠짐`);
  if (c.no === 15 && !c.one_line.includes(`${f.person.focusYear}년`)) hard.push(`${where} 한 줄 결론에 ${f.person.focusYear}년 빠짐`);
  if (c.no === 5) {
    const leak = f.wealth.leakYears.map((y) => y.year);
    const said = [...c.one_line.matchAll(/(20\d\d)년/g)].map((m) => Number(m[1]));
    if (leak.length ? !said.some((y) => leak.includes(y)) : said.length > 0) {
      hard.push(`${where} 한 줄 결론: ${leak.length ? `조심할 해(${leak.join("·")}년)를 넣는다` : "조심할 해가 없는 손님이라 해를 쓰지 않고 새는 버릇으로 쓴다"}`);
    }
  }
  // 「~했을 거예요」로 흐리면 맞힌 느낌이 안 난다 · 「~가 아니에요. ~예요」도 뒤집기다(1차 시험에서 장마다 두세 번)
  const body = c.detail.map(withoutQuotes).join(" ");
  const maybe = body.match(/을 거예요|겠죠|겠지요|을 거고요|을지도/g)?.length ?? 0;
  if (maybe > 2) hard.push(`${where} 「~했을 거예요·~겠죠」 ${maybe}번(1번까지) — 「~했죠」 「~했어요」로 딱 잘라 말하기`);
  const nots = body.match(/아니에요|아니었어요|아니거든요/g)?.length ?? 0;
  if (nots > 1) hard.push(`${where} 「~가 아니에요」 ${nots}번(1번까지) — 아닌 말은 빼고 맞는 말만`);
  // 2차 시험(12/23): 「네 몫을 잡아」 「맡은 자리」가 한 권에 60번 넘게 나와 무슨 말인지 흐려졌다
  const share = all.match(/몫/g)?.length ?? 0;
  if (share > 2) hard.push(`${where} 「몫」 ${share}번(한 번까지) — 무엇인지 바로 쓰기`);
  const seat = all.match(/자리(?!에서 일어)/g)?.length ?? 0;
  if (seat > 5) hard.push(`${where} 「자리」 ${seat}번(세 번까지) — 무엇인지 바로 쓰기`);
  for (const slot of [1, 2, 3]) if (!c.bubbles.some((b) => b.slot === slot && b.speaker === "dosa")) hard.push(`${where} ${slot}번 그림 칸에 도사 말풍선 없음(칸이 빈다)`);
  const asks = c.bubbles.filter((b) => b.speaker === "dosa" && /(?:잖아|아냐|아니야|맞지|그렇지|지)[?？]?[.]?$/.test(b.text.trim()) && /잖아|[?？]|맞지|그렇지/.test(b.text)).length;
  if (asks >= 3) hard.push(`${where} 확인받는 말(~잖아·~아냐?) ${asks}개 — 단정하는 말로`);
  return hard;
}
/** 따옴표 안 대사(남이 한 말)를 뺀 글 — 대사 속 반말·물음표는 본문 말투 검사에서 보지 않는다. */
export const withoutQuotes = (t: string) => t.replace(/"[^"\n]{0,120}"|“[^”\n]{0,120}”|「[^」\n]{0,120}」/g, "");
/** 자세히 보기에 남이 한 말(따옴표 대사)이 몇 줄인가 */
export const quoteCount = (paras: string[]) => paras.join("\n").match(/"[^"\n]{2,120}"|“[^”\n]{2,120}”/g)?.length ?? 0;

/** 칸 하나(where)의 말투 검사 — 용어는 hard, 굳은 말은 1개 warn · 2개부터 hard(다시 쓰기, 저장은 막지 않음) */
export function voiceIssues(texts: string[], where: string, opts: { jargon?: boolean } = {}): CheckResult {
  const hard: string[] = [];
  const warn: string[] = [];
  if (opts.jargon !== false) {
    const j = jargonIn(texts.join("\n"));
    if (j.length) hard.push(`${where} 사주 용어: ${j.slice(0, 4).join("·")}`);
  }
  const s = stiffIn(texts);
  if (s.length >= 2) hard.push(`${where} 굳은 말 ${s.length}개: ${[...new Set(s)].slice(0, 4).join("·")}`);
  else if (s.length === 1) warn.push(`${where} 굳은 말: ${s[0]}`);
  return { hard, warn };
}
/** 「2027년 4월」처럼 해·달을 함께 쓴 곳이 사실 묶음 12달 안의 달인가 */
export function monthsOutside(text: string, f: GradeFacts): string[] {
  const ok = new Set(f.months.map((m) => `${m.year}-${m.month}`));
  if (!ok.size) return [];
  return [...text.matchAll(/(20\d\d)년\s?(\d{1,2})월/g)].filter((m) => !ok.has(`${m[1]}-${Number(m[2])}`)).map((m) => m[0]);
}
/** 멈출 일(끊어·하지 않아요·멈춰 …)에 추진 달을 쓴 짧은 문장 — 12/22 최종 A 9장 「2027년 6월과 7월엔 보증과 빌려주기를 끊어」(6·7월은 대길·추진) */
export function pushMonthOnStop(texts: string[], f: GradeFacts): string[] {
  const push = new Set(f.months.filter((m) => m.cls === "추진").map((m) => `${m.year}-${m.month}`));
  const STOP = /멈춰|멈추|끊어|끊고|하지 않|않아요|말아|지 마|미뤄|서두르지/;
  const out: string[] = [];
  for (const t of texts) for (const sen of t.split(/(?<=[.!?。])\s+/)) {
    const y = sen.match(/(20\d\d)년/);
    if (!y || !STOP.test(sen)) continue;
    const hit = [...sen.matchAll(/(\d{1,2})월/g)].some((m) => push.has(`${y[1]}-${Number(m[1])}`));
    if (hit) out.push(sen.slice(0, 30));
  }
  return out;
}
/** 「그럼 언제예요?」처럼 되묻기만 하는 손님 말풍선 */
export const isReask = (t: string) => /[?？]$/.test(t.trim()) && /^(그럼|그러면|그래서|언제|어떤|어떻게|뭘|무엇|왜|어디)/.test(t.trim()) && t.trim().length <= 22;

/** 「그래서 이렇게」·★장 덧칸에서 AI가 쓴 글 */
export function extraTexts(c: Pick<GradeChapter, "todo" | "extra">): string[] {
  const out: string[] = [];
  if (c.todo) out.push(...c.todo.do, c.todo.dont);
  const x = c.extra;
  if (x?.kind === "yearPlan") out.push(...x.items.map((i) => i.act));
  if (x?.kind === "stops") out.push(...x.items);
  if (x?.kind === "steps") out.push(x.goal, ...x.items.map((i) => i.what));
  return out.filter(Boolean);
}

/** W50 — 밧줄 그림을 안 쓰기로 해서 10·11장에 남으면 안 되는 줄·밧줄 비유(「한 줄」「줄이다」 같은 말은 안 걸리게) */
export const ROPE_WORDS = /밧줄|동아줄|줄을\s?(?:쥔|쥐|잡|당기|당긴|풀)|줄\s?(?:푸는|풀어|풀리|풀면)|(?<![가-힣])묶(?:여|인|어|었|는)|쥔\s?사람|옭아/;
/** 장 하나에서 AI가 쓴 글 전부(말풍선·한 줄·직언·자세히·예고·덧칸) */
export const chapterText = (c: Pick<GradeChapter, "bubbles" | "one_line" | "jikeon" | "detail" | "next"> & Partial<Pick<GradeChapter, "todo" | "extra">>) =>
  [...c.bubbles.map((b) => b.text), c.one_line, c.jikeon, ...c.detail, c.next, ...extraTexts(c)].join("\n");

/** 장 하나의 글자 수 — 말풍선 + 한 줄 + 직언 + 세 줄·덧칸 + 자세히 보기 + 예고(카드·제목·해·달 이름은 코드 글이라 빼고 센다) */
export const chapterChars = (c: Pick<GradeChapter, "bubbles" | "one_line" | "jikeon" | "detail" | "next"> & Partial<Pick<GradeChapter, "todo" | "extra">>) =>
  sum(c.bubbles.map((b) => b.text)) + c.one_line.length + c.jikeon.length + sum(c.detail) + c.next.length + sum(extraTexts(c));

/** 결과지 전체 글자 수(AI가 쓴 글만). 요약표·검사가 같은 셈을 쓴다. */
export function totalChars(r: Pick<GradePaidResult, "skim" | "intro" | "secrets" | "parts" | "letter" | "why">): number {
  return (r.why ? sum([r.why.hit, r.why.reason, r.why.turn]) : 0) + sum(r.skim.map((s) => s.text)) + sum(r.intro.bubbles.map((b) => b.text))
    + r.secrets.reduce((n, s) => n + s.dosa.length + s.body.length, 0)
    + r.parts.reduce((n, p) => n + p.chapters.reduce((m, c) => m + chapterChars(c), 0), 0)
    + r.letter.body.length;
}

/** 전체 분량 검사 — 1만 자 미만은 hard(12/22 형님 결정), 상한 넘침은 경고. */
export function checkTotal(chars: number): CheckResult {
  return {
    hard: chars < LIMITS.total[0] ? [`전체 ${chars}자 < 하한 ${LIMITS.total[0]}자`] : [],
    warn: chars > LIMITS.total[1] ? [`전체 ${chars}자 > 목표 상한 ${LIMITS.total[1]}자`] : [],
  };
}

// ── 숫자 ──────────────────────────────────────────────
type NumberBook = { tokens: Set<string>; years: Set<string>; byUnit: Map<string, Set<string>>; ageDecades: Set<number> };

/** 사실 묶음 글에서 허용 숫자를 뽑는다(단위별). */
export function numberBook(factsText: string): NumberBook {
  const tokens = new Set<string>();
  const years = new Set<string>();
  const byUnit = new Map<string, Set<string>>();
  const add = (u: string, n: string) => { if (!byUnit.has(u)) byUnit.set(u, new Set()); byUnit.get(u)!.add(n); };
  for (const m of factsText.matchAll(/\d+(?:\.\d+)?/g)) {
    tokens.add(m[0]);
    if (/^(19|20)\d\d$/.test(m[0])) years.add(m[0]);
  }
  for (const m of factsText.matchAll(/(\d+(?:\.\d+)?)\s?(점|%|세|개|단계|글자|년)/g)) add(m[2], m[1]);
  for (const m of factsText.matchAll(/(\d+)\s?~\s?(\d+)\s?(세|년)/g)) { add(m[3], m[1]); add(m[3], m[2]); }
  const ages = [...(byUnit.get("세") ?? [])].map(Number);
  const ageDecades = new Set(ages.map((a) => Math.floor(a / 10) * 10));
  return { tokens, years, byUnit, ageDecades };
}

const LIFE_UNITS = /^(분|시간|일|주|주일|달|개월|번|가지|줄|장|회|잔|번째|층|쪽|권|걸음|칸|문장|글자|명이서)/;

/** 사실 묶음 밖 숫자 — 문장 조각마다 검사한다. */
export function strayNumbers(text: string, book: NumberBook): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/(\d+(?:\.\d+)?)(\s?)([가-힣%~]{0,3})/g)) {
    const n = m[1];
    const rest = m[3] ?? "";
    const at = text.slice(Math.max(0, (m.index ?? 0) - 6), (m.index ?? 0) + n.length + 4);
    const v = Number(n);
    const unitOk = (u: string) => book.byUnit.get(u)?.has(n) ?? false;
    let ok: boolean;
    if (/^(19|20)\d\d$/.test(n)) ok = book.years.has(n);
    else if (rest.startsWith("%")) ok = unitOk("%");
    else if (rest.startsWith("점")) ok = unitOk("점");
    else if (rest.startsWith("세")) ok = unitOk("세");
    else if (rest.startsWith("단계")) ok = unitOk("단계");
    else if (rest.startsWith("개월")) ok = v <= 12;
    else if (rest.startsWith("개")) ok = unitOk("개") || v <= 3;
    else if (rest.startsWith("글자")) ok = unitOk("글자") || unitOk("개");
    else if (rest.startsWith("대") && !rest.startsWith("대운")) ok = v % 10 === 0 && book.ageDecades.has(v);
    else if (rest.startsWith("년")) ok = v <= 12 || unitOk("년");
    else if (rest.startsWith("월")) ok = v >= 1 && v <= 12;
    else if (/^(명|배|만|천|억|원|위|등)/.test(rest)) ok = false;
    else if (LIFE_UNITS.test(rest)) ok = v <= 30;
    else if (rest.startsWith("~")) ok = v <= 12 || book.tokens.has(n);
    else ok = v <= 12 || book.tokens.has(n);
    if (!ok) out.push(`${n}${rest.slice(0, 2)} (…${at}…)`);
  }
  return out;
}

const OH = ["목", "화", "토", "금", "수"];
const SIP_DETAIL = ["비견", "겁재", "식신", "상관", "편재", "정재", "편관", "정관", "편인", "정인"];

/** 이름 붙은 값 대조 — 숫자는 사실 묶음에 있어도 엉뚱한 이름에 붙으면 틀린다(「재성 3개」인데 실제 0개). */
export function labeledMismatches(text: string, f: GradeFacts): string[] {
  const out: string[] = [];
  const expect = (label: string, got: string, want: number | string) => {
    if (String(want) !== got) out.push(`${label} ${got} → 사실은 ${want}`);
  };
  for (const o of OH) {
    const want = f.ohaeng.find((x) => x.ko === o)?.count ?? 0;
    const re = new RegExp(`(?<![가-힣])${o}(?:\\([木火土金水]\\))?(?:\\s?기운)?(?:이|가|은|는)?\\s?(\\d+)\\s?(?:개|글자)`, "g");
    for (const m of text.matchAll(re)) expect(`${o}`, m[1], want);
  }
  for (const g of f.sipseong.groups) {
    const re = new RegExp(`${g.label}(?:이|가|은|는)?\\s?(\\d+)\\s?개`, "g");
    for (const m of text.matchAll(re)) expect(g.label, m[1], g.count);
  }
  for (const d of SIP_DETAIL) {
    const want = f.sipseong.detail.find((x) => x.label === d)?.count ?? 0;
    const re = new RegExp(`${d}(?:이|가|은|는)?\\s?(\\d+)\\s?개`, "g");
    for (const m of text.matchAll(re)) expect(d, m[1], want);
  }
  for (const p of f.potential) {
    const re = new RegExp(`${p.label}[^0-9.\\n]{0,8}?(\\d+)\\s?점`, "g");
    for (const m of text.matchAll(re)) expect(p.label, m[1], p.score);
  }
  // W26 — 총점은 무료 「총 잠재력」 하나. 원국 지표 총점·상위 %는 사실 묶음에 없다(무료 화면에 없는 숫자).
  for (const m of text.matchAll(/(?:총점|원국 지표|총 잠재력)[^0-9\n]{0,8}?(\d+)\s?점/g)) expect("총 잠재력", m[1], f.grade.totalPotential ?? -1);
  const pcts = new Set(f.potential.filter((p) => p.percent).map((p) => String(p.percent)));
  for (const m of text.matchAll(/상위\s?(\d+(?:\.\d+)?)\s?%/g)) if (!pcts.has(m[1])) out.push(`상위 ${m[1]}% → 사실 묶음에 없는 퍼센트`);
  for (const s of f.sinsal) {
    const re = new RegExp(`${s.name}(?:이|가|은|는)?\\s?(\\d+)\\s?개`, "g");
    for (const m of text.matchAll(re)) expect(s.name, m[1], s.count);
  }
  if (f.yongsin) {
    for (const m of text.matchAll(/용신(?:은|이|인)?\s?(목|화|토|금|수)(?![가-힣])/g)) expect("용신", m[1], f.yongsin.ko);
  }
  return out;
}

// ── 말투 ──────────────────────────────────────────────
const POLITE_END = /(세요|어요|아요|해요|에요|예요|입니다|습니다|십시오)[.?!…]*["”']?$/;
const BODY_END = /(요|다|죠|까)[.?!…]*["”')]?$/;
const GUEST_END = /(요|죠|구나|네요|데요|까요)[.?!…~]*$/;

/** 말풍선 말투 — 도사 존댓말은 2개부터 hard, 손님 반말은 warn */
export function bubbleTone(bubbles: Bubble[], where: string): CheckResult {
  const hard: string[] = [];
  const warn: string[] = [];
  const dosaPolite = bubbles.filter((b) => b.speaker === "dosa" && POLITE_END.test(b.text.trim()));
  if (dosaPolite.length) (dosaPolite.length >= 2 ? hard : warn).push(`${where} 도사 존댓말 ${dosaPolite.length}개: …${dosaPolite[0].text.slice(-14)}`);
  for (const b of bubbles.filter((x) => x.speaker === "guest")) {
    if (!GUEST_END.test(b.text.trim().replace(/…+$/, ""))) warn.push(`${where} 손님 끝맺음: …${b.text.slice(-12)}`);
  }
  return { hard, warn };
}

/** 습니다체 끝맺음(12/22 형님: 유료 본문은 해요체 하나) — 「~습니다·~합니다·~입니다·~됩니까」 */
const FORMAL_END = /(니다|니까)[.?!…]*["”')]?$/;
export function formalSentences(texts: string[]): string[] {
  return texts.flatMap((t) => withoutQuotes(t ?? "").split(/(?<=[.?!])\s+/)).map((s) => s.trim())
    .filter((s) => FORMAL_END.test(s) && !/하니까[.?!…]*["”')]?$|으니까[.?!…]*["”')]?$/.test(s));
}

/** 다시 써도 한두 문장씩 남는 습니다체를 코드가 해요체로 — 꼴이 정해진 것만(나머지는 검사에 그대로 걸린다). */
const FORMAL_TO_HAEYO: [RegExp, string][] = [
  [/겁니다(?=[.!…]|$)/g, "거예요"], [/합니다(?=[.!…]|$)/g, "해요"], [/됩니다(?=[.!…]|$)/g, "돼요"], [/갑니다(?=[.!…]|$)/g, "가요"],
  [/옵니다(?=[.!…]|$)/g, "와요"], [/납니다(?=[.!…]|$)/g, "나요"], [/봅니다(?=[.!…]|$)/g, "봐요"], [/([있없했었았였겠])습니다(?=[.!…]|$)/g, "$1어요"],
];
export const toHaeyo = (t: string) => FORMAL_TO_HAEYO.reduce((s, [re, to]) => s.replace(re, to), t);
/** 결핍은 「부족한」으로만(형님 12/5) — 다시 써도 「모자라서」가 남아 코드가 바꾼다. */
export const lackWord = (t: string) => t.replace(/모자라(?=[서지도요]|$)/g, "부족해").replace(/부족해지 /g, "부족하지 ").replace(/모자랐/g, "부족했").replace(/모자란/g, "부족한");
/** 15장 한 줄 결론이 「8월에 …」처럼 달로만 열리면 기준 해를 앞에 붙인다(3차 A 실측 — 요약 칸에 해 없이 떠서 언제인지 알 수 없었다). */
export const withFocusYear = (t: string, year: number) => (/20\d\d년/.test(t) || !/^\d{1,2}월/.test(t) ? t : `${year}년 ${t}`);

/** 존댓말 본문(자세히 보기·잠긴 풀이 본문) — 반말 2인칭이 두 문단 이상이면 hard · 습니다체 한 문장이라도 hard */
export function bodyTone(paras: string[], where: string): CheckResult {
  const hard: string[] = [];
  const warn: string[] = [];
  let banmal = 0;
  paras.forEach((raw, i) => {
    const b = withoutQuotes(raw); // W33 — 남이 한 말(따옴표)은 반말이어도 본문 말투로 치지 않는다
    for (const sentence of b.split(/(?<=[.?!])\s+/)) {
      const t = sentence.trim().replace(/\((?:\.\.\.|…|\?)\)(?=[.?!…]*$)/, ""); // 「~해요(...).」 김빼기 괄호는 끝맺음으로 본다
      if (t && !BODY_END.test(t)) warn.push(`${where} 본문${i + 1} 끝맺음: …${t.slice(-14)}`);
    }
    if (/(^|\s)(네|너|넌|너는|너한테|니가)\s/.test(b)) banmal++;
  });
  if (banmal) (banmal >= 2 ? hard : warn).push(`${where} 본문에 반말 2인칭(네·너) ${banmal}문단`);
  const formal = formalSentences(paras);
  if (formal.length) hard.push(`${where} 습니다체 ${formal.length}문장 — 해요체로: …${formal[0].slice(-14)}`);
  return { hard, warn };
}

// ── 공통 글 검사 ──────────────────────────────────────
export function textIssues(texts: string[], f: GradeFacts, book: NumberBook, where: string): CheckResult {
  const hard: string[] = [];
  const warn: string[] = [];
  const all = texts.join("\n");
  for (const w of BANNED) if (all.includes(w)) hard.push(`${where} 금지어 「${w}」`);
  if (/\d+\s?명\s?중|\d+\s?%의\s?(사람|분|손님)/.test(all)) hard.push(`${where} 통계처럼 보이는 문장`);
  if (/당신/.test(all)) hard.push(`${where} 「당신」 호칭`);
  const stray = texts.flatMap((t) => strayNumbers(t, book));
  if (stray.length) hard.push(`${where} 사실 묶음 밖 숫자: ${stray.slice(0, 4).join(" / ")}`);
  const mism = labeledMismatches(all, f);
  if (mism.length) hard.push(`${where} 값 불일치: ${mism.slice(0, 4).join(" / ")}`);
  // 공용 가족 단정 검사(quality-gate)는 「아들」을 낱말 경계 없이 찾아서 「받아들여·알아들을」 같은 동사에도 걸린다
  // (W10 재생성 실측: 도사의 편지가 「…새로운 흐름을 받아들여」로 pending). v3 검사에서만 그 동사를 가린 뒤 넘긴다.
  // 「큰아들이」처럼 진짜 가족 낱말은 그대로 걸린다.
  // W70 가족 풀이 — 읽는 사람에게 풀이 주인을 부르는 관계 낱말(아들·딸·남편·아내)은 단정이 아니다. 그 낱말만 가리고 넘긴다.
  const relWord = f.family?.relation ? FAMILY_RELATION_KO[f.family.relation] : "";
  const fam = findFamilyAssertions((relWord ? all.split(relWord).join("이 사람") : all).replace(VERB_ADEUL, "$1아드"));
  if (fam.length) hard.push(`${where} 가족 단정: ${fam[0].slice(0, 30)}`);
  if (f.person.timeUnknown && /시주|태어난 시[간각]이? ?(이|가|은|는)? ?[가-힣]*(말해|보여)/.test(all)) warn.push(`${where} 시간 모름인데 시주 언급`);
  return { hard, warn };
}

function bubbleShape(bubbles: Bubble[], where: string, range: readonly [number, number]): CheckResult {
  const hard: string[] = [];
  const warn: string[] = [];
  if (bubbles.length < range[0] || bubbles.length > range[1]) hard.push(`${where} 말풍선 ${bubbles.length}개(${range[0]}~${range[1]})`);
  for (const b of bubbles) if (b.text.length > LIMITS.bubble.max) hard.push(`${where} 말풍선 ${b.text.length}자 > ${LIMITS.bubble.max}: ${b.text.slice(0, 16)}…`);
  const guests = bubbles.filter((b) => b.speaker === "guest").length;
  if (!bubbles.some((b) => b.speaker === "dosa")) hard.push(`${where} 도사 말풍선 없음`);
  if (guests === 0) warn.push(`${where} 손님 반응 없음`);
  if (guests > 1) warn.push(`${where} 손님 반응 ${guests}개(1개 권장)`);
  return { hard, warn };
}

export function checkChapter(c: GradeChapter, f: GradeFacts, book: NumberBook): CheckResult {
  const where = `${c.no}장`;
  const shape = bubbleShape(c.bubbles, where, LIMITS.bubbles);
  const hard = [...shape.hard];
  const warn = [...shape.warn];
  const detail = sum(c.detail);
  const deep = isDeep(c.no);
  const lim = deep ? LIMITS.deep : LIMITS.detail;
  const paras: [number, number] = deep ? [3, 4] : [2, 2];
  if (c.detail.length < paras[0] || c.detail.length > paras[1]) (c.detail.length < 1 || c.detail.length > paras[1] + 1 ? hard : warn).push(`${where} 자세히 보기 ${c.detail.length}문단(${paras[0]}${paras[1] > paras[0] ? `~${paras[1]}` : ""})`);
  if (detail < lim.min) hard.push(`${where} 자세히 보기 ${detail}자 < 하한 ${lim.min}`);
  else if (detail > lim.max) hard.push(`${where} 자세히 보기 ${detail}자 > 상한 ${lim.max}`);
  else if (detail < lim.target[0] || detail > lim.target[1]) warn.push(`${where} 자세히 보기 ${detail}자(목표 ${lim.target[0]}~${lim.target[1]})`);
  // W15 「그래서 이렇게」 세 줄 — 빠지면 다시 쓴다(「없음」으로 끝내지 않는다: 그 말은 생성기에서 pending 신호다)
  if (hasTodo(c.no)) {
    const t = c.todo;
    if (!t || t.do.filter(Boolean).length < 2 || !t.dont) hard.push(`${where} 그래서 이렇게 세 줄 빠짐`);
    else for (const line of [...t.do, t.dont]) {
      if (line.length > LIMITS.todo.max) hard.push(`${where} 그래서 이렇게 ${line.length}자 > ${LIMITS.todo.max}: ${line.slice(0, 14)}…`);
      else if (line.length < LIMITS.todo.min || line.length > LIMITS.todo.target[1]) warn.push(`${where} 그래서 이렇게 ${line.length}자(목표 ${LIMITS.todo.target[0]}~${LIMITS.todo.target[1]})`);
    }
  }
  if (c.no === 4 && c.extra?.kind === "yearPlan" && c.extra.items.some((i) => !i.act)) hard.push(`${where} 해마다 할 일 빠짐`);
  if (c.no === 4 && c.extra?.kind !== "yearPlan" && f.years.length) hard.push(`${where} 해마다 할 일 빠짐`);
  if (c.no === 5 && (c.extra?.kind !== "stops" || c.extra.items.length < 3)) hard.push(`${where} 멈출 제안 3가지 빠짐`);
  if (c.no === 15 && (c.extra?.kind !== "steps" || !c.extra.goal || c.extra.items.length < 3)) hard.push(`${where} 달별 순서 3단계 빠짐`);
  // W49·W50 — 10장 「네 앞을 막은 사람」(코드 유형) · 5장 멈출 제안이 그 사람이 자주 하는 말과 겹치면 다시 쓴다
  if (c.no === 10 && c.extra?.kind !== "binder") hard.push(`${where} 네 앞을 막은 사람 빠짐`);
  if (c.no === 5 && c.extra?.kind === "stops") {
    const hit = c.extra.items.map((t) => [t, binderOverlap(t, f.binder)] as const).find(([, h]) => h);
    if (hit) hard.push(`${where} 멈출 제안이 10장 「네 앞을 막은 사람」 말과 겹침(「${hit[1]}」): ${hit[0].slice(0, 20)}`);
  }
  // W50 — 밧줄 그림을 안 쓰기로 해서 10·11장 글에 줄·밧줄 비유가 남으면 다시 쓴다
  const rope = c.no === 10 || c.no === 11 ? ROPE_WORDS.exec(chapterText(c)) : null;
  if (rope) hard.push(`${where} 줄·밧줄 비유(「${rope[0]}」) — 「네 앞을 막은 사람」 말로`);
  if ((DATED_ONE_LINE as readonly number[]).includes(c.no) && !(c.no === 5 && !f.wealth.leakYears.length) && c.one_line && !/\d/.test(c.one_line)) hard.push(`${where} 한 줄 결론에 해·달 숫자 빠짐`);
  if (c.jikeon && (DATED_ONE_LINE as readonly number[]).includes(c.no) && !/\d/.test(c.jikeon)) warn.push(`${where} 직언에 해·달 없음`);
  if (!c.one_line) hard.push(`${where} 한 줄 결론 없음`);
  else if (c.one_line.length > LIMITS.oneLine.max) hard.push(`${where} 한 줄 결론 ${c.one_line.length}자 > ${LIMITS.oneLine.max}`);
  if (!c.jikeon || c.jikeon.length < LIMITS.jikeon.min) hard.push(`${where} 직언 없음·짧음`);
  else if (c.jikeon.length > LIMITS.jikeon.max) hard.push(`${where} 직언 ${c.jikeon.length}자 > ${LIMITS.jikeon.max}`);
  if (!c.next) hard.push(`${where} 다음 장 예고 없음`);
  else if (c.next.length > LIMITS.next.max) warn.push(`${where} 예고 ${c.next.length}자`);
  const joined = c.detail.join("\n");
  const missingBold = c.bold.filter((b) => !joined.includes(b));
  if (missingBold.length) hard.push(`${where} 굵게 낱말이 본문에 없음: ${missingBold.slice(0, 2).join(", ")}`);
  if (c.bold.length < 1 || c.bold.length > 5) warn.push(`${where} 굵게 ${c.bold.length}개(2~3)`);
  if (!c.card) hard.push(`${where} 데이터 카드 없음`);
  if (POLITE_END.test(c.jikeon.trim())) warn.push(`${where} 직언이 존댓말: …${c.jikeon.slice(-12)}`);
  // W70 가족 풀이 — 장마다 끝 「해 줄 한 가지」 한 줄(본인 풀이엔 없다)
  if (f.family) {
    if (!c.help) hard.push(`${where} 곁에서 해 줄 한 가지(help) 빠짐`);
    else if (c.help.length < 8 || c.help.length > 60) hard.push(`${where} 해 줄 한 가지 ${c.help.length}자(14~36)`);
  }
  const ex = [...extraTexts(c), ...(f.family && c.help ? [c.help] : [])];
  const t = textIssues([...c.bubbles.map((b) => b.text), c.one_line, c.jikeon, ...c.detail, c.next, ...ex], f, book, where);
  // W33 「사람 결」 — 뒤집기 2번부터 다시 쓰기, 1번은 경고(W59: 남이 한 말은 어울릴 때만 — 억지로 붙은 대사가 많아 경고를 뺐다)
  const flips = flipCount([...c.bubbles.map((b) => b.text), c.one_line, c.jikeon, ...c.detail, c.next, ...ex]);
  if (flips >= 2) hard.push(`${where} 「~가 아니라」 뒤집기 ${flips}번(장마다 1번까지) — 숫자·물건·남이 한 말로 바로 말하기`);
  else if (flips === 1) warn.push(`${where} 「~가 아니라」 뒤집기 1번`);
  const echo = promptEchoes([...c.bubbles.map((b) => b.text), c.one_line, c.jikeon, ...c.detail, c.next, ...ex]);
  if (echo.length) hard.push(`${where} 프롬프트 예시 문장 그대로: ${echo.join("·")} — 이 손님 생활로 새로 쓰기`);
  hard.push(...impactIssues(c, f));
  const bt = bubbleTone(c.bubbles, where);
  const dt = bodyTone(c.detail, where);
  const formalRest = formalSentences([c.one_line, c.next, ...(c.todo ? [...c.todo.do, c.todo.dont] : []), ...ex]);
  if (formalRest.length) dt.hard.push(`${where} 한 줄·세 줄·예고 습니다체 ${formalRest.length}문장 — 해요체로: …${formalRest[0].slice(-14)}`);
  // 말투 — 칸마다(말풍선 · 한 줄 · 직언 · 자세히 보기 · 세 줄과 덧칸)
  const voice = [
    voiceIssues(c.bubbles.map((b) => b.text), `${where} 말풍선`),
    voiceIssues([c.one_line], `${where} 한 줄 결론`),
    voiceIssues([c.jikeon], `${where} 직언`),
    voiceIssues(c.detail, `${where} 자세히 보기`),
    voiceIssues([...ex, c.next], `${where} 세 줄·덧칸`),
  ];
  const outside = monthsOutside([c.one_line, c.jikeon, ...c.detail, ...ex, ...c.bubbles.map((b) => b.text)].join("\n"), f);
  if (outside.length) hard.push(`${where} 사실 묶음 12달 밖의 달: ${[...new Set(outside)].slice(0, 3).join(", ")}`);
  const stopPush = pushMonthOnStop([c.one_line, c.jikeon, ...(c.todo ? [c.todo.dont] : []), ...c.bubbles.map((b) => b.text)], f);
  if (stopPush.length) warn.push(`${where} 멈출 일에 추진 달: ${stopPush[0]}`);
  return {
    hard: [...hard, ...t.hard, ...bt.hard, ...dt.hard, ...voice.flatMap((v) => v.hard)],
    warn: [...warn, ...t.warn, ...bt.warn, ...dt.warn, ...voice.flatMap((v) => v.warn)],
  };
}

/** 앞부분(바쁘면 여기만·들어가며·잠긴 풀이)과 편지 */
export function checkFront(
  r: Pick<GradePaidResult, "skim" | "intro" | "secrets" | "letter" | "why">,
  f: GradeFacts,
  book: NumberBook,
): CheckResult {
  const hard: string[] = [];
  const warn: string[] = [];
  if (r.skim.length !== 3 || r.skim.some((s) => !s.text)) hard.push(`바쁘면 여기만 ${r.skim.filter((s) => s.text).length}줄(3)`);
  for (const s of r.skim) if (s.text.length > LIMITS.skim.max) hard.push(`바쁘면 여기만 「${s.label}」 ${s.text.length}자 > ${LIMITS.skim.max}`);
  const ib = bubbleShape(r.intro.bubbles, "들어가며", [2, 4]);
  hard.push(...ib.hard); warn.push(...ib.warn);
  for (const s of r.secrets) {
    if (s.pending) { hard.push(`${s.label} 비어 있음`); continue; }
    const n = s.body.length;
    if (n < LIMITS.secret.min) hard.push(`${s.label} ${n}자 < 하한 ${LIMITS.secret.min}`);
    else if (n > LIMITS.secret.max) hard.push(`${s.label} ${n}자 > 상한 ${LIMITS.secret.max}`);
    else if (n < LIMITS.secret.target[0] || n > LIMITS.secret.target[1]) warn.push(`${s.label} ${n}자(목표 150~200)`);
    if (!s.dosa || s.dosa.length > 45) hard.push(`${s.label} 도사 한마디 ${s.dosa.length}자`);
    if (POLITE_END.test(s.dosa.trim())) warn.push(`${s.label} 도사 한마디가 존댓말`);
    const bt = bodyTone([s.body], s.label);
    hard.push(...bt.hard); warn.push(...bt.warn);
  }
  // W59 — 맨 위 「왜 남들보다 뒤처지는 것 같지?」의 답(새 결과만)
  if (r.why) {
    const w = [r.why.hit, r.why.reason, r.why.turn];
    if (w.some((x) => !x || x.length < LIMITS.why.min)) hard.push("왜 뒤처지는 것 같지 답이 비었거나 짧음(hit·reason·turn)");
    const long = w.find((x) => x.length > LIMITS.why.max);
    if (long) hard.push(`왜 뒤처지는 것 같지 ${long.length}자 > ${LIMITS.why.max}: ${long.slice(0, 16)}…`);
    const best = f.wealth.best?.year;
    if (best && r.why.turn && !r.why.turn.includes(`${best}년`)) hard.push(`왜 뒤처지는 것 같지 turn 에 ${best}년 빠짐`);
    if (w.some((x) => POLITE_END.test(x.trim()))) hard.push("왜 뒤처지는 것 같지는 도사 반말로");
    const v = voiceIssues(w, "왜 뒤처지는 것 같지");
    const t = textIssues(w, f, book, "왜 뒤처지는 것 같지");
    hard.push(...v.hard, ...t.hard); warn.push(...v.warn, ...t.warn);
  }
  {
    const texts = [...(r.why ? [r.why.hit, r.why.reason, r.why.turn] : []), ...r.intro.bubbles.map((b) => b.text), r.letter.body];
    const paper = paperSentences(texts);
    if (r.why && paper.length) hard.push(`앞부분·편지에 종이·통장 이야기 ${paper.length}문장: ${paper[0].slice(0, 24)}`);
    if (PAREN_JOKE.test(texts.join("\n"))) hard.push("앞부분·편지 괄호 농담 「(...)」 「(?)」");
    const job = JOB_RE.exec(texts.join("\n"));
    if (r.why && job) hard.push(`앞부분·편지에 직업을 정해 놓고 쓴 말 「${job[0]}」`);
    const wrong = wrongMoneyYear(texts, f.wealth.best?.year);
    if (r.why && wrong.length) hard.push(`앞부분·편지 「큰돈」은 ${f.wealth.best!.year}년에만: ${wrong[0].slice(0, 30)}`);
  }
  const skimFormal = formalSentences(r.skim.map((s) => s.text));
  if (skimFormal.length) hard.push(`바쁘면 여기만 습니다체 ${skimFormal.length}문장 — 해요체로`);
  const L = r.letter.body.length;
  if (L < LIMITS.letter.min) hard.push(`도사의 편지 ${L}자 < 하한 ${LIMITS.letter.min}`);
  else if (L > LIMITS.letter.max) hard.push(`도사의 편지 ${L}자 > 상한 ${LIMITS.letter.max}`);
  if (f.person.name !== "고객" && !r.letter.body.includes(f.person.name)) warn.push("도사의 편지에 손님 이름이 없음");
  if (POLITE_END.test(r.letter.body.trim())) warn.push("도사의 편지 끝이 존댓말");
  const bt = bubbleTone(r.intro.bubbles, "들어가며");
  hard.push(...bt.hard); warn.push(...bt.warn);
  // W15 — 바쁘면 여기만은 「해 + 행동」, 앞부분·편지는 사주 용어 금지(옛 잠긴 풀이 4종만 용어 허용 → 굳은 말만 본다 · W26부터 새 결과엔 없음)
  r.skim.forEach((s, i) => { if (s.text && !/\d/.test(s.text) && !(i === 1 && !f.wealth.leakYears.length)) hard.push(`바쁘면 여기만 「${s.label}」 해 숫자 빠짐`); });
  for (const v of [
    voiceIssues(r.skim.map((s) => s.text), "바쁘면 여기만"),
    voiceIssues(r.intro.bubbles.map((b) => b.text), "들어가며"),
    voiceIssues([r.letter.body], "도사의 편지"),
    ...r.secrets.map((s) => voiceIssues([s.body], s.label, { jargon: false })),
  ]) { hard.push(...v.hard); warn.push(...v.warn); }
  const frontFlips = flipCount([...r.skim.map((s) => s.text), ...r.intro.bubbles.map((b) => b.text), r.letter.body]);
  if (frontFlips >= 2) hard.push(`앞부분·편지 「~가 아니라」 뒤집기 ${frontFlips}번(1번까지)`);
  else if (frontFlips === 1) warn.push("앞부분·편지 「~가 아니라」 뒤집기 1번");
  const frontEcho = promptEchoes([...r.skim.map((s) => s.text), ...r.intro.bubbles.map((b) => b.text), ...r.secrets.flatMap((s) => [s.dosa, s.body]), r.letter.body]);
  if (frontEcho.length) hard.push(`앞부분·편지 프롬프트 예시 문장 그대로: ${frontEcho.join("·")}`);
  const t = textIssues([...r.skim.map((s) => s.text), ...r.intro.bubbles.map((b) => b.text), ...r.secrets.flatMap((s) => [s.dosa, s.body]), r.letter.body], f, book, "앞부분");
  return { hard: [...hard, ...t.hard], warn: [...warn, ...t.warn] };
}

/** 결과지 전체에서 같은 6글자 구절이 5번 넘게 나오면 warn(말버릇 반복). */
export function repeatedPhrases(texts: string[]): string[] {
  const grams = new Map<string, number>();
  for (const t of texts) {
    const seen = new Set<string>();
    for (let i = 0; i + 6 <= t.length; i++) {
      const g = t.slice(i, i + 6);
      if (g.trim() !== g || g.includes("  ") || !/[가-힣]/.test(g)) continue;
      seen.add(g);
    }
    for (const g of seen) grams.set(g, (grams.get(g) ?? 0) + 1);
  }
  return [...grams].filter(([, k]) => k >= 5).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([g, k]) => `「${g}」×${k}`);
}
