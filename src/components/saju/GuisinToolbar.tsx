"use client";
// 귀신사주 메신저 창 바닥 — 「다음 편 보기 ▶ · 지난 대화 보기 · 쪽지함(10)」 편 이동 메뉴(수정 3).
// 지금 보는 편은 누를 때 화면 위치로 센다.
// 폰 첫 화면에서 「바쁘믄 이것만 봐라」 상자 끝줄을 덮어서(390×844 실측), 상자가 화면에 보이는 동안은 숨기고
// 상자를 지나 내려가면 창 바닥에 붙어 따라온다.
import { useEffect, useState } from "react";
import { GUISIN_SYS } from "@/lib/saju/guisin-paid";

export type GuisinTocItem = { no: number; title: string; label: string | null; star: boolean };

function currentChapter(): number {
  const line = window.innerHeight * 0.35;
  let cur = 0;
  for (const el of Array.from(document.querySelectorAll<HTMLElement>("[data-guisin-chapter]"))) {
    if (el.getBoundingClientRect().top <= line) cur = Number(el.dataset.guisinChapter) || cur;
  }
  return cur;
}

export function GuisinToolbar({ items }: { items: GuisinTocItem[] }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const last = items.length;
  useEffect(() => {
    const box = document.querySelector("[data-guisin-busy]") ?? document.querySelector("[data-guisin-hello]");
    const update = () => setShown(!box || box.getBoundingClientRect().bottom < window.innerHeight - 48);
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, []);
  const go = (no: number) => {
    const el = no >= 1 ? document.getElementById(`guisin-ch-${no}`) : document.querySelector("[data-guisin-window]");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
    setOpen(false);
  };
  return <div className="g-tool" data-guisin-toolbar={shown ? "shown" : "hidden"} style={shown ? undefined : { visibility: "hidden" }}>
    {open && <ol className="g-inbox" data-guisin-inbox>
      {items.map((it) => <li key={it.no}>
        <button type="button" onClick={() => go(it.no)}>
          <span className="g-inbox-no">第{it.no}篇</span> {it.title}{it.star ? " ★" : ""}
          {it.label && <span className="g-inbox-label">{it.label}</span>}
        </button>
      </li>)}
    </ol>}
    <div className="g-tool-row">
      <button type="button" onClick={() => go(Math.min(last, currentChapter() + 1))}>{GUISIN_SYS.next}</button>
      <span aria-hidden> · </span>
      <button type="button" onClick={() => go(currentChapter() - 1)}>{GUISIN_SYS.prev}</button>
      <span aria-hidden> · </span>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{GUISIN_SYS.inbox}({last})</button>
    </div>
  </div>;
}
