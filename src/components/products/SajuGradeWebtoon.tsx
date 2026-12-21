"use client";

import Image from "next/image";
import type { Ref } from "react";
import { PillarChart } from "@/components/saju/PillarChart";
import { ELEMENT_META, type ElementKey, type ResultView } from "@/lib/saju/result-view";
import type { SajuGrade } from "@/lib/saju/grade";
import type { ChartRow } from "@/lib/saju/teaser";
import { formatKRW } from "@/lib/utils";
import styles from "./SajuGrade.module.css";

// 웹툰 말풍선형 무료 결과(v9) — 천기문 result-v9 구조를 참고해 명운록 톤으로 다시 쓴 판.
// 기본 v6 결과지(SajuGradeTeaser)는 그대로 두고, `?v=webtoon`·쿠키 `saju_grade_rv=webtoon`일 때만 이 본문이 선다.
// 배치 원칙(천기문 v9 대조 반영):
//  · 말풍선은 꼬리 없는 가운데 정렬 캡슐(pill) — 컷 위에 얹을 때는 머리 위 여백에 1줄만, 이어지는 대사는 컷 바깥(컷과 카드 사이)에 세로로 쌓는다.
//  · 1컷(오프닝)은 세로형 그대로, 2~4컷은 3:2 가로형으로 잘라 얼굴·손·핵심 소품(object-position)이 프레임 안에 오게 한다.
//  · 컷 → 캡슐 → 한지 카드가 번갈아 흐르고, 마지막 캡슐에서 잠금 벽·결제로 이어진다.

// 천기문 v9과 같이 성별 "반대" 캐릭터를 띄운다 — 남성 손님에겐 여자 도사(확정 3안), 여성·미상 손님에겐 남자 도사(확정 1안).
const WT_CUTS_FEMALE_DOSA = {
  open: "/products/saju-grade/webtoon/cut1_open_dosa.webp",
  point: "/products/saju-grade/webtoon/cut2_point_dosa.webp",
  explain: "/products/saju-grade/webtoon/cut3_explain_dosa.webp",
  secret: "/products/saju-grade/webtoon/cut4_secret_dosa.webp",
} as const;
const WT_CUTS_MALE_DOSA = {
  open: "/products/saju-grade/webtoon/cut1_open_male.webp",
  point: "/products/saju-grade/webtoon/cut2_point_male.webp",
  explain: "/products/saju-grade/webtoon/cut3_explain_male.webp",
  secret: "/products/saju-grade/webtoon/cut4_secret_male.webp",
} as const;

const PAPER_ELEMENT_TEXT: Record<ElementKey, string> = {
  wood: "#2f6b4a", fire: "#9E3B2E", earth: "#85641c", metal: "#56606c", water: "#36588f",
};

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
  grade, name, birthDate, gender, pillars, chartRows, heroRef, person,
  onBuyClick, ctaLabel, offerPrice, offerRegular, offerDiscount,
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

  const ohaengBubble = [
    strongest ? `오행을 세어 보니 ${strongest.ko}(${strongest.hanja})가 ${strongest.count}글자로 제일 세.` : "오행을 세어 봤어.",
    missing.length ? ` ${missing.map(o => `${o.ko}(${o.hanja})`).join("·")}는 한 글자도 없어.` : total > 0 ? " 다섯 기운이 다 들어 있지." : "",
  ].join("");
  const sinsalBubble = sinsal.length
    ? `네 원국에 붙은 귀인·신살은 ${sinsal.slice(0, 4).join(" · ")}${sinsal.length > 4 ? ` 외 ${sinsal.length - 4}개` : ""}.`
    : "이 원국에서 드러난 신살은 아직 없어.";

  return (
    <div className={styles.wt} data-grade-webtoon="v9">
      {/* ① 오프닝 컷 — 의뢰를 받고 두루마리를 펴는 장면 (세로형 · 머리 위 여백에 1줄 캡슐) */}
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
        <div className={styles.wtHead}>
          <p className={styles.wtKicker}>명운록 · 사주 등급 무료 풀이</p>
          <h2 className={`font-myeongjo ${styles.wtName}`}>{name ? `${name}님의` : "네"} 사주팔자</h2>
          <div className={styles.wtBadges}>
            <span className={`${styles.wtBadge} ${styles.wtBadgePrimary}`}>{grade.typeName}</span>
            <span className={styles.wtBadge}>상위 {grade.rankPercent}%</span>
            {dayPillar && <span className={styles.wtBadge}>{dayPillar}</span>}
          </div>
        </div>
      </header>

      {/* ② 원국표 — 실제 8글자(시 모름 6글자) */}
      <section className={styles.wtSection} aria-labelledby="wt-chart">
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>
            {shown.length === 4 ? "해·달·날·시, 네 기둥을 한 칸씩 펴 보자." : "태어난 해부터 한 칸씩 펴 보자."}
          </p>
        </div>
        <div className={styles.wtCard} data-wt-card="chart">
          <p className={styles.wtCardEyebrow}>— 01 · 原 局 —</p>
          <h3 id="wt-chart" className={`font-myeongjo ${styles.wtCardTitle}`}>네 사주의 원국</h3>
          <p className={styles.wtCardLead}>
            {shown.length
              ? `${shown.length === 4 ? "8글자" : `${knownCount}글자`}${shown.length === 4 ? " · 해·달·날·시" : " · 태어난 시각을 몰라 시주는 뺐어"}`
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

      {/* ③ 짚어주기 컷(가로형) → 바깥 캡슐 2개 */}
      <section className={styles.wtScene} aria-label="사주 유형 판정">
        <div className={`${styles.wtCut} ${styles.wtCutLand} ${styles.wtCutPoint}`} data-wt-cut="point">
          <Image src={WT_CUTS.point} alt="손님 쪽을 손가락으로 가리키며 금빛 별을 짚어 주는 명운록 판정관"
            fill sizes={CUT_SIZES} className={`${styles.wtCutImage} ${styles.wtCutImageCover}`} loading="lazy" />
        </div>
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>네 사주는 <strong className={styles.wtKey}>{grade.typeName}</strong>.</p>
          <p className={styles.wtCapsule}>{grade.typeLine}</p>
        </div>
      </section>

      {/* ④ 오행 분포 카드 */}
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

      {/* ⑤ 설명 컷(가로형) → 바깥 캡슐 1개 */}
      <section className={styles.wtScene} aria-label="오행 설명">
        <div className={`${styles.wtCut} ${styles.wtCutLand} ${styles.wtCutExplain}`} data-wt-cut="explain">
          <Image src={WT_CUTS.explain} alt="펼친 한지 위에 다섯 빛의 오행 구슬을 띄운 채 붓을 든 명운록 판정관"
            fill sizes={CUT_SIZES} className={`${styles.wtCutImage} ${styles.wtCutImageCover}`} loading="lazy" />
        </div>
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>기운이 쏠린 자리는 약점이 아니야. 어디서 힘을 내는지 보여 주는 지도지.</p>
        </div>
      </section>

      {/* ⑥ 귀인·신살 카드 + 유형을 가른 자리 */}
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

      {/* ⑦ 잠재력 지표 카드 */}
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

      {/* ⑧ 비밀 컷(가로형) → 바깥 캡슐 2개 */}
      <section className={styles.wtScene} aria-label="잠긴 이야기 예고">
        <div className={`${styles.wtCut} ${styles.wtCutLand} ${styles.wtCutSecret}`} data-wt-cut="secret">
          <Image src={WT_CUTS.secret} alt="촛불에 얼굴 반쪽만 비친 채 봉인된 두루마리와 황동 자물쇠를 든 명운록 판정관"
            fill sizes={CUT_SIZES} className={`${styles.wtCutImage} ${styles.wtCutImageCover}`} loading="lazy" />
        </div>
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>여기까지가 무료로 펴 본 겉장이야.</p>
          <p className={styles.wtCapsule}>돈이 트이는 때, 맞는 일, 흔드는 인연, 피해야 할 살 — 결론은 전체 풀이에 있어.</p>
        </div>
      </section>

      {/* ⑨ 잠금 벽 → 전체 풀이 */}
      <section className={styles.wtLock} aria-label="전체 명식 분석 잠금">
        <div className={styles.lockedWall}>
          <Image src="/products/saju-grade/lock-wall-b.webp" alt="당신의 다음 3년은 여기서 잠겨 있습니다"
            width={1026} height={636} sizes="(max-width: 560px) calc(100vw - 32px), 528px" className={styles.lockedWallImage} />
        </div>
        <p className={`font-myeongjo ${styles.wtLockKicker}`}>— 여기까지가 무료 풀이 —</p>
        <h3 className={`font-myeongjo ${styles.wtLockTitle}`}>
          {name ? `${name}님` : "네"} 사주의 나머지 반쪽은<br />전체 풀이에 담겨 있어.
        </h3>
        <ul className={styles.wtLockList} aria-label="잠긴 네 가지 비밀">
          {secrets.slice(0, 4).map((secret, i) => (
            <li key={secret}>
              <span className={styles.wtLockNo}>0{i + 1}</span>
              <Image src="/products/saju-grade/lock-brass-96.webp" alt="" aria-hidden width={96} height={96} className={styles.wtLockIcon} />
              <span className={styles.wtLockText}>{secret}</span>
              <span className={styles.wtLockState}>잠김</span>
            </li>
          ))}
        </ul>
        <div className={styles.wtLockOffer}>
          <p className={styles.wtLockPrice}>
            {offerRegular != null && offerRegular > offerPrice && <del>{formatKRW(offerRegular)}</del>}
            <strong>{formatKRW(offerPrice)}</strong>
            {offerDiscount > 0 && <em>{offerDiscount}%↓</em>}
          </p>
          <button type="button" onClick={onBuyClick} className={styles.cta} data-webtoon-buy>
            {ctaLabel} <span aria-hidden="true">→</span>
          </button>
          <p className={styles.note}>1회 결제 · 결제 확인 후 전체 열람</p>
        </div>
      </section>
    </div>
  );
}
