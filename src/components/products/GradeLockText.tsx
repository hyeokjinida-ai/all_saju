// W49 잠긴 네 줄 한 줄을 그린다 — /pay 표 · 유료 앞머리 「잠겨 있던 네 가지」가 같이 쓴다(무료 카드는 SajuGradeWebtoon 안에서 같은 데이터로).
// 가림은 고정 폭 진홍 막대(답 글자 수와 상관없음). breaks=false 면 줄바꿈 자리를 띄어쓰기로.
// 가림 막대가 혼자 다음 줄로 떨어지지 않게, 막대와 붙은 낱말(「20██년에」「██부터」)과 따옴표 안(「“급한데 ██”」)은 한 덩어리로 줄바꿈한다.
import { Fragment, type CSSProperties, type ReactNode } from "react";
import type { GradeLockLine } from "@/lib/saju/grade-lock-lines";

const MASK: CSSProperties = { display: "inline-block", height: ".95em", margin: "0 1px", borderRadius: 3, background: "#A3121A", verticalAlign: "-.12em" };

export function GradeLockText({ line, breaks = false }: { line: GradeLockLine; breaks?: boolean }) {
  const out: ReactNode[] = [];
  let run: ReactNode[] = [], masked = false, inQuote = false, k = 0;
  const flush = () => {
    if (run.length) out.push(masked ? <span key={k++} style={{ whiteSpace: "nowrap" }}>{run}</span> : <Fragment key={k++}>{run}</Fragment>);
    run = []; masked = false;
  };
  for (const part of line.parts) {
    if (typeof part !== "string") {
      run.push(<i key={k++} data-lock-mask role="img" aria-label="가림" style={{ ...MASK, width: `${part.mask}em` }} />);
      masked = true;
      continue;
    }
    if (part === "\n") {
      if (inQuote) { run.push(" "); continue; }
      flush();
      out.push(breaks ? <br key={k++} /> : " ");
      continue;
    }
    for (const piece of part.split(/( +)/)) {
      if (!piece) continue;
      if (/^ +$/.test(piece) && !inQuote) { flush(); out.push(piece); continue; }
      run.push(piece);
      if (piece.includes("“")) inQuote = true;
      if (piece.includes("”")) inQuote = false;
    }
  }
  flush();
  return <>{out}</>;
}
