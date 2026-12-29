"use client";

import { useEffect, useState } from "react";
import s from "./GradeShort.module.css";

/** 계산이 빨리 끝나도 이만큼은 센다(운영 손님 기다림 가운데값 5초, 12/29). 늦어지면 판은 계속 돌고 막대는 아주 천천히 찬다 */
export const COUNT_MS = 4600;
/** 「찾았어.」를 보여 주는 시간 */
export const FOUND_MS = 750;
const SAY = ["네 여덟 글자를 꺼내고 있어.", "지나온 해를 하나씩 세고 있어.", "막힌 데를 찾고 있어."];

/** 입력 뒤 기다리는 화면 — 태어난 해부터 올해까지 해가 넘어가고 별자리 판이 돈다 */
export function GradeShortCount({ dosa, birthYear, found }: { dosa: "m" | "f"; birthYear: number; found: boolean }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const from = performance.now();
    const id = setInterval(() => setT(performance.now() - from), 50);
    return () => clearInterval(id);
  }, []);
  const thisYear = new Date().getFullYear();
  // 0.5초 뒤부터 세기 시작해 올해에 가까울수록 느려진다
  const k = Math.min(1, Math.max(0, (t - 500) / (COUNT_MS - 1100)));
  const year = found ? thisYear : Math.round(birthYear + (thisYear - birthYear) * (1 - (1 - k) ** 2));
  const step = t < 900 ? 0 : k < 1 ? 1 : 2;
  const done = found ? 100 : t < COUNT_MS ? (t / COUNT_MS) * 90 : 90 + 8 * (1 - Math.exp(-(t - COUNT_MS) / 9000));
  return <section className={s.count} style={{ backgroundImage: `linear-gradient(transparent 36%, #0C0C12 82%), url(/products/saju-grade/webtoon/v11/${dosa}12.webp)` }} data-short-count={found ? "found" : step}>
    <div className={s.wheel} aria-hidden="true">
      <svg viewBox="-100 -100 200 200" className={s.ringOut}>
        <circle r="96" /><circle r="80" />
        {Array.from({ length: 60 }, (_, i) => <line key={i} y1={i % 5 ? -92 : -96} y2={i % 5 ? -87 : -80} transform={`rotate(${i * 6})`} />)}
        {[0, 72, 144, 216, 288].map((a) => <circle key={a} r="4" cy="-88" transform={`rotate(${a})`} className={s.star} />)}
      </svg>
      <svg viewBox="-100 -100 200 200" className={s.ringIn}>
        <circle r="66" strokeDasharray="3 9" /><path d="M0-66 38.8 53.4-62.8-20.4H62.8L-38.8 53.4Z" />
      </svg>
      <p className={`font-myeongjo ${s.tick}`}>{year}<small>년</small></p>
    </div>
    <p className={s.bubble} role="status" key={found ? "found" : step}>{found ? "찾았어." : SAY[step]}</p>
    <div className={s.gauge} role="progressbar" aria-label="사주 보는 중" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(done)}><i style={{ width: `${done}%` }} /></div>
  </section>;
}
