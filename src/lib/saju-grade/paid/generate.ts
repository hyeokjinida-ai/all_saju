// 사주 등급 유료 결과지 v3 — 생성기.
// 사실 묶음 → (앞부분 1콜 + 부별 5콜, 병렬) → 검사 → 걸린 장만 부별로 모아 다시 쓰기(최대 2바퀴, 호출 한도 안에서)
// → 끝내 숫자·금지어가 걸린 장은 「도사가 아직 이 장을 쓰고 있어요」(pending) — 복구 크론이 다시 채운다.
// DB 를 모른다. 저장은 store.ts, 주문 연결은 generate-result.ts 가 한다.
import { GRADE_BLOCKER_TITLE } from "@/lib/saju/grade-blocker-scene";
import { generateInterpretation, type LlmRequest, type LlmResponse, type LlmUsage } from "@/lib/saju/llm";
import { dosaFor } from "./art";
import { calendarCard, cardFor } from "./cards";
import { chapterChars, checkChapter, checkFront, checkTotal, dropRepeats, lackWord, toHaeyo, withFocusYear, flipCount, PAPER_RE, isReask, jargonIn, numberBook, repeatedPhrases, textIssues, totalChars, LIMITS, type CheckResult } from "./check";
import { factsBlock, type GradeFacts } from "./facts";
import { CHAPTER_PLANS, HOWTO_LINES, PART_HANJA, PART_SUB, PART_TITLES, SKIM_LINES, type ChapterPlan } from "./outline";
import { chaptersPrompt, frontPrompt, frontRewritePrompt, partPrompt, rewritePrompt, systemPrompt } from "./prompt";
import type { Bubble, GradeChapter, GradeExtra, GradeLetter, GradePaidResult, GradeSecret, GradeSkimLine, GradeTodo, GradeWhy } from "./types";
import { hasTodo, isDeep } from "./outline";
import { plainCopies, plainPhrases } from "./plain";
import { josa as fjosa } from "@/lib/saju-grade/family-voice";

export type LlmFn = (req: LlmRequest) => Promise<LlmResponse>;

export type UnitStat = { unit: string; round: number; ms: number; ok: boolean; error?: string; usage?: LlmUsage };
export type GenerateStats = {
  calls: number;
  rewrites: number; // 다시 쓰기로 보낸 장(앞부분 포함) 수의 합
  rewrittenUnits: string[]; // 다시 쓰기를 거친 장 이름
  pending: number;
  usage: LlmUsage;
  units: UnitStat[];
  check: CheckResult;
  chars: number;
  ms: number;
  model: string;
  provider: string;
};

const now = () => Date.now();
const str = (v: unknown, max = 600) => (typeof v === "string" ? v.replace(/==/g, "").trim().slice(0, max) : "");
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** 모델 응답 → JSON. 코드펜스·앞뒤 군말이 붙어도 첫 { ~ 끝 } 를 잘라 다시 본다. */
export function parseJson(text: string): Record<string, unknown> | null {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  for (const candidate of [t, t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)]) {
    try {
      const v = JSON.parse(candidate);
      if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
    } catch { /* 다음 후보 */ }
  }
  return null;
}

function normBubbles(v: unknown): Bubble[] {
  return arr(v).map((x, i) => {
    const o = rec(x);
    const sp = str(o.speaker ?? o.who);
    const speaker: Bubble["speaker"] = sp === "guest" || sp === "손님" ? "guest" : "dosa";
    const slotN = Number(o.slot);
    const slot = (slotN === 1 || slotN === 2 || slotN === 3 ? slotN : Math.min(3, Math.floor(i / 2) + 1)) as Bubble["slot"];
    return { slot, speaker, text: str(o.text, 120) };
  }).filter((b) => b.text);
}

function normParas(v: unknown): string[] {
  if (typeof v === "string") return v.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
  return arr(v).map((x) => str(x, 900)).filter(Boolean);
}

/** 「그래서 이렇게」 — do 2줄 + dont 1줄. 모양이 조금 달라도(배열 하나·문자열) 받아 준다. */
function normTodo(v: unknown): GradeTodo | undefined {
  const o = rec(v);
  const doRaw = arr(o.do ?? o.dos).map((x) => str(x, 80)).filter(Boolean);
  const dont = str(Array.isArray(o.dont) ? (o.dont as unknown[])[0] : (o.dont ?? o.dont_do), 80);
  if (!doRaw.length && !dont) return undefined;
  return { do: doRaw.slice(0, 2), dont };
}

/** ★장 덧칸 — 해·나이·길흉은 사실 묶음 값을 코드가 붙이고, AI 글(act·제안·단계)만 받는다. */
function buildExtra(no: number, o: Record<string, unknown>, f: GradeFacts): GradeExtra | undefined {
  if (no === 4 && f.years.length) {
    const acts = arr(o.years).map(rec);
    const top = new Set(f.wealth.topYears.map((t) => t.year));
    const leak = new Set(f.wealth.leakYears.map((t) => t.year));
    return {
      kind: "yearPlan", title: "앞으로 5년, 해마다 할 일",
      items: f.years.map((y, i) => ({
        year: y.year, age: y.age, verdict: y.verdict, tone: y.tone,
        ...(y.year === f.wealth.best?.year ? { best: true } : {}), // W59 — 가장 큰돈이 들어오는 해 하나(화면 꼬리표가 갈린다)
        tag: top.has(y.year) ? "돈이 크게 붙는 해" : leak.has(y.year) ? "돈이 새기 쉬운 해" : y.tone === "up" ? "밀어붙이는 해" : y.tone === "down" ? "지키는 해" : "다지는 해",
        act: str((acts.find((a) => Number(a.year) === y.year) ?? (acts.length === f.years.length ? acts[i] : {}))?.act, 60),
      })),
    };
  }
  if (no === 5) {
    const items = arr(o.stops).map((x) => str(typeof x === "string" ? x : rec(x).text, 60)).filter(Boolean).slice(0, 3);
    return items.length ? { kind: "stops", title: "이런 제안이 오면 멈춰", items } : undefined;
  }
  if (no === 10) return binderExtra(f);
  if (no === 15) {
    const st = rec(o.steps);
    const items = arr(st.items ?? o.steps).map(rec).map((x) => ({ when: str(x.when, 30), what: str(x.what, 60) })).filter((x) => x.when && x.what).slice(0, 3);
    const goal = str(st.goal, 60);
    return items.length || goal ? { kind: "steps", title: `${f.person.focusYear}년에 할 한 가지`, goal, items } : undefined;
  }
  return undefined;
}

/** W49·W50 — 「네 앞을 막은 사람」 칸에 쓰면 안 되는 말: 특정 인물(가족·연인 호칭·생김새)과 관계 끊기. 코드 표 검사용. */
export const BINDER_BANNED = /엄마|아빠|어머니|어머님|아버지|아버님|부모|남편|아내|와이프|남친|여친|남자친구|여자친구|언니|오빠|누나|형님|동생|시어머니|시댁|장모|처가|사촌|삼촌|이모|고모|친척|얼굴|생김|안경|키가|끊|손절|차단|멀리해|멀리하|떠나|헤어/;

/** 10장 덧칸 — 칸 글은 전부 코드 표 그대로(유형·어떤 사람·어디서·자주 하는 말·비켜서게 하는 법).
 *  12/23 진짜 AI 3명 시험에서 칸 글을 AI가 다듬게 하니 「응」의 꺾쇠가 빠지고 손님 이름(○○님)이 반말 칸에 섞였다 → AI는 10장 말풍선·한 줄·직언·자세히만 이 유형에 맞춰 쓴다. */
export function binderExtra(f: GradeFacts): GradeExtra {
  const b = f.binder;
  return { kind: "binder", title: GRADE_BLOCKER_TITLE, type: b.key, who: b.who, where: b.where, says: [...b.says], first: b.first, dont: b.dont, front: b.front };
}

/** 도사 말은 반말 — 직언 끝의 「-해요·-워요」에서 요를 뗀다(세요·예요·이에요는 그대로 두고 검사에 맡긴다) */
const toBanmal = (t: string) => t.replace(/(?<![세예에])요(?=[.!]?$)/, "");

/** W59 2차 — 다시 쓰게 하지 않고 코드가 고치는 것(12/23 세 명 실측).
 *  5장 둘째 칸: 돈주머니가 새는 그림에 「흉한 해가 없어」 → 새는 버릇 얘기로 · 10장: 막은 사람의 말과 손님이 할 말을 도사가 제 말처럼 하면 따옴표로 세운다 ·
 *  직언: 반말, 코앞인 해를 「오기 전」이라 하지 않는다. */
export function polishChapter(ch: GradeChapter, f: GradeFacts): GradeChapter {
  const bubbles = ch.bubbles.map((b) => {
    if (b.speaker !== "dosa") return b;
    if (ch.no === 5 && b.slot === 2 && /해(가|는|도)?( 따로)? ?없/.test(b.text)) return { ...b, text: f.family ? `해가 아니라 ${f.family.self} 버릇에서 새고 있어.` : "해가 아니라 네 버릇에서 새고 있어." };
    const say = ch.no === 10 ? f.binder?.says.find((x) => b.text.startsWith(x)) : undefined;
    if (!say) return b;
    const rest = b.text.slice(say.length).replace(/^[.!?…\s]+/, "");
    return { ...b, text: `“${say}” ${rest || "이 말에 또 흔들리지."}` };
  });
  let jikeon = ch.jikeon.replace(new RegExp(`${f.person.focusYear}년이 오기 전(에|까지)?,?`), "지금부터");
  const first = f.binder?.first ?? "";
  jikeon = ch.no === 10 && first && jikeon.replace(/[.“”「」]/g, "").trim() === first.replace(/[.“”「」]/g, "").trim() ? `“${first}” 이렇게 먼저 말해.` : toBanmal(jikeon);
  return { ...ch, bubbles, jikeon, one_line: ch.one_line.replace(/사람에 끌/g, "사람에게 끌") };
}

/** AI가 준 장 하나 → GradeChapter. 카드·제목·★ 는 코드 값. 굵게는 본문에 실제로 있는 것만 남긴다. */
export function buildChapter(plan: ChapterPlan, raw: unknown, f: GradeFacts): GradeChapter {
  const o = rec(raw);
  // 모델이 본문에 **굵게** 를 직접 넣으면 그 구절을 굵게 목록으로 옮기고 별표는 뗀다(화면이 굵게를 따로 칠한다).
  const marked: string[] = [];
  const detail = dropRepeats(normParas(o.detail).map(toHaeyo).map(lackWord).map((p) =>
    p.replace(/\*\*([^*]{2,30})\*\*/g, (_m, w: string) => { marked.push(w.trim()); return w; }).replace(/\*\*/g, "")));
  const joined = detail.join("\n");
  const bold = [...new Set([...arr(o.bold).map((x) => str(x, 30)), ...marked])]
    .filter((b) => b.length >= 2 && joined.includes(b)).slice(0, 5);
  const todo = hasTodo(plan.no) ? normTodo(o.todo) : undefined;
  const extra = buildExtra(plan.no, o, f);
  const card2 = plan.no === 15 ? calendarCard(f) : null;
  const help = f.family ? lackWord(str(o.help, 120)) : ""; // W70 가족 풀이만 — 장 끝 「해 줄 한 가지」
  return polishChapter({
    no: plan.no, part: plan.part, title: plan.title, star: plan.star,
    bubbles: normBubbles(o.bubbles), card: cardFor(plan.card, f), ...(card2 ? { card2 } : {}),
    ...(todo ? { todo } : {}), ...(extra ? { extra } : {}),
    one_line: plan.no === 15 ? withFocusYear(lackWord(str(o.one_line, 120)), f.person.focusYear) : lackWord(str(o.one_line, 120)), jikeon: str(o.jikeon, 160), detail, bold, next: str(o.next, 120),
    ...(help ? { help } : {}),
  }, f);
}

export function pendingChapter(plan: ChapterPlan, f: GradeFacts): GradeChapter {
  const card2 = plan.no === 15 ? calendarCard(f) : null;
  return { no: plan.no, part: plan.part, title: plan.title, star: plan.star, bubbles: [], card: cardFor(plan.card, f), ...(card2 ? { card2 } : {}),
    one_line: "", jikeon: "", detail: [], bold: [], next: "", pending: true };
}

/** 숫자·금지어·가족 단정·스키마처럼 「틀린 글」은 내보내지 않는다. 길이·말투만 남은 장은 경고를 달고 낸다. */
const SEVERE = /(사실 묶음 밖 숫자|값 불일치|금지어|통계처럼|「당신」|가족 단정|말풍선 0개|없음$|없음·짧음|자세히 보기 0문단|도사 말풍선 없음|데이터 카드 없음|비어 있음)/;
export const isSevere = (issue: string) => SEVERE.test(issue);
/** 다시 쓰기에 넘길 문제 — 숫자·금지어처럼 「틀린 글」을 앞에 세운다. 6개로 자를 때 분량·말투에 밀려 빠지면
 *  끝내 못 고치고 pending 이 된다(W33 12/22 후1 실측: C 1장 「매듭짓는 힘 98 → 99」). */
const severeFirst = (hard: string[]) => [...hard.filter(isSevere), ...hard.filter((h) => !isSevere(h))];

// ── 앞부분 ──────────────────────────────────────────
type Front = { skim: GradeSkimLine[]; why: GradeWhy; intro: Bubble[]; secrets: GradeSecret[]; letter: GradeLetter };

/** 바쁘면 여기만 — 장이 비었을 때 쓰는 코드 문구(해 + 행동, 사주 용어 없음) */
function codeSkim(f: GradeFacts): GradeSkimLine[] {
  const top = f.wealth.best ? `${f.wealth.best.year}년` : "";
  const leak = f.wealth.leakYears.map((y) => `${y.year}년`).join("·");
  const push = f.months.find((m) => m.year === f.person.focusYear && m.cls === "추진");
  return [
    { ...SKIM_LINES[0], text: top ? `${top}에 가장 큰돈이 들어와요` : `${f.person.focusYear}년부터 꾸준히 모으는 쪽이 남아요` },
    { ...SKIM_LINES[1], ...(leak ? {} : { label: LEAK_HABIT_LABEL }), text: leak ? `${leak}엔 보증·빌려주기를 멈춰요` : "미안해서 내주는 돈부터 막아요" },
    { ...SKIM_LINES[2], text: push ? `${f.person.focusYear}년 ${push.month}월에 할 일 하나를 시작해요` : `${f.person.focusYear}년엔 할 일 하나만 끝까지 해요` },
  ];
}

/** 조심할 해가 없는 손님은 「조심할 해」 자리에 새는 버릇이 들어간다 */
const LEAK_HABIT_LABEL = "돈이 새는 버릇";
/** W59 — 「바쁘면 여기만」은 다 쓴 4·5·15장의 한 줄 결론을 그대로 가져온다. 따로 쓰게 하니 요약은 2027년, 4장은 2029년으로 갈렸다(12/23 A 실측). */
export function skimFromChapters(chapters: GradeChapter[], f: GradeFacts): GradeSkimLine[] {
  const code = codeSkim(f);
  return code.map((s) => {
    const c = chapters.find((x) => x.no === s.no);
    return c && !c.pending && c.one_line ? { ...s, text: c.one_line } : s;
  });
}

/** 맨 위 물음의 답이 끝내 걸리면 쓰는 코드 문구 */
function codeWhy(f: GradeFacts): GradeWhy {
  const weak = (f.ilgan.level ?? 4) <= 3 || /신약|극약/.test(f.ilgan.strength);
  const strong = (f.ilgan.level ?? 4) >= 6 || /태왕|극왕|신강/.test(f.ilgan.strength);
  const best = f.wealth.best;
  const fam = f.family;
  if (fam) {
    // W70 가족 풀이 — 읽는 사람(부모·식구)에게. 「네 탓 아니다」는 읽는 사람 몫까지
    const S = fam.self, Se = fjosa(S, "은");
    return {
      hit: fam.minor ? `남의 집 아이 소식 듣고 괜히 ${S} 얼굴 한참 봤지. ${fjosa(S, "이")} 게을렀던 적은 없어.` : `${Se} 늘 한 발 늦어 보여서, 곁에서 속 끓인 날 많았지. 게을렀던 적은 없어.`,
      reason: weak ? `${Se} 혼자 버틸 때 제일 안 풀리는 사주야. 누가 곁에서 받쳐 주면 달라져. 네 탓도 아니야.`
        : strong ? `${Se} 제 뜻대로 할 때만 힘이 나는 사주야. 시키는 대로 하면 늦어 보여. 네 탓도 아니야.`
          : `${Se} 누구 옆에 서느냐에 따라 달라지는 사주야. 여태 맞는 데 서 있지 못했어.`,
      turn: best ? (fam.minor ? `${best.year}년. ${S} 앞으로 큰 복이 들어오는 해야. 거기까지 가는 길, 다 열어 줄게.` : `${best.year}년. ${fam.ne} 큰돈은 그때 들어와. 거기까지 가는 길, 다 열어 줄게.`)
        : `${f.person.focusYear}년부터야. ${fjosa(S, "이")} 어디서부터 풀리는지 다 열어 줄게.`,
    };
  }
  return {
    hit: "남들 좋은 소식에 축하한다고 웃어 놓고, 혼자 오래 안 잤지. 네가 게을렀던 적은 없어.",
    reason: weak ? "넌 혼자 버틸 때 제일 안 풀리는 사주야. 근데 여태 다 혼자 했어. 그래서 늦어 보인 거야."
      : strong ? "넌 네 뜻대로 할 때만 힘이 나는 사주야. 근데 여태 남 뜻에 맞춰 줬어. 그래서 늦어 보인 거야."
        : "넌 누구 옆에 서느냐에 따라 달라지는 사주야. 여태 네 자리가 아닌 데 서 있었어.",
    turn: best ? `${best.year}년. 네 큰돈은 그때 들어와. 거기까지 가는 길, 지금부터 다 열어 줄게.` : `${f.person.focusYear}년부터야. 어디서부터 풀리는지 지금부터 다 열어 줄게.`,
  };
}

function codeIntro(f: GradeFacts): Bubble[] {
  if (f.family) return [
    { slot: 1, speaker: "dosa", text: `${f.family.ne} 사주, 이제 다 풀어 줄게.` },
    { slot: 2, speaker: "guest", text: "정말 다 알려 주시는 거예요?" },
    { slot: 2, speaker: "dosa", text: "바쁘면 위 세 줄이랑 ★ 장만 봐." },
  ];
  return [
    { slot: 1, speaker: "dosa", text: `${f.grade.typeName}, 이제 다 풀어 줄게.` },
    { slot: 2, speaker: "guest", text: "정말 다 알려 주시는 거예요?" },
    { slot: 2, speaker: "dosa", text: "바쁘면 위 세 줄이랑 ★ 장만 봐." },
  ];
}

function buildFront(raw: Record<string, unknown> | null, f: GradeFacts): Front {
  const o = raw ?? {};
  const skim = codeSkim(f); // 마감 때 4·5·15장 한 줄로 바뀐다(skimFromChapters)
  const w = rec(o.why);
  const why: GradeWhy = { hit: str(w.hit, 160), reason: str(w.reason, 160), turn: str(w.turn, 160) };
  // W26 — 잠긴 풀이는 AI가 따로 쓰지 않는다. 결과 화면이 무료 잠긴 넷을 15장 대목으로 다시 보여 준다(promise.ts).
  const secrets: GradeSecret[] = [];
  const letterBody = Array.isArray(o.letter) ? normParas(o.letter).join(" ") : str(typeof o.letter === "string" ? o.letter : rec(o.letter).body, 700);
  return {
    skim, why, intro: normBubbles(rec(o.intro).bubbles), secrets,
    letter: { greeting: f.family ? familyGreeting(f) : `${f.person.name}에게`, body: letterBody, sign: "명운록 도사", ...(letterBody ? {} : { pending: true }) },
  };
}

/** W70 가족 풀이 편지 머리 — 읽는 사람(부모·식구)에게 */
function familyGreeting(f: GradeFacts): string {
  const fam = f.family!;
  const name = f.person.name && f.person.name !== "고객" ? f.person.name : "";
  return fam.kind === "child" ? `${name ? `${name} ` : ""}부모님께` : `${name ? `${name} 곁을` : "곁을"} 지키는 분께`;
}

/** 끝내 걸린 앞부분 조각을 안전한 값으로 — 바쁘면 여기만·들어가며는 코드 문구로, 잠긴 풀이·편지는 pending 으로. */
function settleFront(front: Front, f: GradeFacts, book: ReturnType<typeof numberBook>): { front: Front; warn: string[] } {
  const warn: string[] = [];
  const severe = (texts: string[], where: string) => textIssues(texts, f, book, where).hard.filter(isSevere);
  const w = [front.why.hit, front.why.reason, front.why.turn];
  const best = f.wealth.best?.year;
  const badWhy = w.some((x) => x.length < LIMITS.why.min || x.length > LIMITS.why.max + 20 || PAPER_RE.test(x)) || (!!best && !front.why.turn.includes(`${best}년`))
    || severe(w, "왜 뒤처지는 것 같지").length > 0 || jargonIn(w.join("\n")).length > 0;
  if (badWhy) warn.push("왜 뒤처지는 것 같지 코드 문구로 대체");
  const why = badWhy ? codeWhy(f) : front.why;
  let intro = front.intro;
  if (intro.length < 2 || intro.some((b) => b.text.length > LIMITS.bubble.max) || severe(intro.map((b) => b.text), "들어가며").length) {
    warn.push("들어가며 말풍선 코드 문구로 대체"); intro = codeIntro(f);
  }
  const secrets = front.secrets.map((s) => {
    if (s.pending) return s;
    const bad = severe([s.dosa, s.body], s.label);
    if (bad.length || s.body.length < 80) { warn.push(`${s.label} pending — ${bad[0] ?? "너무 짧음"}`); return { ...s, dosa: "", body: "", pending: true }; }
    return s;
  });
  let letter = front.letter;
  if (!letter.pending) {
    const bad = severe([letter.body], "도사의 편지");
    if (bad.length || letter.body.length < 100) { warn.push(`도사의 편지 pending — ${bad[0] ?? "너무 짧음"}`); letter = { ...letter, body: "", pending: true }; }
  }
  return { front: { skim: front.skim, why, intro, secrets, letter }, warn };
}

// ── 본체 ────────────────────────────────────────────
export async function generateGradePaidResult(opts: {
  facts: GradeFacts;
  llm?: LlmFn;
  maxCalls?: number;
  maxRounds?: number;
  log?: (line: string) => void;
}): Promise<{ result: GradePaidResult; stats: GenerateStats }> {
  const f = opts.facts;
  const llm = opts.llm ?? generateInterpretation;
  const maxCalls = opts.maxCalls ?? 12;
  const maxRounds = opts.maxRounds ?? 2;
  const log = opts.log ?? (() => {});
  const started = now();
  const book = numberBook(factsBlock(f));
  const system = systemPrompt(f);
  const usage: LlmUsage = { prompt: 0, cached: 0, completion: 0 };
  const units: UnitStat[] = [];
  let calls = 0;
  let provider = "";
  let model = "";

  async function ask(unit: string, round: number, user: string): Promise<Record<string, unknown> | null> {
    if (calls >= maxCalls) { log(`[skip] ${unit} — 호출 한도 ${maxCalls}회`); return null; }
    calls++;
    const t0 = now();
    try {
      const res = await llm({ system, user });
      provider = res.provider; model = res.model;
      if (res.usage) { usage.prompt += res.usage.prompt; usage.cached += res.usage.cached; usage.completion += res.usage.completion; }
      const json = parseJson(res.text);
      units.push({ unit, round, ms: now() - t0, ok: !!json, usage: res.usage, ...(json ? {} : { error: "json_parse" }) });
      log(`[${round ? `다시${round}` : "처음"}] ${unit} ${((now() - t0) / 1000).toFixed(1)}s ${json ? "ok" : "JSON 실패"}`);
      return json;
    } catch (e) {
      const msg = e instanceof Error ? e.message.slice(0, 120) : "error";
      units.push({ unit, round, ms: now() - t0, ok: false, error: msg });
      log(`[${round ? `다시${round}` : "처음"}] ${unit} 실패: ${msg}`);
      return null;
    }
  }

  // 1. 처음 — 앞부분 + 5부, 병렬
  const parts = [1, 2, 3, 4, 5];
  const [frontRaw, ...partRaws] = await Promise.all([
    ask("앞부분", 0, frontPrompt(f)),
    ...parts.map((p) => ask(`${p}부`, 0, partPrompt(f, p))),
  ]);

  const chapters = new Map<number, { ch: GradeChapter; check: CheckResult; raw: unknown }>();
  const take = (plan: ChapterPlan, raw: unknown) => {
    const ch = buildChapter(plan, raw, f);
    const check = checkChapter(ch, f, book);
    const prev = chapters.get(plan.no);
    // 더 나은 판만 남긴다 — 다시 쓴 판이 더 나빠지면 이전 판을 둔다.
    if (!prev || score(check) <= score(prev.check)) chapters.set(plan.no, { ch, check, raw });
  };
  const score = (c: CheckResult) => c.hard.filter(isSevere).length * 100 + c.hard.length * 10 + c.warn.length;
  const rawChaptersOf = (json: Record<string, unknown> | null) => arr(json?.chapters).map(rec);
  parts.forEach((p, i) => {
    const list = rawChaptersOf(partRaws[i]);
    const plans = CHAPTER_PLANS.filter((c) => c.part === p);
    plans.forEach((plan, k) => {
      // 번호로 찾는다. 자리로 대신하는 건 장 수가 꼭 맞을 때만(번호를 빼먹은 응답) —
      // 한 장을 빠뜨린 응답에서 자리로 집으면 5장 글이 4장 자리에 들어간다(15장 시험에서 실측).
      const raw = list.find((x) => Number(x.no) === plan.no) ?? (plans.length === list.length ? list[k] : undefined);
      if (raw) take(plan, raw);
    });
  });
  const checkF = (fr: Front) => checkFront({ skim: fr.skim, why: fr.why, intro: { bubbles: fr.intro, howto: [] }, secrets: fr.secrets, letter: fr.letter }, f, book);
  let front = buildFront(frontRaw, f);
  let frontCheck = checkF(front);
  let frontRawLast: unknown = frontRaw;

  // 2. 다시 쓰기 — 걸린 장을 부별로 모아 한 번에. 앞부분은 따로.
  const rewritten = new Set<string>();
  let rewrites = 0;
  for (let round = 1; round <= maxRounds; round++) {
    const failing = CHAPTER_PLANS.filter((p) => {
      const got = chapters.get(p.no);
      return !got || got.check.hard.length > 0;
    });
    const frontFailing = frontCheck.hard.length > 0;
    if (!failing.length && !frontFailing) break;
    const byPart = new Map<number, ChapterPlan[]>();
    for (const p of failing) byPart.set(p.part, [...(byPart.get(p.part) ?? []), p]);
    const jobs: Promise<void>[] = [];
    if (frontFailing) {
      rewrites++; rewritten.add("앞부분");
      jobs.push(ask("앞부분", round, frontRewritePrompt(f, severeFirst(frontCheck.hard).slice(0, 8), frontRawLast)).then((json) => {
        if (!json) return;
        const next = buildFront(json, f);
        const c = checkF(next);
        if (score(c) <= score(frontCheck)) { front = next; frontCheck = c; frontRawLast = json; }
      }));
    }
    for (const [part, plans] of byPart) {
      rewrites += plans.length;
      plans.forEach((p) => rewritten.add(`${p.no}장`));
      const items = plans.map((plan) => ({
        plan,
        problems: severeFirst(chapters.get(plan.no)?.check.hard ?? []).slice(0, 6).concat(chapters.get(plan.no) ? [] : ["지난 응답에 이 장이 없었다 — 스키마대로 다시"]),
        previous: chapters.get(plan.no)?.raw ?? {},
      }));
      jobs.push(ask(`${part}부(${plans.map((p) => p.no).join("·")}장)`, round, rewritePrompt(f, items)).then((json) => {
        const list = rawChaptersOf(json);
        plans.forEach((plan, k) => {
          const raw = list.find((x) => Number(x.no) === plan.no) ?? (plans.length === list.length ? list[k] : undefined);
          if (raw) take(plan, raw);
        });
      }));
    }
    await Promise.all(jobs);
  }

  // 2b. 분량 채우기(12/22 형님 「한 사람당 1만 자 이상」) — 다시 쓰기 뒤에도 전체가 1만 자에 못 미치면
  //     남은 호출 안에서 자세히 보기가 짧은 장만 부별로 다시 써 늘린다. 더 길고 hard 가 늘지 않은 판만 받는다.
  const frontChars = () => totalChars({ skim: front.skim, why: front.why, intro: { bubbles: front.intro, howto: [] }, secrets: front.secrets, parts: [], letter: front.letter });
  const estimate = () => [...chapters.values()].reduce((n, x) => n + chapterChars(x.ch), 0) + frontChars();
  const before = estimate();
  if (before < LIMITS.total[0] && calls < maxCalls) {
    const roomOf = (no: number, len: number) => (isDeep(no) ? LIMITS.deep.target[1] : LIMITS.detail.target[1]) - len;
    const short = CHAPTER_PLANS.flatMap((plan) => {
      const got = chapters.get(plan.no);
      if (!got || got.check.hard.some(isSevere)) return [];
      const len = got.ch.detail.join("").length;
      return roomOf(plan.no, len) > 40 ? [{ plan, got, len, room: roomOf(plan.no, len) }] : [];
    }).sort((a, b) => b.room - a.room);
    const pick: typeof short = [];
    for (const x of short) { if (pick.reduce((n, y) => n + y.room, 0) >= LIMITS.total[0] - before + 200) break; pick.push(x); }
    const byPart = new Map<number, typeof pick>();
    for (const x of pick) byPart.set(x.plan.part, [...(byPart.get(x.plan.part) ?? []), x]);
    const jobs: Promise<void>[] = [];
    for (const [part, xs] of byPart) {
      rewrites += xs.length;
      xs.forEach((x) => rewritten.add(`${x.plan.no}장(분량)`));
      const items = xs.map((x) => ({
        plan: x.plan,
        problems: [`결과지 전체가 ${before}자로 1만 자에 못 미친다 — 이 장 자세히 보기를 ${x.len}자에서 ${x.len + x.room}자 가까이로 늘린다(같은 말 되풀이 말고 할 일을 보태지 말고 겪은 하루를 더 자세히). 숫자와 다른 칸은 지난 원고 그대로`],
        previous: x.got.raw,
      }));
      jobs.push(ask(`${part}부(${xs.map((x) => x.plan.no).join("·")}장 분량)`, maxRounds + 1, rewritePrompt(f, items)).then((json) => {
        const list = rawChaptersOf(json);
        xs.forEach((x, k) => {
          const raw = list.find((r) => Number(r.no) === x.plan.no) ?? (xs.length === list.length ? list[k] : undefined);
          if (!raw) return;
          const ch = buildChapter(x.plan, raw, f);
          const check = checkChapter(ch, f, book);
          const prev = chapters.get(x.plan.no)!;
          if (chapterChars(ch) > chapterChars(prev.ch) && !check.hard.some(isSevere) && check.hard.length <= prev.check.hard.length) chapters.set(x.plan.no, { ch, check, raw });
        });
      }));
    }
    await Promise.all(jobs);
    log(`[분량] ${before}자 → ${estimate()}자`);
  }

  // 3. 마감 — 틀린 글은 pending, 길이·말투만 남은 건 경고
  const warn: string[] = [];
  const finalChapters: GradeChapter[] = CHAPTER_PLANS.map((plan) => {
    const got = chapters.get(plan.no);
    if (!got) { warn.push(`${plan.no}장 pending — 응답 없음`); return pendingChapter(plan, f); }
    const severe = got.check.hard.filter(isSevere);
    if (severe.length) { warn.push(`${plan.no}장 pending — ${severe[0]}`); return pendingChapter(plan, f); }
    if (got.check.hard.length) warn.push(...got.check.hard.map((h) => `(남음) ${h}`));
    warn.push(...got.check.warn);
    return got.ch;
  });
  const settled = settleFront(front, f, book);
  warn.push(...settled.warn, ...frontCheck.warn);
  if (frontCheck.hard.length) warn.push(...frontCheck.hard.filter((h) => !isSevere(h)).map((h) => `(남음) ${h}`));

  const result: GradePaidResult = {
    version: "saju-grade-v3",
    createdAt: new Date().toISOString(),
    dosa: dosaFor(f.person.gender),
    summary: {
      person: f.person.name, typeName: f.grade.typeName, typeLine: f.grade.typeLine, score: f.grade.score,
      rankPercent: f.grade.rankPercent, tierHeadline: f.grade.headline, ilju: f.ilgan.ilju,
      ...(f.grade.totalPotential != null ? { totalPotential: f.grade.totalPotential } : {}),
    },
    skim: skimFromChapters(finalChapters, f),
    why: settled.front.why,
    ...(f.wealth.best ? { money: { year: f.wealth.best.year, age: f.wealth.best.age } } : {}),
    intro: { bubbles: settled.front.intro, howto: [...HOWTO_LINES] },
    secrets: settled.front.secrets,
    parts: PART_TITLES.map((title, i) => ({
      no: i + 1, hanja: PART_HANJA[i], title, sub: PART_SUB[i], chapters: finalChapters.filter((c) => c.part === i + 1),
    })),
    letter: settled.front.letter,
    ...(f.family ? { family: f.family } : {}),
  };
  const chars = totalChars(result);
  const totalCheck = checkTotal(chars);
  warn.push(...totalCheck.hard.map((h) => `(hard) ${h}`), ...totalCheck.warn);
  const rep = repeatedPhrases(finalChapters.flatMap((c) => [...c.detail, ...c.bubbles.map((b) => b.text), c.jikeon]));
  if (rep.length) warn.push(`말버릇 반복: ${rep.slice(0, 4).join(" ")}`);
  const reasks = finalChapters.flatMap((c) => c.bubbles).filter((b) => b.speaker === "guest" && isReask(b.text)).length;
  if (reasks > 3) warn.push(`손님 되묻기 ${reasks}번(3번까지)`);
  // 부를 따로 쓰니 다른 장끼리 같은 말풍선·같은 말버릇이 생긴다(12/22 A 실측 2장·9장) — 경고로 남긴다
  const seenBubble = new Map<string, number>();
  for (const c of finalChapters) for (const b of c.bubbles) {
    const k = b.text.replace(/\s+/g, "");
    const at = seenBubble.get(k);
    if (at != null && at !== c.no) warn.push(`같은 말풍선이 ${at}장·${c.no}장에: ${b.text.slice(0, 16)}`);
    else seenBubble.set(k, c.no);
  }
  const must = finalChapters.flatMap((c) => c.detail).join(" ").match(/야 (합니다|해요)/g)?.length ?? 0;
  if (must > 8) warn.push(`「~해야 해요」 ${must}번`);
  // 손님 말 표를 글자 그대로 옮긴 횟수(잠긴 풀이 4종은 빼고) — 3번 넘게 나오면 사람이 쓴 글로 안 읽힌다(12/22 A 실측 6번)
  const said = [...finalChapters.flatMap((c) => [...c.bubbles.map((b) => b.text), c.one_line, c.jikeon, ...c.detail]), ...result.skim.map((s) => s.text), result.letter.body ?? ""];
  for (const x of plainCopies(said, plainPhrases(f))) if (x.n > 2) warn.push(`표 말 그대로 ${x.n}번: ${x.phrase}`);
  // W33 「사람 결」 — 뒤집기 전체 횟수(목표 1만 자당 6번 이하)
  const flipsAll = flipCount(said);
  if (flipsAll > Math.round((chars / 10000) * 6)) warn.push(`「~가 아니라」 뒤집기 전체 ${flipsAll}번(1만 자당 6번 넘음)`);
  // 맺음이 한 꼴로 몰리면 그것도 틀이다(12/22 후1 실측 「다들 "…"라고 하잖아요」가 장마다)
  const jana = said.join(" ").match(/하잖아/g)?.length ?? 0;
  if (jana > 3) warn.push(`맺음 「~하잖아요」 ${jana}번(3번까지)`);
  const pending = finalChapters.filter((c) => c.pending).length + result.secrets.filter((s) => s.pending).length + (result.letter.pending ? 1 : 0);
  result.qa = { rewrites, pending, calls, chars, warnings: warn.slice(0, 80) };

  // 최종 판 전체를 한 번 더 검사(보고용) — pending 장은 빼고 본다.
  const finalHard: string[] = [];
  for (const c of finalChapters) if (!c.pending) finalHard.push(...checkChapter(c, f, book).hard);
  finalHard.push(...checkFront(result, f, book).hard.filter((h) => !/비어 있음/.test(h)));
  finalHard.push(...totalCheck.hard);
  const finalWarn = warn;

  return {
    result,
    stats: {
      calls, rewrites, rewrittenUnits: [...rewritten], pending, usage, units,
      check: { hard: finalHard, warn: finalWarn }, chars, ms: now() - started, model, provider,
    },
  };
}

/**
 * 장 몇 개만 다시 쓴다(W15 시험 — 남은 AI 호출 4회로 4장·9장만). 처음 1콜 + 걸린 장 다시 쓰기(호출 한도 안에서).
 * 저장하지 않는다. 검사·pending 규칙은 전체 생성과 같다.
 */
export async function generateGradeChapters(opts: { facts: GradeFacts; nos: number[]; llm?: LlmFn; maxCalls?: number; log?: (line: string) => void }) {
  const f = opts.facts;
  const llm = opts.llm ?? generateInterpretation;
  const maxCalls = opts.maxCalls ?? 3;
  const log = opts.log ?? (() => {});
  const book = numberBook(factsBlock(f));
  const system = systemPrompt(f);
  const plans = CHAPTER_PLANS.filter((p) => opts.nos.includes(p.no));
  const usage: LlmUsage = { prompt: 0, cached: 0, completion: 0 };
  const units: UnitStat[] = [];
  const got = new Map<number, { ch: GradeChapter; check: CheckResult; raw: unknown }>();
  const score = (c: CheckResult) => c.hard.filter(isSevere).length * 100 + c.hard.length * 10 + c.warn.length;
  let calls = 0;
  const ask = async (unit: string, round: number, user: string) => {
    if (calls >= maxCalls) return null;
    calls++;
    const t0 = now();
    try {
      const res = await llm({ system, user });
      if (res.usage) { usage.prompt += res.usage.prompt; usage.cached += res.usage.cached; usage.completion += res.usage.completion; }
      const json = parseJson(res.text);
      units.push({ unit, round, ms: now() - t0, ok: !!json, usage: res.usage });
      log(`[${round ? `다시${round}` : "처음"}] ${unit} ${((now() - t0) / 1000).toFixed(1)}s ${json ? "ok" : "JSON 실패"}`);
      return json;
    } catch (e) {
      units.push({ unit, round, ms: now() - t0, ok: false, error: e instanceof Error ? e.message.slice(0, 120) : "error" });
      return null;
    }
  };
  const take = (json: Record<string, unknown> | null, list: typeof plans) => {
    const raws = arr(json?.chapters).map(rec);
    list.forEach((plan, k) => {
      const raw = raws.find((x) => Number(x.no) === plan.no) ?? (list.length === raws.length ? raws[k] : undefined);
      if (!raw) return;
      const ch = buildChapter(plan, raw, f);
      const check = checkChapter(ch, f, book);
      const prev = got.get(plan.no);
      if (!prev || score(check) <= score(prev.check)) got.set(plan.no, { ch, check, raw });
    });
  };
  take(await ask(plans.map((p) => `${p.no}장`).join("·"), 0, chaptersPrompt(f, plans, `${plans.map((p) => `${p.no}장`).join("·")}`)), plans);
  for (let round = 1; calls < maxCalls; round++) {
    const failing = plans.filter((p) => !got.get(p.no) || got.get(p.no)!.check.hard.length > 0);
    if (!failing.length) break;
    const items = failing.map((plan) => ({ plan, problems: got.get(plan.no) ? severeFirst(got.get(plan.no)!.check.hard).slice(0, 6) : ["지난 응답에 이 장이 없었다"], previous: got.get(plan.no)?.raw ?? {} }));
    take(await ask(`${failing.map((p) => `${p.no}장`).join("·")}`, round, rewritePrompt(f, items)), failing);
  }
  return { chapters: plans.map((p) => got.get(p.no) ?? null), calls, usage, units };
}

/** 다시 만들 때 이번에 못 채운 장은 저장돼 있던 좋은 판을 남긴다(공용 mergeCompletedChapters 와 같은 뜻). */
export function mergeGradeResults(prev: GradePaidResult | null, next: GradePaidResult): GradePaidResult {
  if (!prev) return next;
  const prevCh = new Map(prev.parts.flatMap((p) => p.chapters).map((c) => [c.title, c]));
  const parts = next.parts.map((p) => ({
    ...p,
    chapters: p.chapters.map((c) => {
      const old = prevCh.get(c.title);
      return c.pending && old && !old.pending ? old : c;
    }),
  }));
  const secrets = next.secrets.map((s) => {
    const old = prev.secrets.find((x) => x.key === s.key);
    return s.pending && old && !old.pending ? old : s;
  });
  const letter = next.letter.pending && !prev.letter.pending ? prev.letter : next.letter;
  // 이번에 빈 4·5·15장을 지난 판으로 채웠으면 「바쁘면 여기만」 줄도 그 장 것으로(요약과 본문의 해가 갈리지 않게)
  const kept = parts.flatMap((p) => p.chapters);
  const skim = next.skim.map((s) => {
    const c = kept.find((x) => x.no === s.no);
    return next.why && c && !c.pending && c.one_line ? { ...s, text: c.one_line } : s;
  });
  const merged = { ...next, skim, parts, secrets, letter };
  const pending = parts.flatMap((p) => p.chapters).filter((c) => c.pending).length + secrets.filter((s) => s.pending).length + (letter.pending ? 1 : 0);
  return { ...merged, qa: next.qa ? { ...next.qa, pending } : next.qa };
}
