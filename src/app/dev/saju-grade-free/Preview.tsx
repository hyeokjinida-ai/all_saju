"use client";

import { SajuGradeManga } from "@/components/products/SajuGradeManga";
import { SajuGradeWebtoon } from "@/components/products/SajuGradeWebtoon";
import type { GradeW50Set } from "@/lib/saju/grade-blocker-scene";
import type { MangaEpisode } from "@/lib/saju/grade-manga";
import gradeStyles from "@/components/products/SajuGrade.module.css";
import type { SajuGrade } from "@/lib/saju/grade";
import type { ResultView } from "@/lib/saju/result-view";
import type { ChartRow } from "@/lib/saju/teaser";
import type { FamilyRelation } from "@/lib/saju-grade/family-voice";

// 운영 결과 화면(SajuWizard → SajuGradeTeaser 웹툰형)과 같은 겉 틀로 감싼다. 결제 단추는 아무 일도 안 한다.
export function Preview(props: { grade: SajuGrade; name: string; birthDate: string; gender: "male" | "female"; pillars: ResultView["pillars"]; chartRows: ChartRow[]; moneyScene?: boolean; binderScene?: boolean; w50Set?: GradeW50Set; family?: { relation: FamilyRelation | null } | null }) {
  return (
    <div className={`world-sangun ${gradeStyles.gradeResult}`} style={{ margin: "0 auto" }}>
      <article className={`world-sangun ${gradeStyles.page} ${gradeStyles.result}`} data-grade-result-variant="webtoon">
        <SajuGradeWebtoon grade={props.grade} name={props.name} birthDate={props.birthDate} gender={props.gender} pillars={props.pillars}
          chartRows={props.chartRows} person={props.name} onBuyClick={() => {}} ctaLabel="" moneyScene={props.moneyScene} binderScene={props.binderScene} w50Set={props.w50Set} family={props.family} />
      </article>
    </div>
  );
}

/** 만화 한 편만 — 운영 웹툰 틀(.wt) 안에 그린다(풍선 글자 크기 = 운영) */
export function MangaOnly({ episode, ground }: { episode: MangaEpisode; ground: string }) {
  return (
    <div className={`world-sangun ${gradeStyles.gradeResult}`} style={{ margin: "0 auto" }}>
      <div className={gradeStyles.wt}><SajuGradeManga episode={episode} ground={ground} /></div>
    </div>
  );
}
