// 가짜 AI — 검사기·다시 쓰기·pending 흐름을 돈 안 쓰고 돌려 보는 용도(시험 스크립트 전용).
// 첫 응답 한 곳에 사실 묶음 밖 숫자를 일부러 넣어 「다시 쓰기」가 도는지 본다.
// W15: 사주 용어 없이 · ★ 4·5·15장과 9장은 3문단 500자대 · 1·4·5·7·8·9·15장은 「그래서 이렇게」 · 4·5·15장 덧칸.
// 시험 명식(scripts/fixtures/saju-grade-15jang-analysis.json, 2026-12-22 기준)의 해 — 2027·2030·2031 — 만 쓴다.
import type { LlmRequest, LlmResponse } from "@/lib/saju/llm";
import { DATED_ONE_LINE, hasTodo, isDeep } from "./outline";

const pad = (s: string, n: number) => {
  let t = s;
  const filler = " 그때 할 일을 달력에 적어 둬요.";
  while (t.length < n) t += filler;
  return t.slice(0, n).replace(/\s+\S*$/, "") + "요.";
};

function chapter(no: number, bad: boolean, years: number[]) {
  const deep = isDeep(no);
  const p1 = "타고난 기질이 손으로 만드는 쪽에 있어서, 머리로만 계획할 때보다 직접 해 볼 때 힘이 납니다. 회사에서도 맡은 일을 끝까지 들고 갈 때 평가가 좋아요.";
  const p2 = "다만 한꺼번에 여러 일을 벌이면 힘이 흩어집니다. 이번 달에 마칠 일 하나를 정하고, 끝낸 뒤에 다음 일을 고르는 순서가 맞아요.";
  const p3 = "2027년에는 월급 말고 내 이름으로 남는 일을 하나 만들어요. 친한 사람이 같이 하자고 해도 계약서 도장은 한 달 뒤에 찍어요.";
  return {
    no,
    bubbles: [
      { slot: 1, speaker: "dosa", text: "네 손끝에서 돈이 나와." },
      { slot: 2, speaker: "guest", text: "아… 손으로 하는 일은 늘 칭찬받았어요." },
      { slot: 2, speaker: "dosa", text: bad ? "13개월 뒤에 크게 터질 거야." : "큰 판보다 작은 판부터 굴려." },
      { slot: 3, speaker: "dosa", text: "하나 끝내고 다음 거 잡아." },
    ],
    one_line: (DATED_ONE_LINE as readonly number[]).includes(no) ? "2027년엔 한 가지만 끝까지 해요" : "작게 시작할수록 오래 남아요",
    jikeon: "2027년엔 작은 일 하나를 끝까지 마쳐.",
    ...(hasTodo(no) ? { todo: { do: ["할 일은 하나만 골라 끝내요", "번 돈은 통장 하나에 모아요"], dont: "친해도 보증은 서 주지 않아요" } } : {}),
    ...(no === 4 ? { years: years.map((y) => ({ year: y, act: "번 돈은 통장 하나에 모아요" })) } : {}),
    ...(no === 5 ? { stops: ["급한데 보증 한 번만 서 줘", "이번 달만 돈 좀 빌려줘", "계약서는 나중에 쓰자"] } : {}),
    ...(no === 15 ? { steps: { goal: "내 이름 걸린 일 하나 시작", items: [{ when: "1월까지", what: "할 일 하나를 종이에 적어요" }, { when: "4월까지", what: "작게 첫 손님을 받아요" }, { when: "7월까지", what: "번 돈을 통장 하나에 모아요" }] } } : {}),
    detail: deep ? [pad(p1, 180), pad(p2, 180), pad(p3, 180)] : [pad(p1, 140), pad(p2, 140)],
    bold: ["손으로 만드는 쪽", "이번 달에 마칠 일"],
    next: "다음 장에서는 다른 이야기를 볼게요.",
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
        skim: ["2030년에 돈이 붙어요. 그 전엔 모아요", "2031년엔 보증·빌려주기를 멈춰요", "2027년엔 할 일 하나만 끝까지 해요"],
        intro: { bubbles: [{ slot: 1, speaker: "dosa", text: "자, 이제 다 풀어 줄게." }, { slot: 1, speaker: "guest", text: "기다렸어요!" }, { slot: 2, speaker: "dosa", text: "바쁘면 위 세 줄만 봐." }] },
        secrets: ["ilgan", "ohaeng", "sinsal", "sipseong"].map((key) => ({ key, dosa: "이건 무료에선 안 보여 줬지.", body: pad("이 자리는 무료 결과에서 잠가 두었던 이야기입니다. 일하는 방식과 사람을 대하는 결에서 그대로 드러나요.", 170) })),
        letter: pad("검수, 여기까지 읽느라 애썼어. 네 사주에서 가장 귀한 건 손으로 만들어 내는 힘이야. 서두르지 말고 하나씩 끝내 가면 돼. 재물운은 따로 더 봐 줄게. 그때까지 오늘 정한 한 가지를 잊지 마. 힘들면 언제든 이 편지를 다시 열어", 240).replace(/요\.$/, "."),
      };
    } else {
      const nos = [...u.matchAll(/- (\d+)장 「/g)].map((m) => Number(m[1]));
      const years = [...new Set([...u.matchAll(/"year":(\d{4})/g)].map((m) => Number(m[1])))];
      const rewrite = u.includes("[다시 쓸 것");
      body = { chapters: nos.map((no) => chapter(no, first && !rewrite && no === nos[0], years)) };
      if (!rewrite) first = false;
    }
    return { text: JSON.stringify(body), provider: "mock", model: "mock", usage: { prompt: 4000, cached: 0, completion: 1500 } };
  };
}
