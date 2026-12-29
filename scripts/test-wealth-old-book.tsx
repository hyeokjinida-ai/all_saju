// 예전에 산 재물운 결과지(말풍선 없는 글)에 새 기준 해 그림이 붙어 글과 어긋나지 않는지
import assert from "node:assert/strict";
import Module from "node:module";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
(Module as unknown as { _extensions: Record<string, (m: { exports: unknown }) => void> })._extensions[".css"] = (m) => { m.exports = new Proxy({}, { get: (_, k) => (k === "__esModule" ? false : String(k)) }); };
(globalThis as { React?: unknown }).React = React;
async function main() {
const { WealthResult } = await import("../src/components/saju/WealthResult");
type P = Parameters<typeof WealthResult>[0];
const m = (label: string) => ({ label, score: 1, reason: "" });
const facts = { score: 60, top: [m("2027년 3월")], bad: [m("2027년 8월")], years: [m("2028년"), m("2030년")], best: 2030, fiveYears: [2027, 2028, 2029, 2030, 2031].map(year => ({ year, rel: "", rel2: "", tone: year === 2028 ? "out" : "plain" })), months: [], sip: { bigyeop: 1, siksang: 1, jaeseong: 1, gwanseong: 1, inseong: 1 }, hap: 1, chung: 1, ilgan: { hanja: "甲", ko: "갑", strength: "" }, ohaeng: [], lack: [], daeunYears: [] } as unknown as P["facts"];
const draw = (bubble?: string) => renderToStaticMarkup(<WealthResult {...{ facts, name: "시험", birthLine: "", chapters: Array.from({ length: 8 }, (_, i) => ({ no: i + 1, title: `제목${i + 1}`, paragraphs: ["글"], ...(bubble ? { bubble } : {}) })) } as unknown as P} />);
const old = draw(), now = draw("말풍선");
assert.match(old, /2028년 · 2030년/); assert.doesNotMatch(old, /앞으로 다섯 해|새는 해/);
assert.match(now, /앞으로 다섯 해/); assert.match(now, /2030년/); assert.doesNotMatch(now, /2028년 · 2030년/);
console.log("PASS 예전 재물운 결과지는 그때 고른 해 그대로");
}
main().catch(e => { console.error(e); process.exit(1); });
