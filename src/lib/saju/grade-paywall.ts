// W23(2026-12-22) 사주 등급 결제 직전 칸 문구 — 무료 결과(웹툰판) 총평·목차와 결제 화면(/pay) 표가 같은 말을 쓴다.
// 천기문 그대로: 무료 화면엔 금액이 없고, 잠긴 줄·목차는 손님이 궁금한 말로 쓴다.
// 약속은 전부 유료 15장(src/lib/saju-grade/paid/outline.ts)에 실제로 있는 장만 한다. 유료 생성 프롬프트·유료 장 제목은 이 파일과 무관하다.
import { ELEMENT_META, type ElementKey } from "./result-view";
import type { SajuGrade } from "./grade";
import { GRADE_REPORT_OUTLINE } from "./grade-reading";

/** 유료 결과지의 기준 해와 같은 규칙(src/lib/saju-grade/paid/facts.ts focusYear) — 한국 시각 11월부터는 다음 해. */
export function gradeFocusYear(now = new Date()): number {
  const kst = new Date(now.getTime() + 9 * 3600_000);
  return kst.getUTCMonth() + 1 >= 11 ? kst.getUTCFullYear() + 1 : kst.getUTCFullYear();
}

/** 목차 표시 문구 — 유료 15장 제목(GRADE_REPORT_OUTLINE)을 손님 질문 꼴로. {Y} = 기준 해(유료 4장 세운 표·15장 「올해의 한 가지」가 그 해부터 쓴다). */
export const GRADE_TOC_ASK: Record<string, string> = {
  "가장 큰 장점을 돈으로 바꾸는 자리": "내 장점은 어디서 돈이 될까?",
  "사람에게 지치지 않는 거리 두는 법": "사람한테 덜 지치는 거리는 어디까지?",
  "스트레스가 터지는 패턴과 진정법": "나는 언제 터지고, 어떻게 가라앉힐까?",
  "가장 크게 오르는 대운과 세운": "{Y}년부터, 돈이 크게 오르는 해는 언제?",
  "돈이 새는 해와 조심할 선택": "돈이 새는 해엔 무엇을 조심할까?",
  "시험·이직·계약에 좋은 달과 피할 달": "시험·이직·계약, 몇 월에 밀고 몇 월에 미룰까?",
  "맞는 일과 피해야 할 일": "나한테 맞는 일, 안 맞는 일은?",
  "사업이냐 조직이냐 — 어느 쪽이 남는가": "회사에 남을까, 내 판을 벌일까?",
  "돈이 새는 선택과 거래 습관": "내 돈은 어떤 거래에서 샐까?",
  "끌리는 상대의 유형과 피할 유형": "나는 누구에게 끌리고, 누구를 피해야 할까?",
  "만남과 결혼에 좋은 시기": "좋은 인연은 언제 만날까?",
  "관계에서 반복되는 갈등 패턴": "왜 늘 같은 일로 부딪힐까?",
  "지금 채워야 할 오행과 생활 습관": "내게 필요한 기운, 매일 어떻게 채울까?",
  "흉살이 움직이는 해의 대처법": "살이 움직이는 해, 어떻게 넘길까?",
  "10년 단위 로드맵과 올해의 한 가지": "앞으로 10년, 그리고 {Y}년에 할 한 가지는?",
};

export function gradeTocAsk(title: string, focusYear = gradeFocusYear()): string {
  return (GRADE_TOC_ASK[title] ?? title).replace("{Y}", String(focusYear));
}

/** 목차 머리글 「네 사주로 답해 주는 열다섯 가지」의 셈씨 — 1~39를 우리말 매김꼴로. 그 밖은 숫자. */
export function countKoLong(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 39) return String(n);
  if (n === 20) return "스무";
  const ones = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉"][n % 10];
  return `${["", "열", "스물", "서른"][Math.floor(n / 10)]}${ones}`;
}
export const gradeTocHeadline = (chapters = 15) => `네 사주로 답해 주는 ${countKoLong(chapters)} 가지`;

const SUPPORT: Record<ElementKey, ElementKey> = { wood: "water", fire: "wood", earth: "fire", metal: "earth", water: "metal" };
const HANJA_TO_KEY: Record<string, ElementKey> = { 木: "wood", 火: "fire", 土: "earth", 金: "metal", 水: "water" };
const label = (k: ElementKey) => `${ELEMENT_META[k].ko}(${ELEMENT_META[k].hanja})`;

/** 「○ 기운을 어떻게 채우는지」의 ○ — 13장과 같은 순서: 격국 용신이 있으면 그 기운, 없으면 없는 오행, 그것도 없으면 일간을 돕는 기운(웹툰 컷 48·50과 같은 값). */
export function gradeFillTarget(
  grade: Pick<SajuGrade, "yongsinKey" | "ohaeng"> & { ilgan?: Pick<SajuGrade["ilgan"], "element"> },
  dayElement?: ElementKey,
): { target: string; missing: string; explicit: boolean } {
  const total = (grade.ohaeng ?? []).reduce((n, o) => n + o.count, 0);
  const missing = total > 0 ? grade.ohaeng.filter((o) => o.count === 0).map((o) => `${o.ko}(${o.hanja})`).join("·") : "";
  const explicitKey = (grade.yongsinKey ?? null) as ElementKey | null;
  if (explicitKey && ELEMENT_META[explicitKey]) return { target: label(explicitKey), missing, explicit: true };
  if (missing) return { target: missing, missing, explicit: false };
  const day = dayElement ?? HANJA_TO_KEY[grade.ilgan?.element ?? ""];
  return { target: day ? label(SUPPORT[day]) : "", missing, explicit: false };
}

/** 잠긴 넷의 머리 줄 — 웹툰에 심어 둔 미끼를 그대로 받는 말. 순서·장 번호:
 *  ① 컷 32 「돈은 네 손끝에서 나와. 그게 언제 터지는지는…」 → 4장(재물이 크게 오르는 해 + 기준 해부터 다섯 해)
 *  ② 컷 52·61 「누구를 만나느냐」「그 사람이 누군지…」 → 9장(내 편·손 벌리는 사람) · 10장(끌리는·피할 사람) · 11장(인연이 움직이는 해)
 *  ③ 符 「남은 매듭은 전체 풀이에서 푼다」 → 14장(살이 움직이는 해) · 15장(기준 해에 할 한 가지 + 10년 흐름 3단계)
 *  ④ 컷 50 「○ 기운을 어떻게 채우는지」 → 13장(지금 채워야 할 오행과 생활 습관) */
export function gradeLockedHeads(fillTarget: string): [string, string, string, string] {
  return [
    "네 손끝 돈, 언제 터지는지",
    "그 사람이 누군지",
    "남은 매듭 세 줄, 푸는 순서",
    fillTarget ? `${fillTarget} 기운을 어떻게 채우는지` : "부족한 기운을 어떻게 채우는지",
  ];
}

/** W34 — 2부(타이밍의 기술) 잠긴 질문 세 줄. 유료 2부 세 장 제목(GRADE_REPORT_OUTLINE) 그대로를 손님 질문 꼴로.
 *  무료 결과 「타고난 잠재력」 점수판 바로 밑과 /pay 제목이 같은 말을 쓴다(목차는 4만 px 아래라 못 본다 — 12/22 페르소나 검토). */
export function gradePart2Asks(focusYear = gradeFocusYear()): string[] {
  return GRADE_REPORT_OUTLINE[1].solved.map((t) => gradeTocAsk(t, focusYear));
}

/** W34(12/22 형님 「내 인생이 왜 이렇게 애매하지?」) — 무료 결과 맨 위 한 줄 요약·잠금 칸 제목의 칸 말.
 *  광고 「대부분 3~5등급」 = 나쁘진 않은데 안 풀리는 칸. 1~2등급은 「덜 풀린」, 6~7등급은 「막힌」으로 같은 틀을 쓴다. */
export function gradeBand(tier: number): { band: "top" | "middle" | "low"; line: string; whyLabel: string; lock: string } {
  if (tier <= 2) return { band: "top", line: "잘 받은 사주야. 근데 아직 덜 풀렸어.", whyLabel: "덜 풀린 이유는", lock: "왜 아직 덜 풀렸는지" };
  if (tier <= 5) return { band: "middle", line: "나쁘진 않은데 안 풀리는 칸이야. 대부분 여기 있어.", whyLabel: "애매한 이유는", lock: `왜 ${tier}등급에 멈췄는지` };
  return { band: "low", line: "지금은 아래 칸이야. 막힌 데만 풀면 올라가.", whyLabel: "막힌 이유는", lock: `왜 ${tier}등급에 멈췄는지` };
}
