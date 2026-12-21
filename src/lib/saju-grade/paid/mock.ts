// 가짜 AI — 검사기·다시 쓰기·pending 흐름을 돈 안 쓰고 돌려 보는 용도(시험 스크립트 전용).
// 첫 응답 한 곳에 사실 묶음 밖 숫자를 일부러 넣어 「다시 쓰기」가 도는지 본다.
import type { LlmRequest, LlmResponse } from "@/lib/saju/llm";

const pad = (s: string, n: number) => {
  let t = s;
  const filler = " 생활 속에서 한 번 더 확인해 보세요.";
  while (t.length < n) t += filler;
  return t.slice(0, n).replace(/\s+\S*$/, "") + "요.";
};

function chapter(no: number, bad: boolean) {
  return {
    no,
    bubbles: [
      { slot: 1, speaker: "dosa", text: "네 사주는 손끝에서 돈이 나와." },
      { slot: 2, speaker: "guest", text: "어떻게 아셨어요?" },
      { slot: 2, speaker: "dosa", text: bad ? "13개월 뒤에 크게 터질 거야." : "큰 판보다 작은 판부터 굴려." },
      { slot: 3, speaker: "dosa", text: "서두르지 말고 하나씩 해 봐." },
    ],
    one_line: "작게 시작할수록 오래 남아요",
    jikeon: "올해는 작은 일 하나를 끝까지 마쳐.",
    detail: [pad("타고난 기질이 손으로 만드는 쪽에 있어서, 머리로만 계획할 때보다 직접 해 볼 때 힘이 납니다. 회사에서도 맡은 일을 끝까지 들고 갈 때 평가가 좋아요.", 140),
      pad("다만 한꺼번에 여러 일을 벌이면 힘이 흩어집니다. 이번 달에 마칠 일 하나를 정하고, 끝낸 뒤에 다음 일을 고르는 순서가 맞아요.", 140)],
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
        skim: ["재물이 크게 오르는 해를 4장에서 짚어요", "조심할 해엔 보증을 피해요", "올해는 기운 채우기 하나만 해요"],
        intro: { bubbles: [{ slot: 1, speaker: "dosa", text: "자, 이제 다 풀어 줄게." }, { slot: 1, speaker: "guest", text: "기다렸어요!" }, { slot: 2, speaker: "dosa", text: "바쁘면 위 세 줄만 봐." }] },
        secrets: ["ilgan", "ohaeng", "sinsal", "sipseong"].map((key) => ({ key, dosa: "이건 무료에선 안 보여 줬지.", body: pad("이 자리는 무료 결과에서 잠가 두었던 이야기입니다. 일하는 방식과 사람을 대하는 결에서 그대로 드러나요.", 170) })),
        letter: pad("검수, 여기까지 읽느라 애썼어. 네 사주에서 가장 귀한 건 손으로 만들어 내는 힘이야. 서두르지 말고 하나씩 끝내 가면 돼. 재물운은 따로 더 봐 줄게. 그때까지 오늘 정한 한 가지를 잊지 마. 힘들면 언제든 이 편지를 다시 열어 봐", 240).replace(/요\.$/, "."),
      };
    } else {
      const nos = [...u.matchAll(/- (\d+)장 「/g)].map((m) => Number(m[1]));
      const rewrite = u.includes("[다시 쓸 것");
      body = { chapters: nos.map((no) => chapter(no, first && !rewrite && no === nos[0])) };
      if (!rewrite) first = false;
    }
    return { text: JSON.stringify(body), provider: "mock", model: "mock", usage: { prompt: 4000, cached: 0, completion: 1500 } };
  };
}
