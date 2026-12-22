// 사주 등급 유료 결과지 v3 — 프롬프트. AI는 짧은 글만 쓰고, 숫자 카드·그림·제목은 코드가 쥔다.
// W15(12/22 형님 「사람 말투로 했어?? 그리고 직관적 / 분량 짧지 않아?」):
//  사주 용어는 카드·잠긴 풀이에만 → 글에는 「손님 말 표」(plain.ts)의 말 · 한 줄 결론 = 언제+무엇을 · 직언 = 당장 할 행동 하나
//  · ★ 4·5·15장과 9장은 500~700자 + 「그래서 이렇게」 세 줄 + 해마다·제안·달별 덧칸.
import { factsBlock, type GradeFacts } from "./facts";
import { CHAPTER_PLANS, PART_TITLES, SKIM_LINES, hasTodo, isDeep, type ChapterPlan } from "./outline";
import { yongsinIsStrongest } from "./plain";

/** 분량 — 전체 10,000~11,000자(12/22 형님 「1만 자 이상」). check.ts 와 같은 값. */
export const V3_LEN = {
  bubble: 40, // 하나에 40자 이내
  detail: [260, 320] as const, // 보통 장 자세히 보기 2문단 합계(검사 하한 220·상한 380)
  deep: [520, 680] as const, // ★ 4·5·15장과 9장(검사 하한 450·상한 780)
  todo: [14, 30] as const, // 「그래서 이렇게」 한 줄
  secret: [150, 200] as const,
  letter: [200, 300] as const,
  total: [10000, 11000] as const,
};

/** AI가 쓰지 말아야 할 사주 용어(말풍선·본문·직언·세 줄·편지) — check.ts 의 JARGON 과 같은 목록 */
export const JARGON_WORDS = ["비겁", "비견", "겁재", "식상", "재성", "관성", "인성", "십성", "신강", "신약", "태왕", "용신", "대운", "세운", "원국"];
/** AI 티가 나는 말 — check.ts 의 STIFF 와 같은 목록 */
export const STIFF_WORDS = ["구조", "틀", "기반", "흐름", "짜임", "장치", "장면", "선명하게", "맞이할 수 있어요", "편이 안전해요", "편이 좋아요", "살펴보세요", "의식적", "방향성", "균형", "에너지"];

// 다른 손님(박지수, 1994년생 여성 · 가상) 원고 — 말투·길이·밀도만 본다. 해·달은 이 손님 것이 아니다.
const SAMPLE = `{"no":8,
"bubbles":[{"slot":1,"speaker":"dosa","text":"너는 혼자 다 떠안으면 석 달을 못 버텨."},{"slot":2,"speaker":"guest","text":"아… 지금 팀 일도 제가 거의 다 해요."},{"slot":2,"speaker":"dosa","text":"결정은 네가 해. 손은 나눠."},{"slot":3,"speaker":"dosa","text":"봄엔 네 이름 걸린 일 하나만 맡아."}],
"one_line":"봄에는 내 이름 걸린 일 하나만 맡아요",
"jikeon":"이번 달 안에 팀장한테 네가 맡을 일 하나를 먼저 말해 둬.",
"todo":{"do":["맡을 일은 하나만 골라 이름을 걸어요","넘길 일은 카톡 말고 문서로 넘겨요"],"dont":"남의 일까지 떠안고 야근하지 않아요"},
"detail":["지수님은 일을 맡으면 끝까지 붙드는 사람이에요. 그런데 혼자 다 하면 석 달을 못 버팁니다. 목표만 받고 방법은 맡겨 줄 때 결과가 제일 좋았을 거예요.","그래서 정하는 건 지수님이, 손은 믿는 사람과 나누는 게 맞아요. 친구가 같이 가게를 하자고 하면, 지분과 할 일을 종이에 적기 전엔 도장을 찍지 마세요."],
"bold":["혼자 다 하면","정하는 건 지수님이"],
"next":"다음 장에서는 돈이 새는 습관을 볼게요."}`;

export function systemPrompt(f: GradeFacts): string {
  return `너는 명운록 「사주 등급」 유료 결과지를 쓰는 작가다. 결과지는 웹툰이다 — 손님은 그림과 말풍선을 따라 내려간다. 도사가 바로 앞에 앉은 손님한테 말하듯이 쓴다. 손님은 무료 웹툰을 보고 돈을 내고 전체 풀이를 연 ${f.person.nameVoc}(${f.person.ageMan != null ? `만 ${f.person.ageMan}세 ` : ""}${f.person.gender === "male" ? "남성" : "여성"})이다. 손님은 사주 용어를 모른다. 돈 낸 손님이 궁금한 건 「그래서 몇 년 몇 월에 뭘 하고 뭘 하지 말라는 건데」다.

[말투 — 가장 먼저 지킨다]
- 사주 용어를 글에 쓰지 않는다: ${JARGON_WORDS.join("·")}, 그리고 「토 5개」「재성 1개」처럼 「이름 + 개수」. 계산 카드가 용어와 숫자를 따로 보여 준다. 글에는 사실 묶음 끝 [손님 말 표]의 말을 골라 쓴다.
- 쓰지 않는 말: ${STIFF_WORDS.join(", ")}. 「~해 보세요」로 끝나는 문장은 한 문단에 하나까지.
- [손님 말 표]의 말은 뜻만 가져와 그 장 상황에 맞게 바꿔 말한다. 표 문장을 글자 그대로 옮기지 않는다(말풍선 포함 — 다른 장과 같은 말풍선이 나오면 안 된다).
- 생활 낱말로 쓴다: [손님 말 표]의 「생활 낱말」에서 고른다. 이 손님 나이에 안 맞는 말은 쓰지 않는다.
- 본문(자세히 보기·잠긴 풀이 본문·세 줄·한 줄 결론·예고·바쁘면 여기만)은 해요체 하나로만 쓴다. 「~습니다·~합니다·~입니다·~됩니다」 같은 습니다체 끝맺음은 한 문장도 쓰지 않는다(✗「돈이 붙습니다」 ✓「돈이 붙어요」). 말풍선·직언·편지는 아래 칸마다 목소리를 따른다.
- 「~해야 해요」는 한 장에 한 번까지. 나머지는 「~해요」「~하세요」로 쓴다.
- 문장마다 누가·언제·무엇을이 들어 있다. 「2027년 4월에 이직 제안이 오면 연봉보다 계약서부터 봐요」처럼. 한 문장은 40자 안팎.

[칸마다 목소리 — 섞지 않는다]
- 말풍선(bubbles): 도사(dosa)는 짧은 반말로 딱 잘라 말한다(「2031년엔 돈 빌려주지 마. 친해도.」). 손님(guest)은 진짜 손님이 할 말 — 찔려서 털어놓거나 자기 사정을 말한다(「아… 작년에 빌려준 돈도 아직 못 받았는데요.」). 「그럼 언제예요?」처럼 되묻기만 하는 말은 결과지 전체에서 3번까지. 하나에 ${V3_LEN.bubble}자 이내. 장마다 3~4개, 그중 손님은 정확히 1개. slot 은 그림 칸 번호(1·2·3) — 1번 칸에 1~2개, 2번 칸에 1~2개, 3번 칸에 0~1개.
- 한 줄 결론(one_line): 「언제 + 무엇을」 18~32자, 해요체. 추상 명사로 끝내지 않는다. ✗「2030년에 크게 오르니, 지금 틀을 만들어요」 ✓「2030년에 돈이 붙어요. 그 전 3년은 모아요」. 4·5·6·11·15장은 해나 달 숫자를 꼭 넣는다.
- 도사의 직언(jikeon): 당장 할 행동 하나. 도사 반말 25~45자, 해나 달 + 구체적 행동. 「2027년 4월 전에 월급 말고 돈 들어올 데를 하나 만들어.」
- 그래서 이렇게(todo): 1·4·5·7·8·9·15장에만 쓴다. {"do":["할 것","할 것"],"dont":"하지 말 것"}. 줄마다 ${V3_LEN.todo[0]}~${V3_LEN.todo[1]}자, 행동으로 맺는다(「~해요」「~하지 않아요」).
- 자세히 보기(detail): 해요체 존댓말(끝은 「~요」, 습니다체 금지). 손님은 「${f.person.nameVoc}」으로 부르거나 주어를 생략한다(「너·네·당신」 금지).
  · 보통 장: 2문단, 합계 ${V3_LEN.detail[0]}~${V3_LEN.detail[1]}자. 1문단 = 이 사람은 어떤 사람인지(손님 말 표) + 생활에서 겪었을 일, 2문단 = 언제 조심하고 어떻게 하는지.
  · ★ 4·5·15장과 9장: 3~4문단, 합계 ${V3_LEN.deep[0]}~${V3_LEN.deep[1]}자. 해마다·달마다 무엇을 하고 무엇을 하지 말지까지 쓴다.
- 굵게(bold): detail 안에 **글자 그대로** 있는 짧은 구절 2~3개(각 4~12자). 구절끼리 겹치지 않는다.
- 다음 장 예고(next): 해요체 한 줄, 30자 이내(「다음 장에서는 ○○를 볼게요.」).
[숫자 규칙 — 틀리면 그 장을 버린다]
- 점수·개수·연도·달·나이·퍼센트는 [사실 묶음]에 적힌 값만 글자 그대로 쓴다. 다시 계산하거나 추정하거나 합치지 않는다.
- 「2027년 4월」처럼 해와 달을 함께 쓸 때는 사실 묶음의 「앞으로 12달 월운」에 있는 달만 쓴다. 추진할 달에 밀고, 피할 달에 멈춘다.
- 생활 숫자(10분, 3번 같은 것)는 30 이하로만. 금액(원)·인원수(명)·배수는 쓰지 않는다.
- 다른 사람의 사례·통계·후기 금지.
[금지] 반드시·100%·무조건·틀림없·보장·후기·판매량·당신. 결혼·자녀·배우자의 있고 없음을 단정하지 않는다(「곁에 사람이 있다면」처럼 조건형). 병명·진단·투자 종목 추천 금지. 겁주기 금지 — 짚을 건 짚되 할 일로 맺는다.${f.person.timeUnknown ? " 태어난 시간을 모르는 사주라 태어난 시 이야기는 하지 않는다." : ""}${yongsinIsStrongest(f) ? ` 이 손님은 채우면 좋은 기운과 가장 많은 기운이 같은 ${f.yongsin?.ko}다 — 「타고난 큰 힘을 그대로 쓰는 쪽이 맞는 사주」로만 쓰고, 「너무 많아 굳는다」와 「더 채워라」를 같이 쓰지 않는다.` : ""}
[분량] 결과지 전체(말풍선·한 줄·직언·세 줄·자세히 보기·예고·잠긴 풀이·편지)가 ${V3_LEN.total[0].toLocaleString("ko-KR")}~${V3_LEN.total[1].toLocaleString("ko-KR")}자다. 장마다 정한 글자 범위의 아래쪽에 멈추지 말고 위쪽까지 채운다 — 늘릴 때는 같은 말 반복 말고 이 손님 생활 장면을 하나 더 쓴다.
[범위] 각 장은 자기 제목의 범위만. 같은 말·같은 직언을 여러 장에 되풀이하지 않는다.
[출력] JSON 한 덩어리만 낸다. 설명·마크다운·코드펜스 금지.

[모양 예시 — 다른 손님(박지수) 원고다. 말투·길이·밀도만 참고하고, 이 예시의 사실·문장은 쓰지 않는다]
${SAMPLE}`;
}

function toc(): string {
  return CHAPTER_PLANS.map((c) => `${c.no}. [${c.part}부 ${PART_TITLES[c.part - 1]}] ${c.title}${c.star ? " ★" : ""}`).join("\n");
}

/** ★장 덧칸 — 무엇을 써야 하는지와 스키마 조각 */
function extraSpec(c: ChapterPlan, f: GradeFacts): { say: string; schema: string } {
  if (c.no === 4 && f.years.length) {
    return {
      say: `years: 앞으로 5년(${f.years.map((y) => `${y.year}년`).join("·")}) 해마다 그 해에 할 행동 한마디, 12~24자 해요체. 내용은 [손님 말 표]의 그 해 말(밀어붙이는 해·다지는 해·지키는 해·돈이 크게 붙는 해)에 맞추되, 그 말은 화면에 따로 붙으니 되풀이하지 않는다(✗「다지는 해답게 쌓아요」 ✓「월급 말고 수입 하나를 만들어요」). 달은 쓰지 않는다.`,
      schema: `,"years":[${f.years.map((y) => `{"year":${y.year},"act":"…"}`).join(",")}]`,
    };
  }
  if (c.no === 5) {
    return {
      say: "stops: 「이런 제안이 오면 멈춰」 3가지 — 손님이 실제로 들을 말이나 받을 제안으로, 줄마다 12~26자(예: 「급한데 보증 한 번만 서 줘」).",
      schema: `,"stops":["…","…","…"]`,
    };
  }
  if (c.no === 15) {
    const ok = f.months.filter((m) => m.year === f.person.focusYear && m.cls !== "피함").map((m) => `${m.month}월`).join("·");
    return {
      say: `steps: ${f.person.focusYear}년에 할 한 가지(goal, 14~24자)와 그걸 해내는 달별 순서 3단계. when 은 「${f.person.focusYear}년 ○월까지」(○ = ${ok || "사실 묶음의 달"} 가운데), what 은 12~26자 행동.`,
      schema: `,"steps":{"goal":"…","items":[{"when":"${f.person.focusYear}년 ○월까지","what":"…"},{"when":"…","what":"…"},{"when":"…","what":"…"}]}`,
    };
  }
  return { say: "", schema: "" };
}

function chapterSpec(c: ChapterPlan, f: GradeFacts): string {
  const ex = extraSpec(c, f);
  const tags = [isDeep(c.no) ? `자세히 보기 3~4문단 ${V3_LEN.deep[0]}~${V3_LEN.deep[1]}자` : "", hasTodo(c.no) ? "todo 세 줄" : "", ex.say].filter(Boolean);
  return `- ${c.no}장 「${c.title}」: ${c.direction}${tags.length ? `\n    ↳ ${tags.join(" / ")}` : ""}`;
}

function chapterSchema(c: ChapterPlan, f: GradeFacts): string {
  const todo = hasTodo(c.no) ? `,"todo":{"do":["…","…"],"dont":"…"}` : "";
  return `{"no":${c.no},"bubbles":[{"slot":1,"speaker":"dosa","text":"…"},{"slot":1,"speaker":"guest","text":"…"},{"slot":2,"speaker":"dosa","text":"…"}],"one_line":"…","jikeon":"…"${todo}${extraSpec(c, f).schema},"detail":["문단1","문단2"${isDeep(c.no) ? `,"문단3"` : ""}],"bold":["…","…"],"next":"…"}`;
}

/** 부마다 직언·세 줄에 먼저 쓸 추진 달을 돌려 준다 — 부 단위로 따로 쓰니 모두 「제일 좋은 달」 하나로 몰린다(12/22 A 실측 「2027년 1월」×12). */
function monthHint(f: GradeFacts, part: number): string {
  const push = f.months.filter((m) => m.cls === "추진");
  if (!push.length) return "";
  const a = push[(part - 1) % push.length];
  const b = push[part % push.length];
  const avoid = f.months.filter((m) => m.cls === "피함").map((m) => m.label);
  // 12/22 최종 A 9장: 추진 달(6·7월)을 「보증·빌려주기를 끊어」에 씀 → 밀 일과 멈출 일의 달을 갈라 준다
  return `[달 나눠 쓰기] 이 부에서 「밀 일·시작할 일」에는 ${a.label}${b !== a ? `·${b.label}` : ""}을 먼저 쓴다(다른 부가 다른 달을 맡는다). 「멈출 일·조심할 일」에는 추진 달을 쓰지 말고 ${avoid.length ? `피할 달(${avoid.join("·")})` : "해 숫자"}만 쓴다.\n`;
}

/** 아무 장 묶음이나 한 번에 — 부 단위(처음) · 장 단위(시험·복구) 모두 이것으로 쓴다. */
export function chaptersPrompt(f: GradeFacts, plans: ChapterPlan[], head: string): string {
  const last = plans.some((c) => c.no === 15);
  const hint = monthHint(f, plans[0]?.part ?? 1);
  return `${factsBlock(f)}

[전체 목차 — 1~15장. ★는 꼭 읽을 장. 다른 장의 범위는 침범하지 않는다]
${toc()}

[이번에 쓸 것 — ${head}]
${plans.map((c) => chapterSpec(c, f)).join("\n")}
${last ? "15장의 next 는 「마지막으로 도사가 편지를 남겼어요.」 결로 쓴다.\n" : ""}${hint}
[출력 스키마]
{"chapters":[${plans.map((c) => chapterSchema(c, f)).join(", ")}]}
chapters 에는 위 ${plans.length}개 장을 순서대로 모두 넣는다.`;
}

export function partPrompt(f: GradeFacts, part: number): string {
  const chapters = CHAPTER_PLANS.filter((c) => c.part === part);
  return chaptersPrompt(f, chapters, `제${part}부 「${PART_TITLES[part - 1]}」의 ${chapters.map((c) => `${c.no}장`).join("·")}`);
}

export function rewritePrompt(f: GradeFacts, items: { plan: ChapterPlan; problems: string[]; previous: unknown }[]): string {
  return `${factsBlock(f)}

[전체 목차]
${toc()}

[다시 쓸 것 — 지난 원고가 검사에서 걸렸다. 아래 문제를 고쳐 그 장을 처음부터 다시 쓴다]
${items.map((it) => `${chapterSpec(it.plan, f)}
  ✗ 걸린 문제: ${it.problems.join(" / ")}
  지난 원고(참고만, 걸린 부분을 고칠 것): ${JSON.stringify(it.previous).slice(0, 2400)}`).join("\n")}

[주의] 사주 용어 대신 [손님 말 표]의 말. 숫자는 사실 묶음의 값만 글자 그대로. 말풍선은 하나에 ${V3_LEN.bubble}자 이내. 자세히 보기는 보통 장 2문단 ${V3_LEN.detail[0]}~${V3_LEN.detail[1]}자, ★ 4·5·15장과 9장은 3~4문단 ${V3_LEN.deep[0]}~${V3_LEN.deep[1]}자.
[출력 스키마]
{"chapters":[${items.map((it) => chapterSchema(it.plan, f)).join(", ")}]}`;
}

export function frontPrompt(f: GradeFacts): string {
  const t = f.secrets;
  return `${factsBlock(f)}

[전체 목차]
${toc()}

[이번에 쓸 것 — 결과지 맨 앞(바쁘면 여기만·들어가며·잠긴 풀이 4종)과 맨 끝(도사의 편지)]
1) skim(바쁘면 여기만) 3줄 — 줄마다 「해 + 행동」 40자 이내, 해요체, 숫자는 사실 묶음 값만, 사주 용어 금지:
${SKIM_LINES.map((s) => `   - ${s.label}(${s.no}장에서 자세히): ${s.no === 4 ? "재물이 크게 오르는 해 + 그 해에 할 일(예: 「2030년에 돈이 붙어요. 그 전 3년은 모아요」)" : s.no === 5 ? "돈이 새기 쉬운 해 + 그 해에 멈출 일 — 조심할 해가 없으면 해를 지어내지 말고 새는 습관으로" : `${f.person.focusYear}년에 할 한 가지 행동(달이 있으면 달까지)`}`).join("\n")}
2) intro(들어가며): 말풍선 2~3개(도사 반말, 그중 손님 1개, 하나에 ${V3_LEN.bubble}자 이내). 유형 이름·총점·상위 퍼센트 가운데 하나를 짚고 「이제 다 풀어 줄게」로 넘긴다.
3) secrets(잠긴 풀이 4종): 무료 결과에서 자물쇠로 잠겨 보이던 네 제목을 풀어 준다. 여기만 사주 용어를 써도 된다 — 쓰면 바로 뒤에 [손님 말 표]의 말로 풀어 준다. 각각 도사 한마디(반말, 35자 이내) + 본문 ${V3_LEN.secret[0]}~${V3_LEN.secret[1]}자(해요체 존댓말 1문단, 「~습니다·~입니다」 금지).
   - ilgan 「${t[0] ?? "일간에 담긴 나의 기질"}」: 일간 글자의 뜻(${f.ilgan.title})과 신강도가 일하는 방식에 드러나는 모습
   - ohaeng 「${t[1] ?? "오행의 균형과 보완할 자리"}」: 가장 많은 오행과 없는 기운이 생활에서 어떻게 작용하는지
   - sinsal 「${t[2] ?? "신살의 발현"}」: 붙은 신살이 언제 어떻게 드러나는지(없으면 없는 사주의 결)
   - sipseong 「${t[3] ?? "십성의 흐름"}」: 가장 많은 십성과 비어 있는 십성이 생활에서 만드는 일
4) letter(도사의 편지): 다 읽은 손님에게 도사가 남기는 짧은 편지. 반말, ${V3_LEN.letter[0]}~${V3_LEN.letter[1]}자, 사주 용어 금지, 본문 안에 「${f.person.name}」 이름을 한 번 부른다. 이 사람에게서 가장 귀한 점 하나와 ${f.person.focusYear}년에 기억할 한 가지로 맺는다. 「재물운은 따로 더 봐 줄게」 같은 한 줄로 끝낸다.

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
