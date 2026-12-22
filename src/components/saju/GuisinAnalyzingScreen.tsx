"use client";

// 귀신사주 결제 뒤 대기 화면 — 할매가 열 편을 장부에 한 편씩 적어 내려간다(W28, 2026-12-22).
// 형님 「야 이거 왜 귀신사주에서도 또 쓰는 거야?」 — 보라 공용 화면(AnalyzingScreen) 대신 이 화면을 쓴다.
//
// 틀은 원조(토속사주) 로딩 그대로: 까만 바닥에 어둡게 깐 사진 한 장 + 가운데 명조 제목 + 가는 줄로 나눈 목록.
//   원조는 그 목록을 후기로 채웠고, 우리는 할매가 적는 열 편 이름으로 채운다(체크리스트).
// 결은 유료 결과지 메신저 판(GuisinResult)과 같다 — 먹빛 바닥, 한지빛 글, 붉은 주묵. 원래 할매 사진(halmae.webp)을
//   흑백·살짝 세피아로만 만진다(새로 뽑지 않음 — 형님 「얼굴이 달라지잖아」).
// 쓰지 않는 것: 보라, 둥근 카드, 매끈한 진행 막대, 웹툰 말풍선, 체크 아이콘 글꼴(주묵 붓 자국 SVG로 대신).
//
// 시간: 운영 실측 생성 약 48초(W7). 5초 동안 장부를 펴고, 편마다 4.3초씩 적어 10편째가 43.7초에 시작한다.
//   10편은 결과가 올 때까지 「적는 중」에 머문다. 생성이 끝나면 부모(success-client)가 결과로 넘긴다.
// 체크는 「무엇을 받는지」 보여 주는 진행 표시다 — 실제 생성은 편 순서대로 끝나지 않는다(사주 등급 대기 화면과 같은 규칙).
import { useEffect, useState } from "react";
import { GUISIN_CHAPTERS } from "@/lib/saju/guisin";
import { GUISIN_COPY, GUISIN_PORTRAIT, GUISIN_SYS, GUISIN_WAIT } from "@/lib/saju/guisin-paid";

const OPEN_MS = 5000;
const STEP_MS = 4300;
const SLOW_MS = 65000;
const HANJA_NO = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"] as const;

const CSS = `
.gw{position:relative;min-height:100vh;background:#0b0a09;color:#d9cfbd;overflow:hidden;font-family:var(--font-myeongjo),'Gowun Batang',Batang,'바탕',serif}
.gw-ph{position:absolute;left:0;right:0;top:0;height:340px;max-width:430px;margin:0 auto;overflow:hidden}
.gw-ph img{width:100%;height:100%;object-fit:cover;object-position:50% 14%;filter:grayscale(1) contrast(1.1) brightness(.55) sepia(.28);display:block}
.gw-ph:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,10,9,.2) 0%,rgba(11,10,9,.38) 48%,#0b0a09 100%)}
.gw-in{position:relative;max-width:390px;margin:0 auto;padding:218px 20px 28px}
.gw-paid{text-align:center;font-size:12.5px;color:#9a8f7c;margin:0}
.gw-h{text-align:center;font-size:22px;line-height:32px;font-weight:700;color:#ece3d1;margin:6px 0 0;letter-spacing:.5px}
.gw-rule{width:56px;height:2px;background:#8a2418;margin:12px auto 0}
.gw-say{margin:14px 0 0;text-align:center;min-height:72px}
.gw-who{display:block;font-size:11.5px;color:#b89a5a;font-family:Gulim,'굴림',Dotum,'돋움',system-ui,sans-serif}
.gw-line{display:block;margin-top:5px;font-size:15px;line-height:24px;color:#e0d9ca;word-break:keep-all;animation:gwIn .7s ease both}
.gw-book{margin-top:16px;border-left:2px solid #5e1a12;padding-left:10px}
.gw-bh{display:flex;justify-content:space-between;align-items:baseline;font-size:12px;color:#b89a5a;padding:0 2px 7px}
.gw-bh b{font-weight:700;letter-spacing:3px;color:#c9473a}
.gw-ol{list-style:none;margin:0;padding:0;border-bottom:1px solid #2a2520}
.gw-li{display:flex;align-items:center;gap:8px;min-height:34px;padding:4px 2px;border-top:1px solid #2a2520;font-size:13.5px;line-height:19px;word-break:keep-all}
.gw-no{width:20px;flex:none;text-align:center;font-size:13px;color:#4c453c}
.gw-tt{flex:1;min-width:0;color:#5f584d}
.gw-st{width:54px;flex:none;text-align:right;font-size:12px;color:#c9473a;white-space:nowrap}
.gw-li.d .gw-no{color:#a3322a}
.gw-li.d .gw-tt{color:#cfc5b2}
.gw-li.c{background:rgba(138,36,24,.1)}
.gw-li.c .gw-no{color:#c9473a}
.gw-li.c .gw-tt{color:#f1e9d8}
.gw-li.c .gw-st{animation:gwBlink 1.4s ease-in-out infinite}
.gw-tick{display:inline-block;width:22px;height:16px;vertical-align:middle}
.gw-tick path{fill:#a3322a;animation:gwInk .45s ease-out both}
.gw-close{margin:14px 0 0;text-align:center;font-size:12.5px;line-height:20px;color:#8a7f6e;word-break:keep-all}
@keyframes gwIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@keyframes gwBlink{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes gwInk{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@media (prefers-reduced-motion:reduce){.gw-line,.gw-li.c .gw-st,.gw-tick path{animation:none}}
`;

/** 주묵 붓으로 그은 체크 — 글꼴 체크(✓) 대신, 눌러 시작해 끝이 가늘게 빠지는 붓 획(왼쪽에서 오른쪽으로 그어진다) */
function InkTick() {
  return (
    <svg className="gw-tick" viewBox="0 0 22 16" aria-hidden>
      <path d="M1.6 8.4c1.3-.9 2.6-.4 3.6.6.9.9 1.6 2 2.3 3.2C10.4 7.6 14.6 3.8 20.8 1.2c.3-.1.4.2.1.4C15.2 5.2 11.6 9.4 8.9 14.6c-.4.8-1.4.9-1.9.2C5.6 12.6 4 10.9 1.9 9.4c-.5-.3-.6-.7-.3-1z" />
    </svg>
  );
}

export function GuisinAnalyzingScreen() {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => setMs(Date.now() - start), 250);
    return () => clearInterval(t);
  }, []);

  const last = GUISIN_CHAPTERS.length - 1;
  // 지금 적는 편(0부터). 장부 펴는 5초 동안은 -1 — 아직 아무 편도 안 적는다.
  const active = ms < OPEN_MS ? -1 : Math.min(last, Math.floor((ms - OPEN_MS) / STEP_MS));
  const line =
    active < 0 ? GUISIN_WAIT.open
    : ms >= SLOW_MS ? GUISIN_WAIT.slow
    : active <= 1 ? GUISIN_WAIT.face
    : active < last ? GUISIN_WAIT.write
    : GUISIN_WAIT.last;
  const doneCount = Math.max(0, active);

  return (
    <div className="gw" data-guisin-analyzing>
      <style>{CSS}</style>
      <div className="gw-ph" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={GUISIN_PORTRAIT.src} alt="" width={900} height={1125} />
      </div>
      <div className="gw-in">
        <p className="gw-paid">{GUISIN_WAIT.paid}</p>
        <h1 className="gw-h">{GUISIN_WAIT.title}</h1>
        <div className="gw-rule" aria-hidden />
        <p className="gw-say" role="status" aria-live="polite">
          <span className="gw-who">{GUISIN_SYS.halmae}</span>
          <span key={line} className="gw-line" data-guisin-wait-line>{line}</span>
        </p>

        <section className="gw-book" aria-label="할매가 적는 열 편">
          <div className="gw-bh">
            <b>鬼神帳簿</b>
            <span>{GUISIN_COPY.ledger} · {doneCount}/{GUISIN_CHAPTERS.length}</span>
          </div>
          <ol className="gw-ol">
            {GUISIN_CHAPTERS.map((c, i) => {
              const state = i < active ? "d" : i === active ? "c" : "";
              return (
                <li key={c.no} className={`gw-li ${state}`} data-guisin-wait-step={state || "todo"}>
                  <span className="gw-no">{HANJA_NO[i]}</span>
                  <span className="gw-tt">{c.title}</span>
                  <span className="gw-st">{state === "d" ? <InkTick /> : state === "c" ? `${GUISIN_WAIT.writing}…` : ""}</span>
                </li>
              );
            })}
          </ol>
        </section>

        <p className="gw-close">{GUISIN_WAIT.close}</p>
      </div>
    </div>
  );
}
