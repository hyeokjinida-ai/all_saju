"use client";

// W53 B — /admin/funnel 을 연 브라우저는 그 뒤로 우리 기록에서 시험 방문(qa)으로 빠진다(/api/track 이 쿠키를 본다).
// 「다시 세기」를 누르면 "0" 으로 남겨 다음에 열어도 다시 빼지 않는다.
import { useEffect, useState } from "react";
import { FUNNEL_QA_COOKIE } from "@/lib/funnel-points";

function read(): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${FUNNEL_QA_COOKIE}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}
function write(value: "1" | "0") {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${FUNNEL_QA_COOKIE}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export function FunnelQaMark() {
  const [state, setState] = useState<"1" | "0" | null>(null);
  useEffect(() => {
    const now = read();
    if (now !== "0" && now !== "1") write("1");
    setState(read() === "0" ? "0" : "1");
  }, []);
  if (!state) return null;
  return (
    <div className="rounded-lg border border-hairline px-3 py-2 text-[12px] text-mute flex items-center justify-between gap-2" data-funnel-qa={state}>
      <span>{state === "1" ? "이 브라우저 방문은 통계에서 빠져요(시험 방문)." : "이 브라우저 방문도 손님처럼 세고 있어요."}</span>
      <button type="button" className="underline underline-offset-2 text-ink shrink-0"
        onClick={() => { const next = state === "1" ? "0" : "1"; write(next); setState(next); }}>
        {state === "1" ? "다시 세기" : "빼기"}
      </button>
    </div>
  );
}
