// =====================================================
// 명과학 견본 대조 — 글에 적힌 해·달이 계산값과 같은지 기계로 본다(12/28)
// =====================================================
// 같은 명식이면 계산값(buildMgVolumeFacts)은 늘 같다 → 견본 md 를 다시 계산한 값과 맞대 본다.
//   ① 장마다 적힌 「○○○○년」은 그 장의 확정값에 있는 해여야 한다(표에 없는 해를 지어내지 않았나)
//   ② 「2027년 ○월」은 그 장에 배정된 달이어야 하고, 움직일/멈출 장은 배정된 달을 **빠짐없이** 써야 한다
//   ③ 지나온 해 장은 확정값의 해를 빠짐없이 짚어야 한다
//   ④ 열두 달 표(코드가 그린 것)가 바탕 판정과 같아야 한다
//   ⑤ 「자리」가 남아 있지 않아야 한다
//   ⑥ 본문에 사주 용어가 없어야 한다(근거 한 줄 「사주로 보면 — 」에서만) · ⑦ 장 첫 문단은 결론(굵은 제목·표로 시작 안 함)
//   ⑧ 당부 장 말고는 맨 끝 줄이 「사주로 보면 — 」 · ⑨ 「~했거나, 반대로 ~」 양쪽 말 없음(12/28 대장 의견)
//   ⑩ 손님을 「이분」으로 부르지 않음 · ⑪ 첫 장 말고는 근거 줄에 일간·강약 없음 · ⑫ 지나온 해: 흐린 말 한 해 한 번까지, 첫 문장은 계산값 장면(12/29 대장)
// 쓰는 법: node --import tsx scripts/check-myeonggwa-sample.ts <견본.md> <만세력.json> <female|male> <slug>
import { readFileSync } from "node:fs";

for (const [k, v] of Object.entries({
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000", NEXT_PUBLIC_SUPABASE_URL: "http://localhost", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "unused",
  NEXT_PUBLIC_TOSS_CLIENT_KEY: "unused",
})) if (!process.env[k]) process.env[k] = v;

async function main() {
  const [mdPath, rawPath, gender, slug] = process.argv.slice(2);
  const { buildMgVolumeFacts, MG_TARGET_YEAR_FOR_CHECK } = await import("../src/lib/saju/myeonggwa-facts").then((m) => ({ ...m, MG_TARGET_YEAR_FOR_CHECK: 2027 }));
  const { mgChapterKinds } = await import("../src/lib/saju/myeonggwa");
  const { MG_JARGON: JARGON, MG_BASE_TERMS, MG_HEDGE, MG_SCENE_WORDS, pastBlocks } = await import("../src/lib/saju/myeonggwa-facts");
  const md = readFileSync(mdPath, "utf8");
  const analysis = JSON.parse(readFileSync(rawPath, "utf8"));
  const f = buildMgVolumeFacts(slug, analysis, { gender: gender as "male" | "female" });
  if (!f) throw new Error("not a volume");
  const kinds = mgChapterKinds(slug);
  const Y = MG_TARGET_YEAR_FOR_CHECK;

  const chapters = md.split(/\n(?=###\s+\d+\.)/).filter((c) => /^###\s+\d+\./.test(c));
  const problems: string[] = [];
  const notes: string[] = [];
  if (chapters.length !== kinds.length) problems.push(`장 수 ${chapters.length} ≠ ${kinds.length}`);
  const birthYear = Number((analysis.daeun?.birth_info?.year) ?? 0);

  chapters.forEach((raw, i) => {
    const kind = kinds[i];
    // 코드가 그린 달력 표는 빼고 본다(표는 ④에서 따로)
    const body = raw.replace(/\*\*\d{4}년 열두 달 — 이 권의 달력\*\*[\s\S]*?◎ 아주 좋음[^\n]*\n(\s*\*\*왜 이 달만 골랐나\*\*[^\n]*\n?)?/, "").replace(/지나온 해가 맞았다면, 2027년도 같은 명식으로 [가-힣]+\./g, "");
    const facts = f.chapterFacts[i] ?? "";
    const allow = new Set(f.monthPlan[i]?.allow ?? []);
    const no = i + 1;

    // ① 해
    const years = [...new Set([...body.matchAll(/(19\d{2}|20\d{2})년/g)].map((m) => Number(m[1])))];
    for (const yr of years) {
      if (yr === birthYear) continue;
      if (yr === Y && (kind === "move" || kind === "stop" || kind === "advice" || kind === "years" || /2027/.test(facts))) continue;
      if (!facts.includes(String(yr))) problems.push(`${no}장(${kind}) 확정값에 없는 해 ${yr}년`);
    }
    // 범위 표기(2017~2026)는 대운 표에 있는 그대로여야 한다
    for (const m of body.matchAll(/(\d{4})\s*[~–-]\s*(\d{4})/g)) {
      // 대운 표 구간 그대로이거나, 구간 안의 해가 전부 확정값에 있는 해(「2028~2031년」 = 확정값의 네 해를 묶어 말함)면 된다
      const [a0, b0] = [Number(m[1]), Number(m[2])];
      const every = b0 >= a0 && b0 - a0 <= 10 && Array.from({ length: b0 - a0 + 1 }, (_, k) => a0 + k).every((y) => facts.includes(`${y}년`));
      if (!facts.includes(`${m[1]}~${m[2]}`) && !every) problems.push(`${no}장 확정값에 없는 구간 ${m[1]}~${m[2]}`);
    }
    // ② 달
    const months = [...new Set([...body.matchAll(new RegExp(`${Y}년\\s*(\\d{1,2})월`, "g"))].map((m) => `${Y}년 ${Number(m[1])}월`))];
    const loose = [...new Set([...body.matchAll(/(?<![\d년])\b(\d{1,2})월/g)].map((m) => `${Y}년 ${Number(m[1])}월`))];
    for (const m of months) if (!allow.has(m)) problems.push(`${no}장(${kind}) 배정 밖의 달 ${m}`);
    if (kind === "move" || kind === "stop") {
      for (const m of loose) if (!allow.has(m)) problems.push(`${no}장(${kind}) 배정 밖의 달(해 없이) ${m}`);
      for (const m of allow) if (!months.includes(m)) problems.push(`${no}장(${kind}) 배정된 ${m} 빠짐`);
      const heads = [...raw.matchAll(new RegExp(`^\\*\\*${Y}년\\s*(\\d{1,2})월\\*\\*`, "gm"))].map((m) => Number(m[1]));
      const dup = heads.filter((h, k) => heads.indexOf(h) !== k);
      if (dup.length) notes.push(`${no}장 같은 달 제목 두 번: ${dup.join(",")}월`);
    } else if (kind !== "advice" && months.length) {
      // 달을 안 맡은 장에서 달을 말했다
      problems.push(`${no}장(${kind}) 달 언급 금지인데 ${months.join(" · ")}`);
    }
    // ⑥~⑨ 읽히는 꼴
    const lines = body.split("\n").map((l) => l.trim()).filter(Boolean);
    const first = lines[1] ?? "";
    if (/^(\*\*|\||사주로 보면)/.test(first)) problems.push(`${no}장 첫 문단이 결론이 아님: ${first.slice(0, 30)}`);
    const last = lines[lines.length - 1] ?? "";
    const basisLines = lines.filter((l) => /^사주로 보면/.test(l));
    if (kind !== "advice" && !/^사주로 보면/.test(last)) problems.push(`${no}장 맨 끝 근거 줄(사주로 보면) 없음`);
    if (basisLines.length > 1) notes.push(`${no}장 근거 줄 ${basisLines.length}개`);
    const plainBody = lines.slice(1).filter((l) => !/^사주로 보면/.test(l)).join("\n");
    const jargon = [...new Set([...plainBody.matchAll(JARGON)].map((m) => m[0]))];
    if (jargon.length) problems.push(`${no}장 본문에 사주 용어: ${jargon.join(", ")}`);
    const hedges = [...plainBody.matchAll(/[가-힣]+거나,?\s*반대로[^.\n]{0,40}|반대로[^.\n]{0,40}수 있습니다/g)].map((m) => m[0]);
    if (hedges.length) problems.push(`${no}장 양쪽 말 ${hedges.length}번: ${hedges[0].slice(0, 30)}`);
    const ibun = (plainBody.match(/(?<![가-힣])이분(?!법|야|들)/g) ?? []).length;
    if (ibun) problems.push(`${no}장 손님을 「이분」으로 부름 ${ibun}번`);
    if (i > 0) for (const l of basisLines) if (MG_BASE_TERMS.test(l)) problems.push(`${no}장 근거 줄에 일간·강약 되풀이: ${l.slice(7, 40)}`);
    if (kind === "past") {
      for (const b of pastBlocks(plainBody)) {
        const hs = b.text.match(MG_HEDGE) ?? [];
        if (hs.length > 1) problems.push(`${no}장 ${b.year}년 흐린 말 ${hs.length}번(${[...new Set(hs)].join("·")})`);
        const p = f.past.find((x) => x.year === b.year);
        if (p && !MG_SCENE_WORDS[p.scene].test(b.first)) problems.push(`${no}장 ${b.year}년 첫 문장에 「${p.scene}」 장면 없음: ${b.first.slice(0, 30)}`);
      }
    }
    // ③ 지나온 해 빠짐
    if (kind === "past") {
      for (const p of f.past) if (!years.includes(p.year)) problems.push(`${no}장 지나온 해 ${p.year}년 빠짐`);
      const heads = [...raw.matchAll(/^\*\*(\d{4})년/gm)].map((m) => Number(m[1]));
      const dup = heads.filter((h, k) => heads.indexOf(h) !== k);
      if (dup.length) notes.push(`${no}장 같은 해 제목 두 번: ${dup.join(",")}`);
    }
  });

  // ④ 달력 표
  const rows = [...md.matchAll(/^\|\s*(\d{1,2})월\s*\|\s*(◎|○|·|△|×)\s*(좋음|보통|조심)\s*\|/gm)];
  if (rows.length !== 12) problems.push(`달력 표 줄 수 ${rows.length}`);
  for (const r of rows) {
    const m = f.months[Number(r[1]) - 1];
    if (!m || m.mark !== r[2] || m.base !== r[3]) problems.push(`달력 ${r[1]}월 ${r[2]}${r[3]} ≠ 계산 ${m?.mark}${m?.base}`);
  }
  // ⑤ 자리
  const jari = (md.match(/(?<!제)자리/g) ?? []).length;
  if (jari) problems.push(`「자리」 ${jari}번`);
  // 바탕과 반대로 고른 달은 그 권의 까닭이 붙어 있어야 한다(계산 쪽 규칙 검사)
  for (const p of f.plan.move) if (p.base === "조심" && !p.why.some((w) => /이 운에서는 열린다/.test(w))) problems.push(`움직일 달 ${p.label}이 조심인데 까닭 없음`);
  for (const p of f.plan.stop) if (p.base === "좋음" && !p.why.some((w) => /이 운에서는 멈춘다/.test(w))) problems.push(`멈출 달 ${p.label}이 좋음인데 까닭 없음`);

  const approx = f.months.filter((m) => m.approx).map((m) => m.month);
  console.log(JSON.stringify({
    file: mdPath.split(/[\\/]/).pop(), slug, ok: problems.length === 0, problems, notes,
    past: f.past.map((p) => p.year), move: f.plan.move.map((p) => p.month), stop: f.plan.stop.map((p) => p.month), approxMonths: approx,
  }));
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
