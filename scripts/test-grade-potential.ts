import assert from "node:assert/strict";
import { buildSajuGrade } from "../src/lib/saju/grade";
import { buildResultView } from "../src/lib/saju/result-view";
import { POTENTIAL_POOL, potentialPercent } from "../src/lib/saju/grade-potential";
import { potentialSamples, scoreStats } from "./fixtures/grade-potential-samples";
import analysis from "./fixtures/grade-demo-analysis.json";
import { resultInput } from "../src/lib/saju-grade/schema";

assert.equal(POTENTIAL_POOL.length, 20);
assert.equal(new Set(POTENTIAL_POOL.map(p => p.label)).size, 20);
assert.equal(new Set(POTENTIAL_POOL.map(p => p.key)).size, 20);
for (const [score, rank] of [[73, null], [79, null], [84, null], [85, 8], [89, 8], [90, 3], [94, 3], [95, 1], [99, 1]]) {
  assert.equal(potentialPercent(score!), rank);
}
const samples = potentialSamples();
const seen = new Set<string>();
const signatures = new Set<string>();
const scores: number[] = [];
for (const sample of samples) {
  const first = buildSajuGrade(sample);
  assert.deepEqual(first.potential, buildSajuGrade(sample).potential);
  assert.deepEqual(first.potential, buildSajuGrade({ ...sample, name: "이름 변경" }).potential);
  assert.equal(first.potential.length, 8);
  assert.equal(new Set(first.potential.map(p => p.key)).size, 8);
  assert.ok(first.potential.some(p => p.score < 80));
  signatures.add(first.potential.map(p => p.key).join(","));
  for (const p of first.potential) {
    seen.add(p.key);
    assert.ok(Number.isInteger(p.score) && p.score >= 73 && p.score <= 99);
    assert.equal(p.percent, potentialPercent(p.score));
    scores.push(p.score);
  }
}
assert.equal(seen.size, 20);
assert.ok(signatures.size > 500);
const stats = scoreStats(scores);
assert.ok(Math.abs(stats.mean - 88.3571) < .15, JSON.stringify(stats));
assert.ok(Math.abs(stats.sd - 7.14) < .15, JSON.stringify(stats));
assert.equal(stats.min, 73);
assert.equal(stats.max, 99);
// 과거 캡처에 남은 1994-06-01 여·시각 미상 수치로 재구성한 회귀 fixture.
// 만세력 원응답이 아니라 등급·지표 회귀용 합성 입력이다.
const view = buildResultView({ myeongsik: { year: { cheongan: "갑", jiji: "술" },
  month: { cheongan: "기", jiji: "사" }, day: { cheongan: "무", jiji: "오" }, hour: null }, rawAnalysis: analysis });
const demo = buildSajuGrade({ analysis, view, birthDate: "1994-06-01", gender: "female" });
assert.deepEqual([demo.score, demo.tier, demo.animal, demo.rankPercent], [68, 4, "거북", 38]);
// Scores below the badge threshold must survive the free-result → paywall handoff.
const saved = resultInput.parse({ sessionId: "00000000-0000-4000-8000-000000000001",
  name: "", birthDate: "1994-06-01", birthTime: "", timeUnknown: true,
  gender: "female", calendar: "solar", grade: demo });
assert.ok(saved.grade.potential.some(p => p.percent === null));
assert.deepEqual(saved.grade.potential, demo.potential);
assert.notDeepEqual(buildSajuGrade({ ...samples[0], birthTime: "01:00" }).potential,
  buildSajuGrade({ ...samples[0], birthTime: "02:00" }).potential);
console.log(JSON.stringify({ reports: 625, before: scoreStats(samples.flatMap(s => s.legacy)), after: stats,
  demo: { score: demo.score, tier: demo.tier, animal: demo.animal, rankPercent: demo.rankPercent } }, null, 2));
