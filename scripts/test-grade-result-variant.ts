// 12/31 ⑤ ?v=webtoon 없이 온 손님 — 기본 = 웹툰 무료 결과, 옛 v6 는 주소에 ?v=control 일 때만.
// 실행: node node_modules/tsx/dist/cli.mjs scripts/test-grade-result-variant.ts
import assert from "node:assert/strict";
import { resolveGradeResultVariant } from "../src/lib/saju-grade/result-variant";

const g = globalThis as Record<string, unknown>;
// 서버 렌더(창 없음)도 웹툰
assert.equal(resolveGradeResultVariant(), "webtoon");

let cookie = "";
g.document = { get cookie() { return cookie; }, set cookie(v: string) { cookie = v; } };
const at = (search: string, jar = "") => {
  cookie = jar;
  g.window = { location: { search } };
  g.location = { protocol: "https:" };
  return resolveGradeResultVariant();
};

// 기본
assert.equal(at(""), "webtoon", "아무것도 없이 온 손님");
assert.equal(at("?utm_source=meta&fbclid=abc"), "webtoon", "v 없는 광고 주소");
assert.equal(at("?v=zzz"), "webtoon", "모르는 값");
// 옛 결과는 주소에 ?v=control 일 때만
for (const v of ["control", "v6", "a", "default", "CONTROL"]) assert.equal(at(`?v=${v}`), "control", v);
// 쿠키로는 옛 결과에 묶이지 않는다(예전에 ?v=control 을 한 번 연 손님)
assert.equal(at("", "saju_grade_rv=control"), "webtoon");
assert.equal(at("?utm_source=meta", "mr_way=old; saju_grade_rv=control"), "webtoon");
assert.equal(at("?v=control", "saju_grade_rv=webtoon"), "control");
// 광고 주소 여섯(v=webtoon, 광고 기록 D:/saju_ads_1222 의 grade_1223 형식 · 보고서 소재 G3·G1o·G01·G4·G17·G20) — 그대로 웹툰
for (const code of ["G3", "G1o", "G01", "G4", "G17", "G20"]) {
  const q = `?v=webtoon&utm_source=meta&utm_medium=paid_social&utm_campaign=grade_1223&utm_content=${code}`;
  assert.equal(at(q), "webtoon", q);
  assert.equal(at(`${q}&fbclid=x`, "saju_grade_rv=control"), "webtoon", `${code} 옛 쿠키`);
}
assert.equal(at("?v=webtoon&for=family"), "webtoon", "가족 카드 주소");
// 판정은 쿠키를 쓰지 않는다
assert.equal(at("?v=control"), "control");
assert.equal(cookie, "", "쿠키를 새로 굳히지 않는다");

console.log("test-grade-result-variant: ok");
