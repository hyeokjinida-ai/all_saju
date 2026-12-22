// W50 — 무료 총 잠재력 아래 물음 「이만큼 타고났는데 왜 N등급일까?」의 답(유료 첫 카드, 두 문장).
// 근거는 코드가 정한다 — 등급 점수에서 깎이거나 못 받은 자리(grade.ts gradeTierDrags) 가운데 무게 큰 둘. AI 글 아님.
import type { GradeTierDrag } from "@/lib/saju/grade";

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

/** 4등급 아래 · 총 잠재력 80 넘음 · 근거 있음일 때만 두 문장. 아니면 ""(무료도 물음을 안 띄운다 — grade.tierAsk 와 같은 조건) */
export function gradeTierWhy(args: { drags: GradeTierDrag[]; tier: number; totalPotential: number | null | undefined }): string {
  const { drags, tier, totalPotential } = args;
  if (tier < 4 || !(totalPotential != null && totalPotential > 80) || !drags.length) return "";
  const top = drags.slice(0, 2).map(clause);
  const first = top.length > 1 ? `${top[0][0]}, ${top[1][1]}` : top[0][1];
  return `네 팔자엔 ${first}. ${totalPotential}점짜리 힘이 여기서 막혀서 ${tier}등급에 머문 거야.`;
}
