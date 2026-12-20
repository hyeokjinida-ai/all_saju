"use client";

import Image from "next/image";
import { PillarChart } from "@/components/saju/PillarChart";
import { ELEMENT_META, type ResultView, type ElementKey } from "@/lib/saju/result-view";
import type { SajuGrade } from "@/lib/saju/grade";
import type { ChartRow } from "@/lib/saju/teaser";
import { formatKRW } from "@/lib/utils";
import { SajuGradeLadder } from "./SajuGradeLadder";
import styles from "./SajuGrade.module.css";

const REPORT_TOC = [
  ["나를 알아보기", "성격 · 기질 · 장단점"],
  ["타이밍의 기술", "돈이 열리는 시기"],
  ["재물과 직업", "맞는 일과 돈을 지키는 법"],
  ["관계와 연애", "끌리는 인연과 관계의 해법"],
  ["실천 전략", "흉살 대처 · 10년 로드맵"],
];

const PAPER_ELEMENT_TEXT: Record<ElementKey, string> = {
  wood: "#2f6b4a", fire: "#9c3f2a", earth: "#85641c", metal: "#56606c", water: "#36588f",
};

function MaskedText({ text }: { text: string }) {
  return <>{text.split("███").map((part, i) => <span key={i}>{i > 0 && <span className={styles.mask} aria-label="잠긴 내용">███</span>}{part}</span>)}</>;
}

function MaskedLine({ text }: { text: string }) {
  return <div className={styles.masked}>
    <p><span aria-hidden="true">🔒 </span><MaskedText text={text} /></p>
    <p className="mt-2 text-[10px] text-gold-soft">전체 명식에서 확인 가능</p>
  </div>;
}

function LockedLine({ text }: { text: string }) {
  return <div className={styles.lockLine}>
    <p><span aria-hidden="true">🔒 </span><MaskedText text={text} /></p>
    <p className={styles.lockNote}>유료 전체 풀이에서 확인</p>
  </div>;
}

export function SajuGradeTeaser({ grade, loading, name, birthDate, price, compareAtPrice, onBuyClick, payInView,
  pillars, chartRows = [] }: {
  grade: SajuGrade | null; loading: boolean; name: string; birthDate: string; price: number;
  compareAtPrice?: number | null; onBuyClick?: () => void; payInView: boolean;
  pillars?: ResultView["pillars"] | null; chartRows?: ChartRow[];
}) {
  if (loading) return <p role="status" className="py-8 text-center text-bone-soft">만세력으로 당신의 사주를 펼치고 있어요…</p>;
  if (!grade) return <p role="status" className="font-myeongjo py-6 text-center text-[13px] leading-[1.9] text-bone-soft">지금은 무료 등급을 불러오지 못했어요.<br />잠시 뒤 다시 시도해 주세요.</p>;

  const allPillars = (pillars ?? []).slice().reverse();
  const shown = allPillars.filter(p => p.gan.char !== "?");
  const letters = allPillars.flatMap(p => [p.gan, p.ji]);
  const total = grade.ohaeng.reduce((n, o) => n + o.count, 0);
  const person = name || "당신";
  const day = shown.find(p => p.isDay);
  const dayPillar = grade.dayPillar || (day ? `${day.gan.read}${day.ji.read}(${day.gan.char}${day.ji.char}) 일주` : "");
  const discount = compareAtPrice != null && compareAtPrice > price ? Math.round((1 - price / compareAtPrice) * 100) : 0;
  const years = grade.daeunYears ?? [];

  return (
    <article className={`world-sangun ${styles.page} ${styles.result}`} data-saju-grade={grade.tier}>
      <header className={styles.resultHero}>
        <span className={`font-brush ${styles.seal}`} aria-hidden="true">命</span>
        <h2 className="font-myeongjo mt-5 text-[20px] font-bold text-bone">{name ? `${name}님의` : "당신의"} 사주 원본 분석</h2>
        {birthDate && <p className={`mt-2 ${styles.note}`}>{birthDate.replaceAll("-", ".")}</p>}
        <p className={`font-myeongjo ${styles.tier}`}>{grade.gradeLabel}</p>
        <p className="font-myeongjo mt-3 text-[27px] text-bone">{grade.animal} <span className="px-1 text-gold-soft">·</span> {grade.hanja}</p>
        <p className="mt-4 inline-block rounded-full border border-gold-line px-5 py-1.5 text-[16px] text-gold-bright">상위 {grade.rankPercent}%</p>
        <h3 className="font-myeongjo mt-7 text-[18px] font-bold leading-[1.8] text-bone">{grade.headline}</h3>
        {dayPillar && <p className="mt-5 inline-block rounded-full bg-white/[.06] px-4 py-2 text-[12px] text-[#cabc9e]">{dayPillar}</p>}
        <p className={`mt-6 ${styles.eyebrow}`}>아래로 <span aria-hidden="true">↓</span></p>
      </header>

      <div className={styles.paperBridge}><span>무료 결과지 · 命式 풀이</span></div>
      <div className={styles.paper}>
        <header className={styles.paperHead}>
          <span className={`font-brush ${styles.paperSeal}`} aria-hidden="true">命</span>
          <p className={styles.paperKicker}>무료 결과지 · 사주 원본 풀이</p>
          <p className={styles.paperMeta}>{person}{name ? "님" : ""} · {grade.gradeLabel} {grade.animal} · 상위 {grade.rankPercent}%</p>
        </header>

        <section className={styles.paperSection} aria-labelledby="grade-chart">
          <p className={styles.paperEyebrow}>— 命 式 —</p>
          <h3 id="grade-chart" className={styles.paperTitle}>사주팔자</h3>
          <p className={`mb-5 mt-2 ${styles.note}`}>천간과 지지 · 오행 · 십성 · 12운성</p>
          {shown.length > 0 && <PillarChart shown={shown} rows={chartRows} />}
          {shown.length > 0 && shown.length < 4 && <p className={`mt-3 ${styles.note}`}>태어난 시각을 몰라 시주를 제외한 {shown.length * 2}글자로 풀이합니다.</p>}
          <div className="mt-6 grid grid-cols-5 gap-2" aria-label="오행 분포">{grade.ohaeng.map(o => <div key={o.key} className="text-center"><p className="font-myeongjo text-[18px]" style={{ color: PAPER_ELEMENT_TEXT[o.key as ElementKey] }}>{o.hanja}</p><p className="mt-1 text-[15px] text-gold-soft">{o.ko}<br />{o.count}개</p><div className={`mt-2 ${styles.bar}`}><div className="h-full" style={{ width: `${total ? o.count / total * 100 : 0}%`, background: ELEMENT_META[o.key as ElementKey]?.bar }} /></div></div>)}</div>
          <h4 className="mt-7 text-[13px] font-semibold text-bone">12신살 · 귀인</h4>
          {grade.sinsal.length > 0 ? <ul className="mt-3 flex flex-wrap gap-2">{grade.sinsal.map(s => <li key={s} className="rounded-full border border-gold-line bg-[#c4a66c0a] px-3 py-1.5 text-[11px] text-gold-bright">{s}</li>)}</ul> : <p className={`mt-2 ${styles.note}`}>현재 확인된 신살이 없습니다.</p>}
        </section>

        <section className={styles.paperSection} aria-labelledby="grade-potential">
          <p className={styles.paperEyebrow}>— 才 能 —</p>
          <h3 id="grade-potential" className={styles.paperTitle}>당신이 타고난 잠재력</h3>
          <div className={styles.potentials}>{grade.potential.map(p => <div key={p.key}>
            <h4 className="text-[13px] text-bone">{p.label}</h4>
            <div className="mb-2 mt-1 flex flex-wrap items-baseline gap-x-2"><strong className={styles.potentialScore}>{p.score}</strong><span className="text-[10px] text-gold-soft">상위 {p.percent}%</span></div>
            <div role="meter" aria-label={p.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.score} className={styles.bar}><div className={styles.barFill} style={{ width: `${p.score}%` }} /></div>
          </div>)}</div>
          <p className={`mt-6 ${styles.note}`}>점수와 상위 %는 원국의 기운을 바탕으로 한 서비스 성향 지표입니다. 실제 인구 통계나 성공 확률을 뜻하지 않습니다.</p>
        </section>

        <section className={styles.paperSection} aria-labelledby="grade-reasons">
          <p className={styles.paperEyebrow}>당신의 등급을 가른 자리</p>
          <h3 id="grade-reasons" className={styles.paperTitle}>왜 이 등급인지</h3>
          <ol className="mt-4">{grade.reasons.map((reason, i) => <li key={reason} className={styles.reason}><span className="font-myeongjo shrink-0 text-gold-bright">0{i + 1}</span><p>{reason}</p></li>)}</ol>
          <p className={`mt-5 ${styles.body}`}>{grade.verdict}</p>
          <p className={`mt-3 ${styles.note}`}>{grade.keyline} · 원국 지표 {grade.score}/100</p>
          {grade.tierNote && <p className={styles.paperTierNote}>{grade.tierNote}</p>}
        </section>

        {(grade.freeReadings ?? []).map(reading => <section key={reading.key} className={styles.paperSection} aria-labelledby={`grade-reading-${reading.key}`}>
          <p className={styles.paperEyebrow}>— {reading.hanja} —</p>
          <h3 id={`grade-reading-${reading.key}`} className={styles.paperTitle}>{reading.title}</h3>
          <p className={styles.paperLead}>{reading.lead}</p>
          {letters.length > 0 && <div className={styles.letters} aria-label={`${reading.title}에 영향을 주는 글자`}>
            {letters.map((g, i) => <div key={i} className={styles.letter} data-active={g.char !== "?" && reading.focusElements.includes(g.element)}>
              <span className={`font-brush ${styles.letterGlyph}`}>{g.char}</span><span className={styles.letterRead}>{g.char === "?" ? "미상" : g.read}</span>
            </div>)}
          </div>}
          {reading.hook && <p className={styles.paperHook}>{reading.hook}</p>}
          <div className="space-y-3">{reading.paragraphs.map((p, i) => <p key={i} className={styles.paperBody}>{p}</p>)}</div>
          <MaskedLine text={reading.mask} />
        </section>)}

        <section className={styles.paperSection} aria-label="전체 명식 분석 잠금">
          <div className={styles.lockedWall}>
            <div className={styles.blurLines} aria-hidden="true">대운과 세운이 만나는 자리<br />재물 직업 관계의 흐름<br />합과 충에 숨은 전환점<br />내 기운을 살리는 선택</div>
            <div className={`font-myeongjo ${styles.wallLabel}`}><span aria-hidden="true">🔒</span><p>전체 명식 분석에서<br />확인할 수 있습니다</p></div>
          </div>
          <p className={styles.paperBody}>지금까지 읽으신 내용은 당신의 사주팔자 여덟 글자로 본 결과입니다.{shown.length < 4 && " 태어난 시각을 모르는 경우 시주는 제외합니다."} 실제 분석에서는 여기에 대운(10년 주기 흐름), 세운(올해의 흐름), 신살, 합·충의 역학 관계를 겹쳐 봅니다.</p>
          <p className={styles.paperBody}>지금 보신 것은 당신이라는 설계도의 표지 한 장입니다.</p>
        </section>
      </div>

      <p className={styles.darkBridge}>— 여기까지가 무료로 읽는 부분 —</p>
      <section className={styles.resultSection} aria-label="전체 풀이 미리보기">

        <div className={styles.preview}>
          <p className={styles.eyebrow}>🔒 전체 풀이 미리보기</p>
          <h4 className="font-myeongjo mt-3 text-[22px] font-bold text-bone">시기별 재산 흐름</h4>
          <div className={styles.lockedChart} aria-label="재산 흐름은 잠금 상태이며, 그래프는 형식 예시입니다">
            <svg viewBox="0 0 280 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 95 L45 70 L90 80 L135 40 L180 57 L225 25 L280 38" fill="none" stroke="#d7b86c" strokeWidth="3" /></svg>
            <span className={styles.lockBadge}>🔒 흐름 분석 잠금</span>
          </div>
          <p className={styles.note}>그래프 형식 예시 · 실제 재산 수치를 표시한 것이 아닙니다.</p>
          <p className="font-myeongjo mt-5 text-[15px] text-gold-bright">+ {grade.archetype || `${grade.animal}형`} 전용 풀이</p>
          <ul className={styles.checks}>{["재물 기운이 힘을 얻는 시기", "돈이 새기 쉬운 선택과 관계", "내 기질에 맞는 일과 보상", "기회를 준비하는 생활 습관"].map(t => <li key={t}>{t}</li>)}</ul>
        </div>
        <div className={styles.preview}>
          <p className={styles.eyebrow}>🔒 전체 풀이 미리보기</p>
          <h4 className="font-myeongjo mt-3 text-[22px] font-bold text-bone">나의 대운 흐름</h4>
          <ol className={styles.timeline} aria-label={years.length ? "실제 대운 시작 연도, 상세 풀이 잠금" : "대운 연도와 풀이 잠금"}>
            {(years.length ? years.map(y => `${y}년`) : ["잠금", "잠금", "잠금", "잠금"]).map((label, i) => <li key={i}>{label}<span className="mt-3 block text-[13px]" aria-hidden="true">🔒</span></li>)}
          </ol>
          <p className={styles.note}>{years.length ? "만세력에서 확인한 대운 시작 연도입니다. 상세 흐름은 전체 풀이에서 열립니다." : "대운 시작 연도가 확인되지 않아 연도와 흐름을 표시하지 않습니다."}</p>
          <ul className={styles.checks}>{["10년마다 바뀌는 삶의 중심", "대운과 올해의 기운이 만나는 자리", "관계와 직업의 전환점", "앞으로의 10년을 준비하는 순서"].map(t => <li key={t}>{t}</li>)}</ul>
        </div>
      </section>

      <section className={`${styles.resultSection} pb-8`} aria-label="등급 판정관의 한마디">
        <div className={styles.comic} style={{ minHeight: 420 }}>
          <Image src="/products/saju-grade/judge.webp" alt="별빛이 피어나는 사주 두루마리에 금빛 인장을 내리는 젊은 도사" width={800} height={1000} sizes="(max-width: 448px) calc(100vw - 40px), 408px" className={styles.comicImage} />
          <div className="relative space-y-5 px-4 py-6">
            <p className="text-[10px] tracking-[.15em] text-[#e1d1af]">등급 판정관 · 명운록</p>
            {grade.bubbles.map((b, i) => <p key={i} className={`font-myeongjo ${styles.bubble} ${i % 2 ? styles.bubbleRight : ""}`}>{b.text}</p>)}
          </div>
        </div>
      </section>

      {!!grade.variables?.length && <section className={styles.resultSection} aria-labelledby="grade-variables">
        <p className={styles.eyebrow}>지금 이 사주에서 가장 갈리는 3가지 변수</p>
        <h3 id="grade-variables" className={`font-myeongjo ${styles.resultTitle}`}>등급을 가르는<br />세 갈림길</h3>
        <ol className={styles.variables}>{grade.variables.map(v => <li key={v.no} className={styles.variable}>
          <div className={styles.variableHead}><span className={`font-myeongjo ${styles.variableNo}`}>{String(v.no).padStart(2, "0")}</span><span className={styles.variableTag}>{v.tag}</span></div>
          <h4 className={`font-myeongjo ${styles.variableTitle}`}>{v.title}</h4>
          <p className={styles.variableBody}>{v.body}</p>
          <LockedLine text={v.locked} />
        </li>)}</ol>
      </section>}

      {!!grade.pivots?.length && <section className={styles.resultSection} aria-labelledby="grade-pivots">
        <p className={styles.eyebrow}>모르고 지나치면 손해 보는 시점</p>
        <h3 id="grade-pivots" className={`font-myeongjo ${styles.resultTitle}`}>이 시점을 지나치면<br />같은 10년을<br />두 번 손해 봅니다</h3>
        <ol className={styles.pivots}>{grade.pivots.map((p, i) => <li key={`${p.kind}-${i}`} className={styles.pivot} data-kind={p.kind}>
          <p className={`font-myeongjo ${styles.pivotWhen}`}>{p.when}</p>
          <h4 className={styles.pivotTitle}>{p.title}</h4>
          <p className={styles.pivotBody}>{p.body}</p>
          <LockedLine text={p.locked} />
        </li>)}</ol>
      </section>}

      {grade.reportParts?.length ? <section className={styles.resultSection} aria-labelledby="grade-parts">
        <p className={styles.eyebrow}>5파트 전체 풀이 미리보기</p>
        <h3 id="grade-parts" className={`font-myeongjo ${styles.resultTitle}`}>각 파트가<br />당신 사주의 무엇을 풀어주는가</h3>
        <ol start={0} className={styles.parts}>{grade.reportParts.map(p => <li key={p.no} className={styles.part}>
          <div className={styles.partHead}><span className={`font-myeongjo ${styles.partNo}`}>{p.no}.</span><h4 className={styles.partTitle}>{p.title}</h4><span className={styles.partLock}>🔒 잠금</span></div>
          <p className={styles.partHook}>{p.hook}</p>
          <ul className={styles.partSolved}>{p.solved.map(line => <li key={line}>{line}</li>)}</ul>
          <LockedLine text={p.locked} />
        </li>)}</ol>
        <p className="mt-6 text-center text-[11px] leading-[1.9] text-gold-soft">리포트 해금 <strong className="text-gold-bright">0 / 5</strong> 항목<br />구매 시 전체 해금</p>
      </section> : <section className={`mt-8 ${styles.resultSection}`} aria-labelledby="grade-toc">
        <p className={styles.eyebrow}>전체 풀이에 담긴 이야기</p>
        <h3 id="grade-toc" className={`font-myeongjo ${styles.resultTitle}`}>5파트 리포트 목차</h3>
        <ol start={0} className={`mt-5 ${styles.toc}`}>{REPORT_TOC.map(([title, body], i) => <li key={title}><span className={`font-myeongjo ${styles.tocNumber}`}>{i}.</span><div className="flex-1"><h4 className="text-[15px] text-bone">{title}</h4><p className={`mt-1 ${styles.note}`}>{body}</p></div><span className="self-center text-[10px] text-gold-soft">🔒 잠금</span></li>)}</ol>
        <p className="mt-6 text-center text-[11px] leading-[1.9] text-gold-soft">리포트 해금 <strong className="text-gold-bright">0 / 5</strong> 항목<br />구매 시 전체 해금</p>
      </section>}

      <section className={`${styles.resultSection} text-center`} aria-labelledby="grade-secrets">
        <p className={`font-myeongjo ${styles.eyebrow}`}>— 명운록의 마지막 제안 —</p>
        <h3 id="grade-secrets" className={`font-myeongjo mt-5 ${styles.resultTitle}`}>{person}{name ? "님" : "의"} 사주엔<br />4가지 비밀이 잠겨 있습니다</h3>
        <ol className={`${styles.secrets} text-left`}>{(grade.secrets ?? ["일간의 의미", "오행의 작용", "신살의 발현", "십성의 흐름"]).map(t => <li key={t}><span className="flex-1">{t}</span><span aria-label="잠금">🔒</span></li>)}</ol>
        <p className={`mt-5 ${styles.body}`}>이 4가지로 총 3개 이야기.<br />1개 이야기의 일부를 읽으셨습니다.</p>
      </section>

      <section aria-label="전체 풀이 구매" className={styles.offer} data-pay-visible={payInView}>
        <p className={styles.eyebrow}>등급 다음, 내 삶에 쓰는 법</p>
        <h3 className={`font-myeongjo ${styles.resultTitle}`}>내 사주 전체 풀이</h3>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[13px]">
          {discount > 0 && <><span className="text-gold-soft">정가 <del>{formatKRW(compareAtPrice!)}</del></span><span aria-hidden="true">→</span></>}
          {discount > 0 && <strong className="rounded-sm bg-[#d4af5726] px-2 py-1 text-gold-bright">{discount}% ↓</strong>}
        </div>
        <p className={`mt-2 ${styles.offerPrice}`}>{formatKRW(price)}</p>
        <button type="button" onClick={onBuyClick} className={`mt-6 ${styles.cta}`}>내 사주 전체 풀이 열기 <span aria-hidden="true">→</span></button>
        <p className={`mt-5 ${styles.note}`}>무료로 본 건 등급까지 — 돈·직업·연애·흉살 대처는 유료 풀이에서 열립니다.</p>
      </section>

      <section className={styles.resultSection} aria-labelledby="grade-my-step">
        <p className={styles.eyebrow}>七 等 級</p>
        <h3 id="grade-my-step" className={`font-myeongjo ${styles.resultTitle}`}>일곱 칸 중, 나의 자리</h3>
        <SajuGradeLadder mine={grade.tier} />
        <p className={`mt-5 ${styles.note}`}>등급은 기운의 강점과 보완점을 살피는 출발점입니다.<br />사람의 가치나 삶의 성패를 정하지 않습니다.</p>
      </section>
    </article>
  );
}
