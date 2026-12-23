// W62 — 결제 화면(/products/saju-grade/pay) 「다른 분 풀이 견본」 글.
// ★ 새로 지은 글이 없다. 시험용 가짜 사주로 실제 유료 생성기가 뽑은 풀이(12/23 「보강」 판)에서 그대로 옮겼다.
//   원문 폴더 D:\saju_funnel_1222\등급유료확인_1223\보강\{A,B,C}\result.json
//   바꾼 것은 둘뿐 — ① 가짜 이름(지수·민호)을 「○○」로 지움(다른 분 풀이라서) ② 가림 자리(mask)는 그 낱말을 붓자국으로(답 글자는 이 파일에 없다).
// 가림은 한 장에 낱말 하나(같은 낱말이 두 군데 나오면 두 군데 다 가린다). 폭(em)은 grade-lock-lines 와 같은 고정 폭.
// 손님 자기 답이 견본에 나오지 않게: 막은 사람 견본은 손님 말버릇 앞 토막(grade.binderFront)과 같은 유형이면 다른 유형 견본으로 바꾼다.
//   (막은 사람 답 표 grade-binder 는 import 하지 않는다 — 아래 글은 결과 파일에서 옮긴 두 유형뿐이고, 어디 사람(where)은 싣지 않는다.)
import { GRADE_LOCK_MASK, type GradeLockPart } from "@/lib/saju/grade-lock-lines";

export type PaySampleVariant = "a" | "b";
type Parts = GradeLockPart[];
const Y = { mask: GRADE_LOCK_MASK.year }; // 「20██년」 해 두 자리
const N = "○○";

/** 9장 「돈이 새는 선택과 거래 습관」 — 보강\B\result.json parts[2].chapters[2](3부 셋째 장, no 9) */
export const SAMPLE_LEAK = {
  no: 9, part: "3부 · 재물과 직업", title: "돈이 새는 선택과 거래 습관",
  art: "new:D19", // 유료 9장 둘째 칸 그림(장부를 짚는 도사 · 빈 그릇) — art.ts CHAPTER_ART[9].scenes[0]
  say: "번 건 있는데, 담긴 게 없지.", // bubbles[2] (slot 2, 도사) — 위 그림과 짝
  oneLine: "사람들 앞에선 넉넉하고 집에 와서 다시 계산하는 사람이에요", // one_line
  // detail[0] 첫 세 문장 = sceneShort(첫 두 문장) + sceneMore(셋째 문장)
  get scene() { return `${this.sceneShort} ${this.sceneMore}`; },
  sceneShort: `“${N}님이 먼저 냈네.” 그 말이 나오자마자 ${N}님은 계산대 앞으로 갔어요.`,
  // (나) 셋째 장은 좁은 화면(≤374px)에서 이 문장을 숨긴다 — 장 높이를 맞추려고
  sceneMore: "누가 더 먹었는지 하나씩 나누는 게 어색했고, 금액을 말하면 괜히 야박해 보일까 싶었죠.",
  // card(sip5) 그대로
  card: {
    title: "십성으로 본 재물그릇", sub: "사주팔자 기준", tip: "재물그릇 점수 65점",
    items: [["비겁", 1, ""], ["식상", 1, ""], ["재성", 2, "제일 많아"], ["관성", 2, "제일 많아"], ["인성", 1, ""]] as [string, number, string][],
  },
  // jikeon 「다음 계산대에선 네가 먹은 값부터 말해.」 — 「네가 먹은 값」을 가린다
  jikeon: ["다음 계산대에선 ", { mask: 4 }, "부터 말해."] as Parts,
} as const;

/** 4장 「가장 크게 오르는 대운과 세운」(★) — 보강\A\result.json parts[1].chapters[0](2부 첫 장, no 4). 가리는 낱말 = 큰돈 해(2029)
 *  (나) 첫 장 — 바로 위 그림 「네 큰돈 들어오는 해 20██년」을 이어받는다. 대운 연표(조심·조심·무거움)는 첫 장이 어두워 뺐다(12/24 고침1). */
export const SAMPLE_YEAR = {
  no: 4, part: "2부 · 타이밍의 기술", title: "가장 크게 오르는 대운과 세운", star: true,
  say: ["여기야. 네 돈은 20", Y, "년에 가장 크게 들어와."] as Parts, // bubbles[0] (slot 1, 도사)
  oneLine: ["20", Y, `년, 오래 키운 일이 ${N}님에게 큰돈을 가져와요`] as Parts, // one_line
  // detail[2] 셋째·넷째 문장 — 한 줄 결론을 그대로 이어 푸는 대목(해만 가림)
  lines: ["20", Y, `년은 앞선 해들과 달라요. 새로 시작한 일에서 우연히 생기는 돈이 아니라, ${N}님이 오래 해 온 일을 알아보는 사람과 정해진 일에서 가장 큰돈이 들어와요.`] as Parts,
  // detail[3] 첫 문장(바로 이어지는 문장) — 좁은 화면(≤374px)에서는 숨긴다(첫 장이 결제 바 위에 다 들어오게)
  linesMore: "그해에는 일을 더 벌이는 손보다 받을 일을 고르는 손이 필요해요.",
} as const;

/** 10장 앞머리 「네 앞을 막은 사람」 — 가리는 낱말 = 어디 사람(where). 무료 「아직 안 푼 네 가지」 둘째 줄과 같은 자리. */
/** first = 같은 칸 다음 줄 「비켜서게 하는 법 · 먼저 「…」」(extra.first) */
export type SampleBlocker = { from: string; front: string; says: string[]; who: string; first: string };
const BLOCKERS: SampleBlocker[] = [
  // 보강\C\result.json parts[3].chapters[0](4부 첫 장, no 10) extra(binder)
  { from: "C", front: "이건 너", says: ["이건 너 아니면 안 돼", "이번 것만 끝나면 챙겨 줄게", "다들 그렇게 해"],
    who: "너를 믿는다며 일을 계속 얹어 주는 사람", first: "이번 건 언제까지인지 먼저 정하고 할게요" },
  // 보강\A\result.json parts[3].chapters[0](no 10) — 손님이 위 유형(앞 토막 「이건 너」)일 때만
  { from: "A", front: "오늘", says: ["오늘 잠깐만 나와", "나만 보면 안 돼?", "너 없으면 안 되는 거 알잖아"],
    who: "만나기만 하면 네 일이 다 뒤로 밀리는 사람", first: "오늘은 내 일 먼저 끝내고 연락할게" },
];
export const SAMPLE_BLOCKER_MASK = GRADE_LOCK_MASK.where;

/** 손님 말버릇 앞 토막과 겹치지 않는 견본 — 손님 자기 답(말버릇 전체)이 「다른 분 풀이」로 먼저 보이지 않게 */
export function sampleBlockerFor(binderFront?: string | null): SampleBlocker {
  const mine = (binderFront ?? "").trim();
  return BLOCKERS.find((b) => !mine || b.front !== mine) ?? BLOCKERS[0];
}

/** 어느 시안을 그리나. 주소 ?sample=a|b|off 가 있으면 그것(형님 미리 보기용), 없으면 설정값. */
export function paySampleVariant(search: string, fallback: PaySampleVariant | "off"): PaySampleVariant | null {
  const q = new URLSearchParams(search).get("sample");
  const v = q === "a" || q === "b" || q === "off" ? q : fallback;
  return v === "off" ? null : v;
}
