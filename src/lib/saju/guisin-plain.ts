// 귀신사주 「할매 말 표 · 할매 달력」 — 결과지 생성(서버)에서만 쓴다.
// guisin-prompt.ts 는 화면 컴포넌트도 가져다 쓰므로(목차 제목) 만세력 모듈을 여기로 떼어 놓았다.
import { computeWealthFacts, type SajuAnalysisResponse } from "./saju-api";
import { guisinStarYear, type GuisinYearAt } from "./guisin-year";

// ── 할매 말 표 · 할매 달력 (W18) ─────────────────────────────
// 사주 용어(재성·비겁·대운 …)는 화면 명식표에만 둔다. 글에는 이 표의 생활 말을 쓴다.
// 모델이 그때그때 뜻을 지어내지 않게, 코드가 이 사람 명식에서 뽑아 미리 정해 준다(W15 plain.ts 의 귀신사주판).
// 해·달은 만세력 판정값으로 코드가 고른다 — 편이 병렬로 써져도 같은 달을 말하게 한다.
// W32(12/22): 표의 말은 모델이 결과지에 그대로 옮겨 쓴다 — 원조·천기문·나무위키와 6글자 겹치는 말을 뜻은 두고 새로 썼다(scripts/guisin-prompt-overlap.ts).

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const str = (v: unknown) => (v == null ? "" : String(v));

const EL_KO = ["목", "화", "토", "금", "수"] as const;
type El = (typeof EL_KO)[number];
const EL_PLAIN: Record<El, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };
const MOST_PLAIN: Record<El, string> = {
  목: "새로 벌이는 힘이 넘친다 · 한자리에 가만 두면 속이 터진다",
  화: "드러내고 알리는 힘이 크다 · 사람 앞에서 빛난다",
  토: "한번 정하면 잘 안 움직인다 · 가진 걸 지키고 쌓는 힘이 크다",
  금: "끊고 맺는 게 칼 같다 · 싫은 건 그 자리서 싫다 칸다",
  수: "생각이 깊고 남 속을 먼저 읽는다 · 사람과 소식을 모은다",
};
const MISSING_PLAIN: Record<El, string> = {
  목: "새 일 첫발이 늦다 · 하던 일만 붙든다",
  화: "잘해 놓고도 티를 못 낸다 · 나를 알리는 데 서툴다",
  토: "한자리에 진득이 못 앉는다 · 모은 돈이 오래 안 머문다",
  금: "끝난 일·끝난 사람을 못 끊는다 · 싫은 소리를 못 한다",
  수: "쉴 줄을 모른다 · 머리 식힐 틈이 없다",
};
const YONG_PLAIN: Record<El, string> = {
  목: "새로 하나 배우기 · 아침에 걷기 · 초록 물건",
  화: "나를 알리기 · 사람 앞에 서기 · 붉은 물건",
  토: "가진 것 지키기 · 한 우물 오래 파기 · 누런 물건",
  금: "끊고 정리하기 · 서류·계약서 챙기기 · 흰 물건",
  수: "쉬는 날 정해 두기 · 적어 두기 · 물가 걷기 · 검은 물건",
};
const GISIN_PLAIN: Record<El, string> = {
  목: "일을 자꾸 벌이고 끝을 못 본다",
  화: "서두르고 욱한다 · 잠이 짧아진다",
  토: "고집이 굳고 혼자 끌어안는다",
  금: "말끝이 칼이 되고 사람을 자른다",
  수: "생각만 하다 때를 놓친다",
};

type Bucket = 0 | 1 | 2 | 3;
const bucket = (n: number): Bucket => (n <= 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : 3);
const SIP_PLAIN: { key: string; label: string; name: string; by: Record<Bucket, string> }[] = [
  { key: "bigyeop", label: "비겁", name: "니 편·경쟁자 기운", by: {
    0: "혼자보다 같이 가야 힘이 난다 · 내 편을 일부러 챙겨 둬야 한다",
    1: "내 뜻은 지킬 줄 안다 · 필요하면 혼자서도 밀고 간다",
    2: "지는 걸 싫어하고 내 뜻이 분명하다 · 손잡자는 사람이 곁에 꼭 있다",
    3: "내 손으로 다 해야 속이 풀린다 · 니 편도 많고 손 벌리는 이도 줄을 선다" } },
  { key: "siksang", label: "식상", name: "입담·손솜씨 기운", by: {
    0: "속에 든 걸 말이나 손으로 잘 못 꺼낸다 · 혼자 삭인다",
    1: "할 말은 골라서 한다 · 손끝으로 뭘 지어 보이는 솜씨가 있다",
    2: "말 한마디, 손짓 하나에 사람이 따라온다 · 만든 걸 내보일 때 돈이 된다",
    3: "입담·손솜씨로 먹고산다 · 하고 싶은 말을 참으면 탈 난다" } },
  { key: "jaeseong", label: "재성", name: "돈 쥐는 기운", by: {
    0: "돈 쥐는 자리가 따로 없다 · 남의 판에서 월급처럼 받는 돈이 맞다",
    1: "돈 들어오는 문이 하나다 · 한 군데서 꾸준히 받는 돈이 맞다",
    2: "돈 들어오는 문이 둘이다 · 본업 하나에 부업 하나가 맞다",
    3: "돈 들어올 데가 여럿이다 · 버는 건 되는데 새기도 쉽다" } },
  { key: "gwanseong", label: "관성", name: "직장·규칙 기운", by: {
    0: "누가 정해 준 규칙에 묶이면 답답하다 · 윗사람 눈치보다 내 기준이 먼저다",
    1: "자리를 맡기면 힘이 난다 · 기준이 있으면 오래 버틴다",
    2: "직함과 규칙이 있을 때 빛난다 · 회사가 밀어 올리는 사람이다",
    3: "규칙과 직함이 있어야 편하다 · 남의 평가에 마음을 많이 쓴다" } },
  { key: "inseong", label: "인성", name: "뒤를 대 주는 기운(배움·어른)", by: {
    0: "기댈 어른 없이 혼자 배워 익혔다 · 실전으로 큰다",
    1: "믿는 사람 한 명이 큰 힘이 된다 · 배운 건 제 살로 만든다",
    2: "생각이 깊고 배운 걸 오래 품는다 · 도와주는 어른이 곁에 있다",
    3: "생각이 많아 시작이 늦다 · 공부와 자격이 밑천이다" } },
];

const FAVOR_YEAR: Record<string, string> = {
  대길: "크게 밀어도 되는 해", 소길: "밀어도 되는 해", 평: "다지는 해", 소흉: "지키는 해 — 새 일 벌이지 마라", 대흉: "몸 낮추고 버티는 해",
};
const FAVOR_TEN: Record<string, string> = {
  대길: "크게 트이는 십 년", 소길: "밀어도 되는 십 년", 평: "다지고 쌓는 십 년", 소흉: "지키며 쌓는 십 년", 대흉: "몸 낮추고 버티는 십 년",
};
const ageWord = (a: number) => `${a}세`;

/** 할매 말 표 + 할매 달력 — 사실 묶음 끝에 붙는다(귀신사주만). */
/** at = ★ 해 기준 시각(guisin-year.ts). 유료 생성은 주문 결제 시각을 넘긴다 — 무료 「때」 칸·10편 결론과 같은 해. */
export function buildGuisinPlainBlock(analysis: SajuAnalysisResponse, at?: GuisinYearAt): string {
  const a = analysis as unknown as Rec;
  const L: string[] = [];
  L.push("[할매 말 표 — 말풍선·결론·한마디·할 일·하지 마라·본문에는 사주 용어 대신 이 말을 쓴다. 뜻을 새로 지어내지 말고 여기서 고른다. 표의 말을 글자 그대로 쓰는 건 결과지 전체에서 두 번까지 — 나머지는 니 생활 모습으로 풀어 쓴다]");

  // 타고난 바탕(일간)
  const day = rec(rec(a.ganji).day);
  const dayEl = str(rec(day.ohaeng).gan) as El;
  const BASE: Record<El, string> = {
    목: "언 땅 비집고 싹 내미는 봄나무 같은 사람", 화: "꺼지지 않는 등불 같은 사람", 토: "옆에서 난리가 나도 제자리 지키는 큰 산 같은 사람",
    금: "잘 벼린 칼 같은 사람", 수: "막혀도 다시 길을 내는 물 같은 사람",
  };
  if (EL_KO.includes(dayEl)) L.push(`- 타고난 바탕 → 「${BASE[dayEl]}」 (${EL_PLAIN[dayEl]} 기운으로 태어났다)`);

  // 다섯 기운
  const oc = rec(rec(rec(rec(a.sipseong).cheonganHap).ohaengImpact).originalCount);
  if (Object.keys(oc).length) {
    const counts = EL_KO.map((k) => ({ k, n: num(oc[k]) }));
    L.push(`- 다섯 기운 → ${counts.map((c) => `${EL_PLAIN[c.k]} ${c.n}`).join(" · ")}`);
    const max = Math.max(...counts.map((c) => c.n));
    const most = counts.filter((c) => c.n === max && max > 0);
    for (const m of most) L.push(`- 제일 센 기운: ${EL_PLAIN[m.k]} → 「${MOST_PLAIN[m.k]}」`);
    const missing = counts.filter((c) => c.n === 0);
    if (missing.length) {
      // W55 — 무료 화면은 빠진 기운을 더는 말하지 않는다(「무료에서 ○ 기운이라 불렀다」 꼬리를 뗐다).
      L.push(`- 빠진 기운: ${missing.map((m) => EL_PLAIN[m.k]).join("·")}`);
      for (const m of missing) L.push(`  · ${EL_PLAIN[m.k]} 기운이 없으면 → 「${MISSING_PLAIN[m.k]}」`);
    }
  }

  // 십성 → 생활 말
  const sum = rec(rec(a.sipseong).summary);
  for (const s of SIP_PLAIN) {
    const n = num(sum[s.key]);
    L.push(`- ${s.label} ${n}개 = ${s.name} → 「${s.by[bucket(n)]}」`);
  }

  // 기운 세기
  const sin = rec(a.sinStrength);
  const strength = str(sin.strength);
  const level = num(sin.level);
  const strong = level ? level >= 5 : /태왕|극왕|신강|강/.test(strength);
  const weak = level ? level <= 3 : /약/.test(strength);
  L.push(`- 기운 세기(${strength || "-"}) → ${strong ? "「기운이 아주 세다 · 혼자 다 짊어지고 앞만 보고 간다 · 쉬지 않고 내달리다 몸을 태운다」" : weak ? "「기운이 여리다 · 혼자 다 지면 금방 지친다 · 곁에서 거드는 이가 있어야 빛난다」" : "「기운이 고루 섞였다 · 어디 놓여도 제 앞가림은 한다」"}`);

  // 채우면 좋은 기운 · 겹치면 탈 나는 기운
  const gg = rec(a.gyeokguk);
  const yong = str(rec(gg.yongsin).오행) as El;
  const hee = str(gg.희신오행) as El;
  const gi = str(gg.기신오행) as El;
  if (EL_KO.includes(yong)) L.push(`- 채우면 좋은 기운(용신 ${yong}) → 「${EL_PLAIN[yong]} 기운」 · 생활에서: ${YONG_PLAIN[yong]}`);
  if (EL_KO.includes(hee)) L.push(`- 거들어 주는 기운(희신 ${hee}) → 「${EL_PLAIN[hee]} 기운」 · 생활에서: ${YONG_PLAIN[hee]}`);
  if (EL_KO.includes(gi)) L.push(`- 겹치면 탈 나는 기운(기신 ${gi}) → 「${EL_PLAIN[gi]} 기운이 겹치면 ${GISIN_PLAIN[gi]}」`);

  // ── 할매 달력 ──
  const C: string[] = [];
  C.push("[할매 달력 — 해·달·나이를 박을 때는 여기 있는 것만 쓴다. 간지 이름(병오·경자 같은 것)과 「대운·세운」이라는 말은 쓰지 않는다. 나이는 세는나이로 셌다 — 글에는 「59세」「쉰아홉」처럼 숫자만 쓰고 「세는나이」라는 말은 쓰지 않는다]");
  const daeun = rec(a.daeun);
  const curAge = num(daeun.current_age);
  const cs = rec(rec(a.seun).currentSeun);
  const curYear = num(cs.year) || new Date().getFullYear();
  if (curAge) C.push(`- 지금 니 나이: ${curAge}세 · 만 ${curAge - 1}세 — 올해는 ${curYear}년`);

  const all = Array.isArray(daeun.all_daeun) ? (daeun.all_daeun as unknown[]).map(rec) : [];
  const curStart = num(rec(daeun.current_daeun).age_start);
  if (all.length) {
    const rows = all.filter((r) => num(r.age_start) <= curStart + 40);
    const future = rows.filter((r) => num(r.age_start) >= curStart);
    const best = future.reduce<Rec | null>((b, r) => (b == null || num(rec(r.yongsinJudgment).종합점수) > num(rec(b.yongsinJudgment).종합점수) ? r : b), null);
    C.push("- 십 년마다 (화면 표에만 「대운」이라 적는다. 글에는 「○○세부터 ○○세까지 십 년」으로 쓴다):");
    for (const r of rows) {
      const s0 = num(r.age_start);
      const verdict = str(rec(r.yongsinJudgment).종합판정);
      const when = s0 < curStart ? "지나온 십 년" : s0 === curStart ? "지금 십 년" : "앞으로 올 십 년";
      const star = best && r === best ? " ★ 힘이 제일 길게 이어지는 십 년" : "";
      C.push(`  · ${ageWord(s0)}~${ageWord(num(r.age_end))}(${num(r.year_start)}~${num(r.year_end)}년) — ${when} · ${FAVOR_TEN[verdict] ?? "다지는 십 년"}${star}`);
    }
  }

  const ups = Array.isArray(rec(a.seun).upcomingSeuns) ? (rec(a.seun).upcomingSeuns as unknown[]).map(rec) : [];
  const years = [cs, ...ups].filter((y) => num(y.year) && num(y.year) <= curYear + 6);
  if (years.length) {
    // W55 — ★ 해는 무료 「때」 칸이 가린 해와 같은 함수로 고른다(guisin-year.ts).
    const starYear = guisinStarYear(analysis, at);
    C.push("- 해마다:");
    for (const y of years) {
      const yr = num(y.year);
      const verdict = str(rec(y.yongsinJudgment).종합판정);
      const age = curAge ? ` · ${curAge + (yr - curYear)}세` : "";
      const star = starYear === yr ? " ★ 몇 해 안에 제일 좋은 해" : "";
      C.push(`  · ${yr}년${age} — ${FAVOR_YEAR[verdict] ?? "다지는 해"}${star}`);
    }
  }

  try {
    const w = computeWealthFacts(analysis);
    const order = (label: string) => {
      const m = label.match(/(\d{4})년\s*(\d{1,2})월/);
      return m ? Number(m[1]) * 100 + Number(m[2]) : 0;
    };
    const good = [...w.top].sort((x, y) => order(x.label) - order(y.label)).map((m) => m.label);
    const bad = [...w.bad].sort((x, y) => order(x.label) - order(y.label)).map((m) => m.label);
    if (good.length) C.push(`- 밀어도 되는 달(돈·일·사람 다 좋다): ${good.join(" · ")}`);
    if (bad.length) C.push(`- 조심할 달(돈 빌려주기·큰 계약·큰 결정 미뤄라): ${bad.join(" · ")}`);
  } catch {
    /* 달 값이 없으면 해 단위로만 쓴다 */
  }
  C.push("- 같은 달을 여러 편이 써도 된다. 대신 달력에 없는 달을 지어내지 마라.");

  return `${L.join("\n")}\n\n${C.join("\n")}`;
}
