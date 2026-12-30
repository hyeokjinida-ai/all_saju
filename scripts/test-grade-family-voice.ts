// W70 자식(가족) 풀이 말투 — 시험(결제·DB·AI 호출 없음).
//
//   ① 본인 풀이는 한 글자도 안 바뀐다: W70 전에 뜬 지문(scripts/fixtures/grade-self-snapshot.json)과
//      유료 프롬프트 전부 · 무료 웹툰 화면 · 유료 결과지 화면 · 가짜 AI 생성 결과 · 입력 창 첫 화면을 sha256 으로 비교한다.
//   ② 가족 풀이(for=family 로 산 주문): 어른 자식 · 미성년 · 남편 세 경우 부르는 말과 「해 줄 한 가지」 줄, 나이 갈래.
//
// 실행:     node node_modules/tsx/dist/cli.mjs scripts/test-grade-family-voice.ts
// 지문 새로: node node_modules/tsx/dist/cli.mjs scripts/test-grade-family-voice.ts --write-self   (W70 전 코드에서 한 번만 떴다 — 다시 뜨지 말 것)
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import Module from "node:module";
import * as ReactNS from "react";

(globalThis as unknown as { React: typeof ReactNS }).React = ReactNS;
// CSS 모듈은 클래스 이름 그대로(test-grade-wealth-bundle.ts 와 같은 방식)
(Module as unknown as { _extensions: Record<string, (m: { exports: unknown }) => void> })._extensions[".css"] = (m) => {
  m.exports = new Proxy({}, { get: (_t, k) => (k === "__esModule" ? false : String(k)) });
};
const SNAP = "scripts/fixtures/grade-self-snapshot.json";
const WRITE = process.argv.includes("--write-self");
const NOW = new Date("2026-12-27T12:00:00+09:00");
const sha = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 24);

type Analysis = import("../src/lib/saju/saju-api").SajuAnalysisResponse;
const PEOPLE = [
  { key: "f93", file: "saju-grade-15jang-analysis.json", name: "검수", gender: "female" as const, birthDate: "1993-04-17", birthTime: "14:20" as string | null },
  { key: "m78", file: "grade-siksang-1978-analysis.json", name: "검수", gender: "male" as const, birthDate: "1978-08-14", birthTime: null as string | null },
  { key: "f68", file: "grade-inseong-1968-analysis.json", name: "검수", gender: "female" as const, birthDate: "1968-08-21", birthTime: "06:10" as string | null },
  { key: "m93", file: "grade-demo-analysis.json", name: "검수", gender: "male" as const, birthDate: "1993-04-17", birthTime: "14:20" as string | null },
];

async function load() {
  const { buildSajuGrade } = await import("../src/lib/saju/grade");
  const { buildResultView } = await import("../src/lib/saju/result-view");
  const { ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  const { buildChartRows } = await import("../src/lib/saju/teaser");
  const { buildGradeFacts } = await import("../src/lib/saju-grade/paid/facts");
  return PEOPLE.map((p) => {
    const analysis = JSON.parse(fs.readFileSync(`scripts/fixtures/${p.file}`, "utf8")) as Analysis;
    const myeongsik = ganjiToMyeongsik(analysis)!;
    const view = buildResultView({ myeongsik, rawAnalysis: analysis, name: p.name, birthDate: p.birthDate, birthTime: p.birthTime, timeUnknown: !p.birthTime,
      gender: p.gender, calendar: "solar", concerns: [], showScores: true, showDaeun: false });
    const grade = buildSajuGrade({ analysis, view, name: p.name, gender: p.gender, birthDate: p.birthDate, birthTime: p.birthTime, calendar: "solar" });
    const input = { name: p.name, birthDate: p.birthDate, birthTime: p.birthTime, timeUnknown: !p.birthTime, gender: p.gender, calendar: "solar" as const };
    const facts = buildGradeFacts({ analysis, grade, input, now: NOW });
    return { p, analysis, myeongsik, view, grade, input, facts, chartRows: buildChartRows(analysis) };
  });
}

/** 본인 풀이 지문 — 키마다 sha256 앞 24자. */
async function selfPrints(): Promise<Record<string, string>> {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const prompt = await import("../src/lib/saju-grade/paid/prompt");
  const { factsBlock } = await import("../src/lib/saju-grade/paid/facts");
  const { CHAPTER_PLANS } = await import("../src/lib/saju-grade/paid/outline");
  const { SajuGradeWebtoon } = await import("../src/components/products/SajuGradeWebtoon");
  const { GradePaidResult } = await import("../src/components/saju-grade/GradePaidResult");
  const { gradeFreeSide } = await import("../src/lib/saju-grade/paid/free-side");
  const { generateGradePaidResult } = await import("../src/lib/saju-grade/paid/generate");
  const { mockGradeLlm } = await import("../src/lib/saju-grade/paid/mock");
  const { SajuGradeStepForm, GRADE_STEP_COPY } = await import("../src/components/products/SajuGradeStepForm");
  const people = await load();
  const out: Record<string, string> = {};
  for (const x of people) {
    const f = x.facts;
    const k = x.p.key;
    out[`${k}.facts`] = sha(factsBlock(f));
    out[`${k}.system`] = sha(prompt.systemPrompt(f));
    out[`${k}.front`] = sha(prompt.frontPrompt(f));
    for (let part = 1; part <= 5; part++) out[`${k}.part${part}`] = sha(prompt.partPrompt(f, part));
    out[`${k}.chapters1`] = sha(prompt.chaptersPrompt(f, [CHAPTER_PLANS[0]], "1장"));
    out[`${k}.rewrite`] = sha(prompt.rewritePrompt(f, [{ plan: CHAPTER_PLANS[3], problems: ["숫자 걸림"], previous: { no: 4 } }, { plan: CHAPTER_PLANS[9], problems: ["말투"], previous: { no: 10 } }]));
    out[`${k}.frontRewrite`] = sha(prompt.frontRewritePrompt(f, ["숫자 걸림"], { why: {} }));
    const html = renderToStaticMarkup(ReactNS.createElement(SajuGradeWebtoon, {
      grade: { ...x.grade, binderFront: "역시" }, name: x.p.name, birthDate: x.p.birthDate, gender: x.p.gender, pillars: x.view.pillars, chartRows: x.chartRows,
      person: x.p.name, onBuyClick: () => {}, ctaLabel: "",
    }));
    out[`${k}.webtoon`] = sha(html);
  }
  // 유료 결과지 화면 — 개발 미리보기 견본 셋 + 무료 쪽 값(같은 원국)
  for (const fx of ["a", "b", "c", "a4"]) {
    const result = JSON.parse(fs.readFileSync(`src/app/dev/saju-grade-result/fixtures/${fx}.json`, "utf8"));
    const x = people[fx === "c" ? 1 : 0];
    const free = gradeFreeSide({ analysis: x.analysis, myeongsik: x.myeongsik, input: x.input, nowYear: 2026 });
    out[`paid.${fx}`] = sha(renderToStaticMarkup(ReactNS.createElement(GradePaidResult, { result, free })));
  }
  // 가짜 AI 로 끝까지 생성(검사·다시 쓰기·덧칸 흐름) — 만든 때·로그 숫자만 빼고
  const gen = await generateGradePaidResult({ facts: people[0].facts, llm: mockGradeLlm() });
  const { createdAt: _c, qa: _q, ...stable } = gen.result;
  void _c; void _q;
  out["mock.f93"] = sha(JSON.stringify(stable));
  out["step.copy"] = sha(JSON.stringify(GRADE_STEP_COPY));
  const noop = () => {};
  out["step.form"] = sha(renderToStaticMarkup(ReactNS.createElement(SajuGradeStepForm, {
    gender: "", calendar: "", birthDate: "", birthTime: "", timeUnknown: false, name: "", loading: false,
    onGender: noop, onCalendar: noop, onBirth: noop, onTime: noop, onName: noop, onSubmit: noop, onClose: noop,
  })));
  return out;
}

async function main() {
  const prints = await selfPrints();
  if (WRITE) {
    fs.writeFileSync(SNAP, JSON.stringify({ note: "W70 전(9f36332 + dda3087) 본인 등급 풀이 지문. 바뀌면 본인 글이 바뀐 것이다.", prints }, null, 1) + "\n");
    console.log(`지문 ${Object.keys(prints).length}개 → ${SNAP}`);
    return;
  }
  const saved = (JSON.parse(fs.readFileSync(SNAP, "utf8")) as { prints: Record<string, string> }).prints;
  const changed = Object.keys(saved).filter((k) => saved[k] !== prints[k]);
  assert.deepEqual(changed, [], `본인 풀이가 바뀐 곳: ${changed.join(", ")}`);
  console.log(`✓ 본인 풀이 그대로: 지문 ${Object.keys(saved).length}개 같음(프롬프트·무료 웹툰·유료 화면·가짜 생성·입력 창)`);
  await familyChecks();
  console.log("__FAMILY_VOICE_OK__");
}

// ② 가족 풀이(W70) — 어른 자식 · 미성년 · 남편 (+ 관계 모름 어른·아이)
async function familyChecks() {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const fv = await import("../src/lib/saju-grade/family-voice");
  const prompt = await import("../src/lib/saju-grade/paid/prompt");
  const { factsBlock, buildGradeFacts } = await import("../src/lib/saju-grade/paid/facts");
  const { CHAPTER_PLANS } = await import("../src/lib/saju-grade/paid/outline");
  const { SajuGradeWebtoon } = await import("../src/components/products/SajuGradeWebtoon");
  const { GradePaidResult } = await import("../src/components/saju-grade/GradePaidResult");
  const { gradeFreeSide } = await import("../src/lib/saju-grade/paid/free-side");
  const { generateGradePaidResult } = await import("../src/lib/saju-grade/paid/generate");
  const { mockGradeLlm } = await import("../src/lib/saju-grade/paid/mock");
  const { checkChapter, numberBook } = await import("../src/lib/saju-grade/paid/check");
  const { withoutAddonTags, GRADE_FAMILY_TAG } = await import("../src/lib/saju/grade-wealth-addon");
  const people = await load();
  let n = 0;
  const ok = (label: string, cond: boolean, extra?: unknown) => {
    assert.ok(cond, `${label}${extra === undefined ? "" : ` — ${typeof extra === "string" ? extra : JSON.stringify(extra).slice(0, 400)}`}`);
    n++;
  };

  // 1) 부르는 말·나이 갈래
  const adultSon = fv.familyVoice({ relation: "son", birthDate: "1993-04-17", now: NOW });
  const minorDaughter = fv.familyVoice({ relation: "daughter", birthDate: "2014-03-05", now: NOW });
  const husband = fv.familyVoice({ relation: "husband", birthDate: "1978-08-14", now: NOW });
  const unknownAdult = fv.familyVoice({ relation: null, birthDate: "1968-08-21", now: NOW });
  const unknownKid = fv.familyVoice({ relation: null, birthDate: "2016-01-02", now: NOW });
  const daughterInLaw = fv.familyVoice({ relation: "daughter_in_law", birthDate: "1995-05-05", now: NOW });
  ok("어른 아들 = 네 아이 · 이 아이 · 부모가 해 줄 한 가지 · 성년", adultSon.ne === "네 아이" && adultSon.self === "이 아이" && adultSon.helpLabel === "부모가 해 줄 한 가지" && !adultSon.minor && adultSon.ageMan === 33, adultSon);
  ok("미성년 딸 = 네 아이 · 만 12세 미성년", minorDaughter.ne === "네 아이" && minorDaughter.minor && minorDaughter.ageMan === 12, minorDaughter);
  ok("남편 = 네 남편 · 이 사람 · 곁에서 해 줄 한 가지", husband.ne === "네 남편" && husband.self === "이 사람" && husband.topic === "남편" && husband.helpLabel === "곁에서 해 줄 한 가지" && husband.kind === "spouse", husband);
  ok("며느리 = 네 며느리", daughterInLaw.ne === "네 며느리" && daughterInLaw.kind === "inlaw", daughterInLaw);
  ok("관계 모름 어른 = 이 사람", unknownAdult.ne === "이 사람" && unknownAdult.self === "이 사람" && unknownAdult.kind === "unknown", unknownAdult);
  ok("관계 모름 아이(만 10세) = 이 아이", unknownKid.self === "이 아이" && unknownKid.kind === "child" && unknownKid.minor, unknownKid);
  ok("만 19세 생일 당일은 성년 · 하루 전은 미성년", !fv.familyVoice({ birthDate: "2007-12-27", now: NOW }).minor && fv.familyVoice({ birthDate: "2007-12-28", now: NOW }).minor);
  ok("조사: 이 아이는 · 이 사람은 · 이 아이가 · 이 사람이", fv.josa("이 아이", "은") === "이 아이는" && fv.josa("이 사람", "은") === "이 사람은" && fv.josa("이 아이", "이") === "이 아이가" && fv.josa("이 사람", "이") === "이 사람이");
  // 관계 표시 — 저장 글자 · 되읽기 · 공용 주문은 표시를 버린다
  const tags = [GRADE_FAMILY_TAG, fv.familyRelationTag("husband")];
  ok("관계 표시 되읽기", fv.familyRelationOf(tags) === "husband" && fv.familyRelationOf([GRADE_FAMILY_TAG]) === null && tags[1] === "[프로필] 가족 관계: 남편", tags);
  ok("공용 주문(withoutAddonTags)은 가족·관계 표시를 버린다", withoutAddonTags([...tags, "고민"]).join() === "고민");

  // 2) 유료 프롬프트 — 가족 칸이 들어가고 본인 칸과 다르다
  type Facts = import("../src/lib/saju-grade/paid/facts").GradeFacts;
  const withFam = (x: (typeof people)[number], v: import("../src/lib/saju-grade/family-voice").FamilyVoice, birthDate = x.p.birthDate): Facts =>
    buildGradeFacts({ analysis: x.analysis, grade: x.grade, input: { ...x.input, birthDate }, now: NOW, family: v });
  const cases = [
    { label: "어른 아들", f: withFam(people[3], adultSon), v: adultSon },
    { label: "미성년 딸", f: withFam(people[0], minorDaughter, "2014-03-05"), v: minorDaughter },
    { label: "남편", f: withFam(people[1], husband), v: husband },
  ];
  for (const c of cases) {
    const sys = prompt.systemPrompt(c.f), part = prompt.partPrompt(c.f, 2), front = prompt.frontPrompt(c.f), facts = factsBlock(c.f);
    ok(`${c.label}: 시스템 프롬프트가 가족 풀이 · 읽는 사람 ${c.v.reader} · 「${c.v.ne}」`, sys.includes("**가족 풀이**") && sys.includes(`읽는 사람은 그 ${c.v.reader}다`) && sys.includes(`「${c.v.ne}」`) && sys.includes("곁에서 해 줄 한 가지(help)"));
    ok(`${c.label}: 본인용 「이 손님이 돈을 낸 까닭」·「직업·가족은 모른다」 줄이 빠졌다`, !sys.includes("[이 손님이 돈을 낸 까닭") && !sys.includes("직업·가족은 모른다") && !sys.includes("손님은 「검수님」으로 부르거나"));
    ok(`${c.label}: 장마다 help 칸이 스키마에`, (part.match(/"help":"…"/g) ?? []).length === CHAPTER_PLANS.filter((p) => p.part === 2).length);
    ok(`${c.label}: 앞부분 물음·편지가 ${c.v.reader}에게`, front.includes(`왜 ${fv.josa(c.v.self, "은")} 마음만큼 안 풀리는 것 같지?`) && front.includes(`다 읽은 ${c.v.reader}에게 남기는 편지`));
    ok(`${c.label}: 사실 묶음에 읽는 사람 줄`, facts.includes(`이 결과지를 읽는 사람: 풀이 주인의 ${c.v.reader}`) && !facts.includes("- 손님: "));
    const minorRule = sys.includes("미성년이다. 연애·결혼·돈벌이·일·사업·계약·보증 이야기는 「커서」");
    ok(`${c.label}: 미성년 갈래 ${c.v.minor ? "있음" : "없음"}`, minorRule === c.v.minor);
    ok(`${c.label}: 다시 쓰기에도 가족 줄`, prompt.rewritePrompt(c.f, [{ plan: CHAPTER_PLANS[0], problems: ["말투"], previous: {} }]).includes(`「${c.v.ne}」로 말하고`));
  }
  ok("남편 사실 묶음: 읽는 사람에게 풀이 주인은 「남편」", factsBlock(cases[2].f).includes("풀이 주인은 「남편」"));

  // 3) 무료 웹툰 — 부르는 말 · 미성년은 돈·일을 커서로 · 막은 사람 장면은 미성년만 끔
  const SECOND = /(^|[^가-힣])(넌|널|네가|너와|너는|너한테)(?=[^가-힣]|$)/;
  const neSaju = /(^|[^가-힣])네 (사주|팔자|일주|재능|성미|하늘|조합|유형|큰돈|앞)/;
  const toon = (x: (typeof people)[number], relation: import("../src/lib/saju-grade/family-voice").FamilyRelation | null, birthDate = x.p.birthDate) =>
    renderToStaticMarkup(ReactNS.createElement(SajuGradeWebtoon, {
      grade: { ...x.grade, binderFront: "역시" }, name: "", birthDate, gender: x.p.gender, pillars: x.view.pillars, chartRows: x.chartRows,
      person: "", onBuyClick: () => {}, ctaLabel: "", family: { relation },
    })).replace(/<[^>]+>/g, "\n");
  const tAdult = toon(people[3], "son"), tMinor = toon(people[0], "daughter", "2014-03-05"), tHus = toon(people[1], "husband"), tUnk = toon(people[2], null);
  for (const [label, t, ne] of [["어른 아들", tAdult, "네 아이"], ["미성년 딸", tMinor, "네 아이"], ["남편", tHus, "네 남편"], ["관계 모름", tUnk, "이 사람"]] as const) {
    ok(`웹툰 ${label}: 「${ne} 사주 전체 풀이, 열어봐.」`, t.includes(`${ne} 사주 전체 풀이, 열어봐.`) && !t.includes("\n네 사주 전체 풀이, 열어봐."));
    ok(`웹툰 ${label}: 손님 2인칭(넌·널·네가·너와) 없음`, !SECOND.test(t), (() => { const m = SECOND.exec(t); return m ? t.slice(Math.max(0, m.index - 30), m.index + 30).replace(/\n+/g, " / ") : ""; })());
    ok(`웹툰 ${label}: 「네 사주·네 팔자…」 없음`, !neSaju.test(t), (() => { const m = neSaju.exec(t); return m ? t.slice(Math.max(0, m.index - 30), m.index + 30).replace(/\n+/g, " / ") : ""; })());
    ok(`웹툰 ${label}: 만화 없음 · 목차 머리 「${ne} 사주로 답해 주는」`, !t.includes("data-manga") && t.includes(`${ne} 사주로 답해 주는`));
  }
  ok("웹툰 어른 아들: 「이 아이는」 · 막은 사람 장면 「근데 네 아이 앞을」", tAdult.includes("이 아이는") && tAdult.includes("근데 네 아이 앞을"));
  ok("웹툰 미성년: 「커서 벌 돈 얘기」 · 막은 사람 장면 없음 · 잠긴 줄 「아이 앞을 막을 사람은」(W70 3차)", tMinor.includes("커서 벌 돈 얘기 해 볼까?") && !tMinor.includes("앞을\n누가 막고") && !tMinor.includes("근데 네 아이 앞을") && tMinor.includes("아이 앞을 막을 사람은") && !tMinor.includes("네 아이 앞을 막을 사람은"));
  ok("웹툰 미성년: 매듭은 「어른이 되면 이렇게 나타나는 매듭」", tMinor.includes("어른이 되면 이렇게 나타나는 매듭이야."));
  ok("웹툰 남편: 「네 남편 일주는」 · 「이 사람은」", tHus.includes("네 남편 일주는") && tHus.includes("이 사람은"));
  ok("웹툰 점수 단추: 「아이 사주 전체 풀이 보기」 · 「남편 사주 전체 풀이 보기」", tAdult.includes("아이 사주 전체 풀이 보기") && tHus.includes("남편 사주 전체 풀이 보기"));
  // W70 2차 — 무료 목차도 미성년은 「커서」 물음(이직·계약·회사 물음 없음), 어른 자식은 그대로
  ok("웹툰 미성년 목차: 이직·계약·「회사에 남을까」 없음 · 「커서 남 밑에서 클까」·「앞길이 크게 트이는 해」", !/이직|계약|회사에 남을까/.test(tMinor.replace(/이용 후기[\s\S]*$/, "")) &&
    tMinor.includes("커서 남 밑에서 클까, 제 판을 벌일까?") && tMinor.includes("이 아이 앞길이 크게 트이는 해는 언제?"), /.{0,30}(이직|계약|회사에 남을까).{0,10}/.exec(tMinor.replace(/이용 후기[\s\S]*$/, ""))?.[0]);
  ok("웹툰 어른 자식 목차: 「회사에 남을까, 제 판을 벌일까?」 그대로", tAdult.includes("회사에 남을까, 제 판을 벌일까?") && !tAdult.includes("커서 남 밑에서"));

  // 4) 유료 생성(가짜 AI) + 화면 — 장마다 해 줄 한 가지 · 맨 앞 세 칸(등급·큰돈 오는 해·조심할 해)
  let moneyShown = 0;
  for (const c of [cases[0], cases[2], cases[1]]) {
    const gen = await generateGradePaidResult({ facts: c.f, llm: mockGradeLlm() });
    const chs = gen.result.parts.flatMap((p) => p.chapters);
    ok(`${c.label}: 생성 결과에 family · 15장 모두 help`, gen.result.family?.ne === c.v.ne && chs.length === 15 && chs.every((x) => x.pending || !!x.help), chs.filter((x) => !x.help).map((x) => x.no));
    ok(`${c.label}: 편지 머리`, c.v.kind === "child" ? gen.result.letter.greeting === "검수 부모님께" : gen.result.letter.greeting === "검수 곁을 지키는 분께", gen.result.letter.greeting);
    const x = c === cases[0] ? people[3] : c === cases[2] ? people[1] : people[0];
    const free = gradeFreeSide({ analysis: x.analysis, myeongsik: x.myeongsik, input: x.input, nowYear: 2026 });
    const html = renderToStaticMarkup(ReactNS.createElement(GradePaidResult, { result: gen.result, free }));
    const text = html.replace(/<[^>]+>/g, "\n");
    // 가짜 AI·시험 명식 조합에서 일부 장은 본인 풀이도 똑같이 pending(데이터 카드 없음 등) — 다 쓴 장 수만큼 칸이 있어야 한다
    const written = chs.filter((x) => !x.pending).length;
    ok(`${c.label} 화면: 「${c.v.ne} 사주,」 · 손님 이름표 「${c.v.reader}」 · 해 줄 한 가지 칸 = 다 쓴 장 ${written}개`, written >= 10 && text.includes(`${c.v.ne} 사주,`) && html.includes(`>${c.v.reader}</span>`) && (html.match(/data-help/g) ?? []).length === written && text.includes(c.v.helpLabel));
    const tierAt = text.indexOf(`${c.v.topic} 등급`), bigAt = text.indexOf("큰돈 오는 해"), whyAt = text.indexOf("마음만큼 안 풀릴까?");
    // 큰돈 해가 없는 명식이면 그 줄을 뺀다(본인 첫 화면과 같은 규칙 — 해를 지어내지 않는다)
    if (c.f.wealth.best) { moneyShown++; ok(`${c.label} 화면: 맨 앞에 「${c.v.topic} 등급」·「큰돈 오는 해 ${c.f.wealth.best.year}년」(맨 위 물음보다 앞)`, tierAt > 0 && bigAt > tierAt && whyAt > bigAt && text.includes(`${c.f.wealth.best.year}년`), { tierAt, bigAt, whyAt }); }
    // W70 2차 — 큰돈 해가 없으면 「트이는 해」(가장 좋은 흐름이 시작되는 해, 계산값)로 늘 답한다
    else { const turnAt = text.indexOf("트이는 해"); ok(`${c.label} 화면: 「${c.v.topic} 등급」이 맨 위 물음보다 앞 · 큰돈 해 없음 → 「트이는 해 ${free?.flowYear}년」`, tierAt > 0 && whyAt > tierAt && bigAt < 0 && (free?.flowYear ? turnAt > tierAt && turnAt < whyAt && text.includes(`${free.flowYear}년`) : turnAt < 0), { tierAt, bigAt, turnAt, whyAt, flow: free?.flowYear }); }
    const leak = /조심할 해\n*(20\d\d)년/.exec(text);
    if (c.f.wealth.leakYears.length) ok(`${c.label} 화면: 「조심할 해」 칸`, !!leak && text.indexOf("조심할 해") < whyAt);
    ok(`${c.label} 화면: 「님의 사주,」·「네 나이」 없음`, !text.includes("님의 사주,") && !text.includes("네 나이"));
    const c10 = chs.find((x) => x.no === 10);
    if (c10 && !c10.pending && c10.extra?.kind === "binder") {
      const title = c.v.minor ? `${c.v.ne} 앞을 막을 사람` : `${c.v.ne} 앞을 막은 사람`;
      ok(`${c.label} 화면: 10장 「${title}」 · 칸 글에 「너를·너한테」 없음`, text.includes(title) && !text.includes("\n네 앞을 막은 사람") && !/너를|너한테/.test(text.replace("이건 너한테만 쓰는 거야.", "")), /.{0,20}(너를|너한테).{0,20}/.exec(text.replace("이건 너한테만 쓰는 거야.", ""))?.[0]); // 편지 칸 「너한테만」은 읽는 사람에게 하는 말
    }
  }
  ok("세 경우 가운데 큰돈 해가 있는 명식으로 「큰돈 오는 해」 칸을 한 번 이상 봤다", moneyShown >= 1, moneyShown);

  // W70 2차 — 「언제 트이는지」 한 칸 · 미성년 첫 두 줄
  {
    const my = await import("../src/lib/saju-grade/paid/money-year");
    const tier = await import("../src/config/saju-grade-tier");
    const { GradeTierOpen } = await import("../src/components/saju-grade/GradeTierOpen");
    const old = JSON.parse(fs.readFileSync("src/app/dev/saju-grade-result/fixtures/a.json", "utf8")) as import("../src/lib/saju-grade/paid/types").GradePaidResult;
    const at = new Date("2026-12-27T03:00:00Z");
    const seun = (rows: [number, number][]) => ({ seun: { currentSeun: { year: 2026, yongsinJudgment: { 종합점수: 50 } }, upcomingSeuns: rows.map(([year, s]) => ({ year, yongsinJudgment: { 종합점수: s } })) } });
    ok("흐름 시작 해: 2027(+5)·2028(−3)·2029(+4)·2030(+6)·2031(+1) → 2029(이어진 합 11) · 올해(2026)는 안 셈", my.gradeFlowYear(seun([[2027, 5], [2028, -3], [2029, 4], [2030, 6], [2031, 1]]), at) === 2029);
    ok("흐름 시작 해: 0보다 큰 해가 없으면 null · 원국 없음 null", my.gradeFlowYear(seun([[2027, -1], [2028, 0]]), at) === null && my.gradeFlowYear(null, at) === null);
    ok("흐름 시작 해: 세운이 있는 시험 명식 셋 모두 계산됨(10년 안) · 세운 없는 견본 명식은 null", my.gradeFlowYear(people[3].analysis, at) === null && people.slice(0, 3).every((x) => { const y = my.gradeFlowYear(x.analysis, at); return !!y && y >= 2027 && y <= 2036; }), people.map((x) => my.gradeFlowYear(x.analysis, at)));
    ok("트이는 해: 새 결과 money → 큰돈 오는 해(흐름 시작 해보다 먼저)", JSON.stringify(my.gradeTurnYear({ ...old, money: { year: 2028, age: 36 } }, 2029, at)) === JSON.stringify({ year: 2028, big: true }));
    // 빠지던 까닭: 맨 앞·끝 카드가 gradeBigYear(money · 4장 표시)만 봤다 — 옛 저장본 견본 a 는 둘 다 없고 4장 카드·바쁘면 여기만 줄에만 「2026년, 2030년」이 있다.
    // 그런데 2030은 5장 조심할 해와 같아서(옛 생성기 모순) 큰돈으로 안 쓰고 흐름 시작 해로 간다
    ok("트이는 해: 옛 저장본 견본 a = gradeBigYear null · 글 속 2030은 조심할 해와 같아 버림 → 트이는 해(흐름 시작 2029)", my.gradeBigYear(old) === null && my.gradeLeakYears(old).includes(2030) &&
      JSON.stringify(my.gradeTurnYear(old, 2029, at)) === JSON.stringify({ year: 2029, big: false }));
    ok("트이는 해: 옛 저장본에서 조심할 해와 안 겹치면 글 속 큰돈 해를 씀", JSON.stringify(my.gradeTurnYear({ ...old, skim: old.skim.map((x) => x.no === 5 ? { ...x, text: "조심할 해는 2031년이에요." } : x),
      parts: old.parts.map((p) => ({ ...p, chapters: p.chapters.filter((c) => c.no !== 5) })) } as typeof old, 2029, at)) === JSON.stringify({ year: 2030, big: true }));
    // 4장 카드 tip(「재물이 크게 오르는 해 · 2026년, 2030년」)과 바쁘면 여기만 4장 줄을 다 뺀 옛 저장본
    const bare = { ...old, skim: old.skim.filter((x) => x.no !== 4), parts: old.parts.map((p) => ({ ...p, chapters: p.chapters.map((c) => c.no === 4 ? { ...c, card: undefined } : c) })) } as typeof old;
    ok("트이는 해: 큰돈 해가 어디에도 없으면 흐름 시작 해(트이는 해)", JSON.stringify(my.gradeTurnYear(bare, 2029, at)) === JSON.stringify({ year: 2029, big: false }));
    ok("트이는 해: 계산값이 하나도 없으면 null(지어내지 않음) · 지난 해는 안 씀", my.gradeTurnYear(bare, null, at) === null && my.gradeTurnYear(bare, 2025, at) === null);
    ok("트이는 해: 새 저장본(why 있음)은 글에 적힌 해를 큰돈으로 끌어오지 않음 → 흐름 시작 해", JSON.stringify(my.gradeTurnYear({ ...bare, why: { hit: "", reason: "", turn: "" } } as typeof old, 2028, at)) === JSON.stringify({ year: 2028, big: false }));
    ok("미성년 첫 두 줄: 일곱 등급 모두 · 「여태」·「자리」 없음 · 봉황 = 「높이 날 팔자야. / 언제 날개를 펼까?」", tier.GRADE_TIER_SAY_MINOR.length === 7 &&
      tier.GRADE_TIER_SAY_MINOR.every((l) => l.length === 2 && !/여태|자리|못 /.test(l.join(" "))) && tier.GRADE_TIER_SAY_MINOR[1].join(" ") === "높이 날 팔자야. 언제 날개를 펼까?");
    const open = (t: number, minor: boolean, turn: { year: number; big: boolean } | null) => renderToStaticMarkup(ReactNS.createElement(GradeTierOpen, { name: "검수", tier: t, why: "까닭", moneyYear: null,
      family: { self: "이 아이", topic: "아이", leakYear: 2031, turn, minor } })).replace(/<[^>]+>/g, "\n");
    for (let t = 1; t <= 4; t++) {
      const [a, b] = tier.GRADE_TIER_SAY_MINOR[t - 1], m = open(t, true, null), adult = open(t, false, null);
      ok(`맨 앞 ${t}등급: 미성년 = 「${a} ${b}」 · 어른 자식 = 원래 줄(자리→팔자)`, m.includes(a) && m.includes(b) && !m.includes(tier.GRADE_TIER_SAY[t - 1][1].replace(/자리/g, "팔자")) &&
        adult.includes(tier.GRADE_TIER_SAY[t - 1][1].replace(/자리/g, "팔자")));
    }
    const big = open(2, false, { year: 2030, big: true }), flow = open(2, true, { year: 2029, big: false });
    ok("맨 앞 「언제 트이는지」: 큰돈 해면 「큰돈 오는 해 2030년」 · 아니면 「트이는 해 2029년」(조심할 해보다 위)", /큰돈 오는 해\n+2030년/.test(big) && /트이는 해\n+2029년/.test(flow) && flow.indexOf("트이는 해") < flow.indexOf("조심할 해"));
    const kidHtml = renderToStaticMarkup(ReactNS.createElement(GradePaidResult, { result: { ...old, family: fv.familyVoice({ relation: "son", birthDate: "2014-03-02", now: NOW }) },
      free: gradeFreeSide({ analysis: people[0].analysis, myeongsik: people[0].myeongsik, input: people[0].input, nowYear: 2026 }) })).replace(/<[^>]+>/g, "\n");
    ok("옛 저장본 견본 a + 미성년 아들 화면: 「트이는 해」 칸이 있음(큰돈 해 2030은 조심할 해와 같아 안 씀) · 「언제 날개를」 같은 미성년 줄 · 「왜 여태」 없음", /트이는 해\n+20\d\d년/.test(kidHtml) && !/큰돈 오는 해\n+2030년/.test(kidHtml) && !kidHtml.includes("왜 여태") && tier.GRADE_TIER_SAY_MINOR.some(([a]) => kidHtml.includes(a)));
  }
  // 5) 검사 — 가족 풀이 장에 help 가 없으면 다시 쓴다
  {
    const f = cases[0].f;
    const gen = await generateGradePaidResult({ facts: f, llm: mockGradeLlm() });
    const ch = gen.result.parts[0].chapters[0];
    const { help: _h, ...noHelp } = ch; void _h;
    const book = numberBook(factsBlock(f));
    ok("검사: 가족 풀이 help 빠지면 hard", checkChapter(noHelp, f, book).hard.some((h) => h.includes("help")) && !checkChapter(ch, f, book).hard.some((h) => h.includes("help")));
    ok("검사: 「아들」 낱말은 가족 단정으로 안 걸린다(관계가 아들일 때)", !checkChapter({ ...ch, detail: [ch.detail[0] + " 아들이 웃었어요.", ...ch.detail.slice(1)] }, f, book).hard.some((h) => h.includes("가족 단정")));
  }
  // 6) W70 3차 — 결제 화면(/pay)과 무료 끝 「아직 안 푼 네 가지」. 본인 글은 W70 전(974f2a9) 글 그대로, 가족은 부모가 읽는 말.
  {
    const { gradeLockLines, gradeLockLineText, GRADE_LOCK_MASK } = await import("../src/lib/saju/grade-lock-lines");
    const Y = 2027, lock = (who?: { topic: string; minor: boolean }) => gradeLockLines({ focusYear: Y, fillTarget: "토(土)", ...(who ? { who } : {}) }).map(gradeLockLineText);
    const masks = (who?: { topic: string; minor: boolean }) => JSON.stringify(gradeLockLines({ focusYear: Y, fillTarget: "토(土)", ...(who ? { who } : {}) }).map((l) => l.parts.filter((x) => typeof x !== "string")));
    ok("본인 결제 화면: 네 줄이 W70 전 글 그대로", JSON.stringify(lock()) === JSON.stringify([
      "네 큰돈은 20███년. 그 전까진 ██████부터 해 둬.", "네 앞 막은 사람은 ███████ 쪽 사람이야.", "매듭은 2027년에 풀려. ████████만 끝내면 돼.", "부족한 건 흙. 매일 █████ 하나면 채워져."]), lock());
    // W75 — 기준을 지금 운영(15b7a7b)으로: 12/29 5c19a5d 「자리」→「팔자」 · cac5b22 「왜 그럴까」(실제 화면 비교는 D:\tmp_build\w75 렌더 비교)
    ok("본인 결제 화면: 고정 글(큰 줄·밑 두 줄·그림자 칸·환불·견본 밑줄·나가기 창)이 운영(15b7a7b) 글 그대로 · 첫 그림 칸 있음", JSON.stringify(fv.gradePayVoice(null)) === JSON.stringify({
      title: ["누구는 집 샀다는데", "넌 작년이랑 똑같지?"], gapFoot: "내 등급, 돈 새는 데, 곁에 둘 사람까지",
      tierWho: "네가 타고난 건 이거야.", tierRow: "내 팔자", tierSeat: "팔자", tierWhy: "왜 그럴까",
      refundWho: "내 얘기", sampleLead: "내 사주로는", leaveLead: "용인지 호랑이인지", hook: true }), fv.gradePayVoice(null));
    const kid = fv.familyVoice({ relation: "daughter", birthDate: "1993-04-17", now: NOW }), small = fv.familyVoice({ relation: "son", birthDate: "2014-03-02", now: NOW });
    const hus = fv.familyVoice({ relation: "husband", birthDate: "1978-08-14", now: NOW }), unk = fv.familyVoice({ birthDate: "1968-08-21", now: NOW });
    const w = (v: typeof kid) => ({ topic: v.topic, minor: v.minor });
    ok("가족 결제 화면 어른 자식: 네 줄", JSON.stringify(lock(w(kid))) === JSON.stringify([
      "아이 큰돈은 20███년. 그 전까진 ██████부터 해 두면 돼.", "아이 앞 막은 사람은 ███████ 쪽 사람이야.", "매듭은 2027년에 풀려. ████████만 끝내면 돼.", "아이한테 부족한 건 흙. 매일 █████ 하나면 채워져."]), lock(w(kid)));
    ok("가족 결제 화면 미성년: 돈 말 대신 「큰 복」 · 막을 사람은 앞으로", JSON.stringify(lock(w(small)).slice(0, 2)) === JSON.stringify([
      "아이 큰 복은 20███년. 그 전까진 ██████부터 해 두면 돼.", "아이 앞을 막을 사람은 ███████ 쪽 사람이야."]), lock(w(small)));
    ok("가족 결제 화면 남편 · 관계 모름: 「남편 큰돈은」「남편한테 부족한 건」 · 「이 사람 큰돈은」", lock(w(hus))[0].startsWith("남편 큰돈은 20") && lock(w(hus))[3].startsWith("남편한테 부족한 건 흙.") &&
      lock(w(unk))[0].startsWith("이 사람 큰돈은 20") && lock(w(unk))[1].startsWith("이 사람 앞 막은 사람은"), [lock(w(hus)), lock(w(unk))]);
    ok("가림 폭은 본인과 같다(가족 넷 모두) · 답 없음", [kid, small, hus, unk].every((v) => masks(w(v)) === masks()) && masks().includes(String(GRADE_LOCK_MASK.year)));
    ok("「해 두면 돼」는 안 끊기게 붙여 둠(두루마리 칸에서 「두면 돼.」만 떨어지지 않게)", gradeLockLines({ focusYear: Y, who: w(kid) })[0].parts.some((x) => x === "부터 해\u00a0두면\u00a0돼."));
    const vk = fv.gradePayVoice(kid), vs = fv.gradePayVoice(small), vh = fv.gradePayVoice(hus), vu = fv.gradePayVoice(unk);
    ok("가족 결제 화면 어른 자식: 큰 줄 「남의 집 애는 잘 풀린다는데 / 우리 애는 언제 풀릴까?」 · 「이 아이가 타고난 건 이거야.」 · 「아이 팔자 / 왜 그 팔자」 · 첫 그림 칸 뺌",
      vk.title.join(" / ") === "남의 집 애는 잘 풀린다는데 / 우리 애는 언제 풀릴까?" && vk.tierWho === "이 아이가 타고난 건 이거야." && vk.tierRow === "아이 팔자" && vk.tierSeat === "팔자" && !vk.hook, vk);
    ok("가족 결제 화면 어른 자식: 밑 두 줄 「아이 등급, 돈 새는 데, 곁에 둘 사람까지」 · 환불 「아이 얘기」 · 견본 밑줄 「아이 사주로는」 · 나가기 창 「이 아이가 용인지 호랑이인지」",
      vk.gapFoot === "아이 등급, 돈 새는 데, 곁에 둘 사람까지" && vk.refundWho === "아이 얘기" && vk.sampleLead === "아이 사주로는" && vk.leaveLead === "이 아이가 용인지 호랑이인지", vk);
    ok("가족 결제 화면 미성년: 밑 두 줄 「아이 등급, 트이는 해, 곁에 둘 사람까지」(돈 말 없음) · 큰 줄은 자식과 같음", vs.gapFoot === "아이 등급, 트이는 해, 곁에 둘 사람까지" && vs.title.join() === vk.title.join() && !vs.hook, vs);
    ok("가족 결제 화면 남편: 큰 줄 「이 사람 팔자는 / 언제 트일까?」 · 「이 사람이 타고난 건 이거야.」 · 「남편 팔자」 · 「남편 등급, …」 · 「남편 얘기」",
      vh.title.join(" / ") === "이 사람 팔자는 / 언제 트일까?" && vh.tierWho === "이 사람이 타고난 건 이거야." && vh.tierRow === "남편 팔자" && vh.gapFoot.startsWith("남편 등급, 돈 새는 데") && vh.refundWho === "남편 얘기" && vh.leaveLead === "이 사람이 용인지 호랑이인지" && !vh.hook, vh);
    ok("가족 결제 화면 관계 모름 어른: 「이 사람 팔자」 · 「이 사람 등급」", vu.title[0] === "이 사람 팔자는" && vu.tierRow === "이 사람 팔자" && vu.gapFoot.startsWith("이 사람 등급,"), vu);
    const famText = [vk, vs, vh, vu].map((v) => JSON.stringify(v)).join(" ") + [kid, small, hus, unk].flatMap((v) => lock(w(v))).join(" ");
    ok("가족 결제 화면 글: 「자리」·「모자란·비어」·「내 등급」·「네 큰돈」 없음", !/자리|모자란|비어|내 등급|네 큰돈|네가 /.test(famText), /.{0,12}(자리|모자란|비어|내 등급|네 큰돈|네가 ).{0,12}/.exec(famText)?.[0]);
    // 무료 결과 끝 카드(웹툰) — 가족은 「아이 큰돈은」, 본인 지문(위 ①)은 그대로
    ok("무료 끝 「아직 안 푼 네 가지」 어른 아들·남편: 「아이 큰돈은」·「남편한테 부족한 건」 · 「네 큰돈은」 없음", tAdult.includes("아이 큰돈은 ") && tHus.includes("남편 큰돈은 ") && /남편한테 부족한 건 /.test(tHus) && !tAdult.includes("네 큰돈은") && !tHus.includes("네 큰돈은"),
      [/.{0,20}큰돈은.{0,20}/s.exec(tAdult)?.[0], /.{0,20}큰돈은.{0,20}/s.exec(tHus)?.[0], /.{0,10}부족한 건.{0,10}/s.exec(tHus)?.[0]]);
    ok("무료 끝 「아직 안 푼 네 가지」 미성년: 「아이 큰 복은」 · 「아이 큰돈은」 없음", tMinor.includes("아이 큰 복은 ") && !tMinor.includes("아이 큰돈은"));
  }
  console.log(`✓ 가족 풀이 ${n}가지(어른 자식·미성년·남편·관계 모름 — 프롬프트·웹툰·유료 생성·화면·검사)`);
}

main().catch((e) => { console.error("__FAMILY_VOICE_FAIL__", e); process.exitCode = 1; });
