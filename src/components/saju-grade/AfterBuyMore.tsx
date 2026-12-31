"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import s from "./AfterBuyMore.module.css";

// 12/30 결과지 끝 「한 줄」 칸 — 큰 카드 하나 밑에 나머지 카드를 한 줄로 접어 둔다. 누르면 그 자리에서 원래 카드가 펼쳐진다.
// 펼치기 전엔 카드를 그리지 않는다(카드의 「봄」 기록·그림 내려받기가 펼친 사람에게만 생긴다).
// 기록: 줄이 화면에 절반 넘게 들어오면 after_more_view 한 번, 누르면 after_more_open 한 번(slug saju-grade · card · placement).
export function AfterBuyMore({ card, placement, label, note, children }: {
  card: string; placement: string; label: string; note?: ReactNode; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = row.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      track("after_more_view", { slug: "saju-grade", card, placement });
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [card, placement]);

  if (open) return <div className={s.opened} data-after-more-open={card}>{children}</div>;
  return (
    <button ref={row} type="button" className={s.row} data-after-more={card} aria-expanded={false}
      onClick={() => { track("after_more_open", { slug: "saju-grade", card, placement }); setOpen(true); }}>
      <span className={s.text}>
        <b className={s.label}>{label}</b>
        {note && <span className={s.note}>{note}</span>}
      </span>
      <span className={s.more} aria-hidden="true">펼치기 ▾</span>
    </button>
  );
}
