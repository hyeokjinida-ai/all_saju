"use client";
// 명과학 결과지의 살아 있는 부분 — 남은 권 이어 쓰기 · 인쇄 단추(12/28)
//
// 열 권은 결제 확인(300초) 한 번에 다 못 쓴다. 다 쓴 권부터 열고, 이 화면이 열려 있는 동안
// /api/myeonggwa/continue 를 불러 남은 권을 이어 쓴다(서버가 깃발로 한 곳만 쓰게 막는다 — 겹쳐 불러도 된다).
// 쓰는 동안에도 다 된 권이 책장에 바로 뜨도록 25초마다 화면을 새로 읽는다.
// 화면을 닫아도 복구 크론이 같은 길로 마저 쓴다 — 이 컴포넌트는 빨리 받게 할 뿐, 없어도 결국 다 된다.
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const MAX_CALLS = 8; // 한 번에 1~3권씩 — 열 권이 넉넉히 끝나는 횟수. 끝없이 부르지 않는다.
const REFRESH_MS = 25_000;
const BUSY_WAIT_MS = 20_000;

export function MgLive({ resultId }: { resultId: string }) {
  const router = useRouter();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let stop = false;
    const tick = setInterval(() => router.refresh(), REFRESH_MS);
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      for (let i = 0; i < MAX_CALLS && !stop; i++) {
        try {
          const res = await fetch("/api/myeonggwa/continue", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ resultId }),
          });
          const j = (await res.json().catch(() => ({}))) as { done?: boolean; busy?: boolean; stop?: boolean };
          router.refresh();
          if (j.done || j.stop) break;
          if (j.busy || !res.ok) await sleep(BUSY_WAIT_MS);
        } catch {
          await sleep(BUSY_WAIT_MS);
        }
      }
      clearInterval(tick);
    })();
    return () => {
      stop = true;
      clearInterval(tick);
    };
  }, [resultId, router]);

  return null;
}

export function MgPrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-md px-3.5 py-2 text-[13.5px] font-semibold"
      style={{ background: "#241d10", color: "#f6f1e6" }}
    >
      인쇄 · PDF로 저장
    </button>
  );
}
