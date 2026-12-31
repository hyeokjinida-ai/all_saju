"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PillarChart } from "@/components/saju/PillarChart";
import { ELEMENT_META, type ResultView, type ElementKey } from "@/lib/saju/result-view";
import type { SajuGrade } from "@/lib/saju/grade";
import type { ChartRow } from "@/lib/saju/teaser";
import { formatKRW } from "@/lib/utils";
import { SajuGradePackPicker } from "./SajuGradePackPicker";
import { SajuGradeWebtoon } from "./SajuGradeWebtoon";
import type { FamilyRelation } from "@/lib/saju-grade/family-voice";
import type { GradeResultVariant } from "@/lib/saju-grade/result-variant";
import { gradeUpsellQuote, type GradePackSelection } from "@/lib/saju/grade-upsell";
import { track } from "@/lib/analytics";
import { gradeSharedFlowEnabled } from "@/lib/saju-grade/shared-flow";
import { useFunnelDepth } from "@/lib/funnel-track";
import { isKeptView } from "@/lib/saju-grade/free-keep";
import { useFunnelDwell } from "@/lib/funnel-look";
import type { FunnelBuyAt } from "@/lib/funnel-points";
import styles from "./SajuGrade.module.css";

const REPORT_TOC = [
  ["나를 알아보기", "성격 · 기질 · 장단점"],
  ["타이밍의 기술", "돈이 열리는 시기"],
  ["재물과 직업", "맞는 일과 돈을 지키는 법"],
  ["관계와 연애", "끌리는 인연과 관계의 해법"],
  ["실천 전략", "흉살 대처 · 10년 로드맵"],
];

const PAPER_ELEMENT_TEXT: Record<ElementKey, string> = {
  wood: "#2f6b4a", fire: "#9E3B2E", earth: "#85641c", metal: "#56606c", water: "#36588f",
};

const SECRET_ICONS = [
  "/products/saju-grade/secret-icon-1-day.webp",
  "/products/saju-grade/secret-icon-2-ohaeng.webp",
  "/products/saju-grade/secret-icon-3-sinsal.webp",
  "/products/saju-grade/secret-icon-4-sipsung.webp",
];

function MaskedText({ text }: { text: string }) {
  return <>{text.split("███").map((part, i) => <span key={i}>{i > 0 && <span className={styles.mask} aria-label="잠긴 내용">███</span>}{part}</span>)}</>;
}

function EmphasisText({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={i} className={styles.keyEmphasis}>{part.slice(2, -2)}</strong>
      : part)}</>;
}

function MaskedLine({ text }: { text: string }) {
  return <div className={styles.masked}>
    <p><Image src="/products/saju-grade/lock-seal-96.webp" alt="" aria-hidden width={96} height={96} className={styles.inlineLock} /><MaskedText text={text} /></p>
    <p className="mt-2 text-[10px] text-gold-soft">전체 명식에서 확인 가능</p>
  </div>;
}

function LetterTiles({ shown, focusElements, label = "사주팔자의 지도" }: {
  shown: ResultView["pillars"]; focusElements?: ElementKey[]; label?: string;
}) {
  if (!shown.length) return null;
  return <div className={styles.letters} style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }} aria-label={label}>
    {(["gan", "ji"] as const).flatMap(part => shown.map((p, i) => {
      const el = p[part];
      return <div key={`${part}-${i}`} className={styles.letter} data-active={focusElements ? focusElements.includes(el.element) : undefined}>
        <span className={`font-brush ${styles.letterGlyph}`}>{el.char}</span><span className={styles.letterRead}>{el.read}</span>
      </div>;
    }))}
  </div>;
}

export function SajuGradeTeaser({ grade, loading, name, birthDate, gender, price, compareAtPrice, onBuyClick, payInView,
  pillars, chartRows = [], upsellVariant = false, packSelection = "saju", onPackChange,
  variant = "control", family }: {
  grade: SajuGrade | null; loading: boolean; name: string; birthDate: string;
  /** 사주 주인의 성별 — 웹툰형(v9)에서 성별 반대 도사 컷을 고른다(male→여자 도사, female·미상→남자 도사). */
  gender?: "male" | "female" | "" | null;
  price: number;
  /** at — 누른 단추 자리(W53 이탈 기록). 옛 v6판 단추는 넘기지 않는다 */
  compareAtPrice?: number | null; onBuyClick?: (at?: FunnelBuyAt) => void; payInView: boolean;
  pillars?: ResultView["pillars"] | null; chartRows?: ChartRow[];
  upsellVariant?: boolean; packSelection?: GradePackSelection; onPackChange?: (value: GradePackSelection) => void;
  /** 무료 결과지 판 — control=기존 v6 그래프/카드형, webtoon=웹툰 말풍선형(v9) */
  variant?: GradeResultVariant;
  /** W70 — 가족 카드에서 온 풀이(for=family)만. 웹툰 도사가 부모(식구)에게 말한다. 결제 화면까지 그대로 넘긴다(localStorage). */
  family?: { relation: FamilyRelation | null } | null;
}) {
  const [mounted, setMounted] = useState(false);
  const [barH, setBarH] = useState(0);
  const [showBar, setShowBar] = useState(false);
  // 웹툰형 ⏰ 시계의 마감 — 결과가 열릴 때 한 번 정한다(바가 숨었다 다시 떠도 이어서 흐른다). 새로 열면 다시 3:00:00.
  const [wtDeadline, setWtDeadline] = useState(0);
  const articleRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const resultHeroRef = useRef<HTMLElement>(null);
  const resultTracked = useRef(false);
  // 12/31 ① 이 기기에 남은 무료 결과를 다시 그린 화면 — 「무료 결과 봄」(메타 ViewContent)·지점 닿음을 다시 보내지 않는다.
  const [kept] = useState(isKeptView);
  useEffect(() => {
    const header = resultHeroRef.current;
    if (kept || loading || !grade || !header || resultTracked.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || resultTracked.current) return;
      resultTracked.current = true;
      track("grade_result_view", { slug: "saju-grade", variant });
      observer.disconnect();
    }, { threshold: 0.1 });
    observer.observe(header);
    return () => observer.disconnect();
  }, [kept, loading, grade, variant]);
  // W53 — 웹툰 무료 결과 어디까지 봤는지(지점·컷·떠난 자리). 자체 DB 전용 — 메타로는 안 나간다.
  useFunnelDepth(articleRef, { slug: "saju-grade", on: !kept && variant === "webtoon" && !loading && !!grade, cutAttr: "data-wt-cut" });
  useFunnelDwell(articleRef, { slug: "saju-grade", on: !kept && variant === "webtoon" && !loading && !!grade }); // W61 B3 — 지점마다 보인 초 · 누름
  useEffect(() => {
    setMounted(true);
  }, []);
  useEffect(() => {
    if (variant === "webtoon" && !loading && grade) setWtDeadline(d => d || Date.now() + WT_COUNTDOWN_MS);
  }, [variant, loading, grade]);
  useEffect(() => {
    // 웹툰형: 천기문 v9 실측(2026-12-22) 그대로 — 하단 ⏰ 바는 스크롤 35% 지점부터 뜨고, 그 위로 올리면 숨는다.
    // 천기문 코드: scrollY / (scrollHeight − innerHeight) ≥ 0.35. 천기문 검수하(70,293px)에선 73컷 중 37번째
    // 「시키는 대로만 사는 구조는 잘 안 맞을 수 있어」 칸에서 처음 떴다. (예전: 피그마 119:2처럼 첫 화면부터)
    if (variant === "webtoon") {
      if (loading || !grade) { setShowBar(false); return; }
      const check = () => {
        const range = document.documentElement.scrollHeight - window.innerHeight;
        if (range <= 0) return;
        setShowBar(window.scrollY / range >= WT_BAR_SHOW_AT);
      };
      check();
      window.addEventListener("scroll", check, { passive: true });
      return () => window.removeEventListener("scroll", check);
    }
    const article = articleRef.current;
    if (!article) { setShowBar(false); return; }
    const observer = new IntersectionObserver(([entry]) => setShowBar(entry.isIntersecting), {
      root: null, threshold: 0,
    });
    observer.observe(article);
    return () => observer.disconnect();
  }, [loading, grade, variant]);
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    // 바가 빠질 때 ResizeObserver 가 0을 한 번 더 알린다 — 그 0은 버려서 받침 높이가 출렁이지 않게 한다(웹툰형은 35%에서 뜨고 숨는다).
    const measure = () => { if (bar.offsetHeight > 0) setBarH(bar.offsetHeight); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [mounted, showBar]);

  if (loading) return <p role="status" className="py-8 text-center text-bone-soft">만세력으로 사주를 펼치고 있어요…</p>;
  if (!grade) return <p role="status" className="font-myeongjo py-6 text-center text-[13px] leading-[1.9] text-bone-soft">지금은 무료 유형을 불러오지 못했어요.<br />잠시 뒤 다시 시도해 주세요.</p>;

  const allPillars = (pillars ?? []).slice().reverse();
  const shown = allPillars.filter(p => p.gan.char !== "?");
  const total = grade.ohaeng.reduce((n, o) => n + o.count, 0);
  const person = name || "손님";
  const day = shown.find(p => p.isDay);
  const dayPillar = grade.dayPillar || (day ? `${day.gan.read}${day.ji.read}(${day.gan.char}${day.ji.char}) 일주` : "");
  const discount = compareAtPrice != null && compareAtPrice > price ? Math.round((1 - price / compareAtPrice) * 100) : 0;
  const years = grade.daeunYears ?? [];
  const showUpsell = upsellVariant && !!onPackChange;
  const pack = showUpsell && packSelection === "wealth";
  const quote = gradeUpsellQuote(packSelection);
  const shownPrice = showUpsell ? quote.price : price;
  const shownRegular = showUpsell ? quote.regularTotal : compareAtPrice;
  const shownDiscount = showUpsell ? quote.discountPercent : discount;
  const reportParts = grade.reportParts?.length ? grade.reportParts : REPORT_TOC.map(([title, body], no) => ({
    no, title, solved: [body, grade.lockedToc[no]?.teaser ?? "기질에 맞는 선택과 방향", "생활에서 실천할 방법"],
    locked: grade.lockedToc[no]?.mask ?? "자세한 풀이와 실천 방법은 ███입니다.",
  }));
  const totalItems = reportParts.reduce((sum, part) => sum + part.solved.length, 0);

  const ctaLabel = showUpsell
    ? `${name ? `${name}님 ` : ""}사주 등급${pack ? " + 재물운 함께 받기" : " 전체 풀이"}`
    : `${name ? `${name}님, ` : ""}정통 사주 풀이 열기`;

  return (
    <article ref={articleRef} className={`world-sangun ${styles.page} ${styles.result}`} data-saju-grade={grade.tier} data-grade-upsell={showUpsell ? "variant" : "control"} data-grade-result-variant={variant}>
      {variant === "webtoon" ? (
        <SajuGradeWebtoon
          grade={grade} name={name} birthDate={birthDate} gender={gender} pillars={pillars} chartRows={chartRows}
          heroRef={resultHeroRef} person={person} onBuyClick={at => onBuyClick?.(at)} family={family}
          ctaLabel={ctaLabel}
          offerPrice={shownPrice} offerRegular={shownRegular} offerDiscount={shownDiscount}
        />
      ) : (<>
      <header ref={resultHeroRef} className={styles.resultHero}>
        <Image src="/products/saju-grade/seal-myeong.webp" alt="" aria-hidden width={384} height={384} priority className={styles.seal} />
        <h2 className="font-myeongjo mt-5 text-[20px] font-bold text-bone">{name ? `${name}님의` : "손님의"} 사주 원본 분석</h2>
        {birthDate && <p className={`mt-2 ${styles.note}`}>{birthDate.replaceAll("-", ".")}</p>}
        <p className={`font-myeongjo ${styles.tier}`}>{grade.typeName}</p>
        <h3 className="font-myeongjo mt-3 text-[18px] font-bold leading-[1.8] text-bone">{grade.typeLine || grade.headline}</h3>
        <p className="mt-4 inline-block rounded-full border border-gold-line px-5 py-1.5 text-[16px] text-gold-bright">상위 {grade.rankPercent}%</p>
        {dayPillar && <p className="mt-4 inline-block rounded-full bg-[var(--gold-pale)] px-4 py-2 text-[12px] text-bone-soft">{dayPillar}</p>}
        <p className={`mt-6 ${styles.eyebrow}`}>아래로 <span aria-hidden="true">↓</span></p>
      </header>

      <div className={styles.paperBridge}><span>무료 결과지 · 命式 풀이</span></div>
      <div className={styles.paper}>
        <header className={styles.paperHead}>
          <Image src="/products/saju-grade/seal-myeong.webp" alt="" aria-hidden width={384} height={384} className={styles.paperSeal} />
          <p className={styles.paperKicker}>무료 결과지 · 사주 원본 풀이</p>
          <p className={styles.paperMeta}>{person}{name ? "님" : ""} · {grade.typeName} · 상위 {grade.rankPercent}%</p>
        </header>

        <section className={styles.paperSection} aria-labelledby="grade-chart">
          <p className={styles.paperEyebrow}>— 命 式 —</p>
          <h3 id="grade-chart" className={styles.paperTitle}>사주팔자</h3>
          <p className={`mb-5 mt-2 ${styles.note}`}>천간과 지지 · 오행 · 십성 · 12운성</p>
          {shown.length > 0 && <div className={styles.paperChart}><PillarChart shown={shown} rows={chartRows} /></div>}
          {shown.length > 0 && shown.length < 4 && <p className={`mt-3 ${styles.note}`}>태어난 시각을 몰라 시주를 제외한 {shown.length * 2}글자로 풀이합니다.</p>}
          <div className="mt-6 grid grid-cols-5 gap-2" aria-label="오행 분포">{grade.ohaeng.map(o => <div key={o.key} className="text-center"><p className="font-myeongjo text-[20px]" style={{ color: PAPER_ELEMENT_TEXT[o.key as ElementKey] }}>{o.hanja}</p><p className="mt-1 text-[15px] text-gold-soft">{o.ko}<br />{o.count}개</p><div className={`mt-2 ${styles.bar}`}><div className="h-full" style={{ width: `${total ? o.count / total * 100 : 0}%`, background: ELEMENT_META[o.key as ElementKey]?.bar }} /></div></div>)}</div>
          <h4 className="mt-7 text-[13px] font-semibold text-bone">12신살 · 귀인</h4>
          {grade.sinsal.length > 0 ? <ul className="mt-3 flex flex-wrap gap-2">{grade.sinsal.map(s => <li key={s} className="rounded-full border border-gold-line bg-[var(--gold-pale)] px-3 py-1.5 text-[11px] text-gold-bright">{s}</li>)}</ul> : <p className={`mt-2 ${styles.note}`}>현재 확인된 신살이 없습니다.</p>}
        </section>

        <section className={styles.paperSection} aria-labelledby="grade-potential">
          <p className={styles.paperEyebrow}>— 才 能 —</p>
          <h3 id="grade-potential" className={styles.paperTitle}>타고난 잠재력 — 사주팔자가 가진 값</h3>
          <p className={`mt-3 ${styles.note}`}>위 유형은 사주의 희소성을 헤아린 이름입니다. 아래 여덟 지표는 타고난 재능 점수를 살펴봅니다. 잘 펼칠 재능과 더 돌볼 자리를 함께 읽어보세요.</p>
          <div className={styles.potentials}>{grade.potential.map(p => <div key={p.key}>
            <h4 className="text-[13px] text-bone">{p.label}</h4>
            <div className="mb-2 mt-1 flex flex-wrap items-baseline gap-x-2"><strong className={styles.potentialScore}>{p.score}</strong>{p.percent !== null && <span className="text-[10px] text-gold-soft">상위 {p.percent}%</span>}</div>
            <div role="meter" aria-label={p.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.score} className={styles.bar}><div className={styles.barFill} style={{ width: `${p.score}%` }} /></div>
          </div>)}</div>
          <p className={`mt-6 ${styles.note}`}>점수와 상위 %는 원국의 기운을 바탕으로 한 서비스 성향 지표입니다. 실제 인구 통계나 성공 확률을 뜻하지 않습니다.</p>
        </section>

        <section className={styles.paperSection} aria-labelledby="grade-reasons">
          <p className={styles.paperEyebrow}>이 유형을 가른 자리</p>
          <h3 id="grade-reasons" className={styles.paperTitle}>왜 이 유형인지</h3>
          <ol className="mt-4">{grade.reasons.map((reason, i) => <li key={reason} className={styles.reason}><span className="font-myeongjo shrink-0 text-gold-bright">0{i + 1}</span><p>{reason}</p></li>)}</ol>
          <p className={`mt-5 ${styles.body}`}>{grade.verdict}</p>
          <p className={`mt-3 ${styles.note}`}>{grade.keyline} · 원국 지표 {grade.score}/100</p>
          {grade.tierNote && <p className={styles.paperTierNote}>{grade.tierNote}</p>}
        </section>

        <section className={styles.paperSection} aria-labelledby="grade-star">
          <p className={styles.paperEyebrow}>— 命局星圖 —</p>
          <h3 id="grade-star" className={styles.paperTitle}>{person}{name ? "님" : ""}께 새겨진 사주팔자의 지도</h3>
          <p className={styles.paperLead}>{person}{name ? "님이" : "이"} 타고난 명(命), 이제 첫 장을 엽니다.</p>
          <LetterTiles shown={shown} />
          <p className={styles.starReadBox}><span>사주팔자를 한 문장으로 읽으면</span><EmphasisText text={grade.freeReadings?.[0]?.hook ?? grade.typeLine} /></p>
        </section>

        {(grade.freeReadings ?? []).map(reading => <section key={reading.key} className={styles.paperSection} aria-labelledby={`grade-reading-${reading.key}`}>
          <p className={styles.paperEyebrow}>— {reading.hanja} —</p>
          <h3 id={`grade-reading-${reading.key}`} className={styles.paperTitle}>{reading.title}</h3>
          <p className={styles.paperLead}>{reading.lead}</p>
          <LetterTiles shown={shown} focusElements={reading.focusElements} label={`${reading.title}에 영향을 주는 글자`} />
          {reading.hook && <p className={styles.paperHook}><EmphasisText text={reading.hook} /></p>}
          <div className={styles.paperBodyList}>{reading.paragraphs.map((p, i) => <p key={i} className={styles.paperBody}><EmphasisText text={p} /></p>)}</div>
          <MaskedLine text={reading.mask} />
          <p className={styles.paperChance}>이 조합의 출현 확률 <strong>{reading.chancePercent}%</strong><br /><span>{reading.chanceNote}</span></p>
        </section>)}

        <section className={styles.paperSection} aria-label="전체 명식 분석 잠금">
          <div className={styles.lockedWall}>
            <Image src="/products/saju-grade/lock-wall-b.webp" alt="당신의 다음 3년은 여기서 잠겨 있습니다" width={1026} height={636} sizes="(max-width: 560px) calc(100vw - 48px), 512px" className={styles.lockedWallImage} />
          </div>
          <p className={styles.paperBody}>여기까지 읽으신 내용은 사주팔자만으로 본 결과입니다.{shown.length < 4 && " 태어난 시각을 모르는 경우 시주는 제외합니다."} 유료 전체 풀이에서는 여기에 대운(10년 흐름), 세운(올 한 해의 흐름), 신살, 합과 충을 겹쳐 봅니다.</p>
          <p className={styles.paperBody}>여기까지가 무료로 볼 수 있는 데까지입니다. 돈도, 직업도, 사람도, 시기도 결론은 아직 안 나왔습니다.</p>
        </section>
      </div>

      <p className={styles.darkBridge}>— 여기까지가 무료로 읽는 부분 —</p>
      <section className={styles.resultSection} aria-label="전체 풀이 미리보기">

        <div className={styles.preview}>
          <p className={styles.eyebrow}>{person}{name ? "님" : ""}의 평생 재산 그래프</p>
          <h4 className="font-myeongjo mt-3 text-[22px] font-bold text-bone">시기별 재산 흐름</h4>
          <div className={styles.lockedChart} role="img" aria-label="재산 흐름은 잠금 상태이며, 그래프는 형식 예시입니다">
            <Image src="/products/saju-grade/chart-locked.webp" alt="" aria-hidden width={1026} height={684} sizes="(max-width: 448px) calc(100vw - 76px), 484px" className={styles.chartImage} />
          </div>
          <p className={styles.note}>그래프는 형식 예시입니다 · 실제 금액을 표시한 것이 아닙니다.</p>
          <p className={`font-myeongjo ${styles.checkTitle}`}>+ {grade.typeName} 전용 풀이</p>
          <ul className={styles.checks}>{["30년 뒤 내 자산의 최대 규모", "재산을 두 배로 불리는 분배 전략", "손잡으면 재산이 무너지는 악연", "돈이 따라붙는 투자 성공 시기"].map(t => <li key={t}>{t}</li>)}</ul>
        </div>
        <div className={styles.preview}>
          <Image src="/products/saju-grade/daeun-emblem.webp" alt="" aria-hidden width={128} height={128} className={styles.cardCrest} />
          <p className={styles.eyebrow}>{person}{name ? "님" : ""}의 대운주기는</p>
          <h4 className="font-myeongjo mt-3 text-[22px] font-bold text-bone">나의 대운 흐름</h4>
          <ol className={styles.timeline} aria-label={years.length ? "실제 대운 시작 연도, 상세 풀이 잠금" : "대운 연도와 풀이 잠금"}>
            {(years.length ? years.map(y => `${y}년`) : ["잠금", "잠금", "잠금", "잠금"]).map((label, i) => <li key={i}>{label}<Image src="/products/saju-grade/lock-brass-96.webp" alt="" aria-hidden width={96} height={96} className={styles.timelineLock} /></li>)}
          </ol>
          <p className={styles.note}>{years.length ? "만세력에서 확인한 대운 시작 연도입니다. 상세 흐름은 전체 풀이에서 열립니다." : "대운 시작 연도가 확인되지 않아 연도와 흐름을 표시하지 않습니다."}</p>
          <p className={`font-myeongjo ${styles.checkTitle}`}>+ {grade.typeName} 전용 풀이</p>
          <ul className={styles.checks}>{["취업운이 열리는 절호의 시기", "결혼하기 좋은 시기", "무엇을 해도 풀리는 행운의 시기", "크게 다칠 수 있는 사고 시기"].map(t => <li key={t}>{t}</li>)}</ul>
        </div>
      </section>

      <section className={`${styles.resultSection} pb-8`} aria-label="유형 판정관의 한마디">
        <div className={styles.comic} style={{ minHeight: 420 }}>
          <Image src="/products/saju-grade/judge.webp" alt="별빛이 피어나는 사주 두루마리에 금빛 인장을 내리는 젊은 도사" width={800} height={1000} sizes="(max-width: 448px) calc(100vw - 40px), 408px" className={styles.comicImage} />
          <div className="relative space-y-5 px-4 py-6">
            <p className="text-[10px] tracking-[.15em] text-bone-soft">유형 판정관 · 명운록</p>
            {grade.bubbles.map((b, i) => <p key={i} className={`font-myeongjo ${styles.bubble} ${i % 2 ? styles.bubbleRight : ""}`}>{b.text}</p>)}
          </div>
        </div>
      </section>

      </>)}

      {variant !== "webtoon" && (<>
      <section className={styles.proposal} aria-labelledby="grade-secrets">
        <p className={`font-myeongjo ${styles.eyebrow}`}>— 명운록의 마지막 제안 —</p>
        <h3 id="grade-secrets" className={`font-myeongjo mt-5 ${styles.resultTitle}`}>{person}{name ? "님" : ""} 사주엔<br />4가지 비밀이 잠겨 있습니다</h3>
        <ol className={styles.secretGrid}>{(grade.secrets ?? ["일간의 의미", "오행의 작용", "신살의 발현", "십성의 흐름"]).map((t, i) => <li key={t}><button type="button" onClick={() => onBuyClick?.()} className={`${styles.secretTile} w-full h-full`}><Image src={SECRET_ICONS[i % SECRET_ICONS.length]} alt="" aria-hidden width={128} height={128} className={styles.secretIcon} /><span className={styles.secretNo}>0{i + 1}</span><span>{t}</span></button></li>)}</ol>
        <p className={`mt-5 ${styles.body}`}>이 네 가지가 만드는 이야기는 모두 세 편입니다.<br />1편은 앞부분만 보셨고, 2편과 3편은 한 줄도 못 보셨습니다.</p>
        <div className={styles.proposalOffer}>
          <p className={styles.body}>사주에서 큰 기회는 보통 십 년에 한 번씩 돌아옵니다. 이번 기회를 놓치면 다음은 십 년 뒤입니다.</p>
          <p className={styles.timerPill}>1회 구매 · 결제 확인 후 해금</p>
          <p className={`mt-4 ${styles.body}`}><strong className="text-[24px] text-gold-bright">{formatKRW(shownPrice)}</strong> · 부가세 포함</p>
          <button type="button" onClick={() => onBuyClick?.()} className={`mt-4 ${styles.cta}`}>
            {ctaLabel} <span aria-hidden="true">→</span></button>
        </div>
      </section>

      <section aria-label="전체 풀이 구매" className={styles.offer} data-pay-visible={payInView}>
        {showUpsell ? <SajuGradePackPicker selection={packSelection} onChange={onPackChange!} name={name} onBuy={onBuyClick} /> : <>
        <p className={styles.offerBadge}>1회 결제 · 확인 후 전체 열람</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[13px]">
          {discount > 0 && <><span className="text-gold-soft">정가 <del>{formatKRW(compareAtPrice!)}</del></span><span aria-hidden="true">→</span></>}
        </div>
        <p className={`mt-2 ${styles.offerPrice}`}>{formatKRW(price)}</p>
        <p className={`mt-4 ${styles.body}`}>{gradeSharedFlowEnabled() ? "원국에 바탕을 둔 5부 15장 풀이와 실천 방법" : "원국에 바탕을 둔 다섯 장의 풀이와 실천 방법"}</p>
        <button type="button" onClick={() => onBuyClick?.()} className={`mt-6 ${styles.cta}`}>{name ? `${name}님, ` : ""}정통 사주 풀이 열기 <span aria-hidden="true">→</span></button>
        <p className={`mt-5 ${styles.note}`}>무료로 본 건 유형까지 — 돈·직업·연애·흉살 대처는 전체 풀이에서 열립니다.</p>
        </>}
      </section>
      </>)}

      {variant !== "webtoon" && (
      <section className={styles.resultSection} aria-labelledby="grade-toc">
        <p className={styles.eyebrow}>심층 리포트 · 다섯 파트</p>
        <h2 id="grade-toc" className={`font-myeongjo ${styles.resultTitle}`}>{person}{name ? "님만" : "만"}을 위한 {gradeSharedFlowEnabled() ? "15장의 리포트" : "다섯 장의 리포트"}</h2>
        <p className={`mt-3 ${styles.body}`}>이 사주 조합은 전체의 상위 {grade.rankPercent}% 구간에 해당합니다</p>
        <p className={styles.tocHeadBadge}>{totalItems}개 항목 · 5개 파트</p>
        <div className={styles.tocList}>{reportParts.map((part, i) => <div key={part.no} className={styles.tocPart}>
          <button type="button" onClick={() => onBuyClick?.()} className={`${styles.tocSummary} w-full text-left`} aria-label={`${part.title} 잠금 해제 안내`}>
            <span className={styles.tocNo}>{part.no}.</span>
            <span className={styles.tocPartTitle}>{part.title}</span>
            <span className={styles.tocCount}>{i === 0 ? 2 : 0} / {part.solved.length}</span>
            <span className={styles.tocArrow} aria-hidden="true">→</span>
          </button>
          <div className={styles.tocBody}>
            <ul>{part.solved.map((line, j) => <li key={line} className={`${styles.tocItem} ${i === 0 && j < 2 ? styles.tocItemOpen : styles.tocItemLock}`}><span>{line}</span></li>)}</ul>
            <p className={styles.tocLockedLine}><MaskedText text={part.locked} /></p>
          </div>
        </div>)}</div>
        <div className={styles.tocFoot}>
          <p className={styles.tocFootText}>리포트 해금 <strong>2 / {totalItems}</strong> 항목</p>
          <div className={styles.tocBar} role="progressbar" aria-label="리포트 해금" aria-valuemin={0} aria-valuemax={totalItems} aria-valuenow={2}><div className={styles.tocBarFill} style={{ width: `${2 / totalItems * 100}%` }} /></div>
          <p className={styles.tocFootText}>전체 풀이를 열면 {totalItems}개 항목 모두 열립니다</p>
        </div>
      </section>
      )}

      {/* 웹툰형: 바 자리 받침은 결과가 떠 있는 동안 늘 둔다 — 바가 35%에서 뜨고 숨을 때 페이지 길이가 출렁이지 않게. */}
      {mounted && variant === "webtoon" && !loading && grade && createPortal(<>
        <div aria-hidden="true" data-saju-sticky-spacer style={{ height: barH }} />
        {showBar && <aside ref={barRef} className={`world-sangun ${styles.wtStickyBar}`} aria-label="사주 등급 전체풀이 보기 고정바" data-saju-sticky="webtoon-v112">
          <button type="button" onClick={() => onBuyClick?.("bar")} className={styles.wtStickyPill} data-webtoon-sticky>
            <span aria-hidden="true">⏰</span>&nbsp;<WtCountdown deadline={wtDeadline} />&nbsp;· 사주 등급 전체풀이 보기
          </button>
        </aside>}
      </>, document.body)}
      {mounted && variant !== "webtoon" && showBar && createPortal(<>
        <div aria-hidden="true" data-saju-sticky-spacer style={{ height: barH }} />
        <aside ref={barRef} className={`world-sangun ${styles.stickyBuy}`} aria-label="전체 풀이 구매 고정바" data-saju-sticky={showUpsell ? packSelection : "single"}>
          <div className={styles.stickyTimer}>1회 구매 · 결제 확인 전 잠금 유지</div>
          <div className={styles.stickyRow}>
            <div className={styles.stickyPrice}>
              {shownRegular != null && shownRegular > shownPrice && <del>{formatKRW(shownRegular)}</del>}
              <strong>{formatKRW(shownPrice)}</strong>
              {shownDiscount > 0 && <em>{shownDiscount}%↓</em>}
            </div>
            <button type="button" onClick={() => onBuyClick?.()}
              className={styles.stickyBtn}>{showUpsell ? pack ? "재물운 함께 받기" : "사주 등급 전체 풀이" : "지금 받기"} <span aria-hidden="true">→</span></button>
          </div>
        </aside>
      </>, document.body)}
    </article>
  );
}

/** 천기문 v9 실측: 바는 스크롤 35% 지점부터. */
const WT_BAR_SHOW_AT = 0.35;
/** 천기문 v9 실측: 결과를 열 때마다 3:00:00부터 다시 센다(저장하지 않음 — 새로고침하면 다시 3시간). */
const WT_COUNTDOWN_MS = 3 * 3600 * 1000;

/** 웹툰형 고정바 카운트다운 — 마감은 결과가 열릴 때 부모가 정한다. */
function WtCountdown({ deadline }: { deadline: number }) {
  const [left, setLeft] = useState(() => Math.max(0, Math.round(((deadline || Date.now() + WT_COUNTDOWN_MS) - Date.now()) / 1000)));
  useEffect(() => {
    const end = deadline || Date.now() + WT_COUNTDOWN_MS;
    const tick = () => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  const hh = String(Math.floor(left / 3600)).padStart(2, "0");
  const mm = String(Math.floor((left % 3600) / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return <span className={styles.wtStickyPillClock} data-wt-countdown>{`${hh}:${mm}:${ss}`}</span>;
}
