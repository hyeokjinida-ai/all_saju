"use client";

import Image from "next/image";
import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { PillarChart } from "@/components/saju/PillarChart";
import type { ResultView } from "@/lib/saju/result-view";
import type { ChartRow } from "@/lib/saju/teaser";
import type { GuisinReading } from "@/lib/saju/guisin";
import type { GuisinGhostPublic } from "@/lib/saju/guisin-ghosts";
import { GUISIN_BRIDGE_LINES, GUISIN_FREE_TALK, GUISIN_REVEAL_TALK, GUISIN_STORY_TALK, GUISIN_TOC_SHORT } from "@/lib/saju/guisin-reveal-talk";
import { finalGuisinGv, readGuisinGvOverride, type GuisinGv } from "@/lib/saju/guisin-ab";
import { trackGuisinGhostPay, trackGuisinGhostView, type GuisinGvContext } from "@/lib/guisin-track";
import { useFunnelDepth } from "@/lib/funnel-track";
import { useFunnelDwell } from "@/lib/funnel-look";
import { formatKRW } from "@/lib/utils";
import styles from "./GuisinSaju.module.css";

// ─────────────────────────────────────────────────────────────────────────────
// W55(12/23 형님 「원조순서대로」) — 무료 결과 순서: ① 할매 얼굴 + 「○○야. 니 참 잘 타고났데이.」
//   ② 낡은 장부 종이 「니 넋에 박힌 결」(추켜세움 셋 → 붉은 「근데 …제?」) ③ 「그거 니 탓 아이다 … 그놈이 누구냐면—」
//   ④ 귀신 그림 화면 가득 + 귀신 목소리 + 「이놈 이름은 ██」 ⑤ 막고 선 자리 셋(돈·사람·때) + 붙은 날
//      → 장부를 손으로 덮은 그림 + 「이놈 이름 들어보기」(12/23 형님 ㄱㄱ)
//   ⑥ 유료 차례 열 편(12/24 다 펼친다) → 할매 한마디 + 값 + 결제 단추. 값은 ⑥에서 처음 보이고, 고정 바는 ⑤를 지난 뒤부터.
//   시안: D:\saju_funnel_1222\귀신_새순서_시안\s2.html · 전체2.png. 가린 자리의 답은 유료 입력값(guisin-prompt.ts)에 같은 값으로 들어간다.
// ─────────────────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
// 아래 GUISIN_SAMPLE 의 열람 수·누적 구매·닉네임·후기는 화면에 박아 둔 고정값이다.
// 2026-12-22 형님 결정: 「샘플」 글자·배지·안내 문구를 떼고 후기·접속자 칸을 보이게 한다(내용은 그대로).
// 값을 바꿀 때는 이 표 한 곳만 고친다(data-guisin-sample 은 화면에 안 보이는 표시용 속성).
// ─────────────────────────────────────────────────────────────────────────────
const GUISIN_SAMPLE = {
  liveViewers: 12,
  todayViews: 284,
  totalBuyers: 8216,
  liveRows: [
    { name: "김○선", type: "물길을 거스르는 사람", when: "방금" },
    { name: "이○훈", type: "흙을 뚫고 올라오는 사람", when: "1분 전" },
    { name: "박○아", type: "꺼지지 않는 등불 같은 사람", when: "2분 전" },
  ],
  reviews: [
    {
      title: "무료에서 멈출 뻔했는데 액운 파트 보고 결제함",
      stars: 5,
      when: "2일 전",
      who: "이○진 · 34세 여 · 직장인",
      pay: "카카오페이 결제 인증",
      paragraphs: [
        "다른 데서 사주 봤을 때는 뻔한 말만 해서 돈 아깝다고 생각했는데, 여기는 무료로 보여 주는 ‘니 넋에 박힌 결’부터 읽는데 자꾸 웃기고 맞는 소리라 끝까지 봤음.",
        "니 발목 잡은 그놈 파트에서 ‘남한테 기대는 걸 못 견뎌 하면서 정작 혼자 다 짊어진다’는 부분에서 멈칫했음. 완전 내 얘기라서.",
      ],
      tags: ["#액운파트", "#무료에서멈출뻔"],
    },
    {
      title: "사투리라 웃다가 뒤통수 맞았다",
      stars: 5,
      when: "4일 전",
      who: "박○호 · 41세 남 · 자영업",
      pay: "네이버페이 결제 인증",
      paragraphs: [
        "할매 말투가 너무 웃겨서 ‘이거 그냥 재미로 보는 건가’ 했는데, 돈 파트 읽고 표정 굳었음.",
        "장사 시작하고 몇 년째 돈이 새는 자리가 있었는데, 풀이에 적힌 시기랑 그때 내가 무리하게 벌인 일이 딱 겹쳤다.",
      ],
      tags: ["#자영업", "#돈파트"],
    },
    {
      title: "나가야 할 때를 이렇게 콕 집어 줄 줄은",
      stars: 5,
      when: "1주일 전",
      who: "최○민 · 29세 여 · 취업 준비",
      pay: "토스페이 결제 인증",
      paragraphs: [
        "이직 고민 중이었는데 ‘버텨야 할 때와 나가야 할 때’가 나눠서 적혀 있어서 그대로 메모해 뒀음.",
        "무료 결과지만 ‘빠진 기운’ 얘기할 때부터 이미 반쯤 믿고 있었고, 전체 풀이 열길 잘한 것 같다.",
      ],
      tags: ["#이직", "#타이밍"],
    },
    {
      title: "연애 얘기가 제일 소름 돋았음",
      stars: 5,
      when: "3일 전",
      who: "윤○정 · 31세 여 · 솔로",
      pay: "카카오페이 결제 인증",
      paragraphs: [
        "솔로인 게 마음에 걸려서 그런지 ‘니 곁에 올 사람’ 파트를 제일 꼼꼼히 읽었음.",
        "인연이 들어오는 때랑 조심하라고 한 사람의 유형이, 그동안 나를 힘들게 했던 사람들이랑 너무 비슷해서 소름.",
      ],
      tags: ["#니사람", "#귀인"],
    },
    {
      title: "할매한테 혼나는 기분인데 기분은 안 나쁨",
      stars: 4,
      when: "5일 전",
      who: "정○우 · 37세 남 · 직장인",
      pay: "토스페이 결제 인증",
      paragraphs: [
        "무료 풀이 분량이 꽤 돼서 ‘이걸 돈 내고 봐야 하나’ 싶었는데, 잠긴 부분 미리보기 보니까 못 참겠더라.",
        "전체는 분량이 진짜 많다. 읽다가 중간에 좀 쉬긴 했어도 황금기 파트는 두 번 읽었음.",
      ],
      tags: ["#황금기", "#분량많음"],
    },
  ],
} as const;

/** 후기 칸 요약 별점 — 위 표의 후기 별점 평균(소수 한 자리). */
export const GUISIN_REVIEW_AVG = (GUISIN_SAMPLE.reviews.reduce((n, r) => n + r.stars, 0) / GUISIN_SAMPLE.reviews.length).toFixed(1);

/** 받침 있으면 「아」, 없으면 「야」 — 사주 등급 웹툰(SajuGradeWebtoon)과 같은 방식. 한글이 아니면 받침 없음으로 본다. */
function hasBatchim(word: string) {
  const ch = word.charCodeAt(word.length - 1);
  if (ch < 0xac00 || ch > 0xd7a3) return false;
  return (ch - 0xac00) % 28 !== 0;
}

/** 한 줄씩 끊어 쓴 할매 말(\n) — 줄마다 한 덩어리(display:block)로 놓는다. 뜻 단위로 끊은 줄이 좁은 화면에서 또 꺾이는지 캡처 검사가 [data-ln] 높이로 잰다. */
function Lines({ text }: { text: string }) {
  return <>{text.split("\n").map((line, i) => <span key={i} className={styles.ln} data-ln>{line}</span>)}</>;
}

/** 붉은 종이 가장자리 결 — 잡음으로 테두리를 흔드는 SVG 필터 셋(조각마다 돌려 쓴다). 결과 화면에 한 번만 깐다. */
function TornPaperDefs() {
  const cut = (id: string, seed: number) => (
    <filter id={id} x="-6%" y="-25%" width="112%" height="150%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.035 0.42" numOctaves={3} seed={seed} result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale={7} xChannelSelector="R" yChannelSelector="G" />
    </filter>
  );
  return (
    <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute", width: 0, height: 0 }}>
      <defs>{cut("guisin-torn-a", 3)}{cut("guisin-torn-b", 11)}{cut("guisin-torn-c", 23)}</defs>
    </svg>
  );
}
/** 붉은 종이 가장자리 세 가지 — 조각마다 돌려 쓴다(찢어 붙인 종이처럼). */
const SEAL_CUT = [styles.sealCutA, styles.sealCutB, styles.sealCutC];
/**
 * 붉은 종이 가림 — 글자는 응답에 없고 글자 수만 온다(칸 안의 「█」는 투명). 가장자리를 거칠게 오려 글자 위에 종이를 붙인 것처럼.
 * 이름과 붙은 날에만 쓴다. 돈·사람·때는 흐린 채움말(SeatBlur). 다섯 글자 넘는 이름은 네 칸씩 조각 내 붙인다.
 */
function Seal({ len, label, attr }: { len: number; label: string; attr?: Record<string, string | boolean> }) {
  const n = Math.max(2, len);
  const pieces: number[] = [];
  if (n <= 5) pieces.push(n);
  else for (let i = 0; i < n; i += 4) pieces.push(Math.min(4, n - i));
  return (
    <span className={styles.sealWrap} role="img" aria-label={label} {...attr}>
      {pieces.map((k, i) => (
        <Fragment key={i}>
          {i > 0 && "\u200b"}
          <span className={styles.sealPiece}>
            <span className={`${styles.seal} ${SEAL_CUT[(i + n) % SEAL_CUT.length]}`} style={{ "--n": k } as CSSProperties}>{"█".repeat(k)}</span>
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/**
 * ④ 귀신 그림 칸(A판) — 그림을 화면 가득 깔고 귀신 목소리 한 줄, 아래에 「이놈 이름은 ██」.
 * 「?」와 어두운 덮개는 뺐다(W55). 그림 자리·목소리 줄 자리는 귀신마다 다르다(ghost.frame — 얼굴·손을 글자가 안 덮게).
 * 이름·한자·버릇은 안 보인다(그림 alt 에도 안 넣는다).
 * B(천기문식 장면 넷)는 2차에서 이 자리에 끼운다(lib/saju/guisin-ab.ts GUISIN_GV_READY).
 */
function GhostRevealA({ ghost }: { ghost: Pick<GuisinGhostPublic, "image" | "line" | "nameLength" | "frame"> }) {
  const [namePre] = GUISIN_REVEAL_TALK.name.split("███");
  const voiceTop = ghost.frame?.voice !== "bottom";
  return (
    <>
      <Image
        src={ghost.image}
        alt="할매 눈에 걸린 그놈 — 이름은 아직 가려 뒀다"
        fill
        sizes="(max-width: 560px) 100vw, 560px"
        className={styles.ghostImg}
        style={{ objectPosition: ghost.frame?.pos ?? "50% 40%",
          ...(ghost.frame?.zoom ? { transform: `scale(${ghost.frame.zoom.scale})`, transformOrigin: ghost.frame.zoom.origin } : {}) }}
        data-guisin-ghost-frame
      />
      <span className={voiceTop ? styles.ghostShadeTop : styles.ghostShadeBottom} aria-hidden="true" />
      {voiceTop && <p className={`${styles.ghostVoice} ${styles.ghostVoiceTop}`} data-guisin-ghost-line>“{ghost.line}”</p>}
      <div className={styles.ghostFoot}>
        {!voiceTop && <p className={styles.ghostVoice} data-guisin-ghost-line>“{ghost.line}”</p>}
        <p className={styles.ghostHeard}>{GUISIN_REVEAL_TALK.heard}</p>
        <h2 id="guisin-reveal" className={styles.ghostName} style={{ "--name-n": Math.max(2, ghost.nameLength) } as CSSProperties}>
          {namePre}<Seal len={ghost.nameLength} label="가린 이름" attr={{ "data-guisin-name-mask": true }} />
        </h2>
      </div>
    </>
  );
}

/** 돈·사람·때 가림 — 결제창과 같은 흐림. 깔린 글자는 채움말이고 진짜 답은 응답에도 없다. 앞뒤 따옴표·문장부호와 한 덩이로 묶어 줄이 안 갈린다. */
function SeatBlur({ fill, label, before = "", after = "" }: { fill: string; label: string; before?: string; after?: string }) {
  return <span className={styles.sealPiece}>{before}<i className={styles.payBlur} role="img" aria-label={label} data-guisin-seat-blur>{fill}</i>{after}</span>;
}

/** 가림 앞뒤 말 — 따옴표·문장부호는 가림에 바로 붙이고(줄 앞에 「”」가 떨어지지 않게), 한두 글자 첫 낱말은 다음 낱말과 묶는다. */
function SeatLine({ pre, fill, post, label }: { pre: string; fill: string; post: string; label: string }) {
  const open = /[“"‘(]$/.test(pre) ? pre.slice(-1) : "";
  const head = open ? pre.slice(0, -1) : `${pre} `;
  const close = post.match(/^[”"’),.?!]+/)?.[0] ?? "";
  const tail = (close ? post.slice(close.length) : ` ${post}`).replace(/^(\s*\S{1,2}) /, "$1\u00a0");
  return <>{head}<SeatBlur fill={fill} label={label} before={open} after={close} />{tail}</>;
}

/** 가린 답이 유료 몇 편에 있는지 — 장부 쪽수처럼 오른쪽 아래 작은 붉은 글씨 */
function ChapterNote({ no }: { no: number }) {
  return <span className={styles.chapterNote} data-guisin-chapter-note={no}>{GUISIN_STORY_TALK.inChapter(no)}</span>;
}

/** ⑤ 막고 선 자리 셋 — 앞말은 읽히고 끝 핵심만 흐리게 가린다. 「때」는 할매 달력 ★ 해가 있을 때만(없으면 줄을 뺀다). */
function GhostSeats({ ghost }: { ghost: Pick<GuisinGhostPublic, "seats" | "since"> }) {
  const { money, people, time } = ghost.seats;
  return (
    <>
      <h2 id="guisin-seats" className={styles.seatsTitle}>
        {GUISIN_FREE_TALK.seatsHead}<br /><span className={styles.red}>{time ? GUISIN_FREE_TALK.seatsHeadRed : GUISIN_FREE_TALK.seatsHeadRed.replace(/셋$/, "둘")}</span>
      </h2>
      <dl className={styles.seatList}>
        <div className={styles.seatRow} data-guisin-seat="money">
          <dt>돈</dt>
          <dd><SeatLine pre={money.pre} fill={money.fill ?? "요럴 때마다"} post={money.post} label="가린 말" /><ChapterNote no={3} /></dd>
        </div>
        <div className={styles.seatRow} data-guisin-seat="people">
          <dt>사람</dt>
          <dd><SeatLine pre={people.pre} fill={people.fill ?? "요래 하는"} post={people.post} label="가린 말" /><ChapterNote no={8} /></dd>
        </div>
        {time && (
          <div className={styles.seatRow} data-guisin-seat="time">
            <dt>때</dt>
            <dd>{time} <SeatBlur before="20" fill="○○" label="가린 해" after="년" /><ChapterNote no={10} /></dd>
          </div>
        )}
      </dl>
      {/* 「붙은 날」은 막고 선 자리(돈·사람·때)와 다른 이야기라 목록 밖 따로 쪽지로 뗀다 */}
      {ghost.since?.scene && (
        <div className={styles.sinceSlip} data-guisin-ghost-since>
          <p className={styles.sinceHead}>{GUISIN_REVEAL_TALK.since}</p>
          <p className={styles.sinceText}>{ghost.since.scene} {ghost.since.lead} <Seal len={5} label="가린 말" /><ChapterNote no={1} /></p>
        </div>
      )}
    </>
  );
}

export function GuisinSajuTeaser({
  reading,
  loading,
  name,
  price,
  compareAtPrice,
  onBuyClick,
  payInView,
  pillars,
  chartRows = [],
  gv = null,
}: {
  reading: GuisinReading | null;
  loading: boolean;
  name?: string;
  price: number;
  compareAtPrice?: number | null;
  onBuyClick?: () => void;
  payInView: boolean;
  pillars?: ResultView["pillars"] | null;
  chartRows?: ChartRow[];
  /** 서버가 결과 열쇠로 정한 판(W24). ?gv= 덮어쓰기는 여기서 읽는다. */
  gv?: GuisinGv | null;
}) {
  const [mounted, setMounted] = useState(false);
  const [override] = useState<GuisinGv | null>(() => (typeof window === "undefined" ? null : readGuisinGvOverride(window.location.search)));
  const board = finalGuisinGv(gv, override);
  const ghostId = reading?.ghost?.id ?? "none";
  const abCtx: GuisinGvContext = { gv: board.gv, ghost: ghostId, forced: board.forced };
  const ghostRef = useRef<HTMLElement>(null);
  const ghostSeen = useRef(false);
  useEffect(() => {
    const el = ghostRef.current;
    if (!el || ghostSeen.current) return;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || ghostSeen.current) return;
      ghostSeen.current = true;
      trackGuisinGhostView({ gv: board.gv, ghost: ghostId, forced: board.forced });
      io.disconnect();
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [loading, reading, board.gv, board.forced, ghostId]);
  /** 결제로 가는 단추 — 어느 자리에서 눌렀는지 판 값과 같이 남긴다 */
  const buy = (at: string, via: "button" | "mosaic" = "button") => () => {
    trackGuisinGhostPay(abCtx, via, at);
    onBuyClick?.();
  };
  const [barH, setBarH] = useState(0);
  const [showBar, setShowBar] = useState(false);
  const articleRef = useRef<HTMLElement>(null);
  const lockRef = useRef<HTMLElement>(null);
  const tocRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLElement>(null);

  useEffect(() => setMounted(true), []);
  // W53 — 무료 결과 어디까지 봤는지(지점·떠난 자리). 결제 단추 자리는 이미 있는 guisin_ghost_pay(at)가 센다. 자체 DB 전용.
  useFunnelDepth(articleRef, { slug: "guisin-saju", on: !loading && !!reading });
  useFunnelDwell(articleRef, { slug: "guisin-saju", on: !loading && !!reading }); // W61 B3 — 지점마다 보인 초 · 누름
  // W55 — 고정 바(가격)는 막고 선 자리 셋(⑤)을 다 지나 위로 올라간 뒤부터. 그 전엔 가격이 한 번도 안 보인다(원조 순서: 가린 뒤에 값).
  //   귀신이 없어 ⑤가 없으면 차례(⑥)에 닿은 뒤부터. 큰 결제 단추가 화면에 있을 때와 결과(article)를 벗어나면 숨긴다.
  useEffect(() => {
    const article = articleRef.current;
    const lock = lockRef.current;
    const toc = tocRef.current;
    const gate = lock ?? toc;
    if (!article || !gate) { setShowBar(false); return; }
    // 교차 관찰(IntersectionObserver)은 칸 아래 → 위로 한 번에 건너뛰면(맨 위로 가기) 안 불려서 바가 남는다 — 스크롤마다 자리를 잰다.
    let raf = 0;
    const check = () => {
      raf = 0;
      const a = article.getBoundingClientRect();
      const g = gate.getBoundingClientRect();
      const inArticle = a.bottom > 0 && a.top < window.innerHeight;
      const passed = lock ? g.bottom <= 0 : g.top < window.innerHeight;
      // 큰 결제 단추가 화면에 있으면 바를 숨긴다 — 바가 단추를 반쯤 가렸다(12/23 대장)
      const bigBtnOnScreen = Array.from(article.querySelectorAll<HTMLElement>("button[data-guisin-buy], button[data-guisin-hook-buy]")).some((b) => {
        const r = b.getBoundingClientRect();
        return r.bottom > 0 && r.top < window.innerHeight;
      });
      setShowBar(inArticle && passed && !bigBtnOnScreen);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [loading, reading]);
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const measure = () => setBarH(bar.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [mounted, showBar]);

  if (loading) {
    return <p role="status" className="py-8 text-center text-bone-soft">할매가 사주를 꺼내 보고 있습니더…</p>;
  }
  if (!reading) {
    return (
      <p role="status" className="font-myeongjo py-6 text-center text-[13px] leading-[1.9] text-bone-soft">
        지금은 무료 풀이를 불러오지 못했어요.<br />잠시 뒤 다시 시도해 주세요.
      </p>
    );
  }

  const person = (name ?? reading.name ?? "").trim();
  const discount = compareAtPrice != null && compareAtPrice > price ? Math.round((1 - price / compareAtPrice) * 100) : 0;
  const allPillars = (pillars ?? []).slice().reverse();
  const shown = allPillars.filter((p) => p.gan.char !== "?");
  const ghost = reading.ghost;
  const call = person ? `${person}${hasBatchim(person) ? "아" : "야"}.` : "";

  return (
    <article ref={articleRef} className={`world-sangun ${styles.result}`} data-guisin-reading>
      <TornPaperDefs />
      {/* ① 할매 얼굴 + 부르는 말. 생일 줄을 누르면 명식이 펼쳐진다. */}
      <header className={styles.sHero}>
        <Image src="/products/guisin-saju/halmae.webp" alt="안도순 할머니" fill priority sizes="(max-width: 560px) 100vw, 560px" className={styles.sHeroImg} />
        <span className={styles.sHeroShade} aria-hidden="true" />
        <div className={styles.sHeroText}>
          <h1 className={styles.sHeroCall}>
            {call && <>{call}<br /></>}니 참<br /><span className={styles.gold}>{GUISIN_FREE_TALK.hero}</span>
          </h1>
          <details className={styles.metaDetails}>
            <summary className={styles.metaSummary}>
              {reading.metaLine} <em>명식 펼쳐 보기 ⌄</em>
            </summary>
            <div className={styles.metaBody}>
              {shown.length > 0 && <PillarChart shown={shown} rows={chartRows} />}
              <p className={styles.metaBodyNote}>
                정통 만세력으로 세운 사주팔자{reading.dayPillar ? ` · ${reading.dayPillar}` : ""} · {reading.strengthLabel}
              </p>
            </div>
          </details>
        </div>
      </header>

      {/* ② 낡은 장부 종이 — 손님 사주에서 나온 추켜세우는 말 셋 → 귀신마다 다른 붉은 「근데 …제?」 */}
      <section className={styles.sPaper} aria-labelledby="guisin-spirit">
        <h2 id="guisin-spirit" className={styles.paperTitle}>{reading.spiritTitle}</h2>
        <div className={styles.paperPraise}>
          {reading.paragraphs.map((line, i) => <p key={i}><Lines text={line} /></p>)}
        </div>
        {ghost?.sting && (
          <>
            <span className={styles.paperRule} aria-hidden="true" />
            <p className={styles.paperSting} data-guisin-sting><Lines text={ghost.sting} /></p>
            {ghost.sting2 && <p className={styles.paperSting2}><Lines text={ghost.sting2} /></p>}
          </>
        )}
      </section>

      {/* ③ 귀신마다 다른 장면 → 니 탓 아이다 → 등 뒤 → 그놈이 누구냐면— (옛 저장 응답은 공통 넉 줄) */}
      <section className={`${styles.sBridge} ${ghost?.bridge ? styles.sBridgeStory : ""}`} aria-label="그놈이 누구냐면" data-guisin-bridge>
        {ghost?.bridge ? (
          <>
            <p><Lines text={ghost.bridge.open} /></p>
            <p className={styles.gold}><Lines text={GUISIN_STORY_TALK.gold} /></p>
            <p className={styles.red}><Lines text={ghost.bridge.red} /></p>
            <p className={styles.gold}><Lines text={GUISIN_STORY_TALK.notYourFault} /></p>
            <p><Lines text={ghost.bridge.back} /></p>
            <p className={styles.bridgeLast}><Lines text={GUISIN_STORY_TALK.whoIsIt} /></p>
          </>
        ) : GUISIN_BRIDGE_LINES.map((line, i) => (
          <p key={line} className={i === 1 ? styles.gold : i === 2 ? styles.red : i === GUISIN_BRIDGE_LINES.length - 1 ? styles.bridgeLast : undefined}><Lines text={line} /></p>
        ))}
      </section>

      {/* ④ 귀신 그림 화면 가득 — 이름은 가린다 */}
      {ghost && (
        <section ref={ghostRef} className={styles.sGhost} aria-labelledby="guisin-reveal" data-guisin-ghost-slot data-gv={board.gv}>
          {/* 2차: board.gv === "b" 이면 여기에 <GhostRevealB …/>(천기문식 장면 넷). 지금은 GUISIN_GV_READY 가 A뿐이다. */}
          <GhostRevealA ghost={ghost} />
        </section>
      )}

      {/* 와 하필 니한테 붙었노 — 이름 가림 바로 아래 */}
      {ghost?.why && (
        <section className={styles.sWhy} aria-labelledby="guisin-why" data-guisin-why>
          <h2 id="guisin-why" className={styles.whyHead}>{GUISIN_STORY_TALK.whyHead}</h2>
          <p><Lines text={ghost.why.lead} /></p>
          <p className={styles.red}><Lines text={ghost.why.red} /></p>
        </section>
      )}

      {/* ⑤ 막고 선 자리 셋 + 붙은 날 */}
      {ghost?.seats && (
        <section ref={lockRef} className={styles.sSeats} aria-labelledby="guisin-seats" data-guisin-lock>
          <GhostSeats ghost={ghost} />
          {/* 12/23 형님 「통이미지」 — 이름을 가려 둔 바로 그 자리에 단추(값은 안 적는다, 같은 결제 시트가 열린다). 고정 바는 이 칸을 지난 뒤부터. */}
          <div className={styles.nameHook} data-guisin-hook>
            <div className={styles.sceneImg} aria-hidden="true">
              <Image src="/products/guisin-saju/scene_name_ledger.webp" alt="" fill sizes="(max-width: 560px) 100vw, 560px" />
            </div>
            <div className={styles.nameBody}>
              <p className={styles.sOfferLead}><Lines text={GUISIN_FREE_TALK.name} /></p>
              <button type="button" onClick={buy("name")} className={styles.nameBtn} data-guisin-hook-buy>
                이놈 이름 들어보기 <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ⑥ 유료 차례 → 할매 한마디 + 값 + 결제 단추(값은 여기서 처음 보인다) */}
      <section ref={tocRef} className={styles.tocSection} aria-labelledby="guisin-toc">
        <div className={styles.tocHead}>
          <h2 id="guisin-toc" className={styles.tocTitleMain}>귀신사주 풀이 차례</h2>
          <p className={styles.tocBadge}>총 {reading.totalPages}장 · {reading.chapters.length}편</p>
        </div>
        <ol className={styles.tocList}>
          {reading.chapters.map((ch) => (
            <li key={ch.no} className={styles.tocItem}>
              <span className={styles.tocNo}>{String(ch.no).padStart(2, "0")}</span>
              <div className={styles.tocBody}>
                <div className={styles.tocTop}>
                  <span className={styles.tocTitle}>{ch.title}</span>
                  <span className={styles.tocPages}><em>{ch.pages}</em>장</span>
                </div>
                {(GUISIN_TOC_SHORT[ch.no] ?? ch.desc) && <p className={styles.tocDesc}>{GUISIN_TOC_SHORT[ch.no] ?? ch.desc}</p>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.sOffer} aria-label="귀신사주 풀이 구매">
        <div className={styles.sceneImg} aria-hidden="true">
          <Image src="/products/guisin-saju/scene_two_shadows.webp" alt="" fill sizes="(max-width: 560px) 100vw, 560px" />
        </div>
        <div className={styles.sOfferBody}>
          <p className={styles.sOfferLead} data-guisin-offer-lead><Lines text={GUISIN_FREE_TALK.offer} /></p>
          <p className={styles.sOfferMeta}>열 편 · 쉰두 장<br />결제하면 이 화면에서 바로 열려요</p>
          <p className={styles.sOfferAnchor}>생전 할매 대면 풀이 1회 <del>{formatKRW(compareAtPrice ?? 500000)}</del></p>
          <p className={styles.sOfferPrice}>
            {formatKRW(price)}
            {discount > 0 && <span className={styles.offerPct}>{discount}% ↓</span>}
          </p>
          <button type="button" onClick={buy("offer")} className={styles.cta} data-guisin-buy data-pay-visible={payInView}>
            이어서 보기 · {formatKRW(price)} <span aria-hidden="true">→</span>
          </button>
          <p className={styles.offerNote}>한 번만 결제돼요. 매달 빠져나가지 않습니다.</p>
        </div>
      </section>

      <section className={styles.proofSection} aria-label="지금 풀이를 보는 분들" data-guisin-sample="proof">
        <div className={styles.liveBox} data-guisin-sample="live">
          <p className={styles.liveHead}>
            <span className={styles.liveDot} aria-hidden="true" />
            지금 {GUISIN_SAMPLE.liveViewers}명이 함께 풀이를 보고 있습니더
          </p>
          <p className={styles.liveMeta}>
            오늘 {GUISIN_SAMPLE.todayViews}명 열람 · 누적 {GUISIN_SAMPLE.totalBuyers.toLocaleString("ko-KR")}명 구매
          </p>
          <ul className={styles.liveRows}>
            {GUISIN_SAMPLE.liveRows.map((row) => (
              <li key={row.name} className={styles.liveRow}>
                <span className={styles.liveAvatar} aria-hidden="true">{row.name[0]}</span>
                <span className={styles.liveName}>{row.name}님 · {row.type}</span>
                <span className={styles.liveNow}>● {row.when}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className={styles.proofLines}>
          <p>✓ 누적 {GUISIN_SAMPLE.totalBuyers.toLocaleString("ko-KR")}명이 할매 풀이를 받았습니더</p>
        </div>
      </section>

      <section className={styles.reviewSection} aria-labelledby="guisin-reviews" data-guisin-sample="reviews">
        <h2 id="guisin-reviews" className={styles.reviewTitle}>전체 풀이를 먼저 열어본 분들의 후기</h2>
        {/* W34 — 요약 별점은 아래 후기 별점 평균 그대로(5·5·5·5·4 → 4.8). 전엔 5.0 고정이라 한 화면에서 숫자가 갈렸다. */}
        <p className={styles.reviewBadge}>★★★★★ {GUISIN_REVIEW_AVG} · 후기 {GUISIN_SAMPLE.reviews.length}건</p>
        {GUISIN_SAMPLE.reviews.map((review) => (
          <article key={review.title} className={styles.reviewCard}>
            <div className={styles.reviewTop}>
              <h3 className={styles.reviewCardTitle}>{review.title}</h3>
              <span className={styles.reviewStars} aria-label={`5점 만점에 ${review.stars}점`}>
                {"★".repeat(review.stars)}{"☆".repeat(5 - review.stars)}
                <span className={styles.reviewWhen}>{review.when}</span>
              </span>
            </div>
            <p className={styles.reviewWho}>{review.who}</p>
            <p className={styles.reviewPay}>✓ {review.pay}</p>
            {review.paragraphs.map((p) => (
              <p key={p} className={styles.reviewBody}>{p}</p>
            ))}
            <ul className={styles.reviewTags}>
              {review.tags.map((t) => <li key={t} className={styles.reviewTag}>{t}</li>)}
            </ul>
          </article>
        ))}
      </section>

      <section className={styles.offer} aria-label="귀신사주 풀이 구매">
        <p className={styles.offerEyebrow}>— 鬼神四柱 · 安道順 —</p>
        <div className={styles.offerPriceRow}>
          <span className={styles.offerOld}>대면 1회 <del>{formatKRW(compareAtPrice ?? 500000)}</del></span>
          <span className={styles.offerPrice}>{formatKRW(price)}</span>
          {discount > 0 && <span className={styles.offerPct}>{discount}% ↓</span>}
        </div>
        <p className={styles.offerMeta}>
          {person ? `${person}님, ` : ""}할매가 적어 둔 열 편 쉰 두 장<br />
          <strong>이어서 보기</strong>를 누르면 결제 화면이 열립니다.
        </p>
        <button type="button" onClick={buy("offer2")} className={styles.cta} data-guisin-buy>
          이어서 보기 · {formatKRW(price)} <span aria-hidden="true">→</span>
        </button>
        <p className={styles.offerNote}>※ 무료로 보신 ‘니 넋에 박힌 결’까지는 여기서 끝입니다.</p>
      </section>

      <footer className={styles.foot}>
        <a href="/legal/refund-policy">환불 안내 자세히 →</a>
        <p className={styles.note}>
          안도순 할머니는 명운록의 창작 캐릭터입니다. 이 풀이는 만세력 계산을 바탕으로 한 참고용
          콘텐츠이며, 의학적·법률적·재정적 결정을 대신하지 않습니다.
        </p>
      </footer>

      {mounted && showBar && createPortal(
        <>
          <div aria-hidden="true" style={{ height: barH }} />
          <aside ref={barRef} className={`world-sangun ${styles.stickyBuy}`} aria-label="귀신사주 풀이 구매 고정바" data-guisin-sticky="sample">
            <div className={styles.stickyRow}>
              <div className={styles.stickyPrice}>
                {compareAtPrice != null && compareAtPrice > price && <del>{formatKRW(compareAtPrice)}</del>}
                <strong>{formatKRW(price)}</strong>
                {discount > 0 && <em>{discount}%↓ · 귀신사주 풀이</em>}
              </div>
              <button type="button" onClick={buy("sticky")} className={styles.stickyBtn}>
                이어서 보기 <span aria-hidden="true">→</span>
              </button>
            </div>
          </aside>
        </>,
        document.body,
      )}
    </article>
  );
}
