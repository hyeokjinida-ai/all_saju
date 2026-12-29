// 짧은 길 무료 값 시험: 저장해 둔 원국 넷, 만세력·AI 호출 0회
import fs from "node:fs";
import { buildGradeShort } from "../src/lib/saju/grade-short";
import { computeDaeunTimeline } from "../src/lib/saju/saju-api";
let bad = 0; const ok = (c: unknown, m: string) => { if (!c) { bad++; console.log("FAIL", m); } };
const year = new Date().getFullYear();
for (const f of ["grade-siksang-1978-analysis", "grade-inseong-1968-analysis", "saju-grade-15jang-analysis", "wealth-full-analysis"]) {
  const a = JSON.parse(fs.readFileSync(`scripts/fixtures/${f}.json`, "utf8")); const r = buildGradeShort(a, "female");
  console.log(f, JSON.stringify(r));
  ok(!r.past || (r.past.length === 2 && r.past.every((y) => y.year <= year && y.age >= 22)), `${f} 지나온 해는 올해까지`);
  const rows = computeDaeunTimeline(a);
  ok(r.curve.length === rows.filter((x) => x.when !== "future").length, `${f} 앞날 값은 안 보낸다`);
}
const empty = buildGradeShort({} as never, "female");
ok(empty.past === null && empty.curve.length === 0 && empty.era === null && !empty.moneyAhead, "빈 응답이어도 안 깨짐");
console.log(bad ? `실패 ${bad}` : "통과"); process.exit(bad ? 1 : 0);
