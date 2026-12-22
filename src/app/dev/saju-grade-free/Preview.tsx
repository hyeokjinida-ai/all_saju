"use client";

import { SajuGradeWebtoon } from "@/components/products/SajuGradeWebtoon";
import gradeStyles from "@/components/products/SajuGrade.module.css";
import type { SajuGrade } from "@/lib/saju/grade";
import type { ResultView } from "@/lib/saju/result-view";
import type { ChartRow } from "@/lib/saju/teaser";

// 운영 결과 화면(SajuWizard → SajuGradeTeaser 웹툰형)과 같은 겉 틀로 감싼다. 결제 단추는 아무 일도 안 한다.
export function Preview(props: { grade: SajuGrade; birthDate: string; gender: "male" | "female"; pillars: ResultView["pillars"]; chartRows: ChartRow[] }) {
  return (
    <div className={`world-sangun ${gradeStyles.gradeResult}`} style={{ margin: "0 auto" }}>
      <article className={`world-sangun ${gradeStyles.page} ${gradeStyles.result}`} data-grade-result-variant="webtoon">
        <SajuGradeWebtoon grade={props.grade} name="검수" birthDate={props.birthDate} gender={props.gender} pillars={props.pillars}
          chartRows={props.chartRows} person="검수" onBuyClick={() => {}} ctaLabel="" />
      </article>
    </div>
  );
}
