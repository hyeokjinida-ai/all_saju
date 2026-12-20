"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PillarChart } from "@/components/saju/PillarChart";
import { ELEMENT_META, type ResultView, type ElementKey } from "@/lib/saju/result-view";
import type { SajuGrade } from "@/lib/saju/grade";
import type { ChartRow } from "@/lib/saju/teaser";
import { formatKRW } from "@/lib/utils";
import { SajuGradePackPicker } from "./SajuGradePackPicker";
import { GRADE_PACK_NOTICE, gradeUpsellQuote, type GradePackSelection } from "@/lib/saju/grade-upsell";
import styles from "./SajuGrade.module.css";

// ─────────────────────────────────────────────────────────────────────────────
// [샘플 / 플레이스홀더 데이터 — 테스트 빌드 전용 · 운영 배포 금지]
// 아래 SAMPLE_SOCIAL_PROOF 의 수치·닉네임·후기는 천기문 결과지의 구성을
// 따라가 보기 위한 테스트용 샘플입니다. 실제 후기·실시간 열람·누적 구매·타이머가 아닙니다.
// 운영에 올리기 전에 제거하거나 실제 데이터로 교체해야 합니다. 샘플 타이머는 제거했습니다.
// ─────────────────────────────────────────────────────────────────────────────
const SAMPLE_SOCIAL_PROOF = {
  liveViewers: 14,
  todayViews: 372,
  totalBuyers: 12795,
  liveRows: [
    { name: "박○원", type: "안개 낀 새벽의 장인", chance: "8.3%" },
    { name: "신○연", type: "햇살 좋은 오후의 분석가", chance: "12.4%" },
    { name: "권○준", type: "밤 열두 시의 항해사", chance: "0.8%" },
  ],
  reviews: [
    { title: "길어서 중간에 쉬긴 했는데, 고른 값은 함", stars: 5, when: "4일 전", who: "이○하 · 31세 여 · 직장인", pay: "카카오페이 결제 인증",
      paragraphs: [
        "평소엔 사주 본다는 소리도 안 듣고 사는데, 이건 그냥 재밌어서 봤다가 결제까지 갔음.",
        "제일 놀란 건 재물 파트. 돈이 안 모이는 이유를 '쓰는 습관'이 아니라 내 여덟 글자 짜임으로 설명해 주는데, 읽으면서 '아 이건 좀 맞다' 소리가 나왔음.",
        "유료는 대운 흐름이랑 직업 쪽인데, 앞으로 뭐를 조심해야 하는지가 구체적으로 적혀 있어서 저장해 두고 볼 만함.",
      ], tags: ["#팩폭주의", "#재물파트"], helpful: 512 },
    { title: "대기만성형이라고 끝난 줄 알았는데 반전", stars: 5, when: "1주일 전", who: "정○서 · 27세 여 · 취준생", pay: "네이버페이 결제 인증",
      paragraphs: [
        "무료로 본 유형이 대기만성형이라서 '나는 별로구나' 했는데, 전체 풀이는 끝이 전혀 달랐음.",
        "기운이 비어 있는 자리를 지금 채우면 다음 대운에 오른다길래, 뭐를 채워야 하는지 순서대로 적혀 있는 게 제일 도움됐다.",
        "솔직히 공포 영업처럼 겁만 주는 줄 알았는데 그건 아니고, 뭐를 미리 조심하라는 쪽이었음.",
      ], tags: ["#대기만성반전", "#대운"], helpful: 287 },
    { title: "내 사주가 왜 그렇게 굴러갔는지 이제야 알았음", stars: 5, when: "3일 전", who: "윤○민 · 35세 남 · 자영업", pay: "카카오페이 결제 인증",
      paragraphs: [
        "장사 시작하고 몇 년이 없이 부딪혔는데, 풀이에 있는 '재성이 0개일 때 돈이 새는 구조'라는 말이 딱 우리 가게 얘기였음ㅋㅋ",
        "돈이 들어오는 달보다 나가는 달을 먼저 알려 주는 파트가 실전적이라, 사장 입장에서는 그쪽만으로도 뽑았다.",
        "주변이랑 같은 날 태어나도 시간이 다르면 유형이 다르다더니, 그 얘기가 여기서 진짜로 계산돼 있는 게 신기했다.",
      ], tags: ["#자영업", "#재물전략"], helpful: 342 },
    { title: "유형 이름보다 '왜 이 유형인지'가 더 셈", stars: 4, when: "3일 전", who: "박○준 · 24세 남 · 대학생", pay: "토스페이 결제 인증",
      paragraphs: [
        "친구가 천하대부형 나왔다고 자랑해서 궁금해서 봤는데, 나는 대기만성형이었음. 근데 설명을 읽어 보면 납득 가는 게 있다.",
        "무료 풀이만 봐도 다섯 장이 꽤 길어서 '이 정도면 무료로 너무 주는 거 아냐?' 싶었음.",
        "성격 쪽은 반쯤 맞히고 반쯤 틀렸는데, 돈 얘기 나올 때부터는 급박해짐. 다음에 여유 생기면 전체 풀이도 열어볼 듯.",
      ], tags: ["#유형이유", "#대학생"], helpful: 429 },
  ],
} as const;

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
    <p><span aria-hidden="true">🔒 </span><MaskedText text={text} /></p>
    <p className="mt-2 text-[10px] text-gold-soft">전체 명식에서 확인 가능</p>
  </div>;
}

function LetterTiles({ shown, focusElements, label = "여덟 글자의 지도" }: {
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

export function SajuGradeTeaser({ grade, loading, name, birthDate, price, compareAtPrice, onBuyClick, payInView,
  pillars, chartRows = [], upsellVariant = false, packSelection = "saju", onPackChange }: {
  grade: SajuGrade | null; loading: boolean; name: string; birthDate: string; price: number;
  compareAtPrice?: number | null; onBuyClick?: () => void; payInView: boolean;
  pillars?: ResultView["pillars"] | null; chartRows?: ChartRow[];
  upsellVariant?: boolean; packSelection?: GradePackSelection; onPackChange?: (value: GradePackSelection) => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [barH, setBarH] = useState(0);
  const [showBar, setShowBar] = useState(false);
  const articleRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const chartFillId = useId();
  const packStatusId = useId();
  useEffect(() => {
    setMounted(true);
  }, []);
  useEffect(() => {
    const article = articleRef.current;
    if (!article) { setShowBar(false); return; }
    const observer = new IntersectionObserver(([entry]) => setShowBar(entry.isIntersecting), {
      root: null, threshold: 0,
    });
    observer.observe(article);
    return () => observer.disconnect();
  }, [loading, grade]);
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const measure = () => setBarH(bar.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [mounted, showBar]);

  if (loading) return <p role="status" className="py-8 text-center text-bone-soft">만세력으로 당신의 사주를 펼치고 있어요…</p>;
  if (!grade) return <p role="status" className="font-myeongjo py-6 text-center text-[13px] leading-[1.9] text-bone-soft">지금은 무료 유형을 불러오지 못했어요.<br />잠시 뒤 다시 시도해 주세요.</p>;

  const allPillars = (pillars ?? []).slice().reverse();
  const shown = allPillars.filter(p => p.gan.char !== "?");
  const total = grade.ohaeng.reduce((n, o) => n + o.count, 0);
  const person = name || "당신";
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

  return (
    <article ref={articleRef} className={`world-sangun ${styles.page} ${styles.result}`} data-saju-grade={grade.tier} data-grade-upsell={showUpsell ? "variant" : "control"}>
      <header className={styles.resultHero}>
        <span className={`font-brush ${styles.seal}`} aria-hidden="true">命</span>
        <h2 className="font-myeongjo mt-5 text-[20px] font-bold text-bone">{name ? `${name}님의` : "당신의"} 사주 원본 분석</h2>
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
          <span className={`font-brush ${styles.paperSeal}`} aria-hidden="true">命</span>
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
          <h3 id="grade-potential" className={styles.paperTitle}>타고난 잠재력 — 여덟 글자가 가진 값</h3>
          <p className={`mt-3 ${styles.note}`}>등급은 사주의 희소성(1~7등급), 아래 여덟 지표는 타고난 재능 점수를 살펴봅니다. 잘 펼칠 재능과 더 돌볼 자리를 함께 읽어보세요.</p>
          <div className={styles.potentials}>{grade.potential.map(p => <div key={p.key}>
            <h4 className="text-[13px] text-bone">{p.label}</h4>
            <div className="mb-2 mt-1 flex flex-wrap items-baseline gap-x-2"><strong className={styles.potentialScore}>{p.score}</strong>{p.percent !== null && <span className="text-[10px] text-gold-soft">상위 {p.percent}%</span>}</div>
            <div role="meter" aria-label={p.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.score} className={styles.bar}><div className={styles.barFill} style={{ width: `${p.score}%` }} /></div>
          </div>)}</div>
          <p className={`mt-6 ${styles.note}`}>점수와 상위 %는 원국의 기운을 바탕으로 한 서비스 성향 지표입니다. 실제 인구 통계나 성공 확률을 뜻하지 않습니다.</p>
        </section>

        <section className={styles.paperSection} aria-labelledby="grade-reasons">
          <p className={styles.paperEyebrow}>당신의 유형을 가른 자리</p>
          <h3 id="grade-reasons" className={styles.paperTitle}>왜 이 유형인지</h3>
          <ol className="mt-4">{grade.reasons.map((reason, i) => <li key={reason} className={styles.reason}><span className="font-myeongjo shrink-0 text-gold-bright">0{i + 1}</span><p>{reason}</p></li>)}</ol>
          <p className={`mt-5 ${styles.body}`}>{grade.verdict}</p>
          <p className={`mt-3 ${styles.note}`}>{grade.keyline} · 원국 지표 {grade.score}/100</p>
          {grade.tierNote && <p className={styles.paperTierNote}>{grade.tierNote}</p>}
        </section>

        <section className={styles.paperSection} aria-labelledby="grade-star">
          <p className={styles.paperEyebrow}>— 命局星圖 —</p>
          <h3 id="grade-star" className={styles.paperTitle}>{person}{name ? "님" : ""}께 새겨진 여덟 글자의 지도</h3>
          <p className={styles.paperLead}>{person}{name ? "님이" : "이"} 타고난 명(命), 이제 첫 장을 엽니다.</p>
          <LetterTiles shown={shown} />
          <p className={styles.starReadBox}><span>여덟 글자를 한 문장으로 읽으면</span><EmphasisText text={grade.freeReadings?.[0]?.hook ?? grade.typeLine} /></p>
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
            <div className={styles.blurLines} aria-hidden="true">대운과 세운이 만나는 자리<br />재물 직업 관계의 흐름<br />합과 충에 숨은 전환점<br />내 기운을 살리는 선택</div>
            <div className={`font-myeongjo ${styles.wallLabel}`}><span aria-hidden="true">🔒</span><p>전체 명식 풀이에서<br />확인할 수 있습니다</p></div>
          </div>
          <p className={styles.paperBody}>여기까지 읽으신 내용은 당신의 사주 여덟 글자만으로 본 결과입니다.{shown.length < 4 && " 태어난 시각을 모르는 경우 시주는 제외합니다."} 유료 전체 풀이에서는 여기에 대운(10년 흐름), 세운(올 한 해의 흐름), 신살, 합과 충을 겹쳐 봅니다.</p>
          <p className={styles.paperBody}>지금 보신 건 당신이라는 설계도의 표지 한 장입니다.</p>
        </section>
      </div>

      <p className={styles.darkBridge}>— 여기까지가 무료로 읽는 부분 —</p>
      <section className={styles.resultSection} aria-label="전체 풀이 미리보기">

        <div className={styles.preview}>
          <p className={styles.eyebrow}>{person}{name ? "님" : ""}의 평생 재산 그래프</p>
          <h4 className="font-myeongjo mt-3 text-[22px] font-bold text-bone">시기별 재산 흐름</h4>
          <div className={styles.lockedChart} aria-label="재산 흐름은 잠금 상태이며, 그래프는 형식 예시입니다">
            <svg viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden="true">
              <defs><linearGradient id={chartFillId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--grade-gold)" stopOpacity=".45" />
                <stop offset="100%" stopColor="var(--grade-gold)" stopOpacity="0" />
              </linearGradient></defs>
              <path d="M0 24 H300 M0 54 H300 M0 84 H300" fill="none" stroke="var(--grade-gold)" strokeOpacity=".10" strokeDasharray="3 5" />
              <path d="M0 119 H300" stroke="var(--grade-gold)" strokeOpacity=".22" />
              <path d="M24 99 C52 99 68 32 108 32 S160 78 186 78 S244 14 276 14 L276 120 H24 Z" fill={`url(#${chartFillId})`} />
              <path d="M24 99 C52 99 68 32 108 32 S160 78 186 78 S244 14 276 14" fill="none" stroke="var(--grade-gold)" strokeWidth="2.5" className={styles.chartCurve} />
              {[[24, 99], [108, 32], [186, 78], [276, 14]].map(([cx, cy]) => <g key={cx}>
                <circle cx={cx} cy={cy} r="8" fill="var(--grade-gold)" fillOpacity=".18" />
                <circle cx={cx} cy={cy} r="4" fill="var(--grade-gold-bright)" stroke="var(--ink)" strokeWidth="1.5" />
              </g>)}
            </svg>
            <span className={styles.chartPill} style={{ left: "8%", top: "53%" }}>현재</span>
            <span className={styles.chartPill} style={{ left: "36%", top: "4%" }}>10년 뒤</span>
            <span className={styles.chartPill} style={{ left: "62%", top: "74%" }}>20년 뒤</span>
            <span className={styles.chartPill} style={{ left: "92%", top: "-10%" }}>30년 뒤</span>
            <span className={styles.lockBadge}><span aria-hidden="true">🔒</span> 흐름 분석 잠금</span>
          </div>
          <p className={styles.note}>그래프는 형식 예시입니다 · 실제 금액을 표시한 것이 아닙니다.</p>
          <p className={`font-myeongjo ${styles.checkTitle}`}>+ {grade.typeName} 전용 풀이</p>
          <ul className={styles.checks}>{["30년 뒤 내 자산의 최대 규모", "재산을 두 배로 불리는 분배 전략", "손잡으면 재산이 무너지는 악연", "돈이 따라붙는 투자 성공 시기"].map(t => <li key={t}>{t}</li>)}</ul>
        </div>
        <div className={styles.preview}>
          <p className={styles.eyebrow}>{person}{name ? "님" : ""}의 대운주기는</p>
          <h4 className="font-myeongjo mt-3 text-[22px] font-bold text-bone">나의 대운 흐름</h4>
          <ol className={styles.timeline} aria-label={years.length ? "실제 대운 시작 연도, 상세 풀이 잠금" : "대운 연도와 풀이 잠금"}>
            {(years.length ? years.map(y => `${y}년`) : ["잠금", "잠금", "잠금", "잠금"]).map((label, i) => <li key={i}>{label}<span className="mt-3 block text-[13px]" aria-hidden="true">🔒</span></li>)}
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

      <section className={styles.proposal} aria-labelledby="grade-secrets">
        <p className={`font-myeongjo ${styles.eyebrow}`}>— 명운록의 마지막 제안 —</p>
        <h3 id="grade-secrets" className={`font-myeongjo mt-5 ${styles.resultTitle}`}>{person}{name ? "님" : ""} 사주엔<br />4가지 비밀이 잠겨 있습니다</h3>
        <ol className={styles.secretGrid}>{(grade.secrets ?? ["일간의 의미", "오행의 작용", "신살의 발현", "십성의 흐름"]).map((t, i) => <li key={t} className={styles.secretTile}><span className={styles.secretNo}>0{i + 1}</span><span>{t}</span></li>)}</ol>
        <p className={`mt-5 ${styles.body}`}>이 4가지로 풀리는 이야기는 총 3개.<br />그중 1개 이야기의 앞부분만 읽으셨습니다.</p>
        <div className={styles.proposalOffer}>
          <p className={`mt-4 ${styles.body}`}>정가 <del>{formatKRW(shownRegular ?? 54600)}</del> <strong className="text-[24px] text-gold-bright">{formatKRW(shownPrice)}</strong> <span className="text-gold-bright">{shownDiscount}% ↓</span></p>
          <button type="button" onClick={onBuyClick} disabled={pack} className={`mt-4 ${styles.cta}`}>
            {showUpsell ? `${person}님 사주 등급${pack ? " + 재물운 함께 받기" : " 전체 풀이"}` : `${person}님, 정통 사주 풀이 열기`} <span aria-hidden="true">→</span></button>
          {pack && <p className={styles.packBlocked}>{GRADE_PACK_NOTICE}</p>}
        </div>
      </section>

      <section className={styles.resultSection} aria-label="샘플 사회적 증거" data-saju-sample="proof">
        <div className={styles.proofLines}>
          <p>✓ 지금 {SAMPLE_SOCIAL_PROOF.liveViewers}명이 함께 사주 풀이를 펼쳐보고 있어요</p>
          <p>✓ 누적 {SAMPLE_SOCIAL_PROOF.totalBuyers.toLocaleString("ko-KR")}명이 자기 사주를 확인했어요</p>
        </div>
        <div className={styles.liveBox} data-saju-sample="live">
          <p className={styles.liveHead}><span className={styles.liveDot} aria-hidden="true" />유료 풀이 {SAMPLE_SOCIAL_PROOF.liveViewers}명 열람 중</p>
          <p className={styles.liveMeta}>오늘 {SAMPLE_SOCIAL_PROOF.todayViews}명 열람 · 누적 {SAMPLE_SOCIAL_PROOF.totalBuyers.toLocaleString("ko-KR")}명 구매</p>
          <ul className={styles.liveRows}>{SAMPLE_SOCIAL_PROOF.liveRows.map(row => <li key={row.name} className={styles.liveRow}>
            <span className={styles.liveAvatar} aria-hidden="true">{row.name[0]}</span>
            <span className={styles.liveName}>{row.name}님<br />{row.type}</span>
            <span className={styles.liveChance}>{row.chance}</span>
            <span className={styles.liveNow}>● 열람 중</span>
          </li>)}</ul>
        </div>
      </section>

      <section className={`${styles.resultSection} text-center`} aria-labelledby="grade-reviews" data-saju-sample="reviews">
        <h3 id="grade-reviews" className={`font-myeongjo ${styles.resultTitle}`}>전체 풀이를 먼저 열어본 분들의 후기입니다</h3>
        <p className={styles.reviewBadge}>누적 {SAMPLE_SOCIAL_PROOF.totalBuyers.toLocaleString("ko-KR")}건 결제 인증</p>
        {SAMPLE_SOCIAL_PROOF.reviews.map(review => <article key={review.title} className={styles.reviewCard}>
          <div className={styles.reviewTitleRow}>
            <h4 className={styles.reviewTitle}>{review.title}</h4>
            <div><span className={styles.reviewStars} aria-label={`5점 만점에 ${review.stars}점`}>{"★".repeat(review.stars)}</span><span className={styles.reviewWhen}>{review.when}</span></div>
          </div>
          <p className={styles.reviewWho}>{review.who}</p>
          <p className={styles.reviewPay}>✓ {review.pay}</p>
          {review.paragraphs.map(paragraph => <p key={paragraph} className={styles.reviewBody}>{paragraph}</p>)}
          <div className={styles.reviewFoot}>
            <ul className={styles.reviewTags}>{review.tags.map(tag => <li key={tag} className={styles.reviewTag}>{tag}</li>)}</ul>
            <span className={styles.reviewHelp}>👍 {review.helpful}명 도움됨</span>
          </div>
        </article>)}
      </section>

      <section aria-label="전체 풀이 구매" className={styles.offer} data-pay-visible={payInView}>
        {showUpsell ? <SajuGradePackPicker selection={packSelection} onChange={onPackChange!} name={person} onBuy={onBuyClick} /> : <>
        <p className={styles.offerBadge}>{discount}% OFF · 오늘만</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[13px]">
          {discount > 0 && <><span className="text-gold-soft">정가 <del>{formatKRW(compareAtPrice!)}</del></span><span aria-hidden="true">→</span></>}
        </div>
        <p className={`mt-2 ${styles.offerPrice}`}>{formatKRW(price)}</p>
        <p className={`mt-4 ${styles.body}`}>이미 {SAMPLE_SOCIAL_PROOF.totalBuyers.toLocaleString("ko-KR")}명이 먼저 자기 사주를 확인했습니다</p>
        <button type="button" onClick={onBuyClick} className={`mt-6 ${styles.cta}`}>{person}님, 정통 사주 풀이 열기 <span aria-hidden="true">→</span></button>
        <p className={`mt-5 ${styles.note}`}>무료로 본 건 유형까지 — 돈·직업·연애·흉살 대처는 전체 풀이에서 열립니다.</p>
        </>}
      </section>

      <section className={styles.resultSection} aria-labelledby="grade-toc">
        <p className={styles.eyebrow}>심층 리포트 · 다섯 파트</p>
        <h2 id="grade-toc" className={`font-myeongjo ${styles.resultTitle}`}>{person}{name ? "님만" : "만"}을 위한 다섯 장의 리포트</h2>
        <p className={`mt-3 ${styles.body}`}>이 사주 조합은 전체의 상위 {grade.rankPercent}% 구간에 해당합니다</p>
        <p className={styles.tocHeadBadge}>{totalItems}개 항목 · 5개 파트</p>
        <div className={styles.tocList}>{reportParts.map((part, i) => <details key={part.no} className={styles.tocPart} open={i === 0}>
          <summary className={styles.tocSummary}>
            <span className={styles.tocNo}>{part.no}.</span>
            <span className={styles.tocPartTitle}>{part.title}</span>
            <span className={styles.tocCount}>{i === 0 ? 2 : 0} / {part.solved.length}</span>
            <span className={styles.tocArrow} aria-hidden="true">▾</span>
          </summary>
          <div className={styles.tocBody}>
            <ul>{part.solved.map((line, j) => <li key={line} className={`${styles.tocItem} ${i === 0 && j < 2 ? styles.tocItemOpen : styles.tocItemLock}`}><span>{line}</span></li>)}</ul>
            <p className={styles.tocLockedLine}><MaskedText text={part.locked} /></p>
          </div>
        </details>)}</div>
        <div className={styles.tocFoot}>
          <p className={styles.tocFootText}>리포트 해금 <strong>2 / {totalItems}</strong> 항목</p>
          <div className={styles.tocBar} role="progressbar" aria-label="리포트 해금" aria-valuemin={0} aria-valuemax={totalItems} aria-valuenow={2}><div className={styles.tocBarFill} style={{ width: `${2 / totalItems * 100}%` }} /></div>
          <p className={styles.tocFootText}>전체 풀이를 열면 {totalItems}개 항목 모두 열립니다</p>
        </div>
      </section>

      {mounted && showBar && createPortal(<>
        <div aria-hidden="true" data-saju-sticky-spacer style={{ height: barH }} />
        <aside ref={barRef} className={`world-sangun ${styles.stickyBuy}`} aria-label="전체 풀이 구매 고정바" data-saju-sticky={showUpsell ? packSelection : "single"}>
          {pack && <p id={packStatusId} className={styles.packBlocked}>{GRADE_PACK_NOTICE}</p>}
          <div className={styles.stickyRow}>
            <div className={styles.stickyPrice}>
              {shownRegular != null && shownRegular > shownPrice && <del>{formatKRW(shownRegular)}</del>}
              <strong>{formatKRW(shownPrice)}</strong>
              {shownDiscount > 0 && <em>{shownDiscount}%↓</em>}
            </div>
            <button type="button" onClick={onBuyClick} disabled={pack} aria-describedby={pack ? packStatusId : undefined}
              className={styles.stickyBtn}>{showUpsell ? pack ? "재물운 함께 받기" : "사주 등급 전체 풀이" : "지금 받기"} <span aria-hidden="true">→</span></button>
          </div>
        </aside>
      </>, document.body)}
    </article>
  );
}
