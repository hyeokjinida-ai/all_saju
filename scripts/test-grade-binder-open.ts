// node --import tsx scripts/test-grade-binder-open.ts — 결제 첫 칸에 여는 말이 유료 10장 표와 글자까지 같은지, 유료 답이 새지 않는지.
import assert from "node:assert/strict";
import fs from "node:fs";
import { GRADE_BINDER_TYPES } from "../src/lib/saju/grade-binder";
import { GRADE_BINDER_OPEN_COUNT, gradeBinderOpen } from "../src/lib/saju/grade-binder-open";
const types = Object.values(GRADE_BINDER_TYPES);
assert.equal(GRADE_BINDER_OPEN_COUNT, types.length);
assert.equal(new Set(types.map((t) => t.front)).size, types.length, "앞 토막이 유형마다 달라야 한다");
const src = fs.readFileSync("src/lib/saju/grade-binder-open.ts", "utf8");
for (const t of types) {
  const o = gradeBinderOpen(t.front);
  assert.ok(o, t.key);
  assert.equal(`${o.front} ${o.rest}`, t.says[0], t.key);
  assert.equal(o.who, t.who, t.key);
  assert.equal(o.next, t.says[1], t.key);
  for (const secret of [t.first, t.dont, t.where, t.says[2]]) assert.ok(!src.includes(secret), `${t.key} 유료 답이 화면 파일에 있음`);
}
assert.equal(gradeBinderOpen(""), null);
assert.equal(gradeBinderOpen(undefined), null);
console.log(`통과 — ${types.length}가지 모두 같음, 유료 답 없음`);
