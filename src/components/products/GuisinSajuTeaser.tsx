"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PillarChart } from "@/components/saju/PillarChart";
import type { ResultView } from "@/lib/saju/result-view";
import type { ChartRow } from "@/lib/saju/teaser";
import type { GuisinReading } from "@/lib/saju/guisin";
import type { GuisinGhostPublic } from "@/lib/saju/guisin-ghosts";
import { GUISIN_REVEAL_TALK } from "@/lib/saju/guisin-reveal-talk";
import { finalGuisinGv, readGuisinGvOverride, type GuisinGv } from "@/lib/saju/guisin-ab";
import { trackGuisinGhostPay, trackGuisinGhostView, type GuisinGvContext } from "@/lib/guisin-track";
import { useFunnelDepth } from "@/lib/funnel-track";
import { formatKRW } from "@/lib/utils";
import styles from "./GuisinSaju.module.css";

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

function MaskedText({ text }: { text: string }) {
  return (
    <>
      {text.split("███").map((part, i) => (
        <span key={i}>
          {i > 0 && <span className={styles.mask} aria-label="잠긴 내용">███</span>}
          {part}
        </span>
      ))}
    </>
  );
}

function EmphasisText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith("**") && part.endsWith("**")
          ? <strong key={i} className={styles.emphasis}>{part.slice(2, -2)}</strong>
          : part,
      )}
    </>
  );
}

/** W35 성격 풀이 끝 → 귀신 칸 다리 글. 한 줄씩 띄워 읽힌다. 넷째 줄(니 탓 아이다)만 금빛. */
const GUISIN_BRIDGE = [
  "바탕은 참 잘 타고났데이.",
  "근데 와 이래 매번 끝에서 미끄러졌노.",
  "다 된 줄 알았던 일, 도장 찍기 직전에 엎어진 게 한두 번이 아이제?",
  "그거 니 탓 아이다.",
  "니 앞에 떡하니 버티고 선 놈이 하나 있데이.",
] as const;
/** 다리 글과 같은 말을 하는 reading 끝 단락(guisin.ts) — 화면에서만 뺀다. */
const BRIDGE_DUP = ["헌데 한 가지가 걸린다.", "니가 모르고 데리고 다니는 게 뭔지"] as const;

/**
 * 무료 결과 끝 귀신 칸 — A(원조식): 「그놈이 누구냐면—」(W35, 전엔 「그 정체가 뭐냐면—」) + 손님 귀신 그림을 어둡게 깔고 가운데 큰 「?」.
 * W36: 그림 위에 귀신 목소리(한 줄)를 보이고, 할매가 받는 말 + 이름은 글자 수만큼 ███ 로 가린다.
 *      그 아래 언제부터 붙었는지 장면 앞부분만 보이고 나머지는 가린다(유료 1편이 푼다).
 * 이름·한자·버릇은 안 보인다(그림 alt 에도 안 넣는다). 그림이 없으면 예전 그림 한 장으로 내려앉는다.
 * B(천기문식 장면 넷)는 2차에서 GhostRevealB 로 이 자리에 끼운다(lib/saju/guisin-ab.ts GUISIN_GV_READY).
 */
function GhostRevealA({ image, ghost }: { image: string | null; ghost?: Pick<GuisinGhostPublic, "line" | "since" | "nameLength"> | null }) {
  const [namePre, namePost] = GUISIN_REVEAL_TALK.name.split("███");
  return (
    <>
      <p className={styles.revealEyebrow}>— 할매가 본 그놈 —</p>
      <h2 id="guisin-reveal" className={styles.revealTitle}>그놈이 누구냐면—</h2>
      {ghost?.line && <p className={styles.ghostVoice} data-guisin-ghost-line>“{ghost.line}”</p>}
      <figure className={styles.revealFigure}>
        <div className={`${styles.revealFrame} ${styles.ghostFrame}`} data-guisin-ghost-frame>
          <Image
            src={image ?? "/products/guisin-saju/guisin_reveal.webp"}
            alt="할매 눈에 걸린 그놈 — 정체는 아직 가려 뒀다"
            fill
            sizes="(max-width: 560px) 78vw, 312px"
            className={`${styles.revealImg} ${styles.ghostDim}`}
          />
          <span className={styles.ghostShade} aria-hidden="true" />
          <span className={styles.ghostQ} aria-hidden="true">?</span>
        </div>
        {ghost?.line ? (
          <figcaption className={`${styles.revealCaption} ${styles.ghostHeard}`}>
            {GUISIN_REVEAL_TALK.heard}<br />
            {namePre}<span className={styles.mask} aria-label="가린 이름" data-guisin-name-mask>{"█".repeat(Math.max(2, ghost.nameLength))}</span>{namePost}
          </figcaption>
        ) : (
          <figcaption className={styles.revealCaption}>
            니 앞길을 막고 선 그놈이다. 이름을 알면 쫓을 것도, 무서울 것도 없제.
          </figcaption>
        )}
      </figure>
      {ghost?.since?.scene && (
        <div className={styles.ghostSince} data-guisin-ghost-since>
          <p className={styles.ghostSinceLead}>{GUISIN_REVEAL_TALK.since}</p>
          <p className={styles.ghostSinceScene}>{ghost.since.scene}</p>
          <p className={styles.ghostSinceMasked}>
            {ghost.since.lead} <span className={styles.mask} aria-label="잠긴 내용">████████</span>…
          </p>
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
  const barRef = useRef<HTMLElement>(null);

  useEffect(() => setMounted(true), []);
  // W53 — 무료 결과 어디까지 봤는지(지점·떠난 자리). 결제 단추 자리는 이미 있는 guisin_ghost_pay(at)가 센다. 자체 DB 전용.
  useFunnelDepth(articleRef, { slug: "guisin-saju", on: !loading && !!reading });
  // W35 — 고정 바(가격)는 잠금 칸(lockSection)에 닿은 뒤부터. 그 전엔 가격이 한 번도 안 보인다(토속 순서: 잠근 뒤에 값).
  //   잠금 칸이 화면에 들어왔거나 이미 지나 위로 올라갔으면 닿은 것, 결과(article)를 벗어나면 다시 숨긴다.
  useEffect(() => {
    const article = articleRef.current;
    const lock = lockRef.current;
    if (!article || !lock) { setShowBar(false); return; }
    let inArticle = false;
    let reachedLock = false;
    const sync = () => setShowBar(inArticle && reachedLock);
    const articleIo = new IntersectionObserver(([entry]) => { inArticle = entry.isIntersecting; sync(); }, { root: null, threshold: 0 });
    const lockIo = new IntersectionObserver(([entry]) => { reachedLock = entry.isIntersecting || entry.boundingClientRect.top < 0; sync(); }, { root: null, threshold: 0 });
    articleIo.observe(article);
    lockIo.observe(lock);
    return () => { articleIo.disconnect(); lockIo.disconnect(); };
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

  return (
    <article ref={articleRef} className={`world-sangun ${styles.result}`} data-guisin-reading>
      <header className={styles.resultHero}>
        <p className={styles.heroEyebrow}>鬼神四柱 · 安道順</p>
        <h1 className={styles.resultTitleTop}>귀신사주</h1>

        <div className={styles.metaWrap}>
          <details className={styles.metaDetails}>
            <summary className={styles.metaSummary}>
              {reading.metaLine} <em>열어서 자세히 보기 ⌄</em>
            </summary>
            <div className={styles.metaBody}>
              {shown.length > 0 && <PillarChart shown={shown} rows={chartRows} />}
              <p className={styles.metaBodyNote}>
                정통 만세력으로 세운 사주팔자{reading.dayPillar ? ` · ${reading.dayPillar}` : ""} · {reading.strengthLabel}
              </p>
            </div>
          </details>
        </div>

        <div className={styles.portraitSm}>
          <div className={styles.portraitSmImgWrap}>
            <Image src="/products/guisin-saju/halmae.webp" alt="안도순 할머니의 흑백 초상" fill sizes="150px" className={styles.portraitSmImg} />
          </div>
        </div>

      </header>

      <section className={styles.spiritSection} aria-labelledby="guisin-spirit">
        <div className={styles.spiritHead}>
          <span className={styles.spiritHanja} aria-hidden="true">魂</span>
          <h2 id="guisin-spirit" className={styles.spiritTitle}>{reading.spiritTitle}</h2>
        </div>
        <p className={styles.spiritLead}>“{reading.lead}”</p>
        <div className={styles.spiritText}>
          {reading.paragraphs.filter((line) => !BRIDGE_DUP.some((head) => line.startsWith(head))).map((line, i) => (
            <p key={i}><EmphasisText text={line} /></p>
          ))}
        </div>
        {/* W35 다리 글(토속 순서: 잘될 사주 → 와 끝에서 미끄러졌노 → 니 탓 아이다 → 버티고 선 놈 → 그놈이 누구냐면—).
            reading 끝의 「막혀 있다」 두 단락과 closing 은 이 말과 겹쳐 화면에서만 뺀다(생성 쪽 guisin.ts 는 그대로). */}
        <div className={styles.bridge} data-guisin-bridge>
          {GUISIN_BRIDGE.map((line, i) => (
            <p key={line} className={i === 3 ? styles.bridgeKey : i === GUISIN_BRIDGE.length - 1 ? styles.bridgeLast : undefined}>{line}</p>
          ))}
        </div>
        <p className={styles.spiritArrow} aria-hidden="true">↓</p>
      </section>

      <section ref={ghostRef} className={styles.revealSection} aria-labelledby="guisin-reveal" data-guisin-ghost-slot data-gv={board.gv}>
        {/* 2차: board.gv === "b" 이면 여기에 <GhostRevealB …/>(천기문식 장면 넷). 지금은 GUISIN_GV_READY 가 A뿐이다. */}
        <GhostRevealA image={reading.ghost?.image ?? null} ghost={reading.ghost ?? null} />
      </section>

      <section ref={lockRef} className={styles.lockSection} aria-labelledby="guisin-locks" data-guisin-lock>
        <div className={styles.lockIntro}>
          <p className={styles.eyebrow}>— 여기서부터 잠김 —</p>
          <h2 id="guisin-locks" className={styles.lockIntroTitle}>다섯 갈래가<br />아직 막혀 있다</h2>
          <p className={styles.lockIntroBody}>
            그놈부터 니 돈, 니 사람, 니가 크게 트이는 때까지 —<br />
            할매가 장부에 다 적어 놨는데 아직 못 본다.
          </p>
        </div>

        <div className={styles.lockList}>
          {reading.locks.map((lock) => (
            <article key={lock.hanja} className={styles.lockCard}>
              <div className={styles.lockTop}>
                <span className={styles.lockHanja} aria-hidden="true">{lock.hanja}</span>
                <h3 className={styles.lockTitle}>{lock.title}</h3>
              </div>
              <p className={styles.lockLine}>{lock.line}</p>
              <p className={styles.maskedLine}>
                <Image src="/products/saju-grade/lock-brass-96.webp" alt="" aria-hidden width={96} height={96} className={styles.inlineLock} />
                <MaskedText text={lock.mask} />
              </p>
            </article>
          ))}
        </div>

        <div className={styles.lockWall} aria-label="잠긴 전체 풀이">
          <div className={styles.wallLines} aria-hidden="true">
            그놈 다루는 법과 달래는 수<br />
            돈이 크게 불어나는 해<br />
            니 곁에 올 귀인의 얼굴<br />
            판이 벌어지는 그해
          </div>
          <div className={styles.wallLabel}>
            <Image src="/products/saju-grade/lock-brass-96.webp" alt="" aria-hidden width={96} height={96} className={styles.wallLockIcon} />
            <p>전체 풀이에서 열립니다</p>
            <small>열 편 · 쉰 두 장</small>
          </div>
        </div>
      </section>

      <section className={styles.tocSection} aria-labelledby="guisin-toc">
        <div className={styles.tocHead}>
          <p className={styles.eyebrow}>— 鬼神四柱 · 목차 —</p>
          <h2 id="guisin-toc" className={styles.lockIntroTitle}>귀신사주 풀이 차례</h2>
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
                {ch.desc && <p className={styles.tocDesc}>{ch.desc}</p>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.offer} aria-label="귀신사주 풀이 구매">
        {/* W34·W35 결제 유도 첫 줄 — 다리 글 「끝에서 미끄러졌노 · 니 탓 아이다」를 다시 받는다(할매 입말). 이름·다루는 법 = 유료 1·2편. */}
        <p className={styles.offerLead} data-guisin-offer-lead>“끝에서 자꾸 미끄러진 거, 니 탓 아이라 캤제.<br />그놈 이름이랑 다루는 법은 이 장부에 다 적어 놨데이.”</p>
        <p className={styles.offerEyebrow}>— 안도순 할매의 생전 사주 풀이 —</p>
        <p className={styles.offerStory}>
          생전 할매가 사람을 직접 마주 보고 사주를 봐 줄 때는<br />
          한 번에 <strong>500,000원</strong>을 받았다.
        </p>
        <div className={styles.offerPriceRow}>
          <span className={styles.offerOld}>대면 1회 <del>{formatKRW(compareAtPrice ?? 500000)}</del></span>
          <span className={styles.offerPrice}>{formatKRW(price)}</span>
          {discount > 0 && <span className={styles.offerPct}>{discount}% ↓</span>}
        </div>
        <p className={styles.offerMeta}>
          귀신사주 풀이 · <strong>열 편 쉰 두 장</strong><br />
          {person ? `${person}님, ` : ""}여기서 멈추지 말고 이어서 볼까요?
        </p>
        <button type="button" onClick={buy("offer")} className={styles.cta} data-guisin-buy data-pay-visible={payInView}>
          이어서 보기 · {formatKRW(price)} <span aria-hidden="true">→</span>
        </button>
        <p className={styles.offerNote}>
          결제가 끝나면 풀이 링크를 이메일로 보내 드립니다.<br />
          한 번만 결제돼요. 매달 빠져나가지 않습니다.
        </p>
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
