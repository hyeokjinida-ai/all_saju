// W17 무료 결과(웹툰판) 천기문판 검사 — 무료 화면에만 건다(유료·업셀·기본 v6 결과지는 대상 아님).
//  1) 등급·상위 %·원국 지표 총점이 화면에 남으면 실패(W35: W34 맨 위 요약을 빼고 다시 무료 화면 전체에서 막는다)
//  2) 「귀한 팔자」·「귀하다」(정정 3)·「흔한 팔자가 아니」(점수와 어긋나는 칭찬)가 남으면 실패
//  3) 「천 명 중 N명」(2~7) · 점 N개 · 「총 잠재력 N점」(90~98) · 符 매듭 여섯 줄(넷째부터 흐림)이 있어야 통과
//  4) 천기문 실측 글(D:\saju_funnel_1222\천기문_무료결과_1222\*.txt)과 띄어쓰기·문장부호 빼고 8글자 이상 같은 말이 없어야 통과(폴더가 있을 때만)
//  3b) W36: 칭찬(컷 42) → 마음 구간(캡슐 8~11 + 카드 하나, 질문 둘까지) → 돌아서는 말(형님 문장) → 符 一~三 실제 내용(원국이 있는 사람) → 채울 기운 → 잠금
//      마음 구간이 똑같은 사람 쌍을 센다(같은 원국이면 같은 글 · 원국 값으로만 고름).
//  4b) W36 C: 화면에 나온 글뿐 아니라 매듭 표·마음 구간 표·웹툰 대사 표의 한글 문자열 전체가 천기문과 6글자 겹침 0(업계 라벨 TABLE_LABELS 제외)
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

/** 천기문에도 쓰는 업계 낱말·카드 라벨 — 표 대조에서 이 조각은 빼고 본다(12/22 대장 「총 잠재력·전체 풀이·채울 기운·용신은 그대로 둬도 된다」). */
export const TABLE_LABELS = ["전체풀이", "채워야할기운", "채울기운", "타고난잠재력", "총잠재력", "많은십성무리", "사주팔자"];
const hangulOnly = (s: string) => s.replace(/[^가-힣0-9A-Za-z]/g, "");

/** 소스 파일의 한글 문자열(따옴표·백틱·JSX 글자)을 전부 꺼내 천기문 글과 n글자 겹침을 찾는다. 주석은 뺀다. */
export function tableOverlaps(sources: string[], theirs: string, n = 6): { line: string; piece: string }[] {
  const t = hangulOnly(theirs);
  const grams = new Set<string>();
  for (let i = 0; i + n <= t.length; i++) grams.add(t.slice(i, i + n));
  const out: { line: string; piece: string }[] = [];
  const seen = new Set<string>();
  for (const raw of sources) {
    const src = raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "");
    const re = /"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`|>([^<>{}\n]*[가-힣][^<>{}\n]*)</g;
    for (const m of src.matchAll(re)) {
      const lit = m[1] ?? m[2] ?? m[3] ?? "";
      if (!/[가-힣]/.test(lit) || seen.has(lit)) continue;
      seen.add(lit);
      let s = hangulOnly(lit.replace(/\\n/g, ""));
      for (const label of TABLE_LABELS) s = s.split(label).join("|");
      for (let i = 0; i + n <= s.length; i++) {
        const g = s.slice(i, i + n);
        if (!g.includes("|") && grams.has(g)) { out.push({ line: lit.trim(), piece: g }); break; }
      }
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
  // 표 대조 검사기 — 문자열 안 6글자 겹침은 잡고, 라벨(전체 풀이)·주석은 안 잡는다
  assert.equal(tableOverlaps([`const a = { line: "기댈 언덕 없이 혼자 버텨 온 자리다" };`], "기댈 언덕 없이 혼자 버틴다").length, 1, "표 검사기가 못 거름");
  assert.equal(tableOverlaps([`// 기댈 언덕 없이 혼자 버틴다\nconst a = "남은 줄은 전체 풀이에서 연다";`], "기댈 언덕 없이 혼자 버틴다. 이 자리는 전체 풀이에서 따로 짚는다.").length, 0, "표 검사기가 주석·라벨을 거름");
  const React = await import("react");
  (globalThis as { React?: unknown }).React = React;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { SajuGradeWebtoon } = await import("../src/components/products/SajuGradeWebtoon");
  const { buildSajuGrade } = await import("../src/lib/saju/grade");
  const { buildResultView } = await import("../src/lib/saju/result-view");
  const { ganjiToMyeongsik } = await import("../src/lib/saju/saju-api");
  const { potentialSamples } = await import("./fixtures/grade-potential-samples");
  const { buildChartRows } = await import("../src/lib/saju/teaser");
  const { KNOT_FILLER, KNOT_PEEK, KNOT_MASK, NEXT_DAEUN_PEEK, knotFillerAsk } = await import("../src/lib/saju/grade-knots");
  // W41 — 매듭 줄 표의 모든 줄에 끊는 자리(앞 토막)가 있고, 앞 토막 뒤에 가릴 말이 남는다
  {
    const src = fs.readFileSync("src/lib/saju/grade-knots.ts", "utf8");
    const allLines = [...new Set([...src.matchAll(/\bline: "([^"]+)"/g)].map(m => m[1]))].filter(l => l !== KNOT_FILLER.line);
    assert.ok(allLines.length >= 35, `매듭 줄 ${allLines.length}개`);
    for (const l of allLines) {
      const peek = KNOT_PEEK[l];
      assert.ok(peek && l.startsWith(`${peek} `) && l.slice(peek.length + 1).trim().length >= 3, `매듭 줄 끊는 자리 없음·잘못: ${l} → ${peek}`);
    }
  }
  const lockedOk = (t: string) => {
    if (t === `${NEXT_DAEUN_PEEK} ██살`) return true;
    if ([0, 1, 2, 3, 4, 5].some(j => t === knotFillerAsk(j))) return true;
    const mask = KNOT_MASK.find(m => t.endsWith(` ${m}`));
    return !!mask && Object.values(KNOT_PEEK).includes(t.slice(0, -mask.length - 1));
  };
  type Analysis = import("../src/lib/saju/saju-api").SajuAnalysisResponse;

  const demo = JSON.parse(fs.readFileSync("scripts/fixtures/grade-demo-analysis.json", "utf8")) as Analysis;
  type ChartRows = ReturnType<typeof buildChartRows>;
  const people: { label: string; grade: ReturnType<typeof buildSajuGrade>; view: import("../src/lib/saju/result-view").ResultView; birthDate: string; gender: "male" | "female"; chartRows?: ChartRows }[] = [];
  {
    const myeongsik = ganjiToMyeongsik(demo)!;
    const view = buildResultView({ myeongsik, rawAnalysis: demo, name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false,
      gender: "female", calendar: "solar", concerns: [], showScores: true, showDaeun: false });
    people.push({ label: "demo", grade: buildSajuGrade({ analysis: demo, view, name: "검수", gender: "female", birthDate: "1993-04-17", birthTime: "14:20", calendar: "solar" }), view, birthDate: "1993-04-17", gender: "female" });
  }
  {
    // W36 — 대운·12운성까지 있는 실제 원국 하나(15장 시험 원국). 符 대운 줄 「지난 나이 · 다음 ██」 확인용.
    const full = JSON.parse(fs.readFileSync("scripts/fixtures/saju-grade-15jang-analysis.json", "utf8")) as Analysis;
    const myeongsik = ganjiToMyeongsik(full)!;
    const view = buildResultView({ myeongsik, rawAnalysis: full, name: "검수", birthDate: "1993-04-17", birthTime: "14:20", timeUnknown: false,
      gender: "female", calendar: "solar", concerns: [], showScores: true, showDaeun: false });
    people.push({ label: "full15", grade: buildSajuGrade({ analysis: full, view, name: "검수", gender: "female", birthDate: "1993-04-17", birthTime: "14:20", calendar: "solar" }),
      view, birthDate: "1993-04-17", gender: "female", chartRows: buildChartRows(full) });
  }
  {
    // W41 — 마음 구간 만화가 나오는 손님(여 · 식신 셋 · 시 모름)과 같은 원국의 남자 손님(만화 없음)
    const sik = JSON.parse(fs.readFileSync("scripts/fixtures/grade-siksang-1978-analysis.json", "utf8")) as Analysis;
    const myeongsik = ganjiToMyeongsik(sik)!;
    for (const gender of ["female", "male"] as const) {
      const view = buildResultView({ myeongsik, rawAnalysis: sik, name: "검수", birthDate: "1978-08-14", birthTime: null, timeUnknown: true,
        gender, calendar: "solar", concerns: [], showScores: true, showDaeun: false });
      people.push({ label: gender === "female" ? "siksang78" : "siksang78m", grade: buildSajuGrade({ analysis: sik, view, name: "검수", gender, birthDate: "1978-08-14", birthTime: null, calendar: "solar" }),
        view, birthDate: "1978-08-14", gender, chartRows: buildChartRows(sik) });
    }
  }
  for (const [i, s] of potentialSamples().entries()) {
    if (i % 25) continue; // 625개 중 25개
    people.push({ label: `sample${i}`, grade: buildSajuGrade(s), view: s.view, birthDate: s.birthDate, gender: s.gender });
  }

  const lines = new Set<string>();
  const tiers = new Set<number>();
  const mangaPeople: string[] = [];
  const { mangaGroundLine, mangaMemberCounts, pickGradeManga, allMangaEpisodes, GRADE_MANGA_GROUPS, MANGA_SCRIPTS, MANGA_MEMBERS } = await import("../src/lib/saju/grade-manga");
  const { MANGA_SFX, sfxKey } = await import("../src/lib/saju/grade-manga/sfx-manifest");
  let realKnotPeople = 0, tierAsks = 0;
  for (const p of people) {
    const html = renderToStaticMarkup(React.createElement(SajuGradeWebtoon, {
      grade: p.grade, name: "검수", birthDate: p.birthDate, gender: p.gender, pillars: p.view.pillars, chartRows: p.chartRows ?? [],
      person: "검수", onBuyClick: () => {}, ctaLabel: "", offerPrice: 34900, offerRegular: 59000, offerDiscount: 40,
    }));
    // W35 — 맨 위 요약·점수판 밑 2부 카드는 뺐다(천기문처럼 도사 첫 컷부터). 칭찬 끝 → 돌아서는 말 → 符 → 채울 기운 → 잠금 순서.
    assert.ok(!html.includes("data-wt-verdict") && !html.includes("data-wt-part2-asks"), `${p.label} W34 요약·2부 카드가 남음`);
    // W41 — 마음 구간 글 캡슐(근거·속마음·버릇·어릴 때·아이·자주 듣는 말)은 아무에게도 안 나온다.
    //   만화 손님(여자 손님 · 식상 갈래): 칭찬(컷 42) → 「겉 다르고 속 다른 세 가지」 카드 → 만화(끝 칸이 형님 말 세 줄) → 符.
    //   그 밖의 손님: 칭찬 → 돌아서는 말 세 줄(형님 문장 그대로) → 符. 符 → 채울 기운 → 잠금은 모두 같다.
    assert.ok(!html.includes("data-wt-mind"), `${p.label} W36 마음 구간 글 캡슐이 남음`);
    const praise = html.indexOf('data-wt-cut="42"'), knotAt = html.indexOf('data-wt-card="knot"'), fill = html.indexOf('data-wt-card="yongsin"'), lock = html.indexOf('data-wt-card="lock4"');
    // W49 「네 줄을 쥔 사람」 장면도 만화 틀(data-grade-manga="binder…")로 그린다 — 마음 구간 만화는 그것을 빼고 찾는다
    const mangaAt = html.search(/data-grade-manga="(?!binder)/), faceAt = html.indexOf("data-wt-face"), turn = html.indexOf("data-wt-turn");
    assert.ok(praise > 0 && praise < knotAt && knotAt < fill && fill < lock, `${p.label} 칭찬 → 符 → 채울 기운 → 잠금 순서: ${[praise, knotAt, fill, lock].join(",")}`);
    const between = html.slice(praise, knotAt);
    assert.ok(!/class="wtCapsule"/.test(between.slice(between.indexOf("</section>"))) || turn > 0, `${p.label} 칭찬과 符 사이에 글 캡슐`);
    assert.ok(!/어릴 때|아이가 있다면/.test(htmlText(between)), `${p.label} 어릴 때·아이 한마디가 남음`);
    const PRAISE_END = html.indexOf("</section>", praise);
    if (mangaAt > 0) {
      const epKey = /data-grade-manga="(?!binder)(\w+)"/.exec(html)?.[1] ?? "";
      mangaPeople.push(`${p.label}=${epKey}`);
      assert.equal(p.gender, "female", `${p.label} 남자 손님에게 만화`);
      assert.ok(turn < 0, `${p.label} 만화 손님에게 돌아서는 말 캡슐이 또 나옴`);
      assert.ok(praise < faceAt && faceAt < mangaAt && mangaAt < knotAt, `${p.label} 칭찬 → 겉·속 카드 → 만화 → 符: ${[praise, faceAt, mangaAt, knotAt].join(",")}`);
      const faceHtml = /<section[^>]*data-wt-face[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
      assert.equal((faceHtml.match(/data-wt-card="mind"/g) ?? []).length, 1, `${p.label} 겉·속 카드 하나`);
      assert.ok(htmlText(faceHtml).includes("겉 다르고 속 다른 세 가지") && (faceHtml.match(/class="wtReason"/g) ?? []).length === 3, `${p.label} 겉·속 카드 세 줄`);
      assert.equal(htmlText(html.slice(PRAISE_END, html.lastIndexOf("<", faceAt))).trim(), "", `${p.label} 칭찬 끝과 겉·속 카드 사이에 다른 것`);
      const mangaHtml = html.slice(mangaAt, knotAt);
      const mangaText = htmlText(mangaHtml);
      const flat = mangaText.replace(/\s+/g, "");
      // 형님 말 세 줄(돌아서는 말)은 만화 끝 칸 풍선으로 — 줄바꿈만 다르고 글자는 그대로
      for (const l of ["근데 이렇게 타고났는데", "왜 남들보다 뒤처지는 것 같지?", "누구는 집 샀다는데", "넌 작년이랑 똑같고.", "꽉 막힌 데가 있어서야.", "이거 봐."])
        assert.ok(flat.includes(l.replace(/\s+/g, "")), `${p.label} 만화에 형님 말 「${l}」 없음`);
      assert.ok(flat.indexOf("이거봐.") > flat.indexOf("꽉막힌데가있어서야."), `${p.label} 만화 끝 = 「이거 봐.」`);
      // 여백 글 첫 줄 = 원국 표에서 센 식신·상관 개수
      const ground = /data-manga-caps="[^"]*">(네 사주엔[^<]*)<\/p>/.exec(mangaHtml)?.[1] ?? "";
      const cells = (p.chartRows ?? []).flatMap(r => [r.ganSip, r.jiSip]);
      const want = mangaGroundLine((MANGA_MEMBERS[epKey as keyof typeof MANGA_MEMBERS] ?? ["식신", "상관"]).map(n => [n, cells.filter(c => c === n).length] as [string, number]));
      assert.ok(ground && (!p.chartRows?.length || ground === want), `${p.label} 만화 근거 줄 「${ground}」 ≠ 원국 「${want}」`);
      assert.ok(!/기운/.test(mangaText), `${p.label} 만화에 「기운」`);
      // 만화 바로 뒤가 符 매듭 카드(끝 표시 같은 다른 글 없음)
      const afterManga = html.slice(html.indexOf("data-manga-end"), knotAt);
      assert.ok(!/wtCapsule|data-wt-cut|data-wt-turn/.test(afterManga), `${p.label} 만화 끝과 符 사이에 다른 것`);
    } else {
      assert.ok(faceAt < 0 && !html.includes('data-wt-card="mind"'), `${p.label} 만화 없는 손님에게 겉·속 카드`);
      assert.ok(praise < turn && turn < knotAt, `${p.label} 칭찬 → 돌아서는 말 → 符: ${[praise, turn, knotAt].join(",")}`);
      // W36 E — 돌아서는 말은 형님 문장 그대로
      const turnText = htmlText(/<section[^>]*data-wt-turn[\s\S]*?<\/section>/.exec(html)?.[0] ?? "");
      assert.ok(turnText.includes("근데 이렇게 타고났는데\n왜 남들보다 뒤처지는 것 같지?") && turnText.includes("꽉 막힌 데가 있어서야. 이거 봐."), `${p.label} 돌아서는 말: ${turnText}`);
      assert.ok(!/늦는 것 같지|걸린 데가 있어서야/.test(turnText), `${p.label} 옛 돌아서는 말이 남음`);
      assert.equal(htmlText(html.slice(PRAISE_END, html.lastIndexOf("<", turn))).trim(), "", `${p.label} 칭찬 끝 바로 뒤가 돌아서는 말이 아님`);
    }
    if (p.label === "siksang78") assert.ok(mangaAt > 0, "식상 여자 손님(1978-08-14)에게 만화가 안 나옴");
    if (p.label === "siksang78m") assert.ok(mangaAt < 0, `${p.label} 만화가 나오면 안 됨`);
    // W41 비겁 편 켬 — 1993-04-17 여(비겁 갈래, full15 는 실제 원국 표까지)는 비겁 만화
    if (p.label === "full15" || p.label === "demo") assert.ok(/data-grade-manga="bigyeop"/.test(html), `${p.label}(비겁 갈래 여자 손님)에게 비겁 만화가 안 나옴`);
    // W36 A2 — 符 一~三: 원국(오행)이 있는 사람은 셋 다 실제 내용 + 줄마다 장면 한 마디. 「나머지 두 줄도…」는 뺐다.
    const knotRowsHtml = (/data-wt-card="knot"[\s\S]*?<\/ol>/.exec(html)?.[0] ?? "").split("<li").slice(1);
    const talkHtml = /<section[^>]*data-wt-knot-talk[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
    assert.ok(!html.includes("나머지 두 줄도"), `${p.label} 「나머지 두 줄도」가 남음`);
    if (p.grade.ohaeng.some(o => o.count > 0)) {
      assert.ok(knotRowsHtml.slice(0, 3).every(r => !r.includes(KNOT_FILLER.title)), `${p.label} 符 一~三 에 채움 줄`);
      assert.equal((talkHtml.match(/data-wt-knot-talk-no=/g) ?? []).length, 3, `${p.label} 符 一~三 장면 풀이 셋`);
      realKnotPeople++;
    }
    // W41 — 四~六 은 앞 토막 + ██ 또는 다음 대운 「네 판이 다시 바뀌는 나이, ██살」 또는 유료 목차 질문. 가린 원문은 화면에 없다.
    for (const r of knotRowsHtml.slice(3)) {
      const t = htmlText(/<p[^>]*>([\s\S]*?)<\/p>/.exec(r)?.[1] ?? "").replace(/\s+/g, " ").trim();
      assert.ok(lockedOk(t), `${p.label} 四~六 가림 모양: ${t}`);
    }
    // W41 돈 장면(형님 확정 12/23) — W50부터 컷 61 「그게 누군지는…」 다음 · 컷 62(자물쇠 두루마리) 앞, grade.moneyAhead 손님만. 진짜 해는 화면에 없다(흐린 자리 = 늘 「38」).
    {
      const render = (moneyAhead: boolean | undefined) => renderToStaticMarkup(React.createElement(SajuGradeWebtoon, {
        grade: { ...p.grade, moneyAhead }, name: "검수", birthDate: p.birthDate, gender: p.gender, pillars: p.view.pillars, chartRows: p.chartRows ?? [],
        person: "검수", onBuyClick: () => {}, ctaLabel: "" }));
      const yes = render(true);
      const at = yes.indexOf("data-wt-money-year"), cut61 = yes.indexOf('data-wt-cut="61"'), cut62 = yes.indexOf('data-wt-cut="62"'), sumAt = yes.indexOf('data-wt-card="summary"'), lockAt = yes.indexOf('data-wt-card="lock4"');
      assert.ok(cut61 > 0 && cut61 < at && at < cut62 && cut62 < lockAt && lockAt < sumAt, `${p.label} 컷 61 → 돈 → 컷 62 → 잠긴 네 가지 → 총평: ${[cut61, at, cut62, lockAt, sumAt].join(",")}`);
      assert.equal(htmlText(yes.slice(yes.indexOf("</section>", at), yes.lastIndexOf("<section", cut62))).trim(), "", `${p.label} 돈 장면과 컷 62 사이에 다른 것`);
      const scene = /<section[^>]*data-wt-money-year[\s\S]*?<\/section>/.exec(yes)?.[0] ?? "";
      const sceneText = htmlText(scene).replace(/\s+/g, "");
      assert.equal(sceneText, "막힌길이열리는해가있다2038년그해,큰돈이들어온다그해를열어본다", `${p.label} 돈 장면 글이 확정본과 다름: ${sceneText}`);
      assert.ok(/aria-label="가린 해"/.test(scene) && /<button[^>]*aria-label="그해를 열어 본다[^"]*"/.test(scene) && /data-webtoon-buy="money-year"/.test(scene), `${p.label} 돈 장면 낭독 이름·결제 표시`);
      assert.ok(!yes.includes("data-wt-money-slot"), `${p.label} 장면과 빈 자리가 같이 나옴`);
      const no = render(false), na = render(undefined);
      assert.ok(!no.includes("data-wt-money-year") && no.includes('data-wt-money-slot="0"'), `${p.label} 해가 없는 손님에게 돈 장면`);
      assert.ok(!na.includes("data-wt-money-year") && na.includes('data-wt-money-slot="na"'), `${p.label} 계산이 없는 손님에게 돈 장면`);
    }
    if (p.label === "full15") {
      // 이 원국은 一~三 이 오행·살·십성으로 이미 차서 四 = 다음 대운(2029 · 37세, 나이는 가림), 가장 최근 대운 줄은 五 이하에서 앞 토막만
      const four = htmlText(knotRowsHtml[3] ?? "");
      assert.ok(four.includes(`${NEXT_DAEUN_PEEK} ██살`), `${p.label} 四 다음 대운: ${four}`);
      assert.ok(knotRowsHtml.slice(4).some(r => r.includes("새 판에 발이 맞기까지") && !r.includes("시간이 걸린다")), `${p.label} 가장 최근 대운 줄 앞 토막`);
      assert.ok(!/27세 무렵 대운 판|37살|37세|서른일곱/.test(knotRowsHtml.join("") + talkHtml), `${p.label} 가린 대운 나이·원문이 무료 화면에 샘`);
      // 살·충·쏠림이 없는 같은 원국이면 대운 줄이 一~三 으로 올라와 지난 나이는 말하고 다음 나이는 가린다
      const { buildGradeKnots } = await import("../src/lib/saju/grade-knots");
      const bare = buildGradeKnots({ grade: { ...p.grade, twelveSinsal: [], chungPairs: [], rarity: undefined }, dayElement: "earth", ilganText: "戊토",
        sipseongCounts: [], birthDate: p.birthDate, nowYear: 2026 });
      const daeunRow = bare.slice(0, 3).find(r => r.title.includes("대운"));
      assert.ok(daeunRow?.talk?.startsWith("스물일곱 무렵에 판이 한 번 갈렸어.") && daeunRow.talk.endsWith("다음 판은 ██살에 깔려."), `대운 장면 말: ${daeunRow?.talk}`);
      assert.ok(!/37|서른일곱/.test(JSON.stringify(bare.slice(0, 3))), "다음 대운 나이(37)가 무료 一~三 에 샘");
      // W41 — 四 = 다음 대운 줄(유료 ③ 이 나이까지 연다)
      assert.equal(bare[3]?.kind, "nextDaeun");
      assert.equal(bare[3]?.line, "네 판이 다시 바뀌는 나이, 37살");
    }
    // W49·W50 — 잠긴 총평 칸을 「아직 안 푼 네 가지」 카드로 바꿨다. W50부터 컷 62(도사가 든 자물쇠 두루마리) 바로 뒤 → 총평 → 符 점수 카드
    {
      const lockHtml = /<section[^>]*data-wt-card="lock4"[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
      const cut62 = html.indexOf('data-wt-cut="62"'), cut62End = html.indexOf("</section>", cut62), sumAt = html.indexOf('data-wt-card="summary"');
      assert.ok(lockHtml && cut62 < lock && lock < sumAt && sumAt < html.indexOf('data-wt-card="score"'), `${p.label} 컷 62 → 아직 안 푼 네 가지 → 총평 → 符 점수`);
      assert.equal(htmlText(html.slice(cut62End, html.lastIndexOf("<section", lock))).trim(), "", `${p.label} 컷 62 와 잠긴 네 가지 사이에 다른 것`);
      assert.equal((lockHtml.match(/data-wt-lock-line=/g) ?? []).length, 4, `${p.label} 잠긴 네 가지 넷`);
      assert.ok(!html.includes("data-wt-lock-title") && !html.includes("언제 풀리는지"), `${p.label} 옛 잠금 칸이 남음`);
      assert.ok(!html.includes("한 장으로 묶어 줄게"), `${p.label} 「이제 한 장으로 묶어 줄게」가 남음`);
      assert.ok(/data-webtoon-buy="lock4"/.test(lockHtml) && htmlText(lockHtml).includes("네 가지 다 풀어 보기") && htmlText(lockHtml).includes("아직 안 푼 네 가지"), `${p.label} 잠긴 네 가지 제목·버튼`);
      assert.ok(!/줄|묶|쥔/.test(htmlText(lockHtml)), `${p.label} 잠긴 네 가지에 「줄」「묶여」「쥔」: ${htmlText(lockHtml)}`);
    }
    // W50 — 4등급 아래 · 총 잠재력 80 넘음 · 근거 있음 손님만 점수 아래 물음. 답은 무료 화면에 없다
    {
      const ask = /<p[^>]*data-wt-tier-ask[^>]*>([\s\S]*?)<\/p>/.exec(html);
      const want = !!p.grade.tierAsk && p.grade.tier >= 4;
      assert.equal(!!ask, want, `${p.label} 점수 아래 물음(${p.grade.tier}등급 · tierAsk ${p.grade.tierAsk})`);
      if (ask) {
        assert.equal(htmlText(ask[1]).replace(/\s+/g, " ").trim(), `이만큼 타고났는데 왜 ${p.grade.tier}등급일까?`);
        const sa = html.indexOf("data-wt-tier-ask");
        assert.ok(sa > html.indexOf('class="wtScoreNum"') && html.indexOf('class="wtScoreNum"') > 0 && sa < html.indexOf("data-webtoon-buy", sa), `${p.label} 물음 자리 = 점수 아래 · 버튼 위`);
        tierAsks++;
      }
      assert.ok(!/머문 거야|기운이 하나도 없고|귀인 자리가 비어/.test(htmlText(html)), `${p.label} 등급 답이 무료 화면에 샘`);
    }
    const text = htmlText(html);
    tiers.add(p.grade.tier);
    // 12/23 — 광고가 「내 사주 등급 확인」이라 등급·상위 %는 총 잠재력 카드 한 줄에만 나온다. 그 밖에는 여전히 금지.
    const tierLine = /<p[^>]*data-wt-tier[\s\S]*?<\/p>/.exec(html)?.[0] ?? "";
    assert.ok(htmlText(tierLine).includes(`${p.grade.tier}등급 ${p.grade.animal}`) && tierLine.includes("상위"), `${p.label} 등급 줄`);
    // W50 — 점수 아래 물음 「이만큼 타고났는데 왜 N등급일까?」도 등급을 말하는 자리라 뺀다(이 둘 밖에서는 여전히 금지)
    const askLine = /<p[^>]*data-wt-tier-ask[\s\S]*?<\/p>/.exec(html)?.[0] ?? "";
    assert.deepEqual(bannedIn(htmlText(html.replace(tierLine, "").replace(askLine, ""))), [], `${p.label}(tier ${p.grade.tier}) 금지어`);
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
  assert.deepEqual(again.rarity, people.find(x => x.label === "sample0")!.grade.rarity, "희소 N·점 자리는 결정적");
  // W50 1번 — 「네 앞을 막은 사람」 장면(원래 컷 52·61 그대로, 남녀 손님 모두): 컷 50 다음 51·52 빠짐 → 컷 56~60 → 장면(비유·막고 선 사람·컷 52·큰 글자·컷 61) → 돈 → 컷 62.
  //   2번 — 아직 안 푼 네 가지: 앞은 읽히고 가림은 고정 폭 붓자국. 장면 4번 칸 앞 토막만 서버(grade.binderFront)가 준다.
  //   숨은 답(말 나머지·어디 사람·어떤 사람·비켜서게 하는 법)은 화면·grade 값에 없다. 세 벌(가·나·다)은 상수 하나, 개발만 w50Set 으로 덮는다.
  {
    const { GRADE_BINDER_TYPES, gradeBinderType } = await import("../src/lib/saju/grade-binder");
    const { gradeLockFillWord, GRADE_LOCK_MASK } = await import("../src/lib/saju/grade-lock-lines");
    const { ilganSimile, ILGAN_SIMILE, BLOCKER_SCENE, BLOCKER_SAY_MASK, W50_SETS, GRADE_W50_SET } = await import("../src/lib/saju/grade-blocker-scene");
    const { gradeFocusYear, gradeFillTarget } = await import("../src/lib/saju/grade-paywall");
    for (const st of Object.values(W50_SETS)) for (const a of [st.say, st.lock]) if (a?.src) assert.ok(fs.existsSync(`public${a.src}`), `세 벌 그림 ${a.src} 없음`);
    for (const k of ["long", "mid", "short"]) assert.ok(fs.existsSync(`public/products/saju-grade/webtoon/w51/brush/brush_${k}.webp`), `붓자국 그림 ${k} 없음`);
    assert.equal(ilganSimile("甲"), ILGAN_SIMILE["갑"]); assert.equal(ilganSimile("계"), ILGAN_SIMILE["계"]);
    assert.equal(ilganSimile(""), ""); assert.equal(ilganSimile("?"), "");
    const render = (p: (typeof people)[number], extra: Record<string, unknown> = {}) => renderToStaticMarkup(React.createElement(SajuGradeWebtoon, {
      grade: p.grade, name: "검수", birthDate: p.birthDate, gender: p.gender, pillars: p.view.pillars, chartRows: p.chartRows ?? [],
      person: "검수", onBuyClick: () => {}, ctaLabel: "", ...extra }));
    const ORDER = [BLOCKER_SCENE.so, ...BLOCKER_SCENE.block.split("\n"), BLOCKER_SCENE.see, BLOCKER_SCENE.know];
    let scenes = 0, similes = 0, males = 0;
    // 운영 route 처럼 손님마다 앞 토막을 넣는다(일곱 유형을 돌려 가며) — 앞 토막이 없는 경우는 아래에서 따로 본다
    const TYPES = Object.values(GRADE_BINDER_TYPES);
    for (const [i, p0] of people.entries()) {
      const p = { ...p0, grade: { ...p0.grade, binderFront: TYPES[i % TYPES.length].front } };
      const html = render(p);
      const cut = (n: number) => html.indexOf(`data-wt-cut="${n}"`);
      const at = html.indexOf("data-wt-blocker-scene");
      scenes++; if (p.gender === "male") males++;
      assert.ok(at > 0 && cut(60) < at && at < cut(62), `${p.label} 장면 자리 = 컷 60 → 장면 → 컷 62: ${[cut(60), at, cut(62)].join(",")}`);
      assert.ok(cut(50) > 0 && cut(51) < 0 && (html.match(/data-wt-cut="52"/g) ?? []).length === 1 && (html.match(/data-wt-cut="61"/g) ?? []).length === 1, `${p.label} 컷 50 다음 51·52 가 남음`);
      const scene = html.slice(at, cut(62));
      const c52 = scene.indexOf('data-wt-cut="52"'), sayAt = scene.indexOf('data-wt-blocker="say"'), recall = scene.indexOf('data-wt-blocker="recall"'), c61 = scene.indexOf('data-wt-cut="61"');
      assert.ok(c52 > 0 && c52 < sayAt && sayAt < recall && recall < c61, `${p.label} 컷 52 → 큰 글자 → 「누군지 떠오르지?」 → 컷 61: ${[c52, sayAt, recall, c61].join(",")}`);
      // 컷 52·61 은 손님 성별 반대 도사 그림(m·f) 그대로
      const dosa = p.gender === "male" ? "f" : "m";
      assert.ok(scene.includes(`v11/${dosa}52.webp`) || scene.includes(`v11%2F${dosa}52.webp`), `${p.label} 컷 52 = ${dosa}52`);
      assert.ok(scene.includes(`v11/${dosa}61.webp`) || scene.includes(`v11%2F${dosa}61.webp`), `${p.label} 컷 61 = ${dosa}61`);
      const flat = htmlText(scene).replace(/\s+/g, "");
      const simile = ilganSimile(p.grade.ilgan?.hanja || p.view.pillars.find(x => x.isDay)?.gan.char);
      let pos = -1;
      for (const l of [...(simile ? [simile] : []), ...ORDER, BLOCKER_SCENE.sayLead, `“${p.grade.binderFront ?? ""}`, BLOCKER_SCENE.recall, BLOCKER_SCENE.who]) {
        const i = flat.indexOf(l.replace(/\s+/g, ""), pos + 1);
        assert.ok(i > pos, `${p.label} 장면 글 「${l}」 없음·순서`); pos = i;
      }
      if (simile) similes++;
      assert.ok(!/기운|여기까지\./.test(flat), `${p.label} 장면에 「기운」·「여기까지.」`);
      assert.ok(htmlText(html.slice(cut(62), html.indexOf("</section>", cut(62)))).replace(/\s+/g, "").includes("여기까지가네사주첫부분이야."), `${p.label} 컷 62 첫 말`);
      assert.ok(!/밧줄|줄을 쥐|묶여/.test(htmlText(scene)) && !scene.includes("webtoon/binder/"), `${p.label} 장면에 밧줄 말·그림`);
      // 큰 글자 가림 = 고정 폭 long 붓자국
      const sayHtml = /data-wt-blocker="say"[\s\S]*?data-wt-blocker="recall"/.exec(scene)?.[0] ?? "";
      assert.ok(new RegExp(`data-lock-mask="long"[^>]*width:${BLOCKER_SAY_MASK}em`).test(sayHtml), `${p.label} 큰 글자 가림 long ${BLOCKER_SAY_MASK}em`);
      const off = render(p, { binderScene: false });
      assert.ok(!off.includes("data-wt-blocker-scene") && [51, 52, 61].every(n => off.includes(`data-wt-cut="${n}"`)), `${p.label} 장면을 끄면 예전 컷`);
    }
    assert.ok(scenes >= 4 && males >= 1 && similes >= 1, `장면 손님 ${scenes}명(남자 ${males}) · 비유 줄 ${similes}명`);

    const maskRe = /<span[^>]*data-lock-mask="(\w+)"[^>]*><\/span>/g;
    const lockRows = (html: string) => {
      const sec = /<section[^>]*data-wt-card="lock4"[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
      return { sec, rows: [...sec.matchAll(/<(li|div)[^>]*data-wt-lock-line="\d"[^>]*>([\s\S]*?)<\/\1>/g)]
        .map(m => htmlText(m[2].replace(maskRe, "██").replace(/<span[^>]*class="wtLockArtNo"[^>]*>[^<]*<\/span>/, "").replace(/<br\/?>/g, " ")).replace(/\s+/g, " ").trim()) };
    };
    const base = people.find(x => x.label === "full15")!;
    const fill = gradeFillTarget(base.grade, base.view.pillars.find(x => x.isDay)?.gan.element as never).target;
    const word = gradeLockFillWord(fill);
    assert.ok(word, `full15 채울 기운 「${fill}」 → 쉬운 말`);
    const WANT_ROWS = [
      "네 큰돈은 20██년. 그 전까진 ██부터 해 둬.",
      "네 앞 막은 사람은 ██ 쪽 사람이야.",
      `매듭은 ${gradeFocusYear()}년에 풀려. ██만 끝내면 돼.`,
      `부족한 건 ${word}. 매일 ██ 하나면 채워져.`,
    ];
    const masks = new Set<string>();
    const shown: string[] = [];
    const hangul = (t: string) => t.replace(/[^가-힣]/g, "");
    for (const t of Object.values(GRADE_BINDER_TYPES)) {
      assert.ok(t.says[0].startsWith(`${t.front} `), `${t.key} 첫 말이 앞 토막 + 띄어쓰기`);
      const grade = { ...base.grade, binderFront: t.front };
      const html = render({ ...base, grade });
      const { sec, rows } = lockRows(html);
      assert.deepEqual(rows, WANT_ROWS, `${t.key} 아직 안 푼 네 가지`);
      const sayText = htmlText(/data-wt-blocker="say"[\s\S]*?data-wt-blocker="recall"/.exec(html)?.[0] ?? "").replace(/\s+/g, "");
      assert.ok(sayText.includes(`“${t.front.replace(/\s+/g, "")}”`), `${t.key} 큰 글자 「“${t.front} ██”」: ${sayText}`);
      shown.push(t.front);
      masks.add([...sec.matchAll(/data-lock-mask="(\w+)"[^>]*width:\s*([\d.]+)em/g)].map(m => `${m[1]}:${m[2]}`).join(","));
      // 숨은 답 — 이 유형뿐 아니라 일곱 유형 것 모두 화면 글·grade 값(JSON)에 없다
      const flat = hangul(htmlText(html)), json = hangul(JSON.stringify(grade));
      for (const u of Object.values(GRADE_BINDER_TYPES)) {
        for (const h of [u.says[0].slice(u.front.length), u.says[1], u.says[2], u.who, u.where.replace(/\s*쪽$/, ""), u.first, u.dont]) {
          const n = hangul(h);
          if (n.length < 4) continue;
          assert.ok(!flat.includes(n), `${t.key} 무료 화면에 ${u.key} 답 「${h}」`);
          assert.ok(!json.includes(n), `${t.key} grade 값에 ${u.key} 답 「${h}」`);
        }
      }
    }
    assert.equal(masks.size, 1, `가림 폭이 유형마다 다름: ${[...masks].join(" / ")}`);
    const M = GRADE_LOCK_MASK;
    assert.equal([...masks][0], `short:${M.year},mid:${M.before},mid:${M.where},mid:${M.knot},mid:${M.habit}`, "가림 = 고정 폭 붓자국(20██년 short, 나머지 mid)");
    // 앞 토막이 없으면(옛 결과·계산 실패) 큰 글자 칸과 「누군지 떠오르지?」를 뺀다 — 장면과 컷 61 은 그대로
    {
      const noFront = render({ ...base, grade: { ...base.grade, binderFront: undefined } });
      assert.ok(noFront.includes("data-wt-blocker-scene") && !noFront.includes('data-wt-blocker="say"') && !noFront.includes('data-wt-blocker="recall"') && noFront.includes('data-wt-cut="61"'), "앞 토막 없음 → 큰 글자·떠오르지 빠짐");
      assert.deepEqual(lockRows(noFront).rows, WANT_ROWS, "앞 토막 없어도 잠긴 네 가지는 같다");
    }
    // 세 벌 — 개발(w50Set)만 덮어쓰고, 배포판은 GRADE_W50_SET 하나. 고르지 않은 벌의 그림은 화면에 없다(내려받지 않는다)
    const files = (st: keyof typeof W50_SETS) => [W50_SETS[st].say?.src, W50_SETS[st].lock?.src].filter(Boolean).map(x => String(x).split("/").pop()!);
    const baseF = { ...base, grade: { ...base.grade, binderFront: TYPES[0].front } };
    for (const st of ["a", "b", "c"] as const) {
      const h = render(baseF, { w50Set: st });
      for (const f of files(st)) assert.ok(h.includes(f), `${st} 벌 그림 ${f} 없음`);
      for (const o of (["a", "b", "c"] as const).filter(x => x !== st)) for (const f of files(o)) if (!files(st).includes(f)) assert.ok(!h.includes(f), `${st} 벌 화면에 ${o} 벌 그림 ${f}`);
      assert.deepEqual(lockRows(h).rows, WANT_ROWS, `${st} 벌 잠긴 네 가지 글`);
      assert.equal(h.includes("data-wt-set-art"), st !== "a", `${st} 벌 그림 칸`);
    }
    {
      const env = process.env as Record<string, string | undefined>, prev = env.NODE_ENV;
      env.NODE_ENV = "production";
      try {
        const other = (["a", "b", "c"] as const).find(x => x !== GRADE_W50_SET)!;
        assert.equal(render(baseF, { w50Set: other }), render(baseF), `배포판은 ?set(${other}) 을 무시하고 GRADE_W50_SET(${GRADE_W50_SET}) 하나`);
      } finally { env.NODE_ENV = prev; }
    }
    // 같은 원국이면 같은 유형(서버 route 가 grade.binderFront 로 넣는 값)
    const demoA = JSON.parse(fs.readFileSync("scripts/fixtures/grade-demo-analysis.json", "utf8")) as Analysis;
    assert.equal(gradeBinderType(demoA, "female").front, gradeBinderType(demoA, "female").front);
    // 답 표(grade-binder.ts)는 화면 쪽 파일이 import 하지 않는다 — 클라이언트 번들에 답이 실리지 않게
    for (const f of ["src/components/products/SajuGradeWebtoon.tsx", "src/components/products/SajuGradePay.tsx", "src/components/products/GradeLockText.tsx",
      "src/components/saju-grade/GradePaidResult.tsx", "src/lib/saju-grade/paid/promise.ts", "src/lib/saju/grade-lock-lines.ts", "src/lib/saju/grade-blocker-scene.ts",
      "src/lib/saju/grade-paywall.ts", "src/lib/saju/grade.ts"])
      assert.ok(!/(from\s+|import\()\s*["'][^"']*grade-binder["']/.test(fs.readFileSync(f, "utf8")), `${f} 가 답 표 grade-binder 를 import`);
    console.log(`W50 ✓ 장면 ${scenes}명(남자 ${males} · 컷 60 → 비유·막고 선 사람·컷 52·큰 글자·컷 61 → 컷 62 · 51·52 빠짐 · 비유 ${similes}명) · 아직 안 푼 네 가지 일곱 유형 앞 토막 ${shown.join(" ")} · 가림 고정 폭 붓자국 · 숨은 답 화면·grade 값 0 · 세 벌 그림 따로 · 배포판 상수 하나 · 답 표 import 0`);
  }
  // W41 — 만화 여백 글 첫 줄 「네 사주엔 ○○이 N이야.」: 식신만 · 상관만 · 둘 다 · 없음
  assert.equal(mangaGroundLine([["식신", 3], ["상관", 0]]), "네 사주엔 식신이 셋이야.");
  assert.equal(mangaGroundLine([["식신", 0], ["상관", 2]]), "네 사주엔 상관이 둘이야.");
  assert.equal(mangaGroundLine([["식신", 0], ["상관", 1]]), "네 사주엔 상관이 하나야.");
  assert.equal(mangaGroundLine([["식신", 2], ["상관", 1]]), "네 사주엔 식신이 둘, 상관이 하나야.");
  assert.equal(mangaGroundLine([["식신", 1], ["상관", 3]]), "네 사주엔 식신이 하나, 상관이 셋이야.");
  assert.equal(mangaGroundLine([["식신", 0], ["상관", 0]]), "");
  const rows = (cells: string[]) => [{ ganSip: cells[0], jiSip: cells[1] }, { ganSip: cells[2], jiSip: cells[3] }];
  assert.deepEqual(mangaMemberCounts("siksang", { chartRows: rows(["상관", "식신", "정재", "상관"]) }), [["식신", 1], ["상관", 2]]);
  assert.deepEqual(mangaMemberCounts("siksang", { chartRows: [], rarity: { sipseong: "상관", sipseongCount: 2 } }), [["상관", 2]], "원국 표가 없으면 희소 카드 값");
  const sikRows = rows(["식신", "식신", "비견", "정인"]);
  assert.ok(pickGradeManga({ gender: "female", group: "siksang", groundMember: "식신", chartRows: sikRows }), "여자 · 식상 → 만화");
  assert.equal(pickGradeManga({ gender: "male", group: "siksang", groundMember: "식신", chartRows: sikRows }), null, "남자 손님(여자 도사) → 만화 없음");
  assert.equal(pickGradeManga({ gender: "", group: "siksang", groundMember: "식신", chartRows: sikRows }), null, "성별 모름 → 만화 없음");
  assert.deepEqual(GRADE_MANGA_GROUPS, ["siksang", "bigyeop", "jaeseong"], "지금 켜진 편은 식상·비겁·재성(관성·인성은 그림이 오면 켠다)");
  for (const [group, member] of [["bigyeop", "비견"], ["jaeseong", "정재"], ["gwanseong", "정관"], ["inseong", "편인"]] as const)
    assert.equal(!!pickGradeManga({ gender: "female", group, groundMember: member, chartRows: rows([member, member, "비견", "식신"]) }),
      GRADE_MANGA_GROUPS.includes(group), `${group} 여자 손님 — 그림이 다 온 편만 만화(아니면 지금 화면)`);
  // W41 대장 — 다섯 편(꺼진 편 포함): 그림·효과음이 다 있어야 켤 수 있고, 네 편 글은 콘티 W42 그대로
  const CONTI = "D:/saju_paid_1222/콘티_W42_네갈래.md";
  const conti = fs.existsSync(CONTI) ? fs.readFileSync(CONTI, "utf8") : "";
  for (const { group, ready, episode } of allMangaEpisodes()) {
    const cuts = episode.els.filter(e => e.k === "cut");
    for (const el of episode.els) if (el.k === "sfx") {
      const art = MANGA_SFX[sfxKey(episode.key, el.text, el.fs)];
      assert.ok(art && fs.existsSync(path.join("public", art.src)), `${group} 효과음 「${el.text}」 글자선 없음 — gen-grade-manga-sfx.py 다시`);
    }
    const missing = cuts.filter(c => c.k === "cut" && !fs.existsSync(path.join("public", c.src))).map(c => c.k === "cut" ? c.name : "");
    if (ready) assert.deepEqual(missing, [], `${group} 켜졌는데 그림 없음`);
    assert.ok(episode.els.some(e => e.k === "caps" && e.lines.some(t => typeof t !== "string")), `${group} 여백 글에 사주값 자리 없음`);
    const script = MANGA_SCRIPTS.find(x => x.key === group);
    if (script && conti) {
      const sec = conti.slice(conti.indexOf(`「${script.title}」`), conti.indexOf("\n## ", conti.indexOf(`「${script.title}」`)));
      assert.ok(sec.length > 100, `${group} 콘티 칸 못 찾음`);
      const quoted = [...sec.matchAll(/「([^」]+)」/g)].map(m => m[1]);
      const contiFlat = quoted.map(q => q.replace(/ \/ /g, " ")).join(" | ");
      const t1 = episode.els.findIndex(e => e.k === "cut" && e.name === "T1"); // T1 부터는 다섯 편이 같은 형님 말
      const ours = episode.els.slice(0, t1).flatMap(e => e.k === "bub" ? [e.lines.join(" ")] : e.k === "sfx" ? [e.text]
        : e.k === "caps" ? [e.lines.filter((t): t is string => typeof t === "string").join(" ")] : []).map(t => t.replace(/\n/g, " "));
      for (const t of ours) assert.ok(contiFlat.includes(t), `${group} 콘티에 없는 글 「${t}」`);
      const parts = quoted.flatMap(q => q.split(" / ")).filter(q => !q.startsWith("네 사주엔") && q !== script.title); // 제목·사주값 줄은 빼고
      for (const q of parts) assert.ok(ours.some(t => t.includes(q)), `${group} 콘티 글 「${q}」 이 만화에 없음`);
      assert.deepEqual(cuts.filter(c => c.k === "cut" && !["H1", "T1", "T2"].includes(c.name)).length, 9, `${group} 컷 여덟 + 매듭`);
    }
  }
  console.log(`3d ✓ 만화 다섯 편 — 켜진 편 ${GRADE_MANGA_GROUPS.join("·")} · 꺼진 편(그림 대기) ${allMangaEpisodes().filter(e => !e.ready).map(e => e.group).join("·")} · 효과음 글자선 다 있음 · 네 편 글 = 콘티 W42${conti ? "" : "(콘티 파일 없음 → 건너뜀)"}`);
  assert.equal(pickGradeManga({ gender: "female", group: "siksang", groundMember: "", chartRows: sikRows }), null, "신강약으로 넘겨짚은 갈래 → 만화 없음");
  // 같은 원국이면 같은 만화
  const sikP = people.find(x => x.label === "siksang78")!;
  const mangaOf = () => { const h = renderToStaticMarkup(React.createElement(SajuGradeWebtoon, {
    grade: sikP.grade, name: "검수", birthDate: sikP.birthDate, gender: sikP.gender, pillars: sikP.view.pillars, chartRows: sikP.chartRows ?? [],
    person: "검수", onBuyClick: () => {}, ctaLabel: "" })); return h.slice(h.indexOf("data-grade-manga="), h.indexOf('data-wt-card="knot"')); };
  assert.equal(mangaOf(), mangaOf(), "같은 원국이면 같은 만화");
  // W36 대장 2·3 — 符 풀이(talk)는 줄(line)을 되풀이하지 않는다(한글 4글자 조각 공유 0), 뭉친 십성 매듭은 갈래마다 다르다
  {
    const { buildGradeKnots, SIPSEONG_GROUPS } = await import("../src/lib/saju/grade-knots");
    const knotSrc = fs.readFileSync(path.join(process.cwd(), "src/lib/saju/grade-knots.ts"), "utf8");
    const hg = (s: string) => s.replace(/[^가-힣]/g, "");
    let pairs = 0;
    for (const m of knotSrc.matchAll(/line: "([^"]+)",\s*talk: "([^"]+)"(?:,\s*talk2: "([^"]+)")?/g)) {
      for (const talk of [m[2], m[3]].filter(Boolean)) {
        pairs++;
        const a = hg(m[1]), b = hg(talk);
        const shared = Array.from({ length: Math.max(0, b.length - 3) }, (_, i) => b.slice(i, i + 4)).filter(g => a.includes(g));
        assert.deepEqual(shared, [], `符 풀이가 줄을 되풀이: 「${m[1]}」 → 「${talk}」`);
      }
    }
    assert.ok(pairs >= 30, `符 줄·풀이 짝 ${pairs}`);
    const crowdRows = SIPSEONG_GROUPS.map(g => buildGradeKnots({ grade: { ohaeng: [], twelveSinsal: [], chungPairs: [], rarity: undefined, daeunYears: [] }, ilganText: "戊토",
      sipseongCounts: [{ label: g.label, count: 3 }] }).find(r => r.title.includes("뭉쳐")));
    assert.equal(new Set(crowdRows.map(r => r?.line)).size, 5, `뭉친 십성 매듭 다섯 갈래 줄: ${crowdRows.map(r => r?.line).join(" / ")}`);
    assert.equal(new Set(crowdRows.map(r => r?.talk)).size, 5, "뭉친 십성 매듭 다섯 갈래 풀이");
    console.log(`3c ✓ 符 줄·풀이 ${pairs}짝 되풀이 0 · 뭉친 십성 매듭 비겁·식상·재성·관성·인성 다섯 갈래 모두 다름`);
  }
  assert.ok(tierAsks >= 1, `점수 아래 물음 손님 ${tierAsks}명`);
  console.log(`W50 ✓ 점수 아래 「이만큼 타고났는데 왜 N등급일까?」 ${tierAsks}명(4등급 아래 · 근거 있음) · 답은 무료 화면 0`);
  console.log(`3b ✓ 마음 구간 ${people.length}명 — 글 캡슐 0 · 만화 ${mangaPeople.length}명(${mangaPeople.join(", ")}: 칭찬 → 겉·속 카드 → 만화(형님 말 세 줄로 끝) → 符, 근거 줄 = 원국 그 갈래 두 십성 개수) · 나머지 ${people.length - mangaPeople.length}명 칭찬 → 돌아서는 말(형님 문장) → 符 · 符 一~三 실제(원국 있는 ${realKnotPeople}명) · 근거 줄 식신만·상관만·둘 다 · 남자·성별 모름·다른 갈래 만화 없음`);
  console.log(`1 ✓ 무료 화면 ${people.length}명(등급 ${[...tiers].sort().join("·")}) — 등급·상위 % 금지어 0 · 칭찬 → (겉·속 카드 → 만화 | 돌아서는 말) → 符 → 채울 기운 → 컷 62 → 아직 안 푼 네 가지 → 총평 · 천 명 중 N명 2~7 · 총 잠재력 90~98 · 符 여섯 줄(셋 흐림)`);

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

    // W36 C — 시험 사람에게 나온 글만 보면, 그 사람에게 안 나온 갈래 줄(예: 「기댈 언덕 없이 혼자 버텨 온 자리다」)이 샌다.
    //   매듭 표·마음 구간 표·웹툰 대사 표의 한글 문자열 전체를 천기문 원문과 6글자로 대조한다. 업계 낱말·라벨은 빼고 본다.
    const TABLE_FILES = ["src/lib/saju/grade-knots.ts", "src/lib/saju/grade-mind.ts", "src/components/products/SajuGradeWebtoon.tsx", "src/lib/saju/grade-manga/index.ts",
      ...["common", "siksang", "bigyeop", "jaeseong", "gwanseong", "inseong"].map(f => `src/lib/saju/grade-manga/episodes/${f}.ts`), "src/lib/saju/grade-lock-lines.ts", "src/lib/saju/grade-blocker-scene.ts"].filter(f => fs.existsSync(f));
    // W50 작업서 1번이 고정한 「그래서 넌 누굴 만나느냐가 커.」는 천기문 「…누구를 만나느냐가 커.」 꼴을 일부러 따른 것이라(「만나느냐가커」 6글자)
    //   이 한 줄만 예외로 둔다(W50 보고에 적음). 임 일간 비유는 「손을 만나야」로 바꿔 겹침 0. 다른 줄은 그대로 막는다.
    const W50_FIXED = new Set(["그래서 넌 누굴 만나느냐가 커."]);
    const tableHits = tableOverlaps(TABLE_FILES.map(f => fs.readFileSync(f, "utf8")), theirs).filter(h => !W50_FIXED.has(h.line));
    if (tableHits.length) console.log(tableHits.map(h => `  · ${h.line}  ⇐ ${h.piece}`).join("\n"));
    assert.deepEqual(tableHits, [], `표 문자열이 천기문과 6글자 겹침 ${tableHits.length}곳`);
    console.log(`2b ✓ 표 전체(${TABLE_FILES.map(f => path.basename(f)).join(" · ")}) 한글 문자열 — 천기문 6글자 겹침 0 (라벨 ${TABLE_LABELS.length}개 제외)`);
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
    const order = ["命", "하늘이 선택한", "몇 % 안에 들까요", "상위 4.2%", "내 사주 등급 바로 확인하기", "지금 열람 중", "오늘 열람", "누적 열람", "지금 등급을 확인하고 있는 분들", "천 명 중", "사업자 정보"];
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
