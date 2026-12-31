"use client";

// W62 — 결제 화면 「다른 분 풀이 견본」(첫 그림 칸 바로 아래). 사면 뭘 받는지 보이게, 유료 결과지 한 장을 그 모양 그대로 보여 준다.
//   (가) "a" 한 장 크게: 9장 돈이 새는 선택 — 그림+말풍선 · 한 줄 결론(형광펜) · 앞 문단 · 재물그릇 숫자 카드 · 직언(낱말 하나 가림)
//   (나) "b" 옆으로 넘기는 세 장: 4장 큰돈 해(★, 해 가림 — 바로 위 그림 「네 큰돈 들어오는 해」를 잇는다) → 10장 막은 사람(어디 사람 가림) → 9장 돈이 새는 자리(직언 낱말 가림)
// 글은 전부 실제 생성된 풀이에서 옮겼다(pay-sample.ts 에 원문 위치). 색·칸 모양은 GradePaidResult 와 같다(그 파일은 서버 화면이라 여기서 import 하지 않는다).
// 기록: 견본 첫 장 한 줄 결론이 화면에 들어오면 funnel_pay s=sample_view(at=a|b) 한 번, (나)에서 2·3장(10장·9장)이 보이면 s=sample_swipe(n=2|3) 장마다 한 번.
//   자체 DB(trackOwn)로만 — 메타 픽셀·Clarity 로는 안 나간다. 값은 시안 이름과 장 번호뿐(개인정보 없음).
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { InkMark } from "@/components/saju/InkMark";
import { artSrc } from "@/lib/saju-grade/paid/art";
import { GRADE_BLOCKER_FIX, GRADE_BLOCKER_TITLE } from "@/lib/saju/grade-blocker-scene";
import type { GradeLockPart } from "@/lib/saju/grade-lock-lines";
import { SAMPLE_BLOCKER_MASK, SAMPLE_LEAK, SAMPLE_YEAR, sampleBlockerFor, type PaySampleVariant, type SampleBlocker } from "@/lib/saju-grade/pay-sample";
import { funnelPay } from "@/lib/funnel-track";
import { BrushMask } from "./GradeLockText";
import { NearImg } from "./NearImg";
import styles from "./GradePaySample.module.css";

/** 유료 결과지 형광펜과 같은 칠 */
const HL: CSSProperties = {
  backgroundColor: "transparent", backgroundImage: "linear-gradient(rgba(158,59,46,.22), rgba(158,59,46,.22))",
  backgroundRepeat: "no-repeat", color: "#2A2219", padding: "0.04em 0.2em", borderRadius: 2,
  boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone",
};
/** 가림·지운 이름이 든 글 — 가림은 붙은 낱말(「20██년,」「██부터」)과, 「○○님은」은 통째로 한 덩어리로 줄바꿈한다 */
function Parts({ parts }: { parts: readonly GradeLockPart[] }) {
  const groups: GradeLockPart[][] = [[]];
  for (const part of parts) {
    if (typeof part !== "string") { groups[groups.length - 1].push(part); continue; }
    for (const piece of part.split(/( +)/)) {
      if (!piece) continue;
      if (/^ +$/.test(piece)) { groups.push([piece], []); continue; }
      groups[groups.length - 1].push(piece);
    }
  }
  return <>{groups.filter((g) => g.length).map((g, i) => {
    const inner = g.map((t, j) => (typeof t === "string" ? t : <BrushMask key={j} em={t.mask} />));
    return g.some((t) => typeof t !== "string" || t.includes("○○")) ? <span key={i} style={{ whiteSpace: "nowrap" }}>{inner}</span> : <Fragment key={i}>{inner}</Fragment>;
  })}</>;
}

/** 장 머리(유료 화면 그대로: 第 N 章 · 제목 · N부 · ★). compact = (나) 한 장 — 章·부·★ 를 한 줄로 */
function ChapterHead({ no, title, part, star, compact }: { no: number; title: string; part: string; star?: boolean; compact?: boolean }) {
  if (compact) return (
    <div className={styles.chHeadCompact}>
      <div className={styles.chLine}><span className={styles.chNo}>第 {no} 章</span><span className={styles.chPart}>{part}</span>{star && <span className={styles.star}>★ 꼭 읽어</span>}</div>
      <h3 className={styles.chTitle}>{title}</h3>
    </div>
  );
  return (
    <div className={styles.chHead}>
      <div className={styles.chNo}>第 {no} 章</div>
      <div className={styles.chRule} />
      <h3 className={styles.chTitle}>{title}</h3>
      <div className={styles.chPart}>{part}</div>
      {star && <span className={styles.star}>★ 꼭 읽어</span>}
    </div>
  );
}

function Bubble({ text, guest }: { text: ReactNode; guest?: boolean }) {
  return (
    <div className={`${styles.bubbleRow} ${guest ? styles.bubbleRowGuest : ""}`}>
      <div className={styles.bubbleBox}>
        {guest && <span className={styles.guestTag}>다른 분</span>}
        <p className={`${styles.bubble} ${guest ? styles.bubbleGuest : ""}`} data-bubble={guest ? "guest" : "dosa"}>{text}</p>
      </div>
    </div>
  );
}

function LeakCard() {
  const c = SAMPLE_LEAK.card;
  const max = Math.max(1, ...c.items.map(([, n]) => n));
  return (
    <div className={styles.dataCard} data-card="sip5">
      <div className={styles.dataInset}>
        <div className={styles.dataTitle}>{c.title}<span> · {c.sub}</span></div>
        {c.items.map(([head, n, note]) => (
          <div key={head} className={styles.dataRow}>
            <span className={styles.dataHead}>{head}</span>
            <span className={styles.dataBar}><span style={{ width: `${(n / max) * 100}%`, background: n === max ? "#9E3B2E" : "#D4A037" }} /></span>
            <span className={styles.dataNum} style={{ color: n === max ? "#9E3B2E" : undefined }}>{n}개</span>
            <span className={styles.dataNote}>{note}</span>
          </div>
        ))}
        <p className={styles.dataTip}>{c.tip}</p>
      </div>
    </div>
  );
}

/** 9장 본문(한 줄 결론 → 앞 문단 → [숫자 카드] → 직언). seen = 「봤다」로 세는 줄. short = (나) 한 장 — 숫자 카드 없음 */
function LeakBody({ short, seen }: { short?: boolean; seen?: (el: HTMLElement | null) => void }) {
  return (
    <div className={styles.body}>
      <div className={styles.label}>한 줄 결론</div>
      <p ref={seen} className={styles.oneLine} data-pay-sample-seen={seen ? "" : undefined}><InkMark style={HL}>{SAMPLE_LEAK.oneLine}</InkMark></p>
      <p className={styles.scene}>{short
        ? <><Parts parts={[SAMPLE_LEAK.sceneShort]} /><span className={styles.wideOnly}> <Parts parts={[SAMPLE_LEAK.sceneMore]} /></span></>
        : <Parts parts={[SAMPLE_LEAK.scene]} />} …</p>
      {!short && <LeakCard />}
      <p className={styles.jikeon} data-pay-sample-masked><span>[도사의 직언]</span> <Parts parts={SAMPLE_LEAK.jikeon} /></p>
    </div>
  );
}

/** (나) 첫 장 — 4장 큰돈 해. 도사 말풍선 → 한 줄 결론 → 원문 두 문장(해만 가림). 연표 없음. */
function YearSlide({ seen }: { seen: (el: HTMLElement | null) => void }) {
  return (
    <>
      <ChapterHead no={SAMPLE_YEAR.no} title={SAMPLE_YEAR.title} part={SAMPLE_YEAR.part} star compact />
      <div className={styles.bubbleInline}><Bubble text={<Parts parts={SAMPLE_YEAR.say} />} /></div>
      <div className={styles.body}>
        <div className={styles.label}>한 줄 결론</div>
        <p ref={seen} className={styles.oneLine} data-pay-sample-seen data-pay-sample-masked><InkMark style={HL}><Parts parts={SAMPLE_YEAR.oneLine} /></InkMark></p>
        <p className={styles.scene} data-pay-sample-lines><Parts parts={SAMPLE_YEAR.lines} /><span className={styles.wideOnly}> <Parts parts={[SAMPLE_YEAR.linesMore]} /></span></p>
      </div>
    </>
  );
}

function BlockerSlide({ b }: { b: SampleBlocker }) {
  const say0 = b.says[0];
  const rest = say0.startsWith(b.front) ? say0.slice(b.front.length).trimStart() : say0;
  const front = say0.startsWith(b.front) ? b.front : "";
  return (
    <>
      <ChapterHead no={10} title={GRADE_BLOCKER_TITLE} part="4부 · 관계와 연애" compact />
      <div className={styles.body} data-pay-sample-blocker={b.from}>
        <div className={styles.binder}>
          <div className={styles.binderLead} style={{ marginTop: 0 }}>이 말을 자주 해</div>
          <p className={styles.binderSay}>“{front}{front ? " " : ""}<InkMark style={HL}>{rest}</InkMark>”</p>
          <p className={styles.binderWhere} data-pay-sample-masked><span style={{ whiteSpace: "nowrap" }}><BrushMask em={SAMPLE_BLOCKER_MASK} /> 쪽</span> 사람이야.</p>
          <p className={styles.binderWho}>{b.who}</p>
          <div className={styles.binderMore}>
            <div>이런 말도 해</div>
            {b.says.slice(1).map((t) => <div key={t} className={styles.chip}>{t}</div>)}
          </div>
          {/* 유료 칸 다음 줄 그대로 — 「비켜서게 하는 법 · 먼저 「…」」 */}
          <div className={styles.binderFix} data-pay-sample-first>
            <div className={styles.binderFixHead}>{GRADE_BLOCKER_FIX}</div>
            <div className={styles.binderFirst}><span>먼저</span><b>「{b.first}」</b></div>
          </div>
        </div>
      </div>
    </>
  );
}

/** 1/1 강의 판 견본(book) 그림 — 유료 그 장의 도사 컷을 5:4 로 잘라 줄인 것(그림은 원본 그대로, 크기만). 도사 성별은 무료 풀이와 같다(dosaFor).
 *  y = 4장 둘째 칸(D09 · 해 그림에서 한 칸만 금빛으로) · b = 10장 표지(v11 35 · 그 사람 말을 흉내 내며 옅게 웃는다) · l = 9장 둘째 칸(D19 · 장부를 짚는다) */
const bookArt = (kind: "y" | "b" | "l", dosa: "m" | "f") => `/products/saju-grade/pay-book/${kind}-${dosa}.webp`;

/** 1/1 강의 판 견본 한 장 — 도사 그림 크게 → 말풍선 → 한 줄 결론(형광펜) → 본문은 두 줄만 보이고 아래로 흐려진다(펼친 책 안쪽처럼). 글은 실제 풀이 그대로(pay-sample.ts). */
function BookPage({ no, art, lead, say, one, more, seen, oneAttrs, bodyAttrs }: {
  no: number; art: string; lead?: string; say: ReactNode; one: ReactNode; more: ReactNode;
  seen?: (el: HTMLElement | null) => void; oneAttrs?: Record<string, string>; bodyAttrs?: Record<string, string>;
}) {
  return (
    <>
      <div className={styles.bookArt}>
        <NearImg className={styles.bookImg} src={art} alt="" width={640} height={512} />
        <span className={styles.bookCh}>第 {no} 章</span>
      </div>
      <div className={styles.bookSay}>
        <p className={styles.bubble} data-bubble="dosa">{lead && <span className={styles.bookLead}>{lead}</span>}{say}</p>
      </div>
      <div className={styles.bookBody} {...bodyAttrs}>
        <p ref={seen} className={styles.oneLine} {...oneAttrs}><InkMark style={HL}>{one}</InkMark></p>
        <p className={styles.bookMore}>{more}</p>
      </div>
    </>
  );
}

/** at = (나) 지금 보이는 장 — 「옆으로 넘기기」는 첫 장에서만. nudge = 책장 모양(강의 판)에서 견본이 화면에 들어왔을 때만 두 번 흔든다 */
function SampleHead({ variant, at, hintRef, nudge = false, book = false }: { variant: PaySampleVariant; at: number; hintRef?: (el: HTMLSpanElement | null) => void; nudge?: boolean; book?: boolean }) {
  // 1/1 강의 판 — 「풀이 견본」 꼬리표와 「전체 15장 중 세 장이야」는 빼고 제목 + 「옆으로 넘겨 봐」만
  if (book) return (
    <div className={styles.head}>
      <h2 id="pay-sample-h" className={`font-myeongjo ${styles.title}`}>돈 내면 뭘 보냐고?<br />여기 세 장 먼저 봐.</h2>
      {at === 1 && <span ref={hintRef} className={nudge ? `${styles.swipeHint} ${styles.nudge}` : styles.swipeHint} data-pay-sample-hint>옆으로 넘겨 봐 ›</span>}
    </div>
  );
  return (
    <div className={styles.head}>
      <span className={styles.pill}>풀이 견본</span>
      <h2 id="pay-sample-h" className={`font-myeongjo ${styles.title}`}>돈 내면 뭘 보냐고?<br />여기 세 장 먼저 봐.</h2>
      <p className={styles.sub}>
        {variant === "a" ? "전체 풀이 15장 가운데 9장 한 장이에요" : <>전체 15장 중 세 장이야.{at === 1 && <span ref={hintRef} className={nudge ? `${styles.swipeHint} ${styles.nudge}` : styles.swipeHint} data-pay-sample-hint>옆으로 넘겨 봐 ›</span>}</>}
      </p>
    </div>
  );
}

/** book — 1/1 결제 화면 강의 판 디자인: 넘기는 책장 모양(글·장 순서 그대로). 지금 판은 안 넘겨서 모양 그대로. */
export function GradePaySample({ variant, dosa, binderFront, lead = "내 사주로는", book = false }: { variant: PaySampleVariant; dosa: "m" | "f"; binderFront?: string | null; lead?: string; book?: boolean }) {
  const seenEl = useRef<HTMLElement | null>(null);
  const track = useRef<HTMLDivElement | null>(null);
  const [at, setAt] = useState(1);
  const blocker = sampleBlockerFor(binderFront);
  const hintEl = useRef<HTMLSpanElement | null>(null);
  const [nudge, setNudge] = useState(false);

  // 1/1 강의 판 — 「옆으로 넘겨 봐」는 열자마자가 아니라 견본이 화면(아래 바 위쪽)에 들어온 첫 순간에 두 번만 흔든다. 지금 판은 이 칸이 안 돈다.
  useEffect(() => {
    const el = hintEl.current;
    if (!book || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      setNudge(true);
    }, { threshold: 1, rootMargin: "0px 0px -25% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [book]);

  // 「봤다」 — 견본 한 줄 결론이 화면에 절반 넘게 들어온 첫 순간 한 번
  useEffect(() => {
    const el = seenEl.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      funnelPay("sample_view", { at: variant });
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [variant]);

  // (나) 넘김 — 2·3장이 칸 안에 60% 넘게 보이면 장마다 한 번. 점 표시도 같이 옮긴다.
  useEffect(() => {
    const root = track.current;
    if ((variant !== "b" && !book) || !root || typeof IntersectionObserver === "undefined") return;
    const sent = new Set<number>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const n = Number((e.target as HTMLElement).dataset.paySampleSlide) || 1;
        setAt(n);
        if (n > 1 && !sent.has(n)) { sent.add(n); funnelPay("sample_swipe", { at: "b", n }); }
      }
    }, { root, threshold: 0.6 });
    for (const el of Array.from(root.children)) io.observe(el);
    return () => io.disconnect();
  }, [variant]);

  const go = (n: number) => {
    const root = track.current;
    const el = root?.children[n - 1] as HTMLElement | undefined;
    if (root && el) root.scrollTo({ left: el.offsetLeft - root.offsetLeft - 14, behavior: "smooth" });
  };
  const seen = (el: HTMLElement | null) => { seenEl.current = el; };

  let body: ReactNode;
  const track3 = (slides: ReactNode[]) => (
    <>
      <div ref={track} className={styles.track} data-pay-sample-track aria-label="풀이 견본 세 장">
        {slides.map((s, i) => (
          <article key={i} className={styles.slide} data-pay-sample-slide={i + 1} aria-label={`${i + 1} / 3`}>{s}</article>
        ))}
      </div>
      <div className={styles.dots}>
        {[1, 2, 3].map((n) => (
          <button key={n} type="button" className={`${styles.dot} ${at === n ? styles.dotOn : ""}`} aria-label={`견본 ${n}번째 장`} aria-current={at === n} onClick={() => go(n)} />
        ))}
      </div>
    </>
  );
  if (book) {
    // 1/1 강의 판 — 세 장 모두 같은 틀(그림 → 말풍선 → 한 줄 결론 → 흐려지는 두 줄). 4장 → 10장 → 9장 순서·글은 (나) 그대로.
    const say0 = blocker.says[0];
    body = track3([
      <BookPage key="y" no={SAMPLE_YEAR.no} art={bookArt("y", dosa)} say={<Parts parts={SAMPLE_YEAR.say} />} seen={seen}
        oneAttrs={{ "data-pay-sample-seen": "", "data-pay-sample-masked": "" }} one={<Parts parts={SAMPLE_YEAR.oneLine} />}
        more={<><Parts parts={SAMPLE_YEAR.lines} /> <Parts parts={[SAMPLE_YEAR.linesMore]} /></>} />,
      <BookPage key="b" no={10} art={bookArt("b", dosa)} lead="이 말을 자주 해" say={<>“{say0}”</>} bodyAttrs={{ "data-pay-sample-blocker": blocker.from }}
        oneAttrs={{ "data-pay-sample-masked": "" }} one={<><span style={{ whiteSpace: "nowrap" }}><BrushMask em={SAMPLE_BLOCKER_MASK} /> 쪽</span> 사람이야.</>}
        more={<>{blocker.who}. 이런 말도 해 {blocker.says.slice(1).map((t) => `“${t}”`).join(" ")}</>} />,
      <BookPage key="l" no={SAMPLE_LEAK.no} art={bookArt("l", dosa)} say={SAMPLE_LEAK.say} one={SAMPLE_LEAK.oneLine} more={<Parts parts={[SAMPLE_LEAK.scene]} />} />,
    ]);
  } else if (variant === "a") {
    body = (
      <article className={styles.sheet} data-pay-sample-sheet>
        <div className={styles.panel}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.panelArt} src={artSrc(SAMPLE_LEAK.art, dosa)} alt="" loading="lazy" decoding="async" width={780} height={800} />
          <ChapterHead no={SAMPLE_LEAK.no} title={SAMPLE_LEAK.title} part={SAMPLE_LEAK.part} />
          <div className={styles.bubbleWrap}><Bubble text={SAMPLE_LEAK.say} /></div>
        </div>
        <LeakBody seen={seen} />
      </article>
    );
  } else {
    // 12/24 고침1 — 4장(첫 그림의 「네 큰돈 들어오는 해」를 잇는다) → 10장 막은 사람 → 9장 돈이 새는 자리
    const slides: ReactNode[] = [
      <YearSlide seen={seen} />,
      <BlockerSlide b={blocker} />,
      <><ChapterHead no={SAMPLE_LEAK.no} title={SAMPLE_LEAK.title} part={SAMPLE_LEAK.part} compact />
        <div className={styles.bubbleInline}><Bubble text={SAMPLE_LEAK.say} /></div>
        <LeakBody short /></>,
    ];
    body = (
      <>
        <div ref={track} className={styles.track} data-pay-sample-track aria-label="풀이 견본 세 장">
          {slides.map((s, i) => (
            <article key={i} className={styles.slide} data-pay-sample-slide={i + 1} aria-label={`${i + 1} / 3`}>{s}</article>
          ))}
        </div>
        <div className={styles.dots}>
          {[1, 2, 3].map((n) => (
            <button key={n} type="button" className={`${styles.dot} ${at === n ? styles.dotOn : ""}`} aria-label={`견본 ${n}번째 장`} aria-current={at === n} onClick={() => go(n)} />
          ))}
        </div>
      </>
    );
  }

  return (
    <section className={book ? `${styles.sample} ${styles.book}` : styles.sample} data-pay-sample={variant} aria-labelledby="pay-sample-h">
      <SampleHead variant={variant} at={at} {...(book ? { hintRef: (el: HTMLSpanElement | null) => { hintEl.current = el; }, nudge, book } : {})} />
      {body}
      {/* W70 3차 — 견본 세 장은 진짜 것 그대로, 밑 한 줄만 가족판이면 부르는 말로(아이 사주로는…) */}
      {/* 1/1 강의 판 — 이 한 줄은 뺀다(칸 하나에 할 말 하나: 세 장을 보여 주는 칸) */}
      {!book && <p className={styles.foot}>{lead} 어떻게 나올지, <b>결제하면 바로 열려요</b></p>}
    </section>
  );
}
