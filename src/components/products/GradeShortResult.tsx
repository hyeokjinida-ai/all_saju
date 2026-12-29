"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SajuGrade } from "@/lib/saju/grade";
import type { GradeShort } from "@/lib/saju/grade-short";
import type { ResultView } from "@/lib/saju/result-view";
import s from "./GradeShort.module.css";
import { track } from "@/lib/analytics";
import { useFunnelDwell } from "@/lib/funnel-look";
import { GRADE_SHORT_POINTS, type FunnelBuyAt } from "@/lib/funnel-points";
import { useFunnelDepth } from "@/lib/funnel-track";
import { SajuGradeRevisitGift } from "./SajuGradeHiddenCoupons";

/** 가린 글 — 채움 글자는 CSS 에만 있고 손님 답이 아니다 */
const Mask = ({ w = 4 }: { w?: 2 | 4 }) => <span className={s.mask} data-w={w} role="img" aria-label="가린 내용" />;

/** 화면에 들어오면 data-on 을 한 번 켠다(빨간 줄 긋기) */
function OnView({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { rootMargin: "0px 0px -22% 0px" });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={className} data-on={on || undefined}>{children}</div>;
}

/** 지금까지의 십 년 운은 손님 값, 지금 다음은 모두에게 같은 흐린 선 */
function Curve({ curve, age }: { curve: GradeShort["curve"]; age: number | null }) {
  const pts = curve.slice(-6).filter((c, i, l) => c.age >= 10 || i === l.length - 1), NOW_X = 208, step = pts.length > 1 ? (NOW_X - 22) / (pts.length - 1) : 0;
  const p = pts.map((c, i) => [pts.length > 1 ? 22 + i * step : NOW_X, 104 - c.lv * 72] as const);
  const last = p[p.length - 1];
  if (!last) return null;
  const d = p.map(([x, y], i) => i ? `C${p[i - 1][0] + step / 2} ${p[i - 1][1]} ${x - step / 2} ${y} ${x} ${y}` : `M${x} ${y}`).join("");
  return <svg viewBox="0 0 330 138" className={s.curve} role="img" aria-label="지금까지의 운 흐름. 지금 다음은 가려져 있어요.">
    <defs><filter id="gs-blur" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="8" /></filter></defs>
    <path d={d} fill="none" stroke="#F1C868" strokeWidth="4" strokeLinecap="round" />
    <path d={`M${last[0] + 6} ${last[1]}C245 40 255 20 275 34S300 88 326 58`} fill="none" stroke="#F1C868" strokeWidth="13" filter="url(#gs-blur)" />
    {pts.map((c, i) => <text key={c.age} x={p[i][0]} y="132" className={s.age} data-now={i === pts.length - 1 || undefined}>{i === pts.length - 1 ? age ?? c.age : c.age}살</text>)}
    <text x="284" y="132" className={s.age} data-ask>그다음은?</text>
    <circle cx={last[0]} cy={last[1]} r="8" fill="#D63A2B" stroke="#fff" strokeWidth="2.5" />
    <text x={last[0]} y={p.length > 1 && p[p.length - 2][1] < last[1] - 4 && last[1] < 90 ? last[1] + 27 : last[1] - 17} className={s.here}>지금 여기</text>
  </svg>;
}

// 그림은 결과가 열리자마자 전부 부른다. 신호가 끊겨 못 받으면 세 번까지 다시 부르고, 그래도 안 되면 깨진 그림 대신 칸을 접는다
const RETRY_MS = [600, 2000, 5000];
function Cut({ src, wide }: { src: string; wide?: boolean }) {
  const [tries, setTries] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!failed || tries >= RETRY_MS.length) return;
    const id = window.setTimeout(() => { setFailed(false); setTries(tries + 1); }, RETRY_MS[tries]);
    return () => window.clearTimeout(id);
  }, [failed, tries]);
  if (failed && tries >= RETRY_MS.length) return <div className={s.artGone} data-short-art="gone" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img key={tries} src={tries ? `${src}?r=${tries}` : src} alt="" width={wide ? 1536 : 1024} height={wide ? 1024 : 1536}
    className={wide ? s.artWide : s.artTall} style={failed ? { visibility: "hidden" } : undefined} onError={() => setFailed(true)} data-short-art={src.slice(-8, -5)} />;
}

export function GradeShortResult({ grade, short, pillars, name, dosa, onBuy }: {
  grade: SajuGrade; short: GradeShort; pillars: ResultView["pillars"]; name: string; dosa: "m" | "f"; onBuy: (at: FunnelBuyAt) => void;
}) {
  const art = (no: string) => `/products/saju-grade/webtoon/v11/${dosa}${no}.webp`;
  const [bar, setBar] = useState(false);
  const end = useRef<HTMLButtonElement>(null);
  // 빨간 줄 칸을 지나면 아래 단추가 뜨고, 맨 끝 큰 단추가 보이면 숨는다
  const fixRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const check = () => {
      const a = fixRef.current?.getBoundingClientRect(), b = end.current?.getBoundingClientRect();
      setBar(!document.querySelector("[data-revisit-bar]") && !!a && !!b && a.top < window.innerHeight * .2 && b.top > window.innerHeight);
    };
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);
  const known = pillars.filter((p) => p.gan.read && p.ji.read);
  // 어디까지 봤는지 · 칸마다 보인 초(자체 기록) · 무료 결과 뜸(메타 ViewContent — 지금 길과 같은 한 번)
  const root = useRef<HTMLElement>(null);
  useFunnelDepth(root, { slug: "saju-grade", on: true, points: GRADE_SHORT_POINTS });
  useFunnelDwell(root, { slug: "saju-grade", on: true, points: GRADE_SHORT_POINTS });
  const viewed = useRef(false);
  useEffect(() => { if (!viewed.current) { viewed.current = true; track("grade_result_view", { slug: "saju-grade", variant: "short" }); } }, []);
  return <article data-short-result ref={root}>
    <section className={s.scene} data-short-scene="past">
      <Cut src={art("04")} />
      <p className={`${s.bubble} ${s.up}`}>{name && <>{name},{name.length > 3 ? <br /> : " "}</>}{short.past ? <>지나온 해부터 맞혀 볼게.<br />맞나 봐.</> : <>네 여덟 글자,<br />내가 먼저 봤어.</>}</p>
      <div className={s.letters} aria-label="네 사주 글자" style={{ gridTemplateColumns: `repeat(${known.length || 1}, 1fr)` }}>
        {known.map((p, i) => <div key={i}><b className="font-myeongjo">{p.gan.char}</b><b className="font-myeongjo">{p.ji.char}</b><small>{p.gan.read}{p.ji.read}</small></div>)}
      </div>
      {short.past && <ol className={s.paper}>
        {short.past.map((y) => <li key={y.year} className={s.year}>
          <p className="font-myeongjo">{y.year}<small>{y.age}살</small></p>
          <div><b>{y.line}</b><span>{y.why}</span></div>
        </li>)}
      </ol>}
    </section>

    <section className={s.scene} data-short-scene="why">
      <Cut src={art("46")} />
      <p className={`font-myeongjo ${s.say}`}>근데 이렇게 타고났는데<br /><em>왜 남들보다<br />뒤처지는 것 같지?</em></p>
      <p className={s.low}>누구는 집 샀다는데<br />넌 작년이랑 똑같고.</p>
    </section>

    <section className={s.scene} ref={fixRef} data-short-scene="fix">
      <Cut src={art("41")} wide />
      <p className={`${s.bubble} ${s.up}`}>꽉 막힌 데가 있어서야.<br />여태 들은 말부터 고쳐 줄게.</p>
      <div className={s.paper}>
        <OnView className={s.fix}><p className={s.old}><span>돈복이 약하네요</span></p>
          {short.moneyAhead ? <><p className={s.now}>약한 게 아니야.<br />크게 붙는 해가 따로 있어.</p><p className={s.hid}>그해는 <Mask w={2} />년</p></>
            : <><p className={s.now}>약한 게 아니야.<br />새는 데가 따로 있어.</p><p className={s.hid}>새는 데는 <Mask /></p></>}
        </OnView>
        <OnView className={s.fix}><p className={s.old}><span>사람 복이 없네요</span></p>
          <p className={s.now}>복이 없는 게 아니라<br />네 앞을 막은 사람이 있어.</p>
          {grade.binderFront ? <p className={s.hid}>자주 하는 말 “{grade.binderFront} <Mask />”</p> : <p className={s.hid}>그 사람은 <Mask /></p>}
        </OnView>
        <OnView className={s.fix}><p className={s.old}><span>평범한 팔자네요</span></p>
          <p className={s.now}>평범한 줄 알았지?</p><p className={s.hid}>네 팔자는 <Mask w={2} /> 팔자</p>
        </OnView>
      </div>
    </section>

    {short.curve.length > 0 && <section className={`${s.scene} ${s.flow}`} data-short-scene="flow">
      <h2 className="font-myeongjo">{short.era && <>{short.era.range}까지<br />{short.era.good ? "제일 잘 풀렸지?" : "많이 눌렸지?"}<br /></>}<em>{short.now}.</em></h2>
      <Curve curve={short.curve} age={short.age} />
      <dl className={s.paper}>
        <div><dt>제일 조심할 해</dt><dd>20<Mask w={2} />년</dd></div>
        <div><dt>피해야 할 달</dt><dd><Mask w={2} />월</dd></div>
      </dl>
    </section>}

    <section className={s.scene} data-short-scene="end">
      <Cut src={art("62")} />
      <p className={`${s.bubble} ${s.up}`}>제일 큰 게 남았어.<br />네 진짜 팔자.</p>
      <button ref={end} type="button" className={s.btn} onClick={() => onBuy("end")} data-short-buy="end">내 진짜 팔자 보기 <span aria-hidden="true">→</span></button>
    </section>
    {bar && <div className={s.bar}><button type="button" className={s.btn} onClick={() => onBuy("bar")} data-short-buy="bar">가린 것 전부 보기 <span aria-hidden="true">→</span></button></div>}
    <SajuGradeRevisitGift surface="result" markResult onPay={() => onBuy("gift")} />
  </article>;
}
