// 가짜 AI — 검사기·다시 쓰기·pending 흐름을 돈 안 쓰고 돌려 보는 용도(시험 스크립트 전용).
// 첫 응답 한 곳에 사실 묶음 밖 숫자를 일부러 넣어 「다시 쓰기」가 도는지 본다.
// W15: 사주 용어 없이 · ★ 4·5·15장과 9장은 3문단 500자대 · 1·4·5·7·8·9·15장은 「그래서 이렇게」 · 4·5·15장 덧칸.
// 시험 명식(scripts/fixtures/saju-grade-15jang-analysis.json, 2026-12-22 기준)의 해 — 2027·2030·2031 — 만 쓴다.
import type { LlmRequest, LlmResponse } from "@/lib/saju/llm";
import { DATED_ONE_LINE, hasTodo, isDeep } from "./outline";

// 같은 문장을 되풀이하면 코드가 지운다(W59 dropRepeats) — 문단마다(at) 서로 다른 문장으로 채운다
const FILLERS = [
  ["집에 오는 길엔 말이 없어졌어요.", "다음 날 아침이면 또 멀쩡한 얼굴로 나갔고요.", "친구는 그걸 하나도 몰랐대요.", "거울 속 얼굴이 낯설었던 날도 있었죠."],
  ["그래도 일은 끝까지 했어요.", "밤이 되면 생각이 많아졌어요.", "먼저 전화한 적은 별로 없어요.", "괜찮냐는 말에 늘 웃었고요."],
  ["봄이 오면 몸이 먼저 가벼워져요.", "오래 미룬 약속도 그때 잡혀요.", "옆에 선 사람이 바뀌는 때예요.", "그때부터 하루가 짧아져요."],
];
const pad = (s: string, n: number, at = 0) => {
  let t = s;
  for (let i = 0; t.length < n && i < 40; i++) t += ` ${FILLERS[at % 3][i % 4]}`;
  return t.slice(0, n).replace(/\s+\S*$/, "") + "요.";
};

function chapter(no: number, bad: boolean, years: number[], u: string) {
  const best = /가장 큰돈이 들어오는 해\(딱[^)]*\): (\d{4})년/.exec(u)?.[1] ?? "2027";
  const leak = /조심할 해\): (\d{4})년/.exec(u)?.[1];
  const focus = /「올해의 한 가지」는 (\d{4})년/.exec(u)?.[1] ?? "2027";
  const deep = isDeep(no);
  const p1 = "타고난 기질이 손으로 만드는 쪽에 있어서, 머리로만 계획할 때보다 직접 해 볼 때 힘이 나요. 회사에서도 맡은 일을 끝까지 들고 갈 때 평가가 좋아요.";
  const p2 = "다만 한꺼번에 여러 일을 벌이면 힘이 빠져요. 이번 달에 마칠 일 하나를 정하고, 끝낸 뒤에 다음 일을 고르는 순서가 맞아요.";
  const p3 = "그해에는 내 이름으로 남는 일을 하나 만들어요. 친한 사람이 같이 하자고 해도 한 달은 두고 봐요.";
  return {
    no,
    bubbles: [
      { slot: 1, speaker: "dosa", text: no === 4 && years.length ? "네 큰돈, 때가 있어." : "네 손끝에서 돈이 나와." },
      { slot: 2, speaker: "guest", text: "아… 손으로 하는 일은 늘 칭찬받았어요." },
      { slot: 2, speaker: "dosa", text: bad ? "13개월 뒤에 크게 터질 거야." : "큰 판보다 작은 판부터 굴려." },
      { slot: 3, speaker: "dosa", text: "하나 끝내고 다음 거 잡아." },
    ],
    one_line: no === 4 ? `${best}년에 가장 큰돈이 들어와요` : no === 5 ? (leak ? `${leak}년엔 빌려주는 돈이 안 돌아와요` : "미안해서 내준 돈이 제일 많이 새요")
      : (DATED_ONE_LINE as readonly number[]).includes(no) ? `${focus}년엔 한 가지만 끝까지 해요` : "끝까지 해낸 일에서만 힘이 나는 사람이에요",
    jikeon: "작은 일 하나를 끝까지 마쳐.",
    ...(hasTodo(no) ? { todo: { do: ["할 일은 하나만 골라 끝내요", "먼저 연락해서 약속을 잡아요"], dont: "친해도 보증은 서 주지 않아요" } } : {}),
    ...(no === 4 ? { years: years.map((y) => ({ year: y, act: "하던 일을 끝까지 밀어요" })) } : {}),
    ...(no === 5 ? { stops: ["보증 한 번만 서 줘, 형식이야", "이번 달만 돈 좀 빌려줘", "정하는 건 나중에 하자"] } : {}),
    ...(no === 15 ? { steps: { goal: "내 이름 걸린 일 하나 시작", items: [{ when: "1월까지", what: "할 일 하나를 골라요" }, { when: "4월까지", what: "작게 첫 손님을 받아요" }, { when: "7월까지", what: "번 돈은 손대지 않아요" }] } } : {}),
    detail: deep ? [pad(p1, 180), pad(p2, 180, 1), pad(p3, 180, 2)] : [pad(p1, 140), pad(p2, 140, 1)],
    bold: ["손으로 만드는 쪽", "이번 달에 마칠 일"],
    next: "다음 장에서는 다른 이야기를 볼게요.",
    // W70 가족 풀이 — 스키마에 help 가 있을 때만(본인 풀이 응답은 그대로)
    ...(u.includes(`"help":"…"`) ? { help: "다 끝낸 날엔 잘했다고 한마디 해 주세요" } : {}),
  };
}

export function mockGradeLlm() {
  let first = true;
  return async (req: LlmRequest): Promise<LlmResponse> => {
    await new Promise((r) => setTimeout(r, 20));
    const u = req.user;
    let body: unknown;
    if (u.includes("결과지 맨 앞")) {
      body = {
        why: { hit: "친구 좋은 소식에 축하한다고 해 놓고 혼자 오래 안 잤지.", reason: "넌 남 뜻에 맞춰 줄 때 제일 안 풀리는 사주야.", turn: `${/가장 큰돈이 들어오는 해\(딱[^)]*\): (\d{4})년/.exec(u)?.[1] ?? "2027"}년이야. 그때 문이 열려.` },
        intro: { bubbles: [{ slot: 1, speaker: "dosa", text: "자, 이제 다 풀어 줄게." }, { slot: 1, speaker: "guest", text: "기다렸어요!" }, { slot: 2, speaker: "dosa", text: "바쁘면 위 세 줄만 봐." }] },
        letter: pad("검수, 여기까지 읽느라 애썼어. 네 사주에서 가장 귀한 건 손으로 만들어 내는 힘이야. 서두르지 말고 하나씩 끝내 가면 돼. 재물운은 따로 더 봐 줄게. 그때까지 오늘 정한 한 가지를 잊지 마. 힘들면 언제든 이 편지를 다시 열어", 240).replace(/요\.$/, "."),
      };
    } else {
      const nos = [...u.matchAll(/- (\d+)장 「/g)].map((m) => Number(m[1]));
      const years = [...new Set([...u.matchAll(/"year":(\d{4})/g)].map((m) => Number(m[1])))];
      const rewrite = u.includes("[다시 쓸 것");
      body = { chapters: nos.map((no) => chapter(no, first && !rewrite && no === nos[0], years, u)) };
      if (!rewrite) first = false;
    }
    return { text: JSON.stringify(body), provider: "mock", model: "mock", usage: { prompt: 4000, cached: 0, completion: 1500 } };
  };
}
