"use client";

import Image from "next/image";
import type { Ref } from "react";
import { PillarChart } from "@/components/saju/PillarChart";
import { ELEMENT_META, type ElementKey, type ResultView } from "@/lib/saju/result-view";
import type { SajuGrade } from "@/lib/saju/grade";
import type { ChartRow } from "@/lib/saju/teaser";
import { formatKRW } from "@/lib/utils";
import styles from "./SajuGrade.module.css";

// 웹툰 말풍선형 무료 결과(v9 → v10) — 천기문 result-v9 구조를 참고해 명운록 톤으로 다시 쓴 판.
// 기본 v6 결과지(SajuGradeTeaser)는 그대로 두고, `?v=webtoon`·쿠키 `saju_grade_rv=webtoon`일 때만 이 본문이 선다.
// 배치 원칙(천기문 v9 전 구간 대조 반영 — board_19 설계안 A-1 + B + C):
//  · 컷 6장: 1컷(오프닝, 4:5) + 2:3 세로 풀블리드 컷 5장(짚어주기 → 설명 → 진중한 총평 → 비밀·잠금 → 마무리 여운).
//    2~6컷은 세로 2:3(1024×1536) 원본을 390×585 풀블리드로 써서 1컷과 묵직하게 이어진다.
//  · 중하단은 천기문 순서 그대로: 총평 카드(캡슐 → 한지 카드: 유형·총평·잠재력 4지표·흐린 4비밀·남색 잠금 바)
//    → 符 스타일 총점 카드(원국 지표 점수 + 메인 CTA) → 목차 "5부 · 15장" 아코디언(1부만 펼침) → 마무리 컷·캡슐·CTA.
//  · 기존 잠금 벽·4비밀 2회 중복·34,900원 CTA 3연속은 이 판에서 걷어냈다(Teaser 쪽 proposal·offer도 숨김).
//  · 허위 사회적 증거(후기·동시접속·리셋 카운트다운)는 넣지 않는다.

// 천기문 v9과 같이 성별 "반대" 캐릭터를 띄운다 — 남성 손님에겐 여자 도사(확정 3안), 여성·미상 손님에겐 남자 도사(확정 1안).
const WT_CUTS_FEMALE_DOSA = {
  open: "/products/saju-grade/webtoon/cut1_open_dosa.webp",
  point: "/products/saju-grade/webtoon/cut2_point_dosa.webp",
  explain: "/products/saju-grade/webtoon/cut3_explain_dosa.webp",
  verdict: "/products/saju-grade/webtoon/cut4_verdict_dosa.webp",
  secret: "/products/saju-grade/webtoon/cut5_secret_dosa.webp",
  closing: "/products/saju-grade/webtoon/cut6_closing_dosa.webp",
} as const;
const WT_CUTS_MALE_DOSA = {
  open: "/products/saju-grade/webtoon/cut1_open_male.webp",
  point: "/products/saju-grade/webtoon/cut2_point_male.webp",
  explain: "/products/saju-grade/webtoon/cut3_explain_male.webp",
  verdict: "/products/saju-grade/webtoon/cut4_verdict_male.webp",
  secret: "/products/saju-grade/webtoon/cut5_secret_male.webp",
  closing: "/products/saju-grade/webtoon/cut6_closing_male.webp",
} as const;

const PAPER_ELEMENT_TEXT: Record<ElementKey, string> = {
  wood: "#2f6b4a", fire: "#9E3B2E", earth: "#85641c", metal: "#56606c", water: "#36588f",
};

const REPORT_TOC = [
  ["나를 알아보기", "성격 · 기질 · 장단점"],
  ["타이밍의 기술", "돈이 열리는 시기"],
  ["재물과 직업", "맞는 일과 돈을 지키는 법"],
  ["관계와 연애", "끌리는 인연과 관계의 해법"],
  ["실천 전략", "흉살 대처 · 10년 로드맵"],
];

const CUT_SIZES = "(max-width: 560px) 100vw, 560px";

function plain(text: string) {
  return text.replace(/\*\*/g, "").replace(/███/g, "…");
}

export type SajuGradeWebtoonProps = {
  grade: SajuGrade;
  name: string;
  birthDate: string;
  /** 사주 주인의 성별 — male 이면 여자 도사, female·미상이면 남자 도사 컷을 쓴다. */
  gender?: "male" | "female" | "" | null;
  pillars?: ResultView["pillars"] | null;
  chartRows?: ChartRow[];
  heroRef?: Ref<HTMLElement>;
  person: string;
  onBuyClick: () => void;
  ctaLabel: string;
  offerPrice: number;
  offerRegular?: number | null;
  offerDiscount: number;
};

export function SajuGradeWebtoon({
  grade, name, birthDate, gender, pillars, chartRows, heroRef,
  onBuyClick, offerPrice, offerRegular, offerDiscount,
}: SajuGradeWebtoonProps) {
  const WT_CUTS = gender === "male" ? WT_CUTS_FEMALE_DOSA : WT_CUTS_MALE_DOSA;
  const allPillars = (pillars ?? []).slice().reverse();
  const shown = allPillars.filter(p => p.gan.char !== "?");
  const knownCount = shown.length * 2;
  const day = shown.find(p => p.isDay);
  const dayElement = day?.gan?.element;
  const dayElementKo = dayElement ? ELEMENT_META[dayElement]?.ko ?? "" : "";
  const ilganHanja = grade.ilgan?.hanja || day?.gan?.char || "";
  const ilganText = `${ilganHanja}${dayElementKo}`;
  const strength = grade.ilgan?.strength || "";
  const dayPillar = grade.dayPillar || (day ? `${day.gan.read}${day.ji.read}(${day.gan.char}${day.ji.char}) 일주` : "");
  const total = grade.ohaeng.reduce((n, o) => n + o.count, 0);
  const present = grade.ohaeng.filter(o => o.count > 0);
  const strongest = present.reduce<(typeof grade.ohaeng)[number] | null>((a, b) => (!a || b.count > a.count ? b : a), null);
  const missing = total > 0 ? grade.ohaeng.filter(o => o.count === 0) : [];
  const sinsal = grade.sinsal ?? [];
  const potential = grade.potential ?? [];
  const topPotential = potential.reduce<(typeof potential)[number] | null>((a, b) => (!a || b.score > a.score ? b : a), null);
  const secrets = grade.secrets?.length ? grade.secrets : ["일간의 의미", "오행의 작용", "신살의 발현", "십성의 흐름"];
  const hook = plain(grade.freeReadings?.[0]?.hook ?? grade.typeLine ?? "");
  const dateLabel = birthDate ? birthDate.replaceAll("-", ".") : "";
  const reportParts = grade.reportParts?.length ? grade.reportParts : REPORT_TOC.map(([title, body], no) => ({
    no, title, hook: "", solved: [body, grade.lockedToc[no]?.teaser ?? "기질에 맞는 선택과 방향", "생활에서 실천할 방법"],
    locked: grade.lockedToc[no]?.mask ?? "자세한 풀이와 실천 방법은 ███입니다.",
  }));
  const totalItems = reportParts.reduce((sum, part) => sum + part.solved.length, 0);

  const ohaengBubble = [
    strongest ? `오행을 세어 보니 ${strongest.ko}(${strongest.hanja})가 ${strongest.count}글자로 제일 세.` : "오행을 세어 봤어.",
    missing.length ? ` ${missing.map(o => `${o.ko}(${o.hanja})`).join("·")}는 한 글자도 없어.` : total > 0 ? " 다섯 기운이 다 들어 있지." : "",
  ].join("");
  const sinsalBubble = sinsal.length
    ? `네 원국에 붙은 귀인·신살은 ${sinsal.slice(0, 4).join(" · ")}${sinsal.length > 4 ? ` 외 ${sinsal.length - 4}개` : ""}.`
    : "이 원국에서 드러난 신살은 아직 없어.";

  return (
    <div className={styles.wt} data-grade-webtoon="v10" data-wt-cuts="6">
      {/* ① 1컷 오프닝 — 의뢰를 받고 두루마리를 펴는 장면 (세로 4:5 · 머리 위 여백에 1줄 캡슐) */}
      <header ref={heroRef} className={styles.wtOpening}>
        <div className={`${styles.wtCut} ${styles.wtCutOpen}`} data-wt-cut="open">
          <Image src={WT_CUTS.open} alt="촛불 아래에서 사주 두루마리를 펴고 손님을 바라보는 명운록 판정관"
            width={1024} height={1280} priority sizes={CUT_SIZES} className={styles.wtCutImage} />
          <div className={`${styles.wtCutPills} ${styles.wtCutPillsTop}`}>
            <p className={styles.wtCapsule}>{name ? `${name}님, ` : ""}사주 보러 왔지?</p>
          </div>
          <div className={`${styles.wtCutPills} ${styles.wtCutPillsBottom}`}>
            <p className={styles.wtCapsule}>
              {dateLabel ? `${dateLabel} — 네 사주, ` : "네 사주, "}내가 손수 펴 봤어.
            </p>
          </div>
        </div>
      </header>

      {/* ② 한지 카드 01 — 원국표 (실제 8글자 · 시 모름 6글자) */}
      <section className={styles.wtSection} aria-labelledby="wt-chart">
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>
            {shown.length === 4 ? "해·달·날·시, 네 기둥을 한 칸씩 펴 보자." : "태어난 해부터 한 칸씩 펴 보자."}
          </p>
        </div>
        <div className={styles.wtCard} data-wt-card="chart">
          <p className={styles.wtCardEyebrow}>— 01 · 原 局 —</p>
          <h3 id="wt-chart" className={`font-myeongjo ${styles.wtCardTitle}`}>
            {name ? `${name}님의 사주팔자` : "네 사주팔자"}
          </h3>
          <div className={styles.wtBadges}>
            <span className={`${styles.wtBadge} ${styles.wtBadgePrimary}`}>{grade.typeName}</span>
            <span className={styles.wtBadge}>상위 {grade.rankPercent}%</span>
            {dayPillar && <span className={styles.wtBadge}>{dayPillar}</span>}
          </div>
          <p className={styles.wtCardLead}>
            {shown.length
              ? `${shown.length === 4 ? "8글자" : `${knownCount}글자`}${shown.length === 4 ? " · 해·달·날·시" : " · 태어난 시각을 몰라 시주는 뺐어"}. 네 사주의 원국이야.`
              : "원국을 불러오지 못했어."}
          </p>
          {shown.length > 0 && (
            <div className={styles.wtChart}>
              <PillarChart shown={shown} rows={chartRows ?? []} />
            </div>
          )}
          <div className={styles.wtMetaRow}>
            {ilganText && <span className={styles.wtMetaChip}>일간 {ilganText}</span>}
            {strength && <span className={styles.wtMetaChip}>기운 {strength}</span>}
            {dayPillar && <span className={styles.wtMetaChip}>{dayPillar}</span>}
          </div>
          {shown.length > 0 && (
            <p className={styles.wtCardNote}>붉은 테두리의 &apos;나&apos; 칸이 일주야. 글자 위아래로 십성과 12운성이 붙어 있어.</p>
          )}
        </div>
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>
            {ilganText
              ? <>가운데 일간 <strong className={styles.wtKey}>{ilganText}</strong> — 이 글자가 네 기질을 가장 크게 드러내는 주인공이야.</>
              : "가운데 줄, 일간이 네 기질의 기준점이야."}
          </p>
        </div>
      </section>

      {/* ③ 2컷 짚어주기 (세로 2:3 풀블리드) → 바깥 캡슐 2개 */}
      <section className={styles.wtScene} aria-label="사주 유형 판정">
        <div className={`${styles.wtCut} ${styles.wtCut23} ${styles.wtCutPoint}`} data-wt-cut="point">
          <Image src={WT_CUTS.point} alt="손님 쪽을 손가락으로 가리키며 금빛 별을 짚어 주는 명운록 판정관"
            fill sizes={CUT_SIZES} className={`${styles.wtCutImage} ${styles.wtCutImageCover}`} loading="lazy" />
        </div>
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>네 사주는 <strong className={styles.wtKey}>{grade.typeName}</strong>.</p>
          <p className={styles.wtCapsule}>{grade.typeLine}</p>
        </div>
      </section>

      {/* ④ 한지 카드 02 — 오행 분포 */}
      <section className={styles.wtSection} aria-labelledby="wt-ohaeng">
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>{ohaengBubble}</p>
        </div>
        <div className={styles.wtCard} data-wt-card="ohaeng">
          <p className={styles.wtCardEyebrow}>— 02 · 五 行 —</p>
          <h3 id="wt-ohaeng" className={`font-myeongjo ${styles.wtCardTitle}`}>다섯 기운의 세기</h3>
          <div className={styles.wtOhaeng} aria-label="오행 분포">
            {grade.ohaeng.map(o => {
              const isTop = !!strongest && strongest.count > 0 && o.key === strongest.key;
              return (
                <div key={o.key} className={`${styles.wtOhaengCol} ${isTop ? styles.wtOhaengTop : ""}`}>
                  <p className={`font-myeongjo ${styles.wtOhaengHanja}`} style={{ color: PAPER_ELEMENT_TEXT[o.key as ElementKey] }}>{o.hanja}</p>
                  <p className={styles.wtOhaengKo}>{o.ko}</p>
                  <p className={styles.wtOhaengCount}>{o.count}<span>개</span></p>
                  <div className={styles.wtBar}>
                    <div style={{ width: `${total ? (o.count / total) * 100 : 0}%`, background: ELEMENT_META[o.key as ElementKey]?.bar }} />
                  </div>
                  {isTop && <p className={styles.wtOhaengTopTag}>제일 세</p>}
                </div>
              );
            })}
          </div>
          <p className={styles.wtCardNote}>
            {total > 0 ? `확인된 ${total}글자 기준이야. ` : ""}많은 기운은 쓰는 법을, 없는 기운은 채우는 법을 전체 풀이에서 알려 줘.
          </p>
        </div>
      </section>

      {/* ⑤ 3컷 설명 (세로 2:3 풀블리드) → 바깥 캡슐 1개 */}
      <section className={styles.wtScene} aria-label="오행 설명">
        <div className={`${styles.wtCut} ${styles.wtCut23} ${styles.wtCutExplain}`} data-wt-cut="explain">
          <Image src={WT_CUTS.explain} alt="펼친 한지 위에 다섯 빛의 오행 구슬을 띄운 채 붓을 든 명운록 판정관"
            fill sizes={CUT_SIZES} className={`${styles.wtCutImage} ${styles.wtCutImageCover}`} loading="lazy" />
        </div>
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>기운이 쏠린 자리는 약점이 아니야. 어디서 힘을 내는지 보여 주는 지도지.</p>
        </div>
      </section>

      {/* ⑥ 한지 카드 03 — 귀인·신살 + 유형을 가른 자리 */}
      <section className={styles.wtSection} aria-labelledby="wt-sinsal">
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>{sinsalBubble}</p>
        </div>
        <div className={styles.wtCard} data-wt-card="sinsal">
          <p className={styles.wtCardEyebrow}>— 03 · 貴 人 · 神 煞 —</p>
          <h3 id="wt-sinsal" className={`font-myeongjo ${styles.wtCardTitle}`}>귀인과 신살</h3>
          <p className={styles.wtCardLead}>네 원국에 붙은 별과 기운이야.</p>
          {sinsal.length > 0 ? (
            <ul className={styles.wtChips} aria-label="귀인과 신살 목록">
              {sinsal.map(s => <li key={s} className={styles.wtChip}>{s}</li>)}
            </ul>
          ) : (
            <p className={styles.wtCardNote}>이 원국에서 확인된 신살이 없습니다.</p>
          )}
          <h4 className={`font-myeongjo ${styles.wtSubTitle}`}>네 유형을 가른 자리</h4>
          <ol className={styles.wtReasons}>
            {grade.reasons.map((reason, i) => (
              <li key={reason} className={styles.wtReason}>
                <span className={`font-myeongjo ${styles.wtReasonNo}`}>0{i + 1}</span>
                <p>{reason}</p>
              </li>
            ))}
          </ol>
          {grade.verdict && <p className={styles.wtVerdict}>{grade.verdict}</p>}
        </div>
      </section>

      {/* ⑦ 한지 카드 04 — 잠재력 지표 */}
      <section className={styles.wtSection} aria-labelledby="wt-potential">
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>
            {topPotential
              ? <>타고난 재능을 숫자로 뽑아 봤어. 제일 높은 건 <strong className={styles.wtKey}>{topPotential.label} {topPotential.score}점</strong>.</>
              : "타고난 재능을 숫자로 뽑아 봤어."}
          </p>
        </div>
        <div className={styles.wtCard} data-wt-card="potential">
          <p className={styles.wtCardEyebrow}>— 04 · 才 能 —</p>
          <h3 id="wt-potential" className={`font-myeongjo ${styles.wtCardTitle}`}>타고난 잠재력</h3>
          {hook && (
            <p className={styles.wtHook}>
              <span>네 사주를 한 문장으로 읽으면</span>
              {hook}
            </p>
          )}
          <div className={styles.wtPotentials}>
            {potential.map(p => {
              const isTop = !!topPotential && p.key === topPotential.key;
              return (
                <div key={p.key} className={`${styles.wtPotential} ${isTop ? styles.wtPotentialTop : ""}`}>
                  <div className={styles.wtPotentialHead}>
                    <span>{p.label}</span>
                    <strong>{p.score}</strong>
                    {p.percent !== null && <em>상위 {p.percent}%</em>}
                    {isTop && <em className={styles.wtTopTag}>최고</em>}
                  </div>
                  <div className={styles.wtBar}>
                    <div style={{ width: `${p.score}%`, background: "var(--progress-gradient)" }} />
                  </div>
                </div>
              );
            })}
          </div>
          <p className={styles.wtCardNote}>점수와 상위 %는 원국의 기운으로 본 성향 지표야. 실제 통계나 성공 확률은 아니야.</p>
        </div>
      </section>

      {/* ⑧ 4컷 진중한 총평 직전 컷 (세로 2:3 풀블리드) → 캡슐 1개 */}
      <section className={styles.wtScene} aria-label="총평 예고">
        <div className={`${styles.wtCut} ${styles.wtCut23} ${styles.wtCutVerdict}`} data-wt-cut="verdict">
          <Image src={WT_CUTS.verdict} alt="두루마리를 살짝 들어 올리며 손님을 깊이 응시하는 명운록 판정관"
            fill sizes={CUT_SIZES} className={`${styles.wtCutImage} ${styles.wtCutImageCover}`} loading="lazy" />
        </div>
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>이제 네 사주의 진짜 무게를 읽어 줄게.</p>
        </div>
      </section>

      {/* ⑨ 총평 카드 — 천기문 v54~v55 구조: 한지 카드 · 유형/총평 · 잠재력 4지표 · 흐린 4비밀 · 남색 잠금 바 */}
      <section className={styles.wtSection} aria-labelledby="wt-summary">
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>네 타고난 팔자는 이렇게 읽는거야.</p>
        </div>
        <div className={`${styles.wtCard} ${styles.wtSummary}`} data-wt-card="summary">
          <p className={styles.wtCardEyebrow}>— 總 評 —</p>
          <h3 id="wt-summary" className={`font-myeongjo ${styles.wtSummaryType}`}>{grade.typeName}</h3>
          <p className={styles.wtSummaryHeadline}>{grade.headline}</p>
          <p className={styles.wtSummaryLine}>{grade.typeLine}</p>
          {grade.verdict && <p className={styles.wtSummaryVerdict}>{grade.verdict}</p>}
          <div className={styles.wtSummaryMetrics} aria-label="타고난 잠재력 지표">
            {potential.slice(0, 4).map(p => {
              const isTop = !!topPotential && p.key === topPotential.key;
              return (
                <div key={p.key} className={`${styles.wtMetric} ${isTop ? styles.wtMetricTop : ""}`}>
                  <span className={styles.wtMetricLabel}>{p.label}</span>
                  <strong className={styles.wtMetricScore}>{p.score}</strong>
                  {p.percent !== null && <em className={styles.wtMetricPct}>상위 {p.percent}%</em>}
                </div>
              );
            })}
          </div>
          <ul className={styles.wtSummarySecrets} aria-label="잠긴 네 가지 비밀 미리보기">
            {secrets.slice(0, 4).map((secret, i) => (
              <li key={secret}>
                <span className={styles.wtSecretNo}>0{i + 1}</span>
                <span className={styles.wtSecretBlur} aria-hidden="true">{secret}</span>
                <span className={styles.wtSecretState}>잠금</span>
              </li>
            ))}
          </ul>
          <button type="button" onClick={onBuyClick} className={styles.wtLockBar} data-webtoon-buy>
            <span className={styles.wtLockBarLock} aria-hidden="true">🔒</span>
            <span className={styles.wtLockBarText}>
              <strong>정통사주 유료풀이 잠금</strong>
              <em>전체 풀이 열기 <span aria-hidden="true">→</span></em>
            </span>
          </button>
        </div>
      </section>

      {/* ⑩ 5컷 비밀·잠금 (세로 2:3 풀블리드) → 캡슐 2개 */}
      <section className={styles.wtScene} aria-label="잠긴 이야기 예고">
        <div className={`${styles.wtCut} ${styles.wtCut23} ${styles.wtCutSecret}`} data-wt-cut="secret">
          <Image src={WT_CUTS.secret} alt="촛불에 얼굴 반쪽만 비친 채 봉인된 두루마리와 황동 자물쇠를 든 명운록 판정관"
            fill sizes={CUT_SIZES} className={`${styles.wtCutImage} ${styles.wtCutImageCover}`} loading="lazy" />
        </div>
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>여기까지가 무료로 펴 본 겉장이야.</p>
          <p className={styles.wtCapsule}>돈이 트이는 때, 맞는 일, 흔드는 인연, 피해야 할 살 — 결론은 전체 풀이에 있어.</p>
        </div>
      </section>

      {/* ⑪ 符 스타일 총점 카드 — grade.score를 "원국 지표 ○○점"으로 정직하게 표기 + 메인 CTA */}
      <section className={styles.wtSection} aria-labelledby="wt-score">
        <div className={`${styles.wtCard} ${styles.wtScoreCard}`} data-wt-card="score">
          <div className={styles.wtScoreSealRow}>
            <span className={`font-myeongjo ${styles.wtScoreSeal}`} aria-hidden="true">符</span>
          </div>
          <p className={styles.wtScoreKicker}>{name ? `${name}님의` : "네"} 타고난 사주팔자</p>
          <h3 id="wt-score" className={`font-myeongjo ${styles.wtScoreTitle}`}>원국 지표 총점</h3>
          <p className={styles.wtScoreNum}><strong>{grade.score}</strong><span>점</span></p>
          <p className={styles.wtScoreLabel}>원국 지표 {grade.score}점 · {grade.typeName} · 상위 {grade.rankPercent}%</p>
          <p className={styles.wtScorePrice}>
            {offerRegular != null && offerRegular > offerPrice && <del>{formatKRW(offerRegular)}</del>}
            <strong>{formatKRW(offerPrice)}</strong>
            {offerDiscount > 0 && <em>{offerDiscount}%↓</em>}
          </p>
          <button type="button" onClick={onBuyClick} className={`${styles.cta} ${styles.wtScoreCta}`} data-webtoon-buy>
            내 사주팔자, 전체 풀이 해석 보기 <span aria-hidden="true">→</span>
          </button>
          <p className={styles.wtScoreNote}>1회 결제 · 결제 확인 후 전체 열람</p>
        </div>
      </section>

      {/* ⑫ 목차 "5부 · 15장" 아코디언 — 밝은 카드 + 아바타 + "궁금한 부를 눌러 봐." + 1부만 기본 펼침 */}
      <section className={styles.wtSection} aria-labelledby="wt-toc">
        <div className={`${styles.wtCard} ${styles.wtTocCard}`} data-wt-card="toc">
          <div className={styles.wtTocHead}>
            <span className={`font-myeongjo ${styles.wtTocAvatar}`} aria-hidden="true">命</span>
            <div className={styles.wtTocHeadText}>
              <p className={styles.wtCardEyebrow}>— 深 層 報 告 —</p>
              <h3 id="wt-toc" className={`font-myeongjo ${styles.wtTocTitle}`}>5부 · {totalItems}장</h3>
            </div>
          </div>
          <p className={styles.wtTocHint}>궁금한 부를 눌러 봐.</p>
          <div className={styles.wtAccordion}>
            {reportParts.map((part, i) => (
              <details key={part.no} className={styles.wtTocPart} open={i === 0}>
                <summary className={styles.wtTocSummary}>
                  <span className={`font-myeongjo ${styles.wtTocNo}`}>{i + 1}부</span>
                  <span className={styles.wtTocPartTitle}>{part.title}</span>
                  <span className={styles.wtTocCount}>{i === 0 ? 2 : 0} / {part.solved.length}</span>
                  <span className={styles.wtTocArrow} aria-hidden="true">▾</span>
                </summary>
                <div className={styles.wtTocBody}>
                  <ul>
                    {part.solved.map((line, j) => {
                      const open = i === 0 && j < 2;
                      return (
                        <li key={line} className={`${styles.wtTocItem} ${open ? styles.wtTocItemOpen : styles.wtTocItemLock}`}>
                          <span>{line}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className={styles.wtTocLockedLine}>{part.locked}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ⑬ 6컷 마무리 여운 (세로 2:3 풀블리드) + 캡슐 3줄 + 하이라이트 pill CTA */}
      <section className={styles.wtScene} aria-label="마무리 인사">
        <div className={`${styles.wtCut} ${styles.wtCut23} ${styles.wtCutClosing}`} data-wt-cut="closing">
          <Image src={WT_CUTS.closing} alt="촛불과 달빛 아래 손님 쪽으로 몸을 기울여 마지막 말을 건네는 명운록 판정관"
            fill sizes={CUT_SIZES} className={`${styles.wtCutImage} ${styles.wtCutImageCover}`} loading="lazy" />
        </div>
        <div className={`${styles.wtCaps} ${styles.wtCapsClosing}`}>
          <p className={styles.wtCapsule}>운은 흘러가는 길을 알아야 잡혀.</p>
          <p className={styles.wtCapsule}>언제 뚫리고 어디서 막히는지 — 전체 풀이가 그 길을 짚어 줘.</p>
          <p className={styles.wtCapsule}>더 상세한 풀이를 받아봐.</p>
          <button type="button" onClick={onBuyClick} className={styles.wtClosingCta} data-webtoon-buy>
            전체 풀이 열기 <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>
    </div>
  );
}
