import assert from "node:assert/strict";
import { buildSajuGrade, SAJU_GRADE_LADDER } from "../src/lib/saju/grade";
import { buildGradeNarrative, type GradeNarrativeInput } from "../src/lib/saju/grade-reading";
import type { ResultView } from "../src/lib/saju/result-view";
import type { SajuAnalysisResponse } from "../src/lib/saju/saju-api";

const view: ResultView = {
  brand: { title: "", sub: "" }, ilgan: { element: "earth", title: "", type: "" }, birthLine: "",
  pillars: [{ label: "나 · 태어난 날", isDay: true,
    gan: { char: "戊", read: "무", element: "earth" }, ji: { char: "午", read: "오", element: "fire" } }],
  ohaeng: [], categories: [],
};
const build = (analysis: SajuAnalysisResponse = {}, customView = view, gender: "male" | "female" = "female") =>
  buildSajuGrade({ analysis, view: customView, gender });

assert.equal(build().score, 50);
assert.equal(build({ sinStrength: { strength: "신약(신강 아님)" } }).score, 53, "약 판정 우선");
assert.equal(build({ sinStrength: { strength: "태왕" } }).score, 58);
assert.equal(build({ sinStrength: { strength: "중화" } }).score, 62);
assert.equal(build({ sinStrength: { strength: "알 수 없음" } }).score, 50);
assert.equal(build({ sipseong: { summary: { bigyeop: 5, inseong: 1 } } }).score, 52, "십성 가점과 쏠림 감점");
assert.equal(build({ sipseong: { summary: { bigyeop: NaN, inseong: -2, siksang: Infinity } } }).score, 50);

const sinsal: SajuAnalysisResponse = { sibisinsals: { sibisinsals: [
  { name: "겁살", formed: true }, { name: "재살", formed: false }, { name: "망신살" },
] } };
assert.equal(build(sinsal).score, 47, "formed=true만 반영");
assert.deepEqual(build(sinsal).sinsal, ["겁살"]);
assert.equal(build({ dohwa: { formed: false, dohwa: [{ ji: "오" }] }, hwagae: {}, guiin: { cheoneul: [] } }).score, 50);
assert.equal(build({ dohwa: { dohwa: [{ ji: "오" }] } }).score, 51);

const relation = (type: string) => ({ type, source: "갑", target: "기" });
assert.equal(build({ hapchung: [relation("천간합"), relation("육합"), relation("삼합")] }).score, 54);
assert.equal(build({ hapchung: [relation("충"), relation("지지충"), relation("천간충(확장)")] }).score, 46);
assert.equal(build({ hapchung: [{ type: "충" }, { meaning: "합과 충" }, relation("알 수 없음")] }).score, 50);
const balanced: ResultView = { ...view, ohaeng: ["wood", "fire", "earth", "metal", "water"].map(key => ({ key: key as ResultView["ohaeng"][number]["key"], count: 1 })) };
assert.equal(build({}, balanced).score, 55);
assert.equal(build({}, { ...balanced, ohaeng: balanced.ohaeng.map(o => ({ ...o, count: o.key === "water" ? 0 : 1 })) }).score, 47);

// 상한에서 3점·2점 감점을 조합해 모든 경계 점수를 정확하게 만든다.
const high: SajuAnalysisResponse = {
  sinStrength: { strength: "중화" }, sipseong: { summary: { bigyeop: 1, siksang: 1, jaeseong: 1, gwanseong: 1, inseong: 1 } },
  guiin: { cheoneul: [{ ji: "자" }], geumyeo: [{ ji: "자" }] },
  hwagae: { hwagae: [{ ji: "술" }] }, dohwa: { dohwa: [{ ji: "오" }] }, hongyeom: { hongyeom: [{ ji: "인" }] },
  gyeokguk: { yongsin: { 오행: "목" } },
}; // balanced + high = 101 (클램프 전)
assert.equal(build(high, balanced).score, 98);
const expectedTier = (score: number) => score >= 90 ? 1 : score >= 82 ? 2 : score >= 72 ? 3 : score >= 61 ? 4 : score >= 49 ? 5 : score >= 37 ? 6 : 7;
const expectedRanks = [4.2, 11, 22, 38, 56, 76, 94];
assert.deepEqual(SAJU_GRADE_LADDER.map(t => t.rankPercent), expectedRanks, "명운록 7티어 상위 %");
let checked = 0;
const seen = new Set<string>();
for (const target of [90, 89, 82, 81, 72, 71, 61, 60, 49, 48, 37, 36, 20]) {
  const delta = 101 - target;
  const chung = delta % 3 === 1 ? 2 : delta % 3 === 2 ? 1 : 0;
  const harmful = (delta - chung * 2) / 3;
  assert.ok(Number.isInteger(harmful) && harmful >= 0);
  const grade = build({ ...high, hapchung: Array.from({ length: chung }, () => relation("충")),
    sibisinsals: Array.from({ length: harmful }, () => ({ name: "겁살", formed: true })) }, balanced);
  assert.equal(grade.score, target);
  assert.equal(grade.tier, expectedTier(target));
  assert.equal(grade.rankPercent, expectedRanks[grade.tier - 1]);
  assert.deepEqual(grade.ladder.map(t => t.rankPercent), expectedRanks);
  assert.doesNotMatch(JSON.stringify(grade), /상위 3\.9|3\.9%|1990(?:년\s*5월\s*15일|[.-]0?5[.-]15)/);
  seen.add(grade.typeName);
  assert.equal(grade.ladder.filter(r => r.mine).length, 1);
  assert.equal(grade.ladder.find(r => r.mine)?.tier, grade.tier);
  checked++;
}
assert.equal(seen.size, 7);
assert.ok([...seen].every(n => n.endsWith("형")));
assert.equal(build({ sibisinsals: Array.from({ length: 100 }, () => ({ name: "겁살", formed: true })) }).score, 20);
const incomplete = build({}, { ...view, pillars: [] });
assert.equal(incomplete.archetype, "");
assert.equal(incomplete.ilgan.hanja, "");
assert.deepEqual(incomplete.sinsal, []);
assert.ok(incomplete.reasons.length >= 2 && incomplete.bubbles.length >= 2);
assert.ok(!JSON.stringify(incomplete).includes("undefined"));
assert.equal(incomplete.lockedToc.length, 5);
assert.equal(incomplete.potential.length, 8, "일간 미상에도 잠재력 8지표 유지");
const data: SajuAnalysisResponse = { sipseong: { summary: { inseong: 2, bigyeop: 3, jaeseong: 1 } }, hwagae: { hwagae: [{ ji: "술" }] } };
const before = JSON.stringify(data);
const male = build(data, view, "male");
const female = build(data, view, "female");
assert.equal(male.potential.find(p => p.key === "relationship")?.score, 62);
assert.equal(female.potential.find(p => p.key === "relationship")?.score, 50);
assert.deepEqual(build(data), build(data), "반복 결과 동일");
assert.equal(JSON.stringify(data), before, "입력 불변");
assert.ok(male.potential.every(p => p.score >= 30 && p.score <= 99));
console.log(`사주 등급 계산 검증 통과: ${checked}개 경계, 강약·결측·신살·합충·오행·성별·결정론 검증`);

// 시주 미상인 실제 입력 형태: '?' 두 글자는 어떤 풀이의 강조 개수에도 넣지 않는다.
const sixLetterView: ResultView = { ...view, pillars: [
  { label: "태어난 시", gan: { char: "?", read: "", element: "earth" }, ji: { char: "?", read: "", element: "earth" } },
  ...view.pillars,
  { label: "태어난 달", gan: { char: "己", read: "기", element: "earth" }, ji: { char: "巳", read: "사", element: "fire" } },
  { label: "태어난 해", gan: { char: "甲", read: "갑", element: "wood" }, ji: { char: "戌", read: "술", element: "earth" } },
] };
const readingInput: SajuAnalysisResponse = { sipseong: { summary: { bigyeop: 3, inseong: 2, jaeseong: 0 } }, sinStrength: { strength: "태왕" },
  daeun: { all_daeun: [{ year_start: 2033 }, { year_start: "2043" }, { year_start: null }, { year_start: 2023 }, { year_start: 2033 }] } };
const reading = build(readingInput, sixLetterView);
assert.equal(reading.potential.length, 8);
assert.deepEqual(reading.potential.map(p => p.key), ["insight", "drive", "wealth", "responsibility", "expression", "relationship", "patience", "judgment"]);
assert.ok(reading.potential.every(p => p.score >= 30 && p.score <= 99));
assert.equal(reading.potential.find(p => p.key === "patience")?.score, 69);
assert.equal(reading.potential.find(p => p.key === "judgment")?.score, 60);
assert.equal(reading.dayPillar, "무오(戊午) 일주");
assert.equal(reading.knownCharacterCount, 6);
assert.equal(reading.freeReadings?.length, 5);
assert.deepEqual(reading.freeReadings?.map(r => r.key), ["nature", "self", "wealth", "crisis", "daeun"]);
assert.ok(reading.freeReadings!.every(r => typeof r.chancePercent === "number" && r.chancePercent > 0 && r.chancePercent < 100 && r.chanceNote.trim().length > 0));
assert.ok(new Set(reading.freeReadings!.map(r => r.chancePercent)).size >= 2);
assert.equal(reading.freeReadings![0].chancePercent, Math.round(reading.rankPercent * 3 / 6 * 10) / 10, "확인된 6글자 중 영향 글자 3개와 등급 상한으로 확률 계산");
assert.equal(reading.freeReadings![2].chancePercent, Math.round(reading.rankPercent / 6 * 10) / 10, "영향 글자가 없을 때 최소 1개로 계산");
assert.equal(reading.rankPercent, 38);
assert.deepEqual(reading.freeReadings!.slice(0, 3).map(r => r.chancePercent), [19, 31.7, 6.3], "데모 38% × 3/6·5/6·1/6, 소수 첫째 자리 반올림");
assert.deepEqual(build(readingInput, sixLetterView), build(readingInput, sixLetterView), "시주 미상에서도 확률을 포함한 전체 결과가 결정론적");
assert.match(reading.freeReadings![0].lead, /확인된 6글자 중 3글자/);
assert.match(reading.freeReadings![1].lead, /확인된 6글자 중 5글자/);
assert.match(reading.freeReadings![2].lead, /수\(水\) 기운은 보이지 않습니다/);
assert.ok(reading.freeReadings!.every(r => r.hook.trim() && r.paragraphs.length >= 3 && r.mask.includes("███")));
assert.equal(reading.variables?.length, 3);
assert.ok(reading.variables!.every(v => v.locked.includes("███")));
assert.ok(reading.pivots!.length >= 2);
assert.ok(reading.pivots!.map(p => p.when).includes("2023년 ~ 지금"));
assert.ok(reading.pivots!.map(p => p.when).includes("2033년"));
assert.equal(reading.reportParts?.length, 5);
assert.deepEqual(reading.reportParts?.map(p => p.no), [0, 1, 2, 3, 4]);
assert.ok(reading.reportParts!.every(p => p.solved.length === 3));
assert.ok(reading.tierNote?.trim());
assert.ok(reading.freeReadings!.every(r => !JSON.stringify(r).includes("등급")));
assert.ok(reading.reportParts!.every(p => !JSON.stringify(p).includes("등급")));
assert.ok(reading.bubbles.every(b => !b.text.includes("등급")));
assert.ok(!reading.tierNote!.includes("등급"));
assert.deepEqual(reading.daeunYears, [2023, 2033], "실제 숫자형 연도만 정렬·중복 제거");
assert.equal(reading.secrets?.length, 4);
assert.ok(!reading.reasons.some(r => /반영했어요|계산했어요/.test(r)));
assert.deepEqual(incomplete.freeReadings, [], "일간 미상에는 기질을 지어내지 않는다");
assert.deepEqual(incomplete.variables, []);
assert.deepEqual(incomplete.pivots, []);
assert.deepEqual(incomplete.reportParts, []);
assert.equal(incomplete.tierNote, "");
assert.deepEqual(incomplete.daeunYears, [], "대운이 없으면 연도를 지어내지 않는다");
assert.match(build({}, sixLetterView).freeReadings![2].paragraphs[1], /개수가 확인되지 않아/, "미확인 재성을 0개로 단정하지 않는다");
assert.ok(!JSON.stringify(reading).includes("undefined"));
const lowest = build({ sibisinsals: Array.from({ length: 100 }, () => ({ name: "겁살", formed: true })) });
const highest = build(high, balanced);
assert.equal(highest.tier, 1);
assert.equal(lowest.tier, 7);
assert.equal(highest.typeName, "천하대부형");
assert.equal(lowest.typeName, "반전잠재형");
assert.ok(highest.typeLine.trim() && lowest.typeLine.trim());
assert.notEqual(highest.typeLine, lowest.typeLine);
assert.notEqual(highest.tierNote, lowest.tierNote, "등급에 맞춰 판정 해설이 달라진다");
const gapView: ResultView = { ...view, pillars: view.pillars.map(p => ({ ...p,
  gan: { char: "甲", read: "갑", element: "wood" },
})) };
assert.notEqual(build({}, gapView).freeReadings![0].hook, build().freeReadings![0].hook, "일간별 기질 hook 변주");
assert.ok(!JSON.stringify([highest, lowest, build({}, gapView), male, female]).includes("undefined"));
console.log("사주 등급 풀이 검증 통과: 시주 미상·실제 글자 개수·5장 무료 풀이·변수 3개·대운 시점·5파트·등급/일간 변주·결측");
console.log("v4 검증 통과: 잠재력 8지표·점수 범위·풀이별 출현 확률·6글자 확률 계산·결정론");

// v5: 모든 분기에서 20문단의 강조는 짧은 구절 1~2개이며 보조 문구에는 섞이지 않는다.
const emphasisCases = [reading, build({}, sixLetterView), highest, lowest, male, female];
for (const [char, element] of [["甲", "wood"], ["乙", "wood"], ["丙", "fire"], ["丁", "fire"], ["戊", "earth"], ["己", "earth"], ["庚", "metal"], ["辛", "metal"], ["壬", "water"], ["癸", "water"]] as const) {
  const customView: ResultView = { ...sixLetterView, pillars: sixLetterView.pillars.map(p => p.isDay
    ? { ...p, gan: { ...p.gan, char, element } } : p) };
  for (const strength of ["신약", "태왕", "중화", "미확인"]) {
    for (const dominant of ["bigyeop", "siksang", "jaeseong", "gwanseong", "inseong"] as const) {
      for (const jaeseong of [0, 1, 3]) {
        emphasisCases.push(build({ sinStrength: { strength }, sipseong: { summary: { [dominant]: 4, jaeseong } } }, customView));
      }
    }
  }
}
const eightLetterView: ResultView = { ...view, pillars: [
  { label: "태어난 시", gan: { char: "壬", read: "임", element: "water" }, ji: { char: "申", read: "신", element: "metal" } },
  ...sixLetterView.pillars.filter(p => p.gan.char !== "?"),
] };
for (const summary of [{}, { jaeseong: 1 }, { jaeseong: 3 }, { bigyeop: 4 }, { siksang: 4 }]) {
  emphasisCases.push(build({ sipseong: { summary } }, eightLetterView));
  emphasisCases.push(build({ ...readingInput, sipseong: { summary }, sinStrength: { strength: "신약" } }, eightLetterView));
}
const evenView: ResultView = { ...eightLetterView, pillars: eightLetterView.pillars.map(p => p.ji.char === "戌"
  ? { ...p, ji: { char: "亥", read: "해", element: "water" } } : p) };
emphasisCases.push(build({}, evenView));
for (const name of ["겁살", "재살", "천살", "지살", "년살", "월살", "망신살", "육해살"]) {
  emphasisCases.push(build({ sibisinsals: [{ name, formed: true }],
    hapchung: [relation("충"), relation("천간합"), relation("육합")] }, balanced));
}
let emphasizedParagraphs = 0;
for (const grade of emphasisCases) {
  assert.equal(grade.rankPercent, expectedRanks[grade.tier - 1]);
  assert.doesNotMatch(JSON.stringify(grade), /상위 3\.9|3\.9%|1990(?:년\s*5월\s*15일|[.-]0?5[.-]15)/);
  assert.equal(grade.freeReadings!.length, 5);
  for (const chapter of grade.freeReadings!) {
    assert.equal(chapter.paragraphs.length, 4);
    for (const field of [chapter.mask, chapter.lead, chapter.chanceNote]) assert.ok(!field.includes("**"));
    for (const text of [...chapter.paragraphs, chapter.hook]) {
      const clean = text.replace(/\*\*[^*]+\*\*/g, "");
      assert.ok(!clean.includes("*"), `강조 미닫힘: ${chapter.key}: ${text}`);
    }
    for (const text of chapter.paragraphs) {
      const phrases = [...text.matchAll(/\*\*([^*]+)\*\*/g)];
      assert.ok(phrases.length >= 1 && phrases.length <= 2, `강조 1~2쌍: ${chapter.key}: ${text}`);
      const plain = text.replace(/\*\*/g, "");
      const markedLength = phrases.reduce((sum, match) => sum + match[1].length, 0);
      assert.ok(markedLength < plain.length * .6, `강조 60% 미만: ${chapter.key}: ${text}`);
      emphasizedParagraphs++;
    }
  }
}
console.log(`v5 검증 통과: ${emphasisCases.length}개 표본·${emphasizedParagraphs}문단 강조 균형·1~2쌍·60% 미만·보조 문구 무강조`);

// rankPercent가 생략된 이전 호출도 같은 명운록 수치를 사용한다.
const narrativeInput: GradeNarrativeInput = {
  hanja: "戊", dayRead: "무", elementKey: "earth", strength: "태왕",
  sp: { bigyeop: 3, siksang: 0, jaeseong: 0, gwanseong: 0, inseong: 2 }, jaeseongKnown: true,
  letterElements: ["earth", "fire", "earth", "fire", "wood", "earth"], knownCharCount: 6,
  lucky: [], harmful: [], yeokma: 0, chungCount: 0, hapCount: 0,
  tier: 4, score: 64, daeunYears: [], yongsinKey: null, nowYear: 2026,
};
for (const [i, rankPercent] of expectedRanks.entries()) {
  const fallback = buildGradeNarrative({ ...narrativeInput, tier: i + 1 });
  assert.deepEqual(fallback, buildGradeNarrative({ ...narrativeInput, tier: i + 1, rankPercent }), `티어 ${i + 1} 내러티브 폴백`);
  assert.deepEqual(fallback.freeReadings.slice(0, 3).map(r => r.chancePercent),
    [3, 5, 1].map(n => Math.round(rankPercent * n / 6 * 10) / 10));
}
assert.deepEqual(buildGradeNarrative({ ...narrativeInput, tier: NaN }), buildGradeNarrative(narrativeInput));
assert.deepEqual(buildGradeNarrative({ ...narrativeInput, rankPercent: 0 }), buildGradeNarrative(narrativeInput));
console.log("v5b 검증 통과: 7티어 상위 4.2·11·22·38·56·76·94% · 내러티브 폴백 · 데모 확률 19·31.7·6.3% · 이전 문구 없음");
