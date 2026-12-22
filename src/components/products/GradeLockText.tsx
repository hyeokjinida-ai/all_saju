// W49·W50 「아직 안 푼 네 가지」 한 줄을 그린다 — 무료 카드 · /pay 표 · 유료 앞머리 「잠겨 있던 네 가지」가 같이 쓴다.
// 가림은 고정 폭 붓자국(답 글자 수와 상관없음). breaks=false 면 줄바꿈 자리를 띄어쓰기로.
// 가림이 혼자 다음 줄로 떨어지지 않게, 가림과 붙은 낱말(「20██년.」「██부터」)과 따옴표 안은 한 덩어리로 줄바꿈한다.
import { Fragment, type ReactNode } from "react";
import type { GradeLockLine } from "@/lib/saju/grade-lock-lines";

/** 붓자국 그림(조정자가 만든 붓결 그림, 투명 바탕 · 12/23) — 큰 말버릇 칸 long · 문장 속 긴 가림 mid · 「20██년」 같은 짧은 가림 short */
const BRUSH = {
  long: "/products/saju-grade/webtoon/w51/brush/brush_long.webp",
  mid: "/products/saju-grade/webtoon/w51/brush/brush_mid.webp",
  short: "/products/saju-grade/webtoon/w51/brush/brush_short.webp",
} as const;
export type BrushSize = keyof typeof BRUSH;

/** 가림 — 마른 붓 한 획 그림(누르는 버튼처럼 보이지 않게). 폭(em)은 고정 값(답 길이와 상관없음), 높이는 글자보다 위아래 3px 크게.
 *  size 를 안 주면 2em 아래는 short, 나머지는 mid. 돈 장면 가림은 따로(손대지 않음). */
export function BrushMask({ em, size, className }: { em: number; size?: BrushSize; className?: string }) {
  const kind = size ?? (em < 2 ? "short" : "mid");
  return (
    <span className={className} data-lock-mask={kind} role="img" aria-label="가림"
      style={{ display: "inline-block", width: `${em}em`, height: "calc(.95em + 6px)", margin: "0 .04em", verticalAlign: "calc(-.12em - 3px)",
        backgroundImage: `url(${BRUSH[kind]})`, backgroundSize: "100% 100%", backgroundRepeat: "no-repeat" }} />
  );
}

export function GradeLockText({ line, breaks = false }: { line: GradeLockLine; breaks?: boolean }) {
  const out: ReactNode[] = [];
  let run: ReactNode[] = [], masked = false, inQuote = false, k = 0;
  const flush = () => {
    if (run.length) out.push(masked ? <span key={k++} style={{ whiteSpace: "nowrap" }}>{run}</span> : <Fragment key={k++}>{run}</Fragment>);
    run = []; masked = false;
  };
  for (const part of line.parts) {
    if (typeof part !== "string") {
      run.push(<BrushMask key={k++} em={part.mask} />);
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
