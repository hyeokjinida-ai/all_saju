"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { SajuWizard } from "@/components/saju/SajuWizard";
import { useCampaignAttribution } from "@/hooks/useCampaignAttribution";
import { SajuGradeLandingLayer } from "./SajuGradeLandingLayer";
import styles from "./SajuGrade.module.css";

type Phase = "intro" | "form" | "result";
type Props = Omit<ComponentProps<typeof SajuWizard>, "onGradePhase" | "onGradeBack">;

// 히어로 영상: 원본 hero_v9_loop_v2.mp4(1080p·10.67MB)를 720p·H.264·1.69MB로 다시 뽑은 판(소리 없음).
// 포스터는 그 첫 프레임(21KB)이라 느린 망에서도 첫 화면이 바로 차고, 재생이 시작돼도 그림이 튀지 않는다.
const HERO_VIDEO = "/products/saju-grade/hero_v9_loop_v2_720.mp4";
const HERO_POSTER = "/products/saju-grade/hero_v9_loop_v2_720.webp";

/** autoPlay 는 preload 를 무시하고 곧바로 영상을 받는다. 그래서 영상 주소는 페이지 로드(=버튼이 눌리는 시점) 뒤에 단다.
 *  그 전까지는 포스터만 보인다 — 느린 망에서 영상이 첫 화면 JS 와 대역을 다투지 않게(W11b). */
function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (document.readyState === "complete") { setSrc(HERO_VIDEO); return; }
    const on = () => setSrc(HERO_VIDEO);
    window.addEventListener("load", on, { once: true });
    return () => window.removeEventListener("load", on);
  }, []);
  useEffect(() => {
    if (src) void ref.current?.play().catch(() => { /* 저전력 모드 등 자동재생이 막히면 포스터로 둔다 */ });
  }, [src]);
  return <video ref={ref} src={src} poster={HERO_POSTER}
    autoPlay muted loop playsInline preload="metadata" aria-hidden="true" className={styles.heroMedia} />;
}

export function SajuGradeFunnel(props: Props) {
  useCampaignAttribution();
  const [phase, setPhase] = useState<Phase>(props.demo ? "result" : "intro");

  return <div className={`world-sangun mx-auto w-full max-w-[560px] ${styles.page}`} data-grade-phase={phase}>
    {phase === "intro" ? (
      <header id="grade-hero" className={styles.hero}>
        <HeroVideo />
        <p className={`font-myeongjo ${styles.heroBrand}`}>명운록</p>
        <div className={styles.heroSpace} aria-hidden="true" />
        <div className={styles.heroCenter}>
          <h1 className={`font-myeongjo ${styles.heroTitle}`}>하늘이 점지한<br />귀한 사주를 찾습니다</h1>
          <p className={styles.heroSub}>내 사주는 몇 % 안에 들까요?</p>
        </div>
        <div className={styles.heroSpace} aria-hidden="true" />
        <div className={styles.heroCtaBlock}>
          <p className={styles.heroRank}>전체 사주 중 상위 <strong>4.2%</strong> 안에 드는 사주가 나옵니다</p>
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
