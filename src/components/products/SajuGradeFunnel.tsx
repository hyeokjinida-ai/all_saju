"use client";

import { useState, type ComponentProps } from "react";
import { SajuWizard } from "@/components/saju/SajuWizard";
import { useCampaignAttribution } from "@/hooks/useCampaignAttribution";
import { SajuGradeLandingLayer } from "./SajuGradeLandingLayer";
import styles from "./SajuGrade.module.css";

type Phase = "intro" | "form" | "result";
type Props = Omit<ComponentProps<typeof SajuWizard>, "onGradePhase" | "onGradeBack">;

export function SajuGradeFunnel(props: Props) {
  useCampaignAttribution();
  const [phase, setPhase] = useState<Phase>(props.demo ? "result" : "intro");

  return <div className={`world-sangun mx-auto w-full max-w-[560px] ${styles.page}`} data-grade-phase={phase}>
    {phase === "intro" ? (
      <header id="grade-hero" className={styles.hero}>
        <video src="/products/saju-grade/hero_v9_loop_v2.mp4" poster="/products/saju-grade/hero_v9_loop_v2.webp"
          autoPlay muted loop playsInline preload="auto" aria-hidden="true" className={styles.heroMedia} />
        <p className={`font-myeongjo ${styles.heroBrand}`}>명운록</p>
        <div className={styles.heroSpace} aria-hidden="true" />
        <div className={styles.heroCenter}>
          <h1 className={`font-myeongjo ${styles.heroTitle}`}>하늘이 점지한<br />귀한 사주를 찾습니다</h1>
          <p className={styles.heroSub}>내 여덟 글자는 몇 % 안에 들까요?</p>
        </div>
        <div className={styles.heroSpace} aria-hidden="true" />
        <div className={styles.heroCtaBlock}>
          <p className={styles.heroRank}>전체 여덟 글자 중 상위 <strong>4.2%</strong> 안에 드는 사주가 나옵니다</p>
          <button type="button" className={styles.cta} data-grade-hero-cta onClick={() => setPhase("form")}>
            내 사주 등급 바로 확인하기 <span aria-hidden="true">→</span>
          </button>
          <p className={styles.caption}>회원가입 없이 30초면 확인</p>
        </div>
      </header>
    ) : (
      // Keep the wizard mounted through loading → result so its input and checkout state survive.
      <div className={phase === "form" ? styles.formStage : undefined}>
        {phase === "form" && <video src="/products/saju-grade/hero.mp4" poster="/products/saju-grade/hero.webp"
          autoPlay loop muted playsInline preload="auto" aria-hidden="true" className={styles.formBackdrop} />}
        <SajuWizard {...props} onGradePhase={setPhase} onGradeBack={() => setPhase("intro")} />
      </div>
    )}
    {phase === "intro" && !props.demo && <SajuGradeLandingLayer />}
  </div>;
}
