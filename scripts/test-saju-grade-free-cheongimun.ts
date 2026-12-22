// W17 무료 결과(웹툰판) 천기문판 검사 — 무료 화면에만 건다(유료·업셀·기본 v6 결과지는 대상 아님).
//  1) 등급·상위 %·원국 지표 총점이 화면에 남으면 실패 — W34: 맨 위 한 줄 요약·잠금 칸 제목(data-grade-ok)만 등급·상위 %를 쓴다(그 밖은 그대로 금지)
//  2) 「귀한 팔자」·「귀하다」(정정 3)·「흔한 팔자가 아니」(점수와 어긋나는 칭찬)가 남으면 실패
//  3) 「천 명 중 N명」(2~7) · 점 N개 · 「총 잠재력 N점」(90~98) · 符 매듭 여섯 줄(넷째부터 흐림)이 있어야 통과
//  4) 천기문 실측 글(D:\saju_funnel_1222\천기문_무료결과_1222\*.txt)과 띄어쓰기·문장부호 빼고 8글자 이상 같은 말이 없어야 통과(폴더가 있을 때만)
// 사용: ./node_modules/.bin/tsx scripts/test-saju-grade-free-cheongimun.ts [캡처 텍스트.txt ...]
import assert from "node:assert/strict";
import fs from "node:fs";
import Module from "node:module";
import path from "node:path";

process.env.NEXT_PUBLIC_SITE_URL ??= "http://localhost:3000";
process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ??= "placeholder";
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://YOUR_PROJECT.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= "placeholder";
// CSS 모듈은 클래스 이름 그대로(test-grade-wealth-upsell 과 같은 방식)
(Module as unknown as { _extensions: Record<string, (m: { exports: unknown }) => void> })._extensions[".css"] = (m) => {
  m.exports = new Proxy({}, { get: (_t, k) => (k === "__esModule" ? false : String(k)) });
};

export const FREE_BANNED: { name: string; re: RegExp }[] = [
  { name: "상위 N%", re: /상위\s*\d+(?:\.\d+)?\s*%/ },
  { name: "N등급", re: /\d\s*등급/ },
  { name: "원국 지표 총점", re: /원국\s*지표/ },
  { name: "귀한 팔자", re: /귀한\s*팔자/ },
  { name: "귀하다", re: /귀하다/ },
  { name: "흔한 팔자가 아니", re: /흔한\s*팔자가\s*아[니닌]/ },
];

export function bannedIn(text: string): string[] {
  return FREE_BANNED.filter(b => b.re.test(text)).map(b => `${b.name}: …${text.match(b.re)?.[0]}…`);
}

const norm = (s: string) => s.replace(/[\s.,·…!?'"“”‘’()（）「」\-—=×:;~]/g, "");

/** 우리 글 줄마다 천기문 글과 8글자 이상 겹치는 조각을 찾는다. */
export function overlaps(ours: string[], theirs: string, n = 8): { line: string; piece: string }[] {
  const grams = new Set<string>();
  const t = norm(theirs);
  for (let i = 0; i + n <= t.length; i++) grams.add(t.slice(i, i + n));
  const out: { line: string; piece: string }[] = [];
  for (const line of ours) {
    const s = norm(line);
    for (let i = 0; i + n <= s.length; i++) {
      if (grams.has(s.slice(i, i + n))) { out.push({ line: line.trim(), piece: s.slice(i, i + n) }); break; }
    }
  }
  return out;
}

const htmlText = (html: string) => html
  .replace(/<style[\s\S]*?<\/style>/g, "")
  .replace(/<(br|\/p|\/li|\/h3|\/div|\/section)[^>]*>/g, "\n")
  .replace(/<[^>]+>/g, "")
  .replace(/&amp;/g, "&").replace(/&#x27;|&apos;/g, "'").replace(/&quot;/g, "\"").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

async function main() {
  // 검사기 자체 — 걸러야 할 말은 걸리고, 비슷한 낱말은 안 걸린다
  for (const bad of ["상위 4.2% 안이거든", "상위 11%", "1등급", "3 등급", "원국 지표 총점", "원국 지표 88점", "참 귀한 팔자", "귀하다는 소리", "흔한 팔자가 아닌데?"]) assert.equal(bannedIn(bad).length, 1, `못 거름: ${bad}`);
  for (const ok of ["사주 등급 전체풀이 보기", "천 명 중 4명", "총 잠재력 91점", "귀인 있나 보자", "복을 쥐고 태어난 팔자야."]) assert.deepEqual(bannedIn(ok), [], `잘못 거름: ${ok}`);
  assert.equal(overlaps(["너와 같은 조합으로 태어난 사람"], "같은 조합을 타고난 사람").length, 0);
  assert.equal(overlaps(["庚辰 일주에 비견이 둘이야"], "庚辰 일주에 비견이 둘.").length, 1);
  const React = await import("react");
  (globalThis as { React?: unknown }).React = React;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { SajuGradeWebtoon } = await import("../src/components/products/SajuGradeWebtoon");
  const { buildSajuGrade } = await import("../src/lib/saju/grade");
  const { buildResultView } = await import("../src/lib/saju/result-view");
  const { ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  const { potentialSamples } = await import("./fixtures/grade-potential-samples");
  type Analysis = import("../src/lib/saju/saju-api").SajuAnalysisResponse;

  const demo = JSON.parse(fs.readFileSync("scripts/fixtures/grade-demo-analysis.json", "utf8")) as Analysis;
  const people: { label: string; grade: ReturnType<typeof buildSajuGrade>; view: import("../src/lib/saju/result-view").ResultView; birthDate: string; gender: "male" | "female" }[] = [];
  {
    const myeongsik = ganjiToMyeongsik(demo)!;
    const view = buildResultView({ myeongsik, rawAnalysis: demo, name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false,
      gender: "female", calendar: "solar", concerns: [], showScores: true, showDaeun: false });
    people.push({ label: "demo", grade: buildSajuGrade({ analysis: demo, view, name: "검수", gender: "female", birthDate: "1993-04-17", birthTime: "14:20", calendar: "solar" }), view, birthDate: "1993-04-17", gender: "female" });
  }
  for (const [i, s] of potentialSamples().entries()) {
    if (i % 25) continue; // 625개 중 25개
    people.push({ label: `sample${i}`, grade: buildSajuGrade(s), view: s.view, birthDate: s.birthDate, gender: s.gender });
  }

  const lines = new Set<string>();
  const tiers = new Set<number>();
  for (const p of people) {
    const html = renderToStaticMarkup(React.createElement(SajuGradeWebtoon, {
      grade: p.grade, name: "검수", birthDate: p.birthDate, gender: p.gender, pillars: p.view.pillars, chartRows: [],
      person: "검수", onBuyClick: () => {}, ctaLabel: "", offerPrice: 34900, offerRegular: 59000, offerDiscount: 40,
    }));
    // W34 맨 위 한 줄 요약 — 등급·상위 %는 grade 계산값 그대로, 애매한 이유 한 줄
    const verdict = /data-wt-verdict[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
    assert.ok(verdict, `${p.label} 맨 위 요약 없음`);
    assert.ok(html.indexOf("data-wt-verdict") < html.indexOf("wtOpening"), `${p.label} 요약이 웹툰 앞에 있어야 함`);
    const vText = htmlText(verdict);
    assert.ok(vText.includes(`${p.grade.tier}등급`) && vText.includes(`상위 ${p.grade.rankPercent}%`), `${p.label} 요약에 등급·상위 %: ${vText}`);
    assert.ok(/(애매한|덜 풀린|막힌) 이유는 /.test(vText), `${p.label} 요약에 이유 줄: ${vText}`);
    const asks = /data-wt-part2-asks[\s\S]*?<\/ul>/.exec(html)?.[0] ?? "";
    assert.equal((asks.match(/<li/g) ?? []).length, 3, `${p.label} 점수판 밑 2부 질문 세 줄`);
    assert.ok(html.indexOf("data-wt-part2-asks") > html.indexOf('data-wt-card="potential"') && html.indexOf("data-wt-part2-asks") < html.indexOf('data-wt-card="summary"'), `${p.label} 2부 질문은 점수판 바로 밑`);
    const text = htmlText(html.replace(/<span data-grade-ok(?:="[^"]*")?>[^<]*<\/span>/g, ""));
    tiers.add(p.grade.tier);
    assert.deepEqual(bannedIn(text), [], `${p.label}(tier ${p.grade.tier}) 금지어(요약·잠금 칸 밖)`);
    const total = Number(/총 잠재력[\s\S]{0,400}?(\d{2})<\/strong>/.exec(html)?.[1] ?? /총 잠재력\n*(\d{2})/.exec(text)?.[1]);
    assert.ok(total >= 90 && total <= 98, `${p.label} 총 잠재력 ${total}`);
    if (p.grade.rarity) {
      const n = p.grade.rarity.perThousand;
      assert.ok(n >= 2 && n <= 7, `${p.label} 천 명 중 ${n}명`);
      assert.ok(text.includes(`천 명 중 ${n}명`), `${p.label} 「천 명 중 ${n}명」 카드`);
      assert.equal((html.match(/data-wt-card="rarity"/g) ?? []).length, 1);
      assert.equal(new Set(p.grade.rarity.dots).size, n, `${p.label} 붉은 점 ${n}개`);
      assert.ok(p.grade.rarity.dots.every(d => d >= 0 && d < 1000));
    }
    const knot = /data-wt-card="knot"[\s\S]*?<\/ol>/.exec(html)?.[0] ?? "";
    assert.equal((knot.match(/<li/g) ?? []).length, 6, `${p.label} 符 매듭 여섯 줄`);
    assert.equal((knot.match(/wtKnotRowLocked/g) ?? []).length, 3, `${p.label} 넷째 줄부터 흐림`);
    for (const l of text.split("\n")) if (l.trim().length >= 8) lines.add(l.trim());
  }
  // 같은 원국이면 늘 같은 N·점 자리
  const again = buildSajuGrade({ ...potentialSamples()[0] });
  assert.deepEqual(again.rarity, people[1].grade.rarity, "희소 N·점 자리는 결정적");
  console.log(`1 ✓ 무료 화면 ${people.length}명(등급 ${[...tiers].sort().join("·")}) — 맨 위 요약(등급·상위 %·이유) · 점수판 밑 2부 질문 셋 · 그 밖 금지어 0 · 천 명 중 N명 2~7 · 총 잠재력 90~98 · 符 여섯 줄(셋 흐림)`);

  // 캡처 텍스트(인자로 준 파일)도 같은 금지어 검사
  for (const file of process.argv.slice(2)) {
    const text = fs.readFileSync(file, "utf8");
    assert.deepEqual(bannedIn(text), [], `${file} 금지어`);
    for (const l of text.split("\n")) if (l.trim().length >= 8) lines.add(l.trim());
    console.log(`  ✓ 캡처 ${path.basename(path.dirname(file))}/${path.basename(file)} 금지어 0`);
  }

  const CGM = "D:/saju_funnel_1222/천기문_무료결과_1222";
  if (fs.existsSync(CGM)) {
    const theirs = fs.readdirSync(CGM).filter(f => /^검수.*\.txt$/.test(f)).map(f => fs.readFileSync(path.join(CGM, f), "utf8"))
      // 천기문 손님 후기 본문은 따라갈 화면 글이 아니다 — 후기 머리글(「추상적인 위로가 아니라…」 줄)까지만 대조
      .map(t => { const i = t.indexOf("추상적인 위로가 아니라"); return i < 0 ? t : t.slice(0, t.indexOf("\n", i)); }).join("\n");
    // 후기 이메일(****@naver.com)·고객센터 줄은 글이 아니라 대조에서 뺀다
    const hits = overlaps([...lines].filter(l => !l.includes("@")), theirs);
    if (hits.length) console.log(hits.map(h => `  · ${h.line}  ⇐ ${h.piece}`).join("\n"));
    assert.deepEqual(hits, [], `천기문과 8글자 이상 같은 말 ${hits.length}곳`);
    console.log(`2 ✓ 천기문 실측 글과 8글자 이상 같은 말 0 (우리 글 ${lines.size}줄 대조)`);
  } else {
    console.log("2 - 천기문 실측 폴더 없음 → 겹침 검사 건너뜀");
  }

  // 3. 랜딩(천기문 saju-v9 따라 만든 판) — 순서·4.2% 유지·천기문 랜딩 글과 8글자 겹침 0
  {
    const { SajuGradeHero, SajuGradeLiveBoard, SajuGradeLandingFooter, GRADE_LIVE } = await import("../src/components/products/SajuGradeLandingParts");
    const { GRADE_STEP_COPY } = await import("../src/components/products/SajuGradeStepForm");
    const html = renderToStaticMarkup(React.createElement(React.Fragment, null,
      React.createElement(SajuGradeHero, { onStart: () => {} }),
      React.createElement(SajuGradeLiveBoard), React.createElement(SajuGradeLandingFooter)));
    const text = htmlText(html);
    // W34 — 제목·작은 줄을 「제자리」 장면으로(구조·4.2% 그대로)
    const order = ["命", "망한 것도 아닌데", "승진도 퇴사도", "3~5등급", "상위 4.2%", "내 사주 등급 바로 확인하기", "지금 열람 중", "오늘 열람", "누적 열람", "지금 등급을 확인하고 있는 분들", "천 명 중", "사업자 정보"];
    const at = order.map(k => text.replace(/<[^>]+>/g, "").indexOf(k));
    assert.ok(at.every(i => i >= 0), `랜딩에 빠진 칸: ${order.filter((_, i) => at[i] < 0).join(", ")}`);
    assert.deepEqual([...at].sort((a, b) => a - b), at, "랜딩 순서가 천기문과 다름");
    assert.ok(GRADE_LIVE.rows.every(r => r.perThousand >= 2 && r.perThousand <= 7), "목록의 천 명 중 N명은 2~7");
    assert.ok(!/귀한|귀하다/.test(text), "랜딩 제목에 「귀한」 없음(12/22 형님)");
    assert.ok(text.includes(`${GRADE_LIVE.total.toLocaleString("ko-KR")}`), "열람 숫자는 시작값 48,215 에서 출발");
    assert.ok(!/MBTI/i.test(Object.values(GRADE_STEP_COPY).join(" ")), "입력 창에 MBTI 단계 없음");
    const V9 = "D:/saju_funnel_1222/천기문_무료결과_1222/v9.txt";
    if (fs.existsSync(V9)) {
      const ours = [...text.split("\n"), ...Object.values(GRADE_STEP_COPY)].map(l => l.trim()).filter(l => l.length >= 8 && !l.includes("@"));
      const hits = overlaps(ours, fs.readFileSync(V9, "utf8"));
      if (hits.length) console.log(hits.map(h => `  · ${h.line}  ⇐ ${h.piece}`).join("\n"));
      assert.deepEqual(hits, [], `천기문 랜딩과 8글자 이상 같은 말 ${hits.length}곳`);
      console.log(`3 ✓ 랜딩 순서 ${order.length}칸 · 상위 4.2% 유지 · 「귀한」 없음 · MBTI 없음 · 천기문 랜딩 글과 8글자 겹침 0 (${ours.length}줄)`);
    } else console.log("3 ✓ 랜딩 순서·4.2% 유지 (천기문 v9.txt 없음 → 겹침 검사 건너뜀)");
  }
  console.log("PASS test-saju-grade-free-cheongimun");
}

main().catch((e) => { console.error(e); process.exit(1); });
