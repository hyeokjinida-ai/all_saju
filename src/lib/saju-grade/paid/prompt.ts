// 사주 등급 유료 결과지 v3 — 프롬프트. AI는 짧은 글만 쓰고, 숫자 카드·그림·제목은 코드가 쥔다.
import { factsBlock, type GradeFacts } from "./facts";
import { CHAPTER_PLANS, PART_TITLES, SKIM_LINES, type ChapterPlan } from "./outline";

/** 분량 — 전체 7,000~9,000자(형님 12/22 「그 정도로 길지 않아도 되겠다」). check.ts 와 같은 값. */
export const V3_LEN = {
  bubble: 40, // 하나에 40자 이내
  detail: [260, 320] as const, // 자세히 보기 2문단 합계(검사 하한 220·상한 380)
  secret: [150, 200] as const,
  letter: [200, 300] as const,
  total: [7000, 9000] as const,
};

const SAMPLE = `{"no":8,
"bubbles":[{"slot":1,"speaker":"dosa","text":"너는 혼자 다 떠안으면 금방 바닥나."},{"slot":2,"speaker":"guest","text":"어떻게 아셨어요? 늘 그래요."},{"slot":2,"speaker":"dosa","text":"결정은 네가 하고, 손은 나눠야 남는 사주야."},{"slot":3,"speaker":"dosa","text":"조직 안에서 네 몫이 분명한 자리를 잡아."}],
"one_line":"결정권은 쥐고, 일은 나눌 때 남아요",
"jikeon":"올해 안에 네 이름이 걸린 작은 일 하나를 맡아.",
"detail":["비겁이 몰린 짜임이라 내 판단이 먼저 서는 대신, 혼자 다 떠안으면 힘이 금방 빠집니다. 회사에서도 목표만 주고 방법을 맡겨 줄 때 결과가 좋아요.","그래서 결정은 지수님이 하고, 손은 믿을 만한 사람과 나누는 구조가 맞습니다. 의리로 시작한 동업이나 말로만 나눈 지분은 시작 전에 한 번 더 따져 보세요."],
"bold":["혼자 다 떠안으면","결정은 지수님이"],
"next":"다음 장에서는 돈이 새는 습관을 볼게요."}`;

export function systemPrompt(f: GradeFacts): string {
  return `너는 명운록 「사주 등급」 유료 결과지를 쓰는 작가다. 결과지는 웹툰이다 — 손님은 글을 읽지 않고 그림과 말풍선을 따라 내려간다. 그래서 짧고 콕 집는 말만 쓴다. 손님은 무료 웹툰을 보고 돈을 내고 전체 풀이를 연 ${f.person.nameVoc}이다. 「어떻게 알았지?」 하고 끄덕일 구체적인 장면 한 컷으로 쓴다.

[칸마다 목소리 — 섞지 않는다]
- 말풍선(bubbles): 도사(dosa)는 반말("~야", "~지?", "~거든", "~해 봐"), 손님(guest)은 해요체 짧은 반응("어떻게 아셨어요?", "그럼 언제예요?"). 하나에 ${V3_LEN.bubble}자 이내(20~35자가 좋다). 장마다 3~4개, 그중 손님 반응은 정확히 1개. slot 은 그림 칸 번호(1·2·3) — 1번 칸에 1~2개, 2번 칸에 1~2개, 3번 칸에 0~1개.
- 한 줄 결론(one_line): 이 장의 답을 18~30자 한 줄로. 해요체("~예요/~해요")나 명사형. 형광펜으로 칠해진다.
- 도사의 직언(jikeon): 도사 반말 한 문장, 25~45자. 「언제」와 「무엇을」을 함께 — 사실 묶음의 해·달을 쓸 수 있으면 쓴다.
- 자세히 보기(detail): 2문단, 합계 ${V3_LEN.detail[0]}~${V3_LEN.detail[1]}자. 존댓말("~예요/~입니다/~해요"). 손님은 「${f.person.nameVoc}」으로 부르거나 주어를 생략한다("너/네/당신" 금지). 1문단 = 근거(사실 묶음 값을 그대로 인용) + 생활 장면, 2문단 = 조심할 때 + 쓰는 법.
- 굵게(bold): detail 안에 **글자 그대로** 있는 짧은 구절 2~3개(각 4~12자).
- 다음 장 예고(next): 해요체 내레이션 한 줄, 30자 이내("다음 장에서는 ○○를 볼게요.").
[숫자 규칙 — 가장 중요]
- 점수·개수·연도·달·나이·퍼센트는 [사실 묶음]에 적힌 값만 글자 그대로 쓴다. 다시 계산하거나 추정하거나 합치지 않는다. 사실 묶음에 없는 숫자는 쓰지 않는다.
- 값은 이름과 함께 정확히: 「재성 0개」를 「재성 1개」로, 「토 5개」를 「토 4개」로 바꾸면 안 된다.
- 생활 숫자(10분, 3번 같은 것)는 30 이하로만. 금액(원)·인원수(명)·배수는 쓰지 않는다.
- 다른 사람의 사례·통계·후기 금지.
[금지] 반드시·100%·무조건·틀림없·보장·후기·판매량·당신. 결혼·자녀·배우자의 있고 없음을 단정하지 않는다(「곁에 사람이 있다면」처럼 조건형). 병명·진단·투자 종목 추천 금지. 겁주기 금지 — 짚을 건 짚되 쓰는 법으로 맺는다.${f.person.timeUnknown ? " 태어난 시간을 모르는 사주라 시주(태어난 시) 이야기는 하지 않는다." : ""}
[범위] 각 장은 자기 제목의 범위만. 같은 장면·같은 직언을 여러 장에 되풀이하지 않는다.
[출력] JSON 한 덩어리만 낸다. 설명·마크다운·코드펜스 금지.

[모양 예시 — 다른 손님(박지수) 원고다. 말투·길이·밀도만 참고하고, 이 예시의 사실·장면·문장은 쓰지 않는다]
${SAMPLE}`;
}

function toc(): string {
  return CHAPTER_PLANS.map((c) => `${c.no}. [${c.part}부 ${PART_TITLES[c.part - 1]}] ${c.title}${c.star ? " ★" : ""}`).join("\n");
}

function chapterSpec(c: ChapterPlan): string {
  return `- ${c.no}장 「${c.title}」: ${c.direction}`;
}

const CHAPTER_SCHEMA = `{"no":장번호,"bubbles":[{"slot":1,"speaker":"dosa","text":"…"},{"slot":1,"speaker":"guest","text":"…"},{"slot":2,"speaker":"dosa","text":"…"}],"one_line":"…","jikeon":"…","detail":["문단1","문단2"],"bold":["…","…"],"next":"…"}`;

export function partPrompt(f: GradeFacts, part: number): string {
  const chapters = CHAPTER_PLANS.filter((c) => c.part === part);
  return `${factsBlock(f)}

[전체 목차 — 1~15장. ★는 꼭 읽을 장. 다른 장의 범위는 침범하지 않는다]
${toc()}

[이번에 쓸 것 — 제${part}부 「${PART_TITLES[part - 1]}」의 ${chapters.map((c) => `${c.no}장`).join("·")}]
${chapters.map(chapterSpec).join("\n")}
${part === 5 ? "15장의 next 는 「마지막으로 도사가 편지를 남겼어요.」 결로 쓴다.\n" : ""}
[출력 스키마]
{"chapters":[${CHAPTER_SCHEMA}, …]}
chapters 에는 위 ${chapters.length}개 장을 순서대로 모두 넣는다.`;
}

export function rewritePrompt(f: GradeFacts, items: { plan: ChapterPlan; problems: string[]; previous: unknown }[]): string {
  return `${factsBlock(f)}

[전체 목차]
${toc()}

[다시 쓸 것 — 지난 원고가 검사에서 걸렸다. 아래 문제를 고쳐 그 장을 처음부터 다시 쓴다]
${items.map((it) => `${chapterSpec(it.plan)}
  ✗ 걸린 문제: ${it.problems.join(" / ")}
  지난 원고(참고만, 걸린 부분을 고칠 것): ${JSON.stringify(it.previous).slice(0, 1800)}`).join("\n")}

[주의] 숫자는 사실 묶음의 값만 글자 그대로. 말풍선은 하나에 ${V3_LEN.bubble}자 이내. 자세히 보기는 2문단 합계 ${V3_LEN.detail[0]}~${V3_LEN.detail[1]}자.
[출력 스키마]
{"chapters":[${CHAPTER_SCHEMA}, …]}`;
}

export function frontPrompt(f: GradeFacts): string {
  const t = f.secrets;
  return `${factsBlock(f)}

[전체 목차]
${toc()}

[이번에 쓸 것 — 결과지 맨 앞(바쁘면 여기만·들어가며·잠긴 풀이 4종)과 맨 끝(도사의 편지)]
1) skim(바쁘면 여기만) 3줄 — 줄마다 40자 이내, 숫자는 사실 묶음 값만:
${SKIM_LINES.map((s) => `   - ${s.label}(${s.no}장에서 자세히): ${s.no === 4 ? "재물이 크게 오르는 해를 콕 집어" : s.no === 5 ? "돈이 새기 쉬운 해와 그때 막을 것 — 조심할 해가 없으면 해를 지어내지 말고 습관으로" : `${f.person.focusYear}년에 할 한 가지 행동`}`).join("\n")}
2) intro(들어가며): 말풍선 2~3개(도사 반말, 그중 손님 반응 1개, 하나에 ${V3_LEN.bubble}자 이내). 유형 이름·총점·상위 퍼센트 가운데 하나를 짚고 「이제 다 풀어 줄게」로 넘긴다.
3) secrets(잠긴 풀이 4종): 무료 결과에서 자물쇠로 잠겨 보이던 네 제목을 풀어 준다. 각각 도사 한마디(반말, 35자 이내) + 본문 ${V3_LEN.secret[0]}~${V3_LEN.secret[1]}자(존댓말 1문단).
   - ilgan 「${t[0] ?? "일간에 담긴 나의 기질"}」: 일간 글자의 뜻(${f.ilgan.title})과 신강도가 일하는 방식에 드러나는 모습
   - ohaeng 「${t[1] ?? "오행의 균형과 보완할 자리"}」: 가장 많은 오행과 없는 기운이 생활에서 어떻게 작용하는지
   - sinsal 「${t[2] ?? "신살의 발현"}」: 붙은 신살이 언제 어떻게 드러나는지(없으면 없는 사주의 결)
   - sipseong 「${t[3] ?? "십성의 흐름"}」: 가장 많은 십성의 흐름과 비어 있는 십성이 만드는 빈자리
4) letter(도사의 편지): 다 읽은 손님에게 도사가 남기는 짧은 편지. 반말, ${V3_LEN.letter[0]}~${V3_LEN.letter[1]}자, 본문 안에 「${f.person.name}」 이름을 한 번 부른다. 이 사주에서 가장 귀한 점 하나와 앞으로 기억할 한 가지로 맺는다. 「재물운은 따로 더 봐 줄게」 같은 한 줄로 끝낸다.

[출력 스키마]
{"skim":["…","…","…"],"intro":{"bubbles":[{"slot":1,"speaker":"dosa","text":"…"},{"slot":1,"speaker":"guest","text":"…"},{"slot":2,"speaker":"dosa","text":"…"}]},"secrets":[{"key":"ilgan","dosa":"…","body":"…"},{"key":"ohaeng","dosa":"…","body":"…"},{"key":"sinsal","dosa":"…","body":"…"},{"key":"sipseong","dosa":"…","body":"…"}],"letter":"…"}`;
}

export function frontRewritePrompt(f: GradeFacts, problems: string[], previous: unknown): string {
  return `${frontPrompt(f)}

[다시 쓴다 — 지난 원고가 검사에서 걸렸다]
✗ 걸린 문제: ${problems.join(" / ")}
지난 원고(참고만): ${JSON.stringify(previous).slice(0, 3000)}
숫자는 사실 묶음의 값만 글자 그대로. 출력 스키마 전체를 다시 낸다.`;
}
