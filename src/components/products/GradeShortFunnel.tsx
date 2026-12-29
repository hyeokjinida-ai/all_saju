"use client";

import { useEffect, useRef, useState } from "react";
import type { GradeResultInput } from "@/lib/saju-grade/schema";
import type { SajuGrade } from "@/lib/saju/grade";
import type { GradeShort } from "@/lib/saju/grade-short";
import type { ResultView } from "@/lib/saju/result-view";
import { useCampaignAttribution } from "@/hooks/useCampaignAttribution";
import { track, uid } from "@/lib/analytics";
import { useLandingLook } from "@/lib/funnel-look";
import type { FunnelBuyAt } from "@/lib/funnel-points";
import { fromAdClick, funnel, loadTiming, useWaitClock } from "@/lib/funnel-track";
import { COUNT_MS, FOUND_MS, GradeShortCount } from "./GradeShortCount";
import { GradeShortResult } from "./GradeShortResult";
import { SajuGradeLandingLayer } from "./SajuGradeLandingLayer";
import { SajuGradeStepForm } from "./SajuGradeStepForm";
import s from "./GradeShort.module.css";
import gradeStyles from "./SajuGrade.module.css";

type Phase = "land" | "form" | "count" | "result";
// 결제 화면에 갔다가 뒤로 오면 풀이를 다시 보인다(생일을 또 넣지 않게). 이 탭 안에서만.
const BACK_KEY = "mr-grade-short";
type Person = { gender: "male" | "female"; calendar: "solar" | "lunar"; birthDate: string; birthTime: string; timeUnknown: boolean; name: string };
type Chart = { grade: SajuGrade; short: GradeShort; pillars: ResultView["pillars"] };

/** 등급 도장(12/29 형님 「좌측 우측 등급도장찍어줘」 · 「이상한 효과 ㄴㄴ」 — 얼룩 없이 깨끗하게) */
function Stamp({ tier, animal }: { tier: 1 | 7; animal: string }) {
  return <figcaption className={s.stamp} data-tier={tier} aria-label={`${tier}등급 ${animal}`}>
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <rect x="8" y="8" width="184" height="184" rx="12" fill="#C2261A" /><rect x="19" y="19" width="162" height="162" rx="6" fill="none" stroke="#FFF1DC" strokeWidth="4" />
      <text x="100" y="80" fontSize="50">{tier}등급</text><text x="100" y="160" fontSize={animal.length > 1 ? 78 : 88}>{animal}</text>
    </svg>
  </figcaption>;
}

export function GradeShortFunnel() {
  useCampaignAttribution();
  const [phase, setPhase] = useState<Phase>("land");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [calendar, setCalendar] = useState<"solar" | "lunar">("solar");
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [name, setName] = useState("");
  const [chart, setChart] = useState<Chart | null>(null);
  const [found, setFound] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);

  useEffect(() => { if (phase === "result") window.scrollTo(0, 0); }, [phase]);

  // 기록은 지금 길과 같은 이름·같은 때에 남긴다(두 길을 같은 자로 재려고). way=two 하나만 더 붙는다.
  useEffect(() => { funnel("funnel_land", "saju-grade", { fb: fromAdClick(), way: "two", ...loadTiming() }); }, []);
  const landLook = useLandingLook("saju-grade", phase === "land", "[data-grade-short]");
  useWaitClock("saju-grade", { loading: phase === "count", ready: phase === "result" });
  useEffect(() => {
    try {
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      const raw = nav?.type === "back_forward" && sessionStorage.getItem(BACK_KEY);
      if (!raw) return;
      const { person, chart } = JSON.parse(raw) as { person: Person; chart: Chart };
      if (!chart?.grade || !chart.short || !person?.birthDate) return;
      setGender(person.gender); setCalendar(person.calendar); setBirthDate(person.birthDate);
      setBirthTime(person.birthTime); setTimeUnknown(person.timeUnknown); setName(person.name);
      setChart(chart); setPhase("result");
    } catch { /* 못 읽으면 첫 화면부터 */ }
  }, []);

  async function count() {
    if (busy.current || !gender || !birthDate) return;
    busy.current = true; setError(""); setFound(false); setPhase("count");
    track("grade_lead", { slug: "saju-grade" });
    let reason = "network";
    try {
      const [res] = await Promise.all([
        fetch("/api/saju/chart", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nickname: name.trim() || undefined, birthDate, birthTime: timeUnknown ? null : birthTime || null,
            timeUnknown, gender, calendar, concerns: [], slug: "saju-grade", teaser: true, short: true }) }),
        new Promise((r) => setTimeout(r, COUNT_MS)),
      ]);
      const json = await res.json();
      if (!json?.ok || !json.grade || !json.short) { reason = String(json?.reason ?? "no_short"); throw new Error(); }
      track("teaser_view", { slug: "saju-grade" });
      setChart({ grade: json.grade, short: json.short, pillars: json.view?.pillars ?? [] });
      setFound(true);
      await new Promise((r) => setTimeout(r, FOUND_MS));
      setPhase("result");
    } catch {
      track("teaser_fail", { slug: "saju-grade", reason });
      setError("사주를 꺼내지 못했어요. 한 번만 다시 눌러 주세요.");
      setPhase("land");
    } finally { busy.current = false; }
  }

  async function buy(at: FunnelBuyAt) {
    if (busy.current || !chart || !gender) return;
    busy.current = true; setError("");
    funnel("funnel_buy", "saju-grade", { at });
    track("grade_checkout", { slug: "saju-grade" });
    const id = uid();
    const person = { name: name.trim(), birthDate, birthTime: timeUnknown ? "" : birthTime, timeUnknown, gender, calendar };
    const input: GradeResultInput = { sessionId: id, ...person, grade: { ...chart.grade, daeunYears: chart.grade.daeunYears ?? [] } };
    try {
      const res = await fetch("/api/saju-grade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "result", input }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      try {
        // short — 결제 첫 칸을 「이 그림자, 용일까 호랑이일까?」로 시작하게 하는 표시(SajuGradePay)
        localStorage.setItem(`saju-grade-result:${id}`, JSON.stringify({ ...person, grade: chart.grade, pillars: chart.pillars, resultId: id, short: true }));
        localStorage.setItem("saju-grade-latest", id);
        sessionStorage.setItem(BACK_KEY, JSON.stringify({ person: { ...person, name: name.trim() }, chart }));
      } catch { /* 저장소가 막혀도 서버에 둔 결과로 이어 간다 */ }
      window.location.assign(`/products/saju-grade/pay#${data.resultId}`);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "저장하지 못했어요. 다시 눌러 주세요.");
      busy.current = false;
    }
  }

  const g = gender === "male" ? "f" : "m";
  return <div className={`world-sangun ${s.page}`} data-grade-short={phase}>
    {error && <p role="alert" className={s.alert}>{error}</p>}
    {(phase === "land" || phase === "form") && <header id="grade-hero" className={s.hero}>
      <h1 className="font-myeongjo">같은 날 태어났는데<br /><em>왜 나만</em> 이렇게 살지?</h1>
      <div className={s.two}>
        {/* eslint-disable @next/next/no-img-element */}
        <figure><img src="/products/saju-grade/short/rich.webp" alt="햇살 드는 거실에서 차를 마시며 웃는 여자" width={560} height={718} fetchPriority="high" /><Stamp tier={1} animal="용" /></figure>
        <figure><img src="/products/saju-grade/short/tired.webp" alt="어두운 부엌에서 이마를 짚고 지쳐 있는 여자" width={560} height={718} fetchPriority="high" /><Stamp tier={7} animal="메기" /></figure>
        {/* eslint-enable @next/next/no-img-element */}
      </div>
      <p className={s.sub}>한 명은 용, 한 명은 메기</p>
      <p className={`font-myeongjo ${s.ask}`}>너는 어느 쪽일까?</p>
      <button type="button" className={s.btn} onClick={() => { funnel("funnel_start", "saju-grade", { at: "hero" }); landLook.how("start"); setPhase("form"); }} data-short-start data-grade-hero-cta>내 팔자 보기 <span aria-hidden="true">→</span></button>
      <p className={s.tiny}>무료 · 가입 없이 1분</p>
    </header>}
    {phase === "form" && <div className={gradeStyles.gradeFormRoot}><SajuGradeStepForm gender={gender} calendar={calendar} birthDate={birthDate} birthTime={birthTime} timeUnknown={timeUnknown}
      name={name} loading={false} submitLabel="내 팔자 보기" onGender={setGender} onCalendar={setCalendar}
      onBirth={(d) => setBirthDate(d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : "")}
      onTime={(t, unknown) => { setBirthTime(t); setTimeUnknown(unknown); }} onName={setName}
      onSubmit={() => void count()} onClose={() => setPhase("land")} /></div>}
    {phase === "land" && <SajuGradeLandingLayer />}
    {phase === "count" && <GradeShortCount dosa={g} birthYear={Number(birthDate.slice(0, 4))} found={found} />}
    {phase === "result" && chart && gender && <GradeShortResult grade={chart.grade} short={chart.short} pillars={chart.pillars} name={name.trim()} dosa={g} onBuy={(at) => void buy(at)} />}
  </div>;
}
