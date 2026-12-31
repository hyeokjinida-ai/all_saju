"use client";
// 명과학 묶음 — 결제 뒤 기다리는 화면(12/28). 결제 완료 화면(PaidWaitScreen)이 묶음 slug 를 보고 고른다.
// 말은 myeonggwa.ts MG_WAIT_LINES 하나에서 온다 — 결과지의 「쓰는 중」 칸과 같은 말을 쓴다.
// 한 권은 1~2분, 여러 권은 다 쓴 권부터 먼저 연다(나머지는 결과지 화면이 이어 쓴다).
import { useEffect, useState } from "react";
import { MG_WAIT_LINES } from "@/lib/saju/myeonggwa";
import { mgPack } from "@/config/myeonggwa";

const INK = "#241d10";
const RED = "#8f2b1e";

export function MgWaitScreen({ slug }: { slug: string }) {
  const count = mgPack(slug)?.count ?? 1;
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => (s + 1) % MG_WAIT_LINES.steps.length), 6000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex min-h-[80vh] w-full flex-col items-center justify-center px-6 py-12 text-center" style={{ background: "#f6f1e6", color: INK }}>
      <p className="font-myeongjo text-[13px] tracking-[0.3em]" style={{ color: RED }}>明運錄 · 명운록</p>
      <h1 className="font-myeongjo mt-3 text-[20px] font-bold leading-snug">{MG_WAIT_LINES.head}</h1>
      <ol className="mt-7 w-full max-w-[340px] space-y-2.5 text-left">
        {MG_WAIT_LINES.steps.map((line, i) => (
          <li
            key={line}
            className="rounded-md px-3.5 py-2.5 text-[14.5px] leading-snug transition-colors"
            style={{
              background: i === step ? "rgba(143,43,30,.10)" : "transparent",
              border: `1px solid ${i === step ? "rgba(143,43,30,.45)" : "rgba(36,29,16,.14)"}`,
              fontWeight: i === step ? 700 : 400,
            }}
          >
            {line}
          </li>
        ))}
      </ol>
      <p className="mt-7 max-w-[340px] text-[14px] leading-relaxed" style={{ color: "#5a4d38" }}>
        {count > 1 ? `${count}권을 차례로 적습니다. ${MG_WAIT_LINES.many}` : MG_WAIT_LINES.one}
      </p>
    </div>
  );
}
