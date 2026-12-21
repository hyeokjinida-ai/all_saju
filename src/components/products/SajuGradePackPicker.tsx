"use client";

import { useId } from "react";
import { formatKRW } from "@/lib/utils";
import { GRADE_UPSELL_CATALOG, gradeUpsellQuote, type GradePackSelection } from "@/lib/saju/grade-upsell";
import styles from "./SajuGrade.module.css";

import { WEALTH_TOC } from "@/lib/saju/wealth-toc";

export function SajuGradePackPicker({ selection, onChange, name, onBuy }: {
  selection: GradePackSelection; onChange: (value: GradePackSelection) => void;
  name: string; onBuy?: () => void;
}) {
  const id = useId();
  const pack = selection === "wealth";
  const quote = gradeUpsellQuote(selection);
  const single = gradeUpsellQuote("saju");
  const bundle = gradeUpsellQuote("wealth");
  return <div data-testid="saju-grade-pack-picker" className={styles.packPicker}>
    <fieldset className={styles.packChoices}>
      <legend className={`font-myeongjo ${styles.packTitle}`}>받으실 풀이를 골라 주세요</legend>
      {(["saju", "wealth"] as const).map(value => {
        const isPack = value === "wealth";
        const option = isPack ? bundle : single;
        return <label key={value} className={styles.packChoice} data-selected={selection === value}>
          <input type="radio" name={`${id}-reading`} value={value} checked={selection === value}
            onChange={() => onChange(value)} aria-describedby={isPack ? `${id}-preview` : undefined} />
          <span className={styles.packChoiceBody}>
            <span className={styles.packChip}>{isPack ? "함께 보기 · 8부" : `${option.discountPercent}% OFF`}</span>
            <strong>{isPack ? "사주 등급 + 재물운 사주" : "사주 등급 전체 풀이"}</strong>
            <span className={styles.packSub}>{isPack ? "전체 리포트 + 재물 흐름 심화" : "사주팔자로 읽는 나의 전체 리포트"}</span>
            <del>정가 {formatKRW(option.regularTotal)}</del>
            <span className={styles.packOptionPrice}>{formatKRW(option.price)}</span>
            <span className={styles.packSaving}>{formatKRW(option.totalDiscount)} 할인</span>
          </span>
        </label>;
      })}
    </fieldset>
    <p id={`${id}-preview`} className={styles.packPreview}>재물운 사주 (8부)를 함께 선택할 수 있어요.</p>
    <div className={styles.packDetails}>
      <div className={styles.packHeading}><h3 className="font-myeongjo">{pack ? "사주 등급 + 재물운 패키지" : "사주 등급 전체 풀이"}</h3><span>{pack ? "PACKAGE" : "전체 풀이"}</span></div>
      <div className={styles.packIncluded}><strong>사주 등급 리포트 전체</strong><span><del>{formatKRW(GRADE_UPSELL_CATALOG.saju.compareAtPrice)}</del> {formatKRW(GRADE_UPSELL_CATALOG.saju.price)}</span></div>
      <p className={styles.packSub}>유형의 이유부터 대운·직업·관계·실천 전략까지, 잠긴 풀이를 모두 엽니다.</p>
      {pack && <div className={styles.packWealth}>
        <div className={styles.packIncluded}><strong>재물운 사주 <small>8부</small></strong><span><del>{formatKRW(GRADE_UPSELL_CATALOG.wealth.price)}</del> {formatKRW(quote.wealthPrice)}</span></div>
        <ol>{WEALTH_TOC.map((title, i) => <li key={title}><span>{i + 1}부</span>{title}</li>)}</ol>
        <p className={styles.packSub}>결제 뒤 주문내역의 [재물운 보기]에서 바로 열려요.</p>
      </div>}
      <dl className={styles.packTotals} data-testid="grade-pack-totals">
        <div><dt>{pack ? "정가 합계" : "정가"}</dt><dd>{formatKRW(quote.regularTotal)}</dd></div>
        <div><dt>단품 할인</dt><dd>−{formatKRW(quote.saleDiscount)}</dd></div>
        {pack && <div><dt>패키지 추가 할인</dt><dd>−{formatKRW(quote.packDiscount)}</dd></div>}
        <div className={styles.packTotalDiscount}><dt>모두 할인</dt><dd>−{formatKRW(quote.totalDiscount)} ({quote.discountPercent}%)</dd></div>
        <div className={styles.packFinal}><dt>{pack ? "함께 받기" : "전체 풀이"}</dt><dd>{formatKRW(quote.price)}</dd></div>
      </dl>
      <p className={styles.packSaving}>{pack ? "패키지 추가 할인 −5,000원" : `${quote.discountPercent}% OFF`}</p>
    </div>
    <p className={styles.packLead}>{pack ? "사주 등급과 돈의 흐름을 한 자리에서" : "등급 다음, 내 삶에 쓰는 법까지 읽어보세요"}</p>
    <button type="button" data-testid="grade-pack-buy" onClick={onBuy} className={styles.cta}>
      {name ? `${name}님 ` : ""}{pack ? "사주 등급 + 재물운 함께 받기" : "사주 등급 전체 풀이"} <span aria-hidden="true">→</span>
    </button>
  </div>;
}
