"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { SajuWizard } from "@/components/saju/SajuWizard";
import { useCampaignAttribution } from "@/hooks/useCampaignAttribution";
import { fromAdClick, funnel, loadTiming } from "@/lib/funnel-track";
import { readGradeWay } from "@/lib/saju-grade/way";
import { isFamilyVisit } from "@/lib/saju-grade/family-visit";
import { clearFreeDraft, markFreeKeepY, pickFreeRestore, setKeptView } from "@/lib/saju-grade/free-keep";
import { useLandingLook } from "@/lib/funnel-look";
import { SajuGradeLandingLayer } from "./SajuGradeLandingLayer";
import { SajuGradeHero, SajuGradeLandingFooter, SajuGradeLiveBoard } from "./SajuGradeLandingParts";
import styles from "./SajuGrade.module.css";

type Phase = "intro" | "form" | "result";
type Props = Omit<ComponentProps<typeof SajuWizard>, "onGradePhase" | "onGradeBack" | "gradeRestore">;
type Restore = ReturnType<typeof pickFreeRestore>;

// 랜딩 순서는 천기문 랜딩(saju-v9) 그대로(2026-12-22 형님 지시):
// 한자 로고 → 「하늘이 점지한 …」 한 줄 → 희소성 질문 → 상위 % 한 줄 → 버튼 → 열람 숫자 → 지금 보는 분들 → 하단.
// 버튼을 누르면 랜딩 위에 단계형 입력 창(SajuGradeStepForm)이 뜬다. 긴 설명·FAQ·무료/유료 비교는 두지 않는다.
export function SajuGradeFunnel(props: Props) {
  useCampaignAttribution();
  const [phase, setPhase] = useState<Phase>(props.demo ? "result" : "intro");
  const opened = useRef(false);
  // 12/31 ① — 이 기기에 남은 무료 결과(6시간)·적던 입력(이 탭 30분)을 다시 그린다. 서버 HTML 은 랜딩 그대로라 마운트 뒤에 고른다.
  // 고르기 전에는 랜딩 아래 층(다시 온 손님 선물)을 안 붙인다 — 결과를 다시 그릴 때 입구 선물이 한 번 더 세지 않게.
  const [restore, setRestore] = useState<Restore>(null);
  const [checked, setChecked] = useState(!!props.demo);
  // W53 — 랜딩 도착(데모 아님) 한 번. 메타로는 안 나간다(funnel-track → trackOwn).
  // 12/30 fam=1 — 자식 카드로 들어온 가족 방문. 보고서가 등급 새 손님 수·두 길 도착에서 빼고 「산 뒤 카드」 칸에 따로 센다.
  // 12/31 ① kept=result|draft — 남은 무료 결과·적던 입력을 다시 그린 도착(표시만, 새 손님 수에서 뺄 수 있게).
  useEffect(() => {
    if (props.demo) return;
    const fam = isFamilyVisit();
    const got = fam ? null : pickFreeRestore();
    funnel("funnel_land", "saju-grade", { fb: fromAdClick(), way: readGradeWay() && "old", ...(fam ? { fam: 1 } : {}), ...(got ? { kept: got.kind } : {}), ...loadTiming() });
    if (got) {
      setRestore(got);
      setKeptView(got.kind === "result");
      setPhase(got.kind === "result" ? "result" : "form");
    }
    setChecked(true);
  }, [props.demo]);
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

  // 12/31 ① — 결과를 보다 떠날 때 보던 자리를 적어 두고, 다시 그린 결과는 그 자리에서 이어 보게 한다.
  useEffect(() => {
    if (phase !== "result" || props.demo || isFamilyVisit()) return;
    const save = () => markFreeKeepY(window.scrollY);
    const onVis = () => { if (document.visibilityState === "hidden") save(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", save);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pagehide", save); };
  }, [phase, props.demo]);
  useEffect(() => {
    const y = restore?.kind === "result" ? restore.keep.y ?? 0 : 0;
    if (!y) return;
    const timers = [0, 150, 500].map(ms => window.setTimeout(() => window.scrollTo(0, y), ms));
    return () => timers.forEach(t => window.clearTimeout(t));
  }, [restore]);

  // 12/31 ① — 입력 창·결과에서 휴대폰 뒤로 가기 한 번은 랜딩 첫 화면으로. 두 번째는 막지 않는다(그대로 사이트 밖).
  // 한 칸만 걸어 둔다: 이미 걸린 칸(새로고침·결제 화면에서 돌아옴)이면 다시 걸지 않는다.
  const inside = phase !== "intro" && !props.demo;
  useEffect(() => {
    if (!inside || isFamilyVisit()) return; // 가족 카드 손님은 뒤로 가면 원래대로 유료 결과지로
    try {
      if (!window.history.state?.__gradeStep) window.history.pushState({ ...(window.history.state ?? {}), __gradeStep: 1 }, "", window.location.href);
    } catch { return; }
    const onPop = () => { if (!window.history.state?.__gradeStep) toIntro(); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [inside]);
  function toIntro() {
    clearFreeDraft(); // 닫은 입력은 다시 열지 않는다(남은 무료 결과는 그대로 둔다 — 앱 갔다 오면 다시 보이게)
    setKeptView(false);
    setRestore(null);
    setPhase("intro");
  }
  // 입력 창 ✕ — 걸어 둔 칸이 있으면 그 칸을 걷어 낸다(popstate 가 랜딩으로 돌린다). 안 걷으면 뒤로 가기가 한 번 헛돈다.
  const closeForm = () => {
    if (window.history.state?.__gradeStep) window.history.back();
    else toIntro();
  };

  return <div className={`world-sangun mx-auto w-full max-w-[560px] ${styles.page}`} data-grade-phase={phase}>
    {phase !== "result" && <>
      <SajuGradeHero onStart={() => { funnel("funnel_start", "saju-grade", { at: "hero" }); landLook.how("start"); setPhase("form"); }} />
      <SajuGradeLiveBoard />
      <SajuGradeLandingFooter />
    </>}
    {/* 입력 창 → 로딩 → 결과까지 위저드를 그대로 붙여 둬야 입력·결제 상태가 산다. */}
    {phase !== "intro" && <SajuWizard {...props} onGradePhase={setPhase} onGradeBack={closeForm} gradeRestore={restore} />}
    {phase === "intro" && !props.demo && checked && <SajuGradeLandingLayer />}
  </div>;
}
