"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { SajuWizard } from "@/components/saju/SajuWizard";
import { useCampaignAttribution } from "@/hooks/useCampaignAttribution";
import { fromAdClick, funnel, loadTiming } from "@/lib/funnel-track";
import { readGradeWay } from "@/lib/saju-grade/way";
import { isFamilyVisit } from "@/lib/saju-grade/family-visit";
import { useLandingLook } from "@/lib/funnel-look";
import { SajuGradeLandingLayer } from "./SajuGradeLandingLayer";
import { SajuGradeHero, SajuGradeLandingFooter, SajuGradeLiveBoard } from "./SajuGradeLandingParts";
import styles from "./SajuGrade.module.css";

type Phase = "intro" | "form" | "result";
type Props = Omit<ComponentProps<typeof SajuWizard>, "onGradePhase" | "onGradeBack">;

// 랜딩 순서는 천기문 랜딩(saju-v9) 그대로(2026-12-22 형님 지시):
// 한자 로고 → 「하늘이 점지한 …」 한 줄 → 희소성 질문 → 상위 % 한 줄 → 버튼 → 열람 숫자 → 지금 보는 분들 → 하단.
// 버튼을 누르면 랜딩 위에 단계형 입력 창(SajuGradeStepForm)이 뜬다. 긴 설명·FAQ·무료/유료 비교는 두지 않는다.
export function SajuGradeFunnel(props: Props) {
  useCampaignAttribution();
  const [phase, setPhase] = useState<Phase>(props.demo ? "result" : "intro");
  const opened = useRef(false);
  // W53 — 랜딩 도착(데모 아님) 한 번. 메타로는 안 나간다(funnel-track → trackOwn).
  // 12/30 fam=1 — 자식 카드로 들어온 가족 방문. 보고서가 등급 새 손님 수·두 길 도착에서 빼고 「산 뒤 카드」 칸에 따로 센다.
  useEffect(() => { if (!props.demo) funnel("funnel_land", "saju-grade", { fb: fromAdClick(), way: readGradeWay() && "old", ...(isFamilyVisit() ? { fam: 1 } : {}), ...loadTiming() }); }, [props.demo]);
  // W61 B1 — 첫 화면을 얼마나·어디까지 보다 떠났나(시작 단추를 봤나). 입력 창이 열리면 how=start 로 한 번.
  const landLook = useLandingLook("saju-grade", phase === "intro" && !props.demo, "[data-grade-phase]");

  // 12/26 — 유료 결과지의 가족 카드에서 왔으면 입력 창을 바로 연다.
  useEffect(() => {
    if (props.demo || !isFamilyVisit()) return;
    funnel("funnel_start", "saju-grade", { at: "family" });
    setPhase((p) => (p === "intro" ? "form" : p));
  }, [props.demo]);

  // 입력 창은 랜딩 중간에서도 열릴 수 있다 — 결과가 뜨면 웹툰 첫 칸부터 보이게 맨 위로 올린다.
  useEffect(() => {
    if (phase === "form") opened.current = true;
    if (phase === "result" && opened.current) window.scrollTo(0, 0);
  }, [phase]);

  return <div className={`world-sangun mx-auto w-full max-w-[560px] ${styles.page}`} data-grade-phase={phase}>
    {phase !== "result" && <>
      <SajuGradeHero onStart={() => { funnel("funnel_start", "saju-grade", { at: "hero" }); landLook.how("start"); setPhase("form"); }} />
      <SajuGradeLiveBoard />
      <SajuGradeLandingFooter />
    </>}
    {/* 입력 창 → 로딩 → 결과까지 위저드를 그대로 붙여 둬야 입력·결제 상태가 산다. */}
    {phase !== "intro" && <SajuWizard {...props} onGradePhase={setPhase} onGradeBack={() => setPhase("intro")} />}
    {phase === "intro" && !props.demo && <SajuGradeLandingLayer />}
  </div>;
}
