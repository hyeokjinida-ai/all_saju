"use client";

// 귀신사주 결제 시트를 닫거나 뒤로 갈 때 한 번 뜨는 할매 쪽지(12/23). 결제 단추 8명 중 7명이 수단도 안 누르고 시트를 닫았다.
// 새 할인·마감 없음. 큰 한 줄은 불안, 남는 단추는 가린 이름. 결은 낡은 장부 · 먹 · 붉은 주묵.
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { track } from "@/lib/analytics";
import styles from "./GuisinSaju.module.css";

/** enabled = 귀신 결제 시트가 열려 있다. close = 시트를 정말 닫는다. */
export function useGuisinPayLeave({ enabled, close }: { enabled: boolean; close: () => void }) {
  const [note, setNote] = useState(false);
  const asked = useRef(false);  // 한 방문에 한 번만 붙잡는다
  const pushed = useRef(false); // 뒤로 가기를 받으려고 걸어 둔 한 칸이 남아 있다
  const ignore = useRef(false); // 우리가 그 칸을 걷을 때 나는 popstate
  const closeRef = useRef(close); closeRef.current = close;

  const ask = useCallback(() => {
    if (asked.current) return false;
    asked.current = true;
    setNote(true);
    track("pay_leave_ask", { slug: "guisin-saju", mode: "note" });
    return true;
  }, []);
  const leave = useCallback(() => {
    setNote(false);
    closeRef.current();
    if (pushed.current) { pushed.current = false; ignore.current = true; window.history.back(); }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    ignore.current = false;
    const hold = () => {
      try { window.history.pushState({ ...(window.history.state ?? {}), __guisinPay: 1 }, "", window.location.href); pushed.current = true; } catch { pushed.current = false; }
    };
    hold();
    const onPop = () => {
      if (ignore.current) { ignore.current = false; return; }
      pushed.current = false;
      if (ask()) hold();
      else { setNote(false); closeRef.current(); }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [enabled, ask]);

  return {
    note: enabled && note,
    /** 시트의 ✕ · 바깥 누름 · Esc */
    requestClose: useCallback(() => { if (!ask()) leave(); }, [ask, leave]),
    stay: useCallback(() => { track("pay_leave_stay", { slug: "guisin-saju", how: "note" }); setNote(false); }, []),
    go: useCallback(() => { track("pay_leave_go", { slug: "guisin-saju", mode: "note" }); leave(); }, [leave]),
  };
}

export function GuisinPayLeaveNote({ onStay, onGo }: { onStay: () => void; onGo: () => void }) {
  const stayRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { stayRef.current?.focus({ preventScroll: true }); }, []);
  return createPortal(
    <div className={styles.leaveWrap}>
      <section role="dialog" aria-modal="true" aria-labelledby="guisin-leave-say" className={`${styles.result} ${styles.leaveNote}`} data-guisin-pay-leave>
        <div className={`${styles.sceneImg} ${styles.leaveArt}`} aria-hidden="true">
          <Image src="/products/guisin-saju/scene_two_shadows.webp" alt="" fill sizes="(max-width: 448px) 100vw, 448px" />
        </div>
        <div className={styles.leaveBody}>
          <h2 id="guisin-leave-say" className={styles.leaveSay}>
            <span className={styles.ln}>니 나가도</span>
            <span className={styles.ln}>그놈은 <b className={styles.red}>안 떨어진다</b></span>
          </h2>
          <button ref={stayRef} type="button" onClick={onStay} className={styles.nameBtn} data-guisin-leave-stay>그놈 이름 들어보기</button>
          <button type="button" onClick={onGo} className={styles.leaveGo} data-guisin-leave-go>안 듣고 나가기</button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
