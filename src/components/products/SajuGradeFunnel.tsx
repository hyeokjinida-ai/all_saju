"use client";

import { useState, type ComponentProps } from "react";
import { SajuWizard } from "@/components/saju/SajuWizard";
import { useCampaignAttribution } from "@/hooks/useCampaignAttribution";
import styles from "./SajuGrade.module.css";

type Phase = "intro" | "form" | "result";
type Props = Omit<ComponentProps<typeof SajuWizard>, "onGradePhase" | "onGradeBack">;

export function SajuGradeFunnel(props: Props) {
  useCampaignAttribution();
  const [phase, setPhase] = useState<Phase>(props.demo ? "result" : "intro");

  return <div className={`world-sangun mx-auto w-full max-w-[560px] ${styles.page}`} data-grade-phase={phase}>
    {phase === "intro" ? (
      <header id="grade-hero" className={styles.hero}>
        <video src="/products/saju-grade/hero.mp4" poster="/products/saju-grade/hero.webp"
          autoPlay loop muted playsInline preload="auto" role="img"
          aria-label="달빛 아래 검은 도포를 입고 부채를 든 젊은 도사" className={styles.heroMedia} />
        <div>
          <p className="font-myeongjo text-[15px] tracking-[.35em]">명운록</p>
          <h1 className={`font-myeongjo ${styles.heroTitle}`}>정통 사주</h1>
          <p className="mt-3 text-[13px] tracking-[.03em] text-[#e3d8c6]">여덟 글자에 새겨진 당신의 자리</p>
        </div>
        <div className={styles.heroSpace} aria-hidden="true" />
        <div>
          <h2 className={`font-myeongjo ${styles.heroHook}`}>나는 몇 등급일까?</h2>
          <p className="mt-2 text-[14px] text-[#e5dccb]">당신의 사주 등급을 알려드립니다.</p>
          <p className={styles.heroPill}>같은 날 태어나도 사주 등급은 다릅니다<br /><strong>1등급은 상위 4.2%</strong></p>
        </div>
        <div className="mt-6">
          <button type="button" className={styles.cta} data-grade-hero-cta onClick={() => setPhase("form")}>
            무료로 사주등급 확인하기 <span aria-hidden="true">→</span>
          </button>
          <p className={styles.caption}>30초만 투자하면 나만의 사주 분석 완료</p>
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
  </div>;
}
