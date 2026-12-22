// W36 귀신사주 무료 귀신 칸 — 귀신 한 줄·장면 앞부분은 보이고, 이름은 어디로도 새지 않는지 (AI·API·DB 호출 없음)
//   node node_modules/tsx/dist/cli.mjs scripts/test-guisin-free-ghost-leak.ts
//  1) 무료 응답(guisinGhostPublic) 열두 종: 키는 id·image·line·since·particle·nameLength·young·near 뿐, 이름·한자·버릇·정체·가린 뒷말이 없다
//  2) 무료 화면(GuisinSajuTeaser, A판) 열두 종: 「그놈이 누구냐면—」 → 귀신 한 줄 → 그림(「?」) → 할매 받는 말 + 이름 ███ → 장면 → 이어짐 ███,
//     HTML(글·alt·속성)에 이름·한자·버릇·정체·가린 뒷말이 없다 · gv 측정 칸(data-guisin-ghost-slot data-gv) 유지
//  3) 클라이언트 화면 파일이 귀신 사전(guisin-ghosts.ts)을 값으로 불러오지 않는다(불러오면 열두 종 이름이 브라우저 번들에 실린다)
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

async function main() {
  const React = await import("react");
  (globalThis as { React?: unknown }).React = React;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { GuisinSajuTeaser } = await import("../src/components/products/GuisinSajuTeaser");
  const { GUISIN_GHOST_LIST } = await import("../src/lib/saju/guisin-ghosts");
  const { GUISIN_REVEAL_TALK } = await import("../src/lib/saju/guisin-reveal-talk");
  const { buildGuisinReading, guisinGhostPublic } = await import("../src/lib/saju/guisin");
  const { buildResultView } = await import("../src/lib/saju/result-view");
  const { ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  type Analysis = import("../src/lib/saju/saju-api").SajuAnalysisResponse;

  const analysis = JSON.parse(fs.readFileSync("scripts/fixtures/saju-grade-15jang-analysis.json", "utf8")) as Analysis;
  const input = { name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false, gender: "female" as const, calendar: "solar" as const, concerns: [] as string[] };
  const view = buildResultView({ ...input, myeongsik: ganjiToMyeongsik(analysis)!, rawAnalysis: analysis, showScores: false });
  const base = buildGuisinReading({ ...input, analysis, view, relationship: null });
  assert.ok(base?.ghost, "견본 원국에 귀신이 골라져야 한다");
  const pub = guisinGhostPublic(analysis, "female")!;
  assert.deepEqual(Object.keys(pub).sort(), ["id", "image", "line", "nameLength", "near", "particle", "since", "young"].sort(), "무료 응답 귀신 키");
  const plain = (t: string) => t.replace(/<[^>]+>/g, " ");

  for (const g of GUISIN_GHOST_LIST) {
    const hidden = g.paid.since.replace(/[^가-힣]/g, "").slice(g.free.scene.replace(/[^가-힣]/g, "").length + g.free.lead.replace(/[^가-힣]/g, "").length);
    const secrets = [g.name, g.hanja, g.habit, g.paid.identity.slice(0, 12), g.use.slice(0, 12), g.paid.howTo.slice(0, 12), g.imageAlt.slice(0, 12)];
    const ghost = { id: g.id, image: g.image, line: g.line, since: g.free, particle: g.particle, nameLength: g.name.length, young: "", near: "" };
    // 1) 응답 꼴 — 화면이 받는 값 그대로
    const json = JSON.stringify(ghost);
    for (const sec of secrets) assert.ok(!json.includes(sec), `${g.id} 무료 응답에 「${sec}」`);
    if (hidden.length >= 4) assert.ok(!json.replace(/[^가-힣]/g, "").includes(hidden.slice(0, 6)), `${g.id} 가린 뒷말이 응답에 실림`);
    // 2) 화면
    const reading = { ...base!, ghost };
    const html = renderToStaticMarkup(React.createElement(GuisinSajuTeaser, { reading, loading: false, name: "검수", gv: "a", price: 39900, compareAtPrice: 500000, payInView: false, pillars: view.pillars } as never));
    assert.ok(/data-guisin-ghost-slot[^>]*data-gv="a"|data-gv="a"[^>]*data-guisin-ghost-slot/.test(html), `${g.id} gv 측정 칸`);
    const slot = /<section[^>]*data-guisin-ghost-slot[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
    const order = ["그놈이 누구냐면—", `“${g.line}”`, ">?<", GUISIN_REVEAL_TALK.heard, "data-guisin-name-mask", g.free.scene, g.free.lead].map(k => slot.indexOf(k));
    assert.ok(order.every(i => i >= 0) && order.every((v, i) => i === 0 || v > order[i - 1]), `${g.id} 귀신 칸 순서 ${order.join(",")}`);
    assert.ok(new RegExp(`data-guisin-name-mask[^>]*>${"█".repeat(Math.max(2, g.name.length))}<`).test(slot), `${g.id} 이름 칸 글자 수만큼 가림`);
    assert.ok(!/카는 놈|불렀다/.test(plain(slot)), `${g.id} 천기문 「카는 놈·불렀다」 꼴`);
    for (const sec of secrets) assert.ok(!html.includes(sec), `${g.id} 화면 HTML 에 「${sec}」`);
    if (hidden.length >= 4) assert.ok(!html.replace(/[^가-힣]/g, "").includes(hidden.slice(0, 6)), `${g.id} 가린 뒷말이 화면에`);
  }
  console.log(`1·2 ✓ 귀신 ${GUISIN_GHOST_LIST.length}종 — 무료 응답 키 8개 · 화면 「그놈이 누구냐면—」→ 한 줄 → 「?」 그림 → 할매 말 + 이름 ███ → 장면 → 이어짐 ███ · 이름·한자·버릇·정체·가린 뒷말 0 · gv 칸 유지`);

  // 3) 클라이언트 번들 — 화면 파일은 귀신 사전을 타입으로만 불러온다
  for (const f of ["src/components/products/GuisinSajuTeaser.tsx", "src/lib/saju/guisin-reveal-talk.ts", "src/lib/saju/guisin-ab.ts", "src/lib/guisin-track.ts"]) {
    const src = fs.readFileSync(f, "utf8");
    assert.ok(!/^import\s+(?!type\b)[^;]*guisin-ghosts/m.test(src), `${f} 가 귀신 사전을 값으로 불러옴`);
  }
  console.log("3 ✓ 클라이언트 화면 파일이 귀신 사전을 값으로 안 불러옴(이름이 번들에 안 실림)");
  console.log("PASS test-guisin-free-ghost-leak");
}
main().catch((e) => { console.error(e); process.exit(1); });
