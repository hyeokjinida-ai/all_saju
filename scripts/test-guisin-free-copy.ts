// 귀신 무료 이야기 12종 × 갈래 — 손님 사주로 고른 글이 맞는지 (AI·API·DB 호출 없음)
//   node node_modules/tsx/dist/cli.mjs scripts/test-guisin-free-copy.ts
//  1) 육십갑자를 돌려 만든 명식(남녀·시 모름 포함)으로 열두 종의 모든 갈래가 실제로 나온다
//  2) 화면에 나갈 글에 {n}·{chars}·undefined 가 안 남고, 칸 수 말은 규칙이 센 값과 같다. 묶음 귀신은 종이와 「왜 붙었나」의 칸 수가 같다
//  3) 귀신마다 화면이 새 이야기로 그려지고, 새 칸이 없는 옛 저장 응답도 옛 공통 줄로 그려진다
import assert from "node:assert/strict";
import fs from "node:fs";
import Module from "node:module";

process.env.NEXT_PUBLIC_SITE_URL ??= "http://localhost:3000";
process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ??= "placeholder";
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://YOUR_PROJECT.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= "placeholder";
(Module as unknown as { _extensions: Record<string, (m: { exports: unknown }) => void> })._extensions[".css"] = (m) => {
  m.exports = new Proxy({}, { get: (_t, k) => (k === "__esModule" ? false : String(k)) });
};

const NUM = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟"];
const GROUP: Record<string, string> = { galgwi: "jaeseong", janggungwi: "gwanseong", yagwanggwi: "inseong", agwi: "siksang", dokgakgwi: "bigyeop" };

async function main() {
  const { pickGhostFromPillars, GHOST_ORDER } = await import("../src/lib/saju/guisin-ghost-rule");
  const { GUISIN_GHOST_COPY, guisinGhostCopy, guisinPraise } = await import("../src/lib/saju/guisin-free-copy");
  const G = "갑을병정무기경신임계", J = "자축인묘진사오미신유술해";
  let seed = 7;
  const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  const pc = () => { const i = rnd(60); return { gan: G[i % 10], ji: J[i % 12] }; };
  const seen = new Set<string>();
  const odd: Record<string, number> = {};
  const N = 20000;
  let six = 0, full = 0;
  for (let i = 0; i < N; i++) {
    const gender = i % 2 ? "male" as const : "female" as const;
    const p = { year: pc(), month: pc(), day: pc(), hour: i % 3 ? pc() : null };
    const { id, features: f } = pickGhostFromPillars(p, gender)!;
    const c = guisinGhostCopy(id, f, gender);
    const w = GUISIN_GHOST_COPY[id].why as Record<string, string>;
    const branch = Object.keys(w).filter((k) => k !== "lead").find((k) => new RegExp(`^${w[k].replace("{n}", `(${NUM.slice(1).join("|")})`)}$`).test(c.why.red))!;
    assert.ok(branch, `${id} 갈래를 못 찾음`);
    seen.add(`${id}.${branch}`);
    // 갈래가 규칙이 센 값과 맞는지 — 코드와 따로 적은 표
    const count = GROUP[id] ? f.group[GROUP[id] as "jaeseong"] : id === "yeokgwi" ? f.el.fire : id === "mulgwisin" ? f.el.water : id === "saengnyeong" ? f.support : id === "dalgyalgwisin" ? f.missing.length : null;
    const want = id === "sangsagwi" ? "red"
      : id === "yeogwi" ? (f.sip.sanggwan && f.sip.jeonggwan + f.sip.pyeongwan ? "red" : "redYangin")
      : id === "mujugohon" ? (f.yeokma ? (f.hwagae ? "red" : "redYeokma") : "redHwagae")
      : id === "saengnyeong" ? (f.support ? "red" : "redNone")
      : id === "dalgyalgwisin" ? (f.missing.length > 2 ? "redMany" : "red")
      : count! >= 3 ? "red" : "redFew";
    assert.equal(branch, want, `${id} 갈래`);
    if (w[branch].includes("{n}")) assert.ok(c.why.red.includes(`${NUM[count!]} ${id === "dalgyalgwisin" ? "가지" : "칸"}`), `${id} 칸 수 ${count}`);
    if (id === "yeogwi" && want === "redYangin") assert.ok(f.yangin);
    if (id === "saengnyeong") odd[`생령 돕는 글자 ${f.support}`] = (odd[`생령 돕는 글자 ${f.support}`] ?? 0) + 1;
    const praise = guisinPraise({ counts: f.group, chars: f.chars, ghostId: id, element: "water", strength: "weak", gender });
    assert.equal(praise.length, 5, "칭찬은 다섯 덩이");
    assert.ok(praise[0].includes(`${f.chars === 6 ? "여섯" : "여덟"} 글자`), "시를 모르면 여섯 글자");
    if (f.chars === 6) six++;
    if (praise[0].includes("꽉 찼데이")) {
      full++;
      const n = Math.max(...Object.values(f.group).filter((v) => praise[0].includes(`${NUM[v]} 칸`)));
      assert.ok(n >= 3, "「꽉 찼데이」는 세 칸 이상");
      if (GROUP[id]) assert.ok(praise[0].includes(`${NUM[count!]} 칸`) && c.why.red.includes(`${NUM[count!]} 칸`), `${id} 종이와 왜 붙었나 칸 수`);
    }
    for (const t of [...praise, c.sting2, c.bridge.open, c.bridge.red, c.bridge.back, c.why.lead, c.why.red]) assert.ok(t && !/[{}]|undefined/.test(t), `자리표가 남음: ${t}`);
    if (id === "agwi") assert.equal(c.bridge.back.includes("숟가락"), gender === "male", "아귀 남자 줄");
  }
  const all = GHOST_ORDER.flatMap((id) => Object.keys(GUISIN_GHOST_COPY[id].why).filter((k) => k !== "lead").map((k) => `${id}.${k}`));
  assert.deepEqual(all.filter((k) => !seen.has(k)), [], "명식으로 안 나오는 갈래");
  console.log(`1·2 ✓ 명식 ${N.toLocaleString()}개(시 모름 ${six.toLocaleString()}) — 갈래 ${all.length}개 모두 나옴 · 「꽉 찼데이」 ${Math.round((full / N) * 100)}%`, odd);

  const React = await import("react");
  (globalThis as { React?: unknown }).React = React;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { GuisinSajuTeaser } = await import("../src/components/products/GuisinSajuTeaser");
  const { buildGuisinReading, ghostPublicOf } = await import("../src/lib/saju/guisin");
  const { GUISIN_GHOST_LIST } = await import("../src/lib/saju/guisin-ghosts");
  const { GUISIN_BRIDGE_LINES } = await import("../src/lib/saju/guisin-reveal-talk");
  const { buildResultView } = await import("../src/lib/saju/result-view");
  const { ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  const analysis = JSON.parse(fs.readFileSync("scripts/fixtures/saju-grade-15jang-analysis.json", "utf8"));
  const input = { name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false, gender: "female" as const, calendar: "solar" as const, concerns: [] as string[] };
  const view = buildResultView({ ...input, myeongsik: ganjiToMyeongsik(analysis)!, rawAnalysis: analysis, showScores: false });
  const base = buildGuisinReading({ ...input, analysis, view });
  const render = (reading: unknown) => renderToStaticMarkup(React.createElement(GuisinSajuTeaser, { reading, loading: false, name: "검수", gv: "a", price: 39900, compareAtPrice: 500000, payInView: false, pillars: view.pillars } as never));
  const line = (t: string) => t.split("\n").at(-1)!;
  for (const g of GUISIN_GHOST_LIST) {
    const ghost = ghostPublicOf(g, { young: "", near: "", hasYear: true });
    const html = render({ ...base, ghost });
    for (const t of [ghost.sting2!, ghost.bridge!.open, ghost.bridge!.red, ghost.bridge!.back, ghost.why!.lead, ghost.why!.red]) assert.ok(html.includes(line(t)), `${g.id} 화면에 「${line(t)}」`);
    assert.ok(!html.includes("제자리고"), `${g.id} 옛 다리 줄이 남음`);
    assert.deepEqual([...html.matchAll(/data-guisin-chapter-note="(\d+)"/g)].map((m) => m[1]), ["3", "8", "10", "1"], `${g.id} 몇 편 표시`);
    assert.equal((html.match(/<li class="tocItem"/g) ?? []).length, 10, "차례 열 편이 다 보인다");
    // 옛 저장 응답 — 새 칸이 없다
    const { sting2: _s, bridge: _b, why: _w, ...old } = ghost;
    const oldHtml = render({ ...base, paragraphs: ["옛 줄 하나 아이가.", "옛 줄 둘 하제."], ghost: old });
    assert.ok(oldHtml.includes("옛 줄 하나 아이가.") && GUISIN_BRIDGE_LINES.every((t) => oldHtml.includes(line(t))) && !oldHtml.includes("data-guisin-why"), `${g.id} 옛 응답`);
  }
  assert.ok(!render({ ...base, ghost: null }).includes("data-guisin-why"), "귀신이 없어도 화면이 그려진다");
  console.log("3 ✓ 열두 종 화면 · 옛 저장 응답 · 귀신 없음");
  console.log("PASS test-guisin-free-copy");
}
main().catch((e) => { console.error(e); process.exit(1); });
