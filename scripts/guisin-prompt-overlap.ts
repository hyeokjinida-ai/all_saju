// 귀신사주 프롬프트 재료 겹침 검사 (W32) — 모델이 그대로 옮겨 쓸 수 있는 말만 본다. AI 호출 없음.
//   node node_modules/tsx/dist/cli.mjs scripts/guisin-prompt-overlap.ts
//  · guisin-prompt.ts: 「…」 “…” 안의 예시 말(✗ 예시는 뺀다 — 쓰지 말라는 말이라 겹쳐도 옮겨지지 않는다)
//  · guisin-plain.ts: 할매 말 표·달력의 따옴표 문자열 전부
//  · guisin-ghosts.ts: 사전 값(한 줄·버릇·부리믄 무기·넘친 기운·정체·언제부터·부리는 법)
import fs from "node:fs";
import { GUISIN_GHOST_LIST } from "../src/lib/saju/guisin-ghosts";
import { loadOverlapIndex, overlapHits } from "./guisin-overlap";

const idx = loadOverlapIndex();
const items: { where: string; text: string }[] = [];

const promptSrc = fs.readFileSync("src/lib/saju/guisin-prompt.ts", "utf8");
for (const line of promptSrc.split("\n")) {
  // 줄 안의 ✗ 예시는 → 앞까지 잘라 버린다
  const keep = line.replace(/✗[^→]*→/g, "").replace(/✗\s*[「“][^」”]*[」”]/g, "");
  if (/^\s*✗/.test(line) && !/→/.test(line)) continue;
  for (const m of keep.matchAll(/[「“]([^」”]{4,})[」”]/g)) items.push({ where: "prompt", text: m[1] });
}
const plainSrc = fs.readFileSync("src/lib/saju/guisin-plain.ts", "utf8");
for (const m of plainSrc.matchAll(/"([^"\n]*[가-힣][^"\n]*)"/g)) if (!/^\[/.test(m[1])) items.push({ where: "plain", text: m[1] });
for (const g of GUISIN_GHOST_LIST) {
  for (const [k, v] of Object.entries({ line: g.line, habit: g.habit, use: g.use, overflow: g.overflow, ...g.paid })) items.push({ where: `ghost:${g.name}.${k}`, text: v });
}

let n = 0;
for (const it of items) {
  for (const h of overlapHits(it.text, idx)) {
    n++;
    console.log(`[${it.where}] ${h.src}${h.file ? `(${h.file})` : ""} 「${h.gram}」 :: ${it.text.slice(0, 70)}`);
  }
}
console.log(`검사한 말 ${items.length}개 · 6글자 겹침 ${n}건`);
process.exitCode = n ? 1 : 0;
