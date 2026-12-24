// W36 귀신사주 무료 귀신 칸 — 귀신 한 줄·장면 앞부분은 보이고, 이름은 어디로도 새지 않는지 (AI·API·DB 호출 없음)
//   node node_modules/tsx/dist/cli.mjs scripts/test-guisin-free-ghost-leak.ts
//  1) 무료 응답(guisinGhostPublic·ghostPublicOf) 열두 종: 키는 id·image·line·since·particle·nameLength·young·near·sting·seats·frame 뿐,
//     이름·한자·버릇·정체·가린 뒷말·돈/사람 가린 답(ans)·할매 달력 ★ 해가 없다(W55: 응답 전체 reading JSON 으로 본다)
//  2) 무료 화면(GuisinSajuTeaser, W55 원조 순서) 열두 종: ① 부르는 말 → ② 「니 넋에 박힌 결」·찌르는 말 → ③ 니 탓 아이다·그놈이 누구냐면—
//     → ④ 귀신 한 줄 + 할매 받는 말 + 이름 붉은 종이(「?」 없음) → ⑤ 돈·사람·때(흐린 채움말, 붉은 종이 없음)·붙은 날(붉은 종이) → ⑥ 차례 → 값.
//     값(39,900원)은 ⑤ 뒤에서 처음 나온다. HTML(글·alt·속성)에 이름·한자·버릇·정체·가린 답이 없다 · gv 측정 칸(data-guisin-ghost-slot data-gv) 유지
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
  const { GUISIN_REVEAL_TALK, GUISIN_STORY_TALK } = await import("../src/lib/saju/guisin-reveal-talk");
  const { buildGuisinReading, guisinGhostPublic, ghostPublicOf } = await import("../src/lib/saju/guisin");
  const { guisinStarYear } = await import("../src/lib/saju/guisin-year");
  const { buildResultView } = await import("../src/lib/saju/result-view");
  const { ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  type Analysis = import("../src/lib/saju/saju-api").SajuAnalysisResponse;

  const analysis = JSON.parse(fs.readFileSync("scripts/fixtures/saju-grade-15jang-analysis.json", "utf8")) as Analysis;
  const input = { name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false, gender: "female" as const, calendar: "solar" as const, concerns: [] as string[] };
  const view = buildResultView({ ...input, myeongsik: ganjiToMyeongsik(analysis)!, rawAnalysis: analysis, showScores: false });
  const base = buildGuisinReading({ ...input, analysis, view, relationship: null });
  assert.ok(base?.ghost, "견본 원국에 귀신이 골라져야 한다");
  const pub = guisinGhostPublic(analysis, "female")!;
  assert.deepEqual(Object.keys(pub).sort(), ["frame", "id", "image", "line", "nameLength", "near", "particle", "seats", "since", "sting", "sting2", "bridge", "why", "young"].sort(), "무료 응답 귀신 키");
  assert.deepEqual(Object.keys(pub.seats).sort(), ["money", "people", "time"], "무료 응답 자리 키");
  assert.deepEqual(Object.keys(pub.seats.money).sort(), ["fill", "len", "post", "pre"], "돈 자리는 앞말·뒷말·글자 수·채움말만");
  const starYear = guisinStarYear(analysis);
  assert.ok(starYear != null, "견본 명식에 할매 달력 ★ 해가 있어야 「때」 칸을 본다");
  assert.ok(!JSON.stringify({ ...base, ghost: pub }).includes(String(starYear)), "무료 응답에 ★ 해 숫자가 실림");
  const plain = (t: string) => t.replace(/<[^>]+>/g, " ");
  const sealCount = (h: string) => (h.match(/█/g) ?? []).length;

  for (const g of GUISIN_GHOST_LIST) {
    const hidden = g.paid.since.replace(/[^가-힣]/g, "").slice(g.free.scene.replace(/[^가-힣]/g, "").length + g.free.lead.replace(/[^가-힣]/g, "").length);
    const secrets = [g.name, g.hanja, g.habit, g.paid.identity.slice(0, 12), g.use.slice(0, 12), g.paid.howTo.slice(0, 12), g.imageAlt.slice(0, 12), g.seats.money.ans, g.seats.people.ans];
    const ghost = ghostPublicOf(g, { young: "", near: "", hasYear: true });
    // 1) 응답 꼴 — 화면이 받는 값 그대로(/api/saju/chart 의 guisin = reading 전체)
    const json = JSON.stringify({ ...base, ghost });
    assert.ok(!json.includes(String(starYear)), `${g.id} 무료 응답에 ★ 해`);
    for (const sec of secrets) assert.ok(!json.includes(sec), `${g.id} 무료 응답에 「${sec}」`);
    if (hidden.length >= 4) assert.ok(!json.replace(/[^가-힣]/g, "").includes(hidden.slice(0, 6)), `${g.id} 가린 뒷말이 응답에 실림`);
    // 2) 화면
    const reading = { ...base!, ghost };
    const html = renderToStaticMarkup(React.createElement(GuisinSajuTeaser, { reading, loading: false, name: "검수", gv: "a", price: 39900, compareAtPrice: 500000, payInView: false, pillars: view.pillars } as never));
    assert.ok(/data-guisin-ghost-slot[^>]*data-gv="a"|data-gv="a"[^>]*data-guisin-ghost-slot/.test(html), `${g.id} gv 측정 칸`);
    const slot = /<section[^>]*data-guisin-ghost-slot[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
    const firstLine = (t: string) => t.split("\n")[0];
    const order = ["검수야.", "니 넋에 박힌 결", firstLine(g.sting), firstLine(ghost.sting2!), firstLine(ghost.bridge!.open), firstLine(GUISIN_STORY_TALK.gold), firstLine(ghost.bridge!.red), GUISIN_STORY_TALK.notYourFault, firstLine(ghost.bridge!.back), "그놈이 누구냐면—", "data-guisin-ghost-slot", `“${g.line}”`, GUISIN_REVEAL_TALK.heard, "data-guisin-name-mask", GUISIN_STORY_TALK.whyHead, firstLine(ghost.why!.lead), firstLine(ghost.why!.red),
      "data-guisin-lock", g.seats.money.pre.replace(/[“"‘(]$/, ""), g.seats.people.pre.replace(/[“"‘(]$/, ""), g.seats.time, g.free.scene, g.free.lead, "guisin-toc", "data-guisin-offer-lead"].map((k) => html.indexOf(k));
    assert.ok(order.every((i) => i >= 0) && order.every((v, i) => i === 0 || v > order[i - 1]), `${g.id} 화면 순서 ${order.join(",")}`);
    assert.ok(!slot.includes(">?<"), `${g.id} 그림 칸에 「?」가 남음`);
    const priceAt = html.indexOf("39,900원");
    assert.ok(priceAt > html.indexOf("data-guisin-lock") && priceAt > html.indexOf("guisin-toc"), `${g.id} 값이 ⑤·차례보다 먼저 나옴`);
    const nameMask = /<span[^>]*data-guisin-name-mask[^>]*>([\s\S]*?)<\/span><\/h2>/.exec(slot)?.[1] ?? "";
    assert.equal(sealCount(nameMask), Math.max(2, g.name.length), `${g.id} 이름 칸 글자 수만큼 가림`);
    const seatHtml = (k: string) => new RegExp(`<div[^>]*data-guisin-seat="${k}"[^>]*>([\\s\\S]*?)</div>`).exec(html)?.[1] ?? "";
    const blurOf = (k: string) => [...seatHtml(k).matchAll(/<i[^>]*class="payBlur"[^>]*data-guisin-seat-blur[^>]*>([^<]*)<\/i>/g)].map((m) => m[1]);
    for (const k of ["money", "people", "time"]) {
      assert.equal(sealCount(seatHtml(k)), 0, `${g.id} ${k} 칸에 붉은 종이가 남음`);
      assert.equal(blurOf(k).length, 1, `${g.id} ${k} 칸 흐린 가림 하나`);
    }
    for (const k of ["money", "people"] as const) {
      const fill = blurOf(k)[0];
      assert.ok(fill.length <= 6 && !g.seats[k].ans.includes(fill) && !fill.includes(g.seats[k].ans), `${g.id} ${k} 채움말 「${fill}」이 답과 겹치거나 김`);
    }
    assert.ok(/20<i[^>]*>○○<\/i>년/.test(seatHtml("time")), `${g.id} 때 칸 「20○○년」`);
    assert.ok(sealCount(/data-guisin-ghost-since[\s\S]*?<\/div>/.exec(html)?.[0] ?? "") > 0, `${g.id} 붙은 날 붉은 종이 유지`);
    assert.ok(!/카는 놈|불렀다/.test(plain(slot)), `${g.id} 천기문 「카는 놈·불렀다」 꼴`);
    for (const sec of secrets) assert.ok(!html.includes(sec), `${g.id} 화면 HTML 에 「${sec}」`);
    if (hidden.length >= 4) assert.ok(!html.replace(/[^가-힣]/g, "").includes(hidden.slice(0, 6)), `${g.id} 가린 뒷말이 화면에`);
  }
  // 옛 저장 응답(채움말 없음)도 그려진다
  const { money: om, people: op, time: ot } = pub.seats;
  const old = { ...pub, seats: { money: { pre: om.pre, len: om.len, post: om.post }, people: { pre: op.pre, len: op.len, post: op.post }, time: ot } };
  const oldHtml = renderToStaticMarkup(React.createElement(GuisinSajuTeaser, { reading: { ...base!, ghost: old }, loading: false, name: "검수", gv: "a", price: 39900, payInView: false, pillars: view.pillars } as never));
  assert.equal((oldHtml.match(/data-guisin-seat-blur/g) ?? []).length, 3, "옛 응답도 흐린 칸 셋");
  console.log(`1·2 ✓ 귀신 ${GUISIN_GHOST_LIST.length}종 — 무료 응답 키 14개(가린 답·★ 해 없음) · 화면 ① 부르는 말 → ② 넋에 박힌 결·찌르는 말 → ③ 귀신 장면·니 탓 아이다 → ④ 한 줄·이름 붉은 종이·왜 붙었나 → ⑤ 돈·사람·때·붙은 날 → ⑥ 차례 → 값 · 이름·한자·버릇·정체·가린 답 0 · gv 칸 유지`);

  // 3) 클라이언트 번들 — 화면 파일은 귀신 사전을 타입으로만 불러온다
  for (const f of ["src/components/products/GuisinSajuTeaser.tsx", "src/lib/saju/guisin-reveal-talk.ts", "src/lib/saju/guisin-ab.ts", "src/lib/guisin-track.ts"]) {
    const src = fs.readFileSync(f, "utf8");
    assert.ok(!/^import\s+(?!type\b)[^;]*guisin-ghosts/m.test(src), `${f} 가 귀신 사전을 값으로 불러옴`);
  }
  console.log("3 ✓ 클라이언트 화면 파일이 귀신 사전을 값으로 안 불러옴(이름이 번들에 안 실림)");
  console.log("PASS test-guisin-free-ghost-leak");
}
main().catch((e) => { console.error(e); process.exit(1); });
