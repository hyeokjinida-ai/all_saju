// 사주 등급 유료 결과지 v3 — 저장 형식.
//
// saju_results.interpretation_md 한 칸에 두 가지를 함께 담는다.
//  1) 맨 앞 HTML 주석 안의 JSON(GradePaidResult) — 결과 화면이 읽는 정본
//  2) 그 아래 사람이 읽는 마크다운(### n. 제목) — 공용 복구 장치(countPendingChapters·hasRealInterpretation)가
//     이 부분으로 「아직 준비 중인 장」을 센다. 그래서 pending 장은 공용 자리표시(PENDING_CHAPTER_NOTE)를 그대로 쓴다.
// 새 컬럼·마이그레이션이 필요 없다.
import { GRADE_BLOCKER_FIX, GRADE_BLOCKER_TITLE } from "@/lib/saju/grade-blocker-scene";
import { PENDING_CHAPTER_NOTE } from "@/lib/saju/chapters";
import type { GradeCard, GradeChapter, GradePaidResult } from "./types";

const OPEN = "<!--saju-grade-v3";
const CLOSE = "-->";

/** 결과 → 저장할 interpretation_md */
export function serializeGradeResult(result: GradePaidResult): string {
  // JSON 안에 「-->」가 생기면 주석이 끊긴다 — 유니코드 이스케이프로 막는다(JSON.parse 는 그대로 읽는다).
  const json = JSON.stringify(result).replace(/-->/g, "--\\u003e");
  return `${OPEN}\n${json}\n${CLOSE}\n\n${renderGradeResultMarkdown(result)}`;
}

/** 저장된 interpretation_md → 결과(없거나 다른 상품 형식이면 null) */
export function parseGradeResult(md: string | null | undefined): GradePaidResult | null {
  if (!md || !md.startsWith(OPEN)) return null;
  const end = md.indexOf(`\n${CLOSE}`);
  if (end < 0) return null;
  try {
    const v = JSON.parse(md.slice(OPEN.length, end).trim()) as GradePaidResult;
    return v && v.version === "saju-grade-v3" && Array.isArray(v.parts) ? v : null;
  } catch {
    return null;
  }
}

export const isGradeResultMd = (md: string | null | undefined) => !!md && md.startsWith(OPEN);

function cardLines(card: GradeCard | null): string[] {
  if (!card) return [];
  const L = [`> **${card.title}**`];
  switch (card.kind) {
    case "bars": card.rows.forEach(([l, v, n]) => L.push(`> ${l} ${v}점${n ? ` · ${n}` : ""}`)); break;
    case "timeline": card.items.forEach((i) => L.push(`> ${i.when} · ${i.label}${i.state === "now" ? " ← 지금" : ""}`)); break;
    case "years": card.items.forEach((i) => L.push(`> ${i.year}년${i.age != null ? `(${i.age}세)` : ""} · ${i.verdict}`)); break;
    case "months12": L.push(`> ${card.items.map((i) => `${i.label} ${i.cls}`).join(" / ")}`); break;
    case "sip5": card.items.forEach(([l, n, , note]) => L.push(`> ${l} ${n}개${note ? ` · ${note}` : ""}`)); break;
    case "ohaeng5": L.push(`> ${card.items.map(([h, ko, n]) => `${ko}(${h}) ${n}`).join(" · ")}`); break;
    case "sinsal": card.items.forEach(([k, n, m]) => L.push(`> [${k}] ${n} — ${m}`)); break;
    case "roadmap3": card.items.forEach(([p, s, t]) => L.push(`> ${p} · ${s} · ${t}`)); break;
    case "ilgan": L.push(`> ${card.hanja}(${card.ko}) · ${card.element} · ${card.strength} — ${card.line}`); break;
    case "facts": card.rows.forEach(([l, v]) => L.push(`> ${l} · ${v}`)); break;
    case "gauge": L.push(`> ${card.left} ← ${card.label}${card.level != null ? ` (${card.level}/${card.max})` : ""} → ${card.right}`); break;
    case "versus": L.push(`> ${card.left.label} ${card.left.score} : ${card.right.label} ${card.right.score} → ${card.verdict}`); break;
  }
  if ("tip" in card && card.tip) L.push(`> ${card.tip}`);
  return L;
}

/** W15 덧칸·세 줄 */
function extraLines(c: GradeChapter): string[] {
  const L: string[] = [];
  const x = c.extra;
  if (x?.kind === "yearPlan") { L.push(`> **${x.title}**`); x.items.forEach((i) => L.push(`> ${i.year}년${i.age != null ? `(${i.age}세)` : ""} · ${i.verdict} · ${i.best ? "가장 큰돈이 들어오는 해" : i.tag} — ${i.act}`)); }
  if (x?.kind === "stops") { L.push(`> **${x.title}**`); x.items.forEach((t) => L.push(`> ✋ ${t}`)); }
  if (x?.kind === "steps") { L.push(`> **${x.title}** ${x.goal}`); x.items.forEach((i, k) => L.push(`> ${k + 1}. ${i.when} — ${i.what}`)); }
  if (x?.kind === "binder") {
    // W50 — 무료 장면(말버릇 앞 토막 ██) · 잠긴 둘째 줄(██ 쪽 사람)의 답을 맨 앞에. 제목은 저장값이 아니라 지금 이름(옛 「네 줄을 쥔 사람」 저장본도 같은 이름으로)
    L.push(`> **${GRADE_BLOCKER_TITLE}** 이 말을 자주 해: 「${x.says[0]}」`, `> 어디 사람: ${x.where} 사람이야`, `> 어떤 사람: ${x.who}`);
    if (x.says.length > 1) L.push(`> 이런 말도 해: ${x.says.slice(1).map((t) => `「${t}」`).join(" ")}`);
    L.push(`> ${GRADE_BLOCKER_FIX}: 먼저 「${x.first}」 · ✕ ${x.dont}`);
  }
  if (c.todo) {
    if (L.length) L.push("");
    L.push("**그래서 이렇게**");
    c.todo.do.forEach((t) => L.push(`- ✓ ${t}`));
    if (c.todo.dont) L.push(`- ✕ ${c.todo.dont}`);
  }
  return L;
}

const bold = (text: string, words: string[]) => words.reduce((t, w) => (w && t.includes(w) ? t.replace(w, `**${w}**`) : t), text);

/** 사람이 읽는 마크다운(검수용 result.md · 메일·관리 화면 폴백) */
export function renderGradeResultMarkdown(r: GradePaidResult): string {
  const L: string[] = [];
  L.push(`## 사주 등급 전체 풀이 — ${r.summary.person}`);
  L.push("");
  L.push(`${r.summary.typeName}${r.summary.totalPotential != null ? ` · 총 잠재력 ${r.summary.totalPotential}점` : ""}`);
  L.push("");
  if (r.why) {
    L.push("### 왜 남들보다 뒤처지는 것 같지?");
    L.push(`- [칸1] 도사: ${r.why.hit}`, `- [칸2] 도사: ${r.why.reason}`, `- [칸3] 도사: ${r.why.turn}`);
    L.push("");
  }
  if (r.money) { L.push(`**가장 큰돈이 들어오는 해** ${r.money.year}년${r.money.age != null ? `(${r.money.age}세)` : ""}`); L.push(""); }
  L.push("**바쁘면 여기만**");
  for (const s of r.skim) L.push(`- ${s.label} — ${s.text} (${s.no}장)`);
  L.push("");
  L.push("### 들어가며");
  for (const b of r.intro.bubbles) L.push(`- ${b.speaker === "dosa" ? "도사" : "손님"}: ${b.text}`);
  L.push("");
  L.push("**이 풀이 읽는 법**");
  for (const h of r.intro.howto) L.push(`- ${h}`);
  L.push("");
  for (const s of r.secrets) {
    L.push(`### 잠긴 풀이 · ${s.label} — ${s.title}`);
    if (s.pending) { L.push(PENDING_CHAPTER_NOTE); L.push(""); continue; }
    L.push(`> 도사: ${s.dosa}`);
    L.push("");
    L.push(s.body);
    L.push("");
    L.push(...cardLines(s.card));
    L.push("");
  }
  for (const p of r.parts) {
    L.push(`## ${p.hanja} ${p.title} — ${p.sub}`);
    L.push("");
    for (const c of p.chapters) {
      L.push(`### ${c.no}. ${c.title}${c.star ? " ★ 꼭 읽어" : ""}`);
      if (c.pending) { L.push(PENDING_CHAPTER_NOTE); L.push(""); continue; }
      for (const b of c.bubbles) L.push(`- [칸${b.slot}] ${b.speaker === "dosa" ? "도사" : "손님"}: ${b.text}`);
      L.push("");
      L.push(...cardLines(c.card));
      L.push("");
      if (c.card2) { L.push(...cardLines(c.card2)); L.push(""); }
      const ex = extraLines(c);
      if (ex.length) { L.push(...ex); L.push(""); }
      L.push(`==${c.one_line}==`);
      L.push("");
      L.push(`**도사의 직언** ${c.jikeon}`);
      L.push("");
      L.push("<details><summary>자세히 보기</summary>");
      L.push("");
      for (const para of c.detail) { L.push(bold(para, c.bold)); L.push(""); }
      L.push("</details>");
      L.push("");
      if (c.help) { L.push(`**${r.family?.helpLabel ?? "해 줄 한 가지"}** ${c.help}`); L.push(""); } // W70 가족 풀이만
      L.push(`_${c.next}_`);
      L.push("");
    }
  }
  L.push("### 도사의 편지");
  if (r.letter.pending) L.push(PENDING_CHAPTER_NOTE);
  else {
    L.push(r.letter.greeting);
    L.push("");
    L.push(r.letter.body);
    L.push("");
    L.push(`— ${r.letter.sign}`);
  }
  L.push("");
  return L.join("\n");
}
