"use client";

// 결제 뒤 이메일 한 칸(12/23 형님 「이메일 결제 뒤로 옮겨」).
// 결제 앞에서는 이메일을 안 묻는다. 풀이가 만들어지는 1~2분 동안 화면 맨 아래에서 메일 주소를 받는다.
// 안 적어도 풀이는 이 화면에서 그대로 열린다. 저장은 /api/orders/result-email.
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import styles from "./PaidEmailBar.module.css";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAY = {
  grade: { ask: "다시 볼 수 있게 메일로도 보내 줄게", go: "받기", empty: "이메일을 적어 줘. 예) you@naver.com", bad: "주소를 끝까지 적어 줘. 예) you@naver.com", fail: "저장이 안 됐어. 한 번만 더 눌러 줘.", later: "다 되면 여기로 보내 줄게", sent: "여기로 보내는 중이야. 안 보이면 스팸함도 봐 줘", edit: "고치기" },
  ledger: { ask: "다시 볼 수 있게 메일로도 보내 주꾸마", go: "받기", empty: "이메일을 적어 주이소. 예) you@naver.com", bad: "주소를 끝까지 적어 주이소. 예) you@naver.com", fail: "저장이 안 됐습니더. 한 번만 더 눌러 주이소.", later: "다 되면 여기로 보내 주꾸마", sent: "곧 여기로 보내 주꾸마. 안 보이면 스팸함도 봐 보이소", edit: "고치기" },
} as const;

export function PaidEmailBar({ tone, slug, orderId, paymentKey, finished, onSaved }: {
  tone: keyof typeof SAY; slug: string; orderId: string; paymentKey: string;
  /** 풀이가 이미 열렸다 — 고치기를 없앤다. 실제 발송 여부는 이 화면이 모르니 「보냈어」라고 하지 않는다 */
  finished: boolean; onSaved: (email: string) => void;
}) {
  const say = SAY[tone];
  const [value, setValue] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement | null>(null);
  const bar = useRef<HTMLDivElement | null>(null);

  // 키보드가 화면을 덮는 휴대폰(아이폰·요즘 크롬)에서도 칸이 키보드 바로 위에 보이게 바를 올린다(결제 바에 쓰던 것 그대로).
  useEffect(() => {
    const el = bar.current, view = window.visualViewport;
    if (!el || !view) return;
    let lift = 0;
    const fit = () => {
      const next = Math.max(0, Math.round(lift + el.getBoundingClientRect().bottom - (view.offsetTop + view.height)));
      if (next === lift) return;
      lift = next;
      el.style.transform = lift ? `translateY(-${lift}px)` : "";
    };
    fit();
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    window.addEventListener("scroll", fit, { passive: true });
    return () => { view.removeEventListener("resize", fit); view.removeEventListener("scroll", fit); window.removeEventListener("scroll", fit); };
  }, []);

  async function save() {
    if (busy) return;
    const email = value.trim();
    if (!EMAIL.test(email)) { setError(email ? say.bad : say.empty); input.current?.focus(); return; }
    setBusy(true); setError("");
    try {
      // 409 = 결제 승인이 막 끝나는 중. 잠깐 뒤 다시 보낸다(보통 1~2초).
      for (let i = 0; ; i++) {
        const res = await fetch("/api/orders/result-email", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, paymentKey, email }),
        });
        if (res.ok) break;
        if (res.status !== 409 || i >= 9) throw new Error(String(res.status));
        await new Promise(r => setTimeout(r, 2000));
      }
      setSaved(email); onSaved(email);
      track("paid_email_saved", { slug, finished });
    } catch { setError(say.fail); } finally { setBusy(false); }
  }

  const skin = tone === "ledger" ? styles.ledger : "";
  return (
    <>
      <div className={`${styles.room} ${skin} ${finished && tone === "ledger" ? styles.plain : ""}`} aria-hidden="true" />
      <div ref={bar} className={`${styles.bar} ${skin}`} data-paid-email={saved ? "saved" : "ask"}>
        {saved ? (
          <p className={styles.done} role="status"><b>{saved}</b><br />{finished ? say.sent : say.later}
            {!finished && <button type="button" onClick={() => setSaved("")}>{say.edit}</button>}</p>
        ) : (
          <form noValidate onSubmit={e => { e.preventDefault(); void save(); }}>
            <label htmlFor="paid-email">{say.ask}</label>
            <div className={styles.row}>
              <input id="paid-email" ref={input} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                enterKeyHint="done" placeholder="you@naver.com" value={value} aria-invalid={!!error} aria-describedby={error ? "paid-email-err" : undefined}
                onChange={e => { setValue(e.target.value.slice(0, 200)); if (error) setError(""); }} />
              <button type="submit" disabled={busy}>{busy ? "…" : say.go}</button>
            </div>
            {error && <p id="paid-email-err" role="alert" className={styles.err}>{error}</p>}
          </form>
        )}
      </div>
    </>
  );
}
