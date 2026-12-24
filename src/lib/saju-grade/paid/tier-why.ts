// W50 · 12/24 — 「왜 그 등급이냐면」. 결제 화면은 앞 토막만(gradeTierHint), 산 뒤 첫 화면은 다(gradeTierReason).
// 근거는 코드가 정한다 — 등급 점수에서 깎이거나 못 받은 자리(grade.ts gradeTierDrags) 가운데 무게 큰 둘. AI 글 아님.
import type { GradeTierDrag } from "@/lib/saju/grade";
import type { GradeLockPart } from "@/lib/saju/grade-lock-lines";

const PLAIN: Record<string, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };
const COUNT = ["", "한", "두", "세", "네", "다섯"];
const hasBatchim = (w: string) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; };

/** 근거 하나 → [「~고」 꼴, 끝맺는 꼴] */
function clause(d: GradeTierDrag): [string, string] {
  switch (d.kind) {
    case "missing": { const w = `${d.els.map((e) => PLAIN[e] ?? e).join("·")} 기운이 하나도 없`; return [`${w}고`, `${w}어`]; }
    case "harm": { const n = d.names.slice(0, 2).join("·"); const w = `${n}${hasBatchim(n) ? "이" : "가"} 끼어 있`; return [`${w}고`, `${w}어`]; }
    case "crowd": return ["한쪽 기운이 다섯 넘게 몰려 있고", "한쪽 기운이 다섯 넘게 몰려 있어"];
    case "chung": { const w = `서로 부딪히는 자리가 ${COUNT[d.n] ?? d.n} 군데 있`; return [`${w}고`, `${w}어`]; }
    case "weak": return ["타고난 힘을 받쳐 줄 뿌리가 약하고", "타고난 힘을 받쳐 줄 뿌리가 약해"];
    case "noGuiin": return ["도와주는 귀인 자리가 비어 있고", "도와주는 귀인 자리가 비어 있어"];
  }
}

/** 까닭 한 문장 — 무게 큰 근거 둘(하나뿐이면 하나). 깎인 자리가 없으면 그 사실을 말한다. 등급과 상관없이 산 손님 모두에게(12/24 형님 「사람들의 등급을 솔직하게」). */
export function gradeTierReason(drags: GradeTierDrag[]): string {
  if (!drags.length) return "깎아먹는 자리는 하나도 없어. 막은 건 때와 사람이야.";
  const top = drags.slice(0, 2).map(clause);
  return top.length > 1 ? `${top[0][0]}, ${top[1][1]}.` : `${top[0][1]}.`;
}

/** /pay 「왜 그 등급」 줄 — 앞은 읽히고 핵심만 가린다. 근거가 둘이면 첫 근거까지, 하나면 그 근거의 끝말을 가린다. 답은 여기 싣지 않는다. */
export function gradeTierHint(drags: GradeTierDrag[]): GradeLockPart[] {
  if (drags.length > 1) return [`${clause(drags[0])[0]}, `, { mask: 5 }];
  const d = drags[0];
  if (!d) return ["깎아먹는 자리가 ", { mask: 4 }];
  switch (d.kind) {
    case "missing": return [`${d.els.map((e) => PLAIN[e] ?? e).join("·")} 기운이 `, { mask: 4 }];
    case "harm": return ["네 자리에 ", { mask: 3 }, " 끼어 있어"];
    case "crowd": return ["한쪽 기운이 ", { mask: 4 }];
    case "chung": return ["서로 부딪히는 자리가 ", { mask: 1.6 }, " 군데"];
    case "weak": return ["타고난 힘을 받쳐 줄 뿌리가 ", { mask: 2.6 }];
    case "noGuiin": return ["도와주는 귀인 자리가 ", { mask: 3 }];
  }
}
