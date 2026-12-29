// 지나온 해 카드 — 해·장면·쪽이 명과학 바탕값과 같은지, 어린 해를 안 쓰는지, 모자라면 null 인지
import assert from "node:assert/strict";
import fs from "node:fs";
import { MG_PAST_LINES, mgPastLine, mgPastTeaserFor, mgPastWhy } from "../src/lib/saju/mg-past-teaser";
import { mgYearBases } from "../src/lib/saju/myeonggwa-facts";
for (const f of ["grade-siksang-1978", "saju-grade-15jang", "grade-inseong-1968"]) for (const g of ["female", "male"]) {
  const a = JSON.parse(fs.readFileSync(`scripts/fixtures/${f}-analysis.json`, "utf8"));
  const t = mgPastTeaserFor(g, a)!;
  assert.equal(t.length, 2);
  assert.ok(t[0].year < t[1].year && t.every((p) => p.age >= 22 && p.year < 2026));
  assert.notEqual(t[0].line, t[1].line);
  for (const p of t) { const b = mgYearBases(a).get(p.year)!; assert.equal(p.line, mgPastLine(b)); assert.equal(p.why, mgPastWhy(b)); }
  console.log(f, g, t.map((p) => `${p.year}(${p.age}) ${p.line} · ${p.why}`).join(" / "));
}
assert.equal(mgPastTeaserFor("female", null), null);
assert.equal(mgPastTeaserFor(null, {}), null);
assert.equal(mgPastTeaserFor("female", {}), null);
// 모든 해의 줄·까닭을 한 번 찍어 본다(말이 되는지 눈으로)
const all = new Set<string>();
for (const f of ["grade-siksang-1978", "saju-grade-15jang", "grade-inseong-1968"]) for (const b of mgYearBases(JSON.parse(fs.readFileSync(`scripts/fixtures/${f}-analysis.json`, "utf8"))).values()) all.add(`${mgPastLine(b)} · ${mgPastWhy(b)}`);
console.log([...all].join("\n"));
assert.ok(![...all].some((l) => /자리|undefined/.test(l)));
assert.ok(Object.values(MG_PAST_LINES).flatMap((x) => Object.values(x)).every((l) => l.endsWith("해") && !l.includes("자리")));
console.log("OK");
