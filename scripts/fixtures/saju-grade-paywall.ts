import { mkdir, writeFile } from "node:fs/promises";
import { buildSajuGrade } from "../../src/lib/saju/grade";
import type { ResultView } from "../../src/lib/saju/result-view";

// 합성 검수 데이터. 실제 고객·실제 만세력 조회 결과가 아니다.
const view: ResultView = {
  brand: { title: "", sub: "" }, ilgan: { element: "earth", title: "", type: "" }, birthLine: "검수 표본",
  pillars: [
    { label: "년", gan: { char: "甲", read: "갑", element: "wood" }, ji: { char: "戌", read: "술", element: "earth" } },
    { label: "월", gan: { char: "己", read: "기", element: "earth" }, ji: { char: "巳", read: "사", element: "fire" } },
    { label: "일", isDay: true, gan: { char: "戊", read: "무", element: "earth" }, ji: { char: "午", read: "오", element: "fire" } },
  ],
  ohaeng: [
    { key: "wood", count: 1 }, { key: "fire", count: 2 }, { key: "earth", count: 3 },
    { key: "metal", count: 0 }, { key: "water", count: 0 },
  ], categories: [],
};
const grade = buildSajuGrade({ view, gender: "female", birthDate: "1994-06-01", analysis: {
  sinStrength: { strength: "신강" },
  sipseong: { summary: { bigyeop: 2, siksang: 1, jaeseong: 0, gwanseong: 1, inseong: 2 } },
  daeun: { all_daeun: [{ year_start: 2024 }, { year_start: 2034 }, { year_start: 2044 }] },
  sibisinsals: [{ name: "겁살", formed: true }],
} });
async function main() {
  await mkdir(".qa", { recursive: true });
  await writeFile(".qa/paywall-fixture.json", JSON.stringify({ ok: true, view, grade, teaser: null }));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
