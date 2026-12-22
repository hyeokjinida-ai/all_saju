// 귀신사주 유료 결과지 「사람 결」 측정 (W32, 2026-12-22) — AI 호출 없음
//   node node_modules/tsx/dist/cli.mjs scripts/guisin-voice-measure.ts <결과.md> [<결과.md> …] [--json <저장.json>]
// 세는 것:
//  ① 「~가 아니라」 꼴(아니라·아이라·아니고·게 아니) — 한글 1만 자당(W31 노트와 같은 자)
//  ② 본문 끝맺음 — 입말 비율·글말 「~다」 비율(guisin-check 그대로), 끝맺음 갈래 분포, 「~데이·~카이·~아이가·~카더라」 몫
//  ③ 장 첫 문장이 숫자·날짜·대사로 시작하는 비율
//  ④ 남의 말(카더라·카데·그카 …) 한글 1만 자당
//  ⑤ 원조(토속사주)·천기문·나무위키 6글자 겹침 + 원조·천기문 8글자 겹침(W24 자 — 흔한 말 우연 겹침을 걷어 낸 베끼기 신호)
//  ⑥ W18 검사기 hard 목록
import fs from "node:fs";
import { splitChapters } from "../src/lib/saju/chapters";
import { parseGuisinChapter } from "../src/lib/saju/guisin-paid";
import { checkGuisinMarkdown, endingKind, sentencesOf } from "../src/lib/saju/guisin-check";
import { loadOverlapIndex, overlapHits, hangulOnly } from "./guisin-overlap";

const args = process.argv.slice(2);
const jsonAt = args.indexOf("--json");
const jsonOut = jsonAt >= 0 ? args[jsonAt + 1] : "";
const files = args.filter((a, i) => a !== "--json" && i !== jsonAt + 1);

export const ANIRA = /아니라|아이라|아니고|게 아니/g;
/** 「X 아이다. Y인 기라」처럼 문장을 끊어 뒤집는 꼴 — 참고로만 센다 */
const ANIRA_SPLIT = /(?:건|게|기|거)\s?(?:아이다|아이데이|아니다)[.!]/g;
const OTHERS_SAY = /카더라|카데|그카|캤|카던|카는|라 카|다 카|하더라|그라더라/g;
const NEW_SPOKEN = new Set(["데이", "카이", "아이가", "카더라", "라카이", "카데"]);

const idx = loadOverlapIndex();
const idx8 = loadOverlapIndex(8);
const rows: Record<string, unknown>[] = [];

for (const f of files) {
  const md = fs.readFileSync(f, "utf8");
  const han = hangulOnly(md).length;
  const per10k = (n: number) => Math.round((n / han) * 10000 * 10) / 10;
  const anira = (md.match(ANIRA) ?? []).length;
  const aniraSplit = (md.match(ANIRA_SPLIT) ?? []).length;
  const others = (md.match(OTHERS_SAY) ?? []).length;
  const chk = checkGuisinMarkdown(md);

  const { chapters } = splitChapters(md);
  const kinds = new Map<string, number>();
  let bodyN = 0;
  let sections = 0;
  let sectionsConcrete = 0;
  const firstLines: string[] = [];
  for (const ch of chapters) {
    const detail = parseGuisinChapter(ch.body).detail;
    for (const s of sentencesOf(detail)) {
      const k = endingKind(s);
      kinds.set(k, (kinds.get(k) ?? 0) + 1);
      bodyN++;
    }
    const lines = detail.split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (!/^\s*\*\*[^*]+\*\*\s*$/.test(lines[i])) continue;
      const next = lines.slice(i + 1).find((l) => l.trim() && !/^\s*\*\*[^*]+\*\*\s*$/.test(l));
      if (!next) continue;
      const first = sentencesOf(next)[0] ?? next.trim();
      sections++;
      if (/\d|[“"「『]|[일이삼사오육칠팔구십]\s?(?:년|월|시|살|번|원)|열\s?(?:두|한|세)\s?살|새벽|밤\s?\d|장날/.test(first)) sectionsConcrete++;
      firstLines.push(first);
    }
  }
  const newSpoken = [...kinds].filter(([k]) => NEW_SPOKEN.has(k)).reduce((s, [, n]) => s + n, 0);
  const hits = overlapHits(md, idx);
  const hits8 = overlapHits(md, idx8, 8);
  rows.push({
    file: f,
    hangul: han,
    anira,
    aniraPer10k: per10k(anira),
    aniraSplit,
    othersSay: others,
    othersPer10k: per10k(others),
    bodySentences: chk.stats.bodySentences,
    spokenRatio: Math.round(chk.stats.spokenRatio * 1000) / 10,
    writtenDaRatio: Math.round(chk.stats.writtenDaRatio * 1000) / 10,
    newSpokenRatio: Math.round((newSpoken / Math.max(1, bodyN)) * 1000) / 10,
    endingTop: [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, n]) => `${k} ${n}`),
    sections,
    sectionsConcrete,
    overlapOrigin: hits.filter((h) => h.src === "원조").length,
    overlapNamu: hits.filter((h) => h.src === "나무위키").length,
    overlap8Origin: hits8.length,
    overlap8Samples: hits8.slice(0, 20).map((h) => `${h.file} 「${h.gram}」 :: ${h.line}`),
    overlapSamples: hits.slice(0, 40).map((h) => `${h.src}${h.file ? `(${h.file})` : ""} 「${h.gram}」 :: ${h.line}`),
    hard: chk.hard,
    warnN: chk.warn.length,
    firstLines,
  });
}

for (const r of rows) {
  console.log(`\n== ${r.file}`);
  console.log(`한글 ${r.hangul}자 · 「아니라」꼴 ${r.anira}번(1만 자당 ${r.aniraPer10k}) · 끊어 뒤집기 ${r.aniraSplit}번 · 남의 말 ${r.othersSay}번(1만 자당 ${r.othersPer10k})`);
  console.log(`본문 ${r.bodySentences}문장 · 입말 ${r.spokenRatio}% · 글말「~다」 ${r.writtenDaRatio}% · 데이·카이·아이가·카더라 ${r.newSpokenRatio}%`);
  console.log(`끝맺음 상위: ${(r.endingTop as string[]).join(" / ")}`);
  console.log(`장 첫 문장 숫자·날짜·대사 ${r.sectionsConcrete}/${r.sections}`);
  console.log(`6글자 겹침 원조 ${r.overlapOrigin} · 나무위키 ${r.overlapNamu} · 8글자 겹침 원조 ${r.overlap8Origin}`);
  for (const s of (r.overlap8Samples as string[]).slice(0, 8)) console.log(`   8> ${s}`);
  for (const s of (r.overlapSamples as string[]).slice(0, 12)) console.log(`   ${s}`);
  console.log(`hard ${(r.hard as string[]).length}: ${(r.hard as string[]).join(" | ")}`);
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(rows, null, 2), "utf8");
