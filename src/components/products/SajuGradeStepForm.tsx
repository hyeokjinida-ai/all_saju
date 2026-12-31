"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { funnel, funnelOnce, useInputClock } from "@/lib/funnel-track";
import { isFamilyVisit } from "@/lib/saju-grade/family-visit";
import { FAMILY_RELATION_GENDER, FAMILY_RELATION_KO, type FamilyRelation } from "@/lib/saju-grade/family-voice";
import { GRADE_INPUT_STEPS } from "@/lib/funnel-points";
import styles from "./SajuGrade.module.css";

// 사주 등급 입력 — 천기문 랜딩(saju-v9)처럼 버튼을 누르면 뜨는 단계형 창(2026-12-22 형님 지시).
// 순서: 성별 → 양력/음력·생년월일 → 태어난 시간(모름) → 이름 → 제출.
// 천기문의 다섯째 MBTI 단계는 우리 계산에 안 쓰므로 넣지 않는다.
// 문구는 천기문과 8글자 이상 겹치지 않게 바꿔 썼다(scripts/test-saju-grade-free-cheongimun.ts 가 검사).
export const GRADE_STEP_COPY = {
  close: "입력 창 닫기",
  back: "이전 단계로",
  gender: "성별을 골라 주세요",
  female: "여성",
  male: "남성",
  birth: "언제 태어나셨나요?",
  solar: "양력",
  lunar: "음력",
  year: "년도",
  month: "월",
  day: "일",
  time: "몇 시에 태어나셨나요?",
  timeSub: "몰라도 괜찮아요. 아래 칸에 체크하고 넘어가요.",
  hour: "시",
  minute: "분",
  timeUnknown: "태어난 시간 몰라요",
  name: "어떻게 불러 드릴까요?",
  nameSub: "풀이 첫 줄에 이 이름이 들어가요. 비워 둬도 돼요.",
  namePlaceholder: "예: 박지수",
  next: "다음",
  submit: "무료로 내 사주 등급 보기",
  loading: "만세력으로 사주를 꺼내는 중이에요…",
  privacy: "입력하신 정보는 사주 풀이에만 사용돼요.",
} as const;

/** 유료 결과지의 가족 카드에서 온 손님 — 묻는 말을 바꾸고 이름 칸은 안 묻는다(12/26 뮤즈 「멈칫하는 곳은 이름 입력」). */
export const GRADE_STEP_FAMILY_COPY = {
  ...GRADE_STEP_COPY,
  gender: "누구 사주를 볼까요?",
  female: "딸·며느리",
  male: "아들·남편·사위",
  birth: "생일이 언제인가요?",
  time: "몇 시에 태어났나요?",
  submit: "무료 풀이 먼저 보기",
} as const;

/** W70 — 가족 방문 첫 단계: 누구 사주인지 관계로 고른다(성별은 관계에서 정해진다). 풀이가 부르는 말(네 아이·네 남편…)이 이 값으로 갈린다. */
const FAMILY_PICKS: FamilyRelation[] = ["son", "daughter", "husband", "wife", "son_in_law", "daughter_in_law"];

const pad = (n: number | string) => String(n).padStart(2, "0");

type Gender = "male" | "female";
type Calendar = "solar" | "lunar";

export function SajuGradeStepForm({ gender, calendar, birthDate, birthTime, timeUnknown, name, loading, submitLabel,
  onGender, onCalendar, onBirth, onTime, onName, onSubmit, onClose, relation, onRelation, startAt = 1 }: {
  gender: Gender | ""; calendar: Calendar | ""; birthDate: string; birthTime: string; timeUnknown: boolean; name: string;
  loading: boolean;
  submitLabel?: string;
  onGender: (v: Gender) => void;
  onCalendar: (v: Calendar) => void;
  /** 8자리 숫자(YYYYMMDD). 아직 다 안 골랐으면 빈 문자열 */
  onBirth: (digits: string) => void;
  onTime: (time: string, unknown: boolean) => void;
  onName: (v: string) => void;
  onSubmit: () => void;
  onClose: () => void;
  /** W70 가족 방문만 — 고른 관계 */
  relation?: FamilyRelation | null;
  onRelation?: (v: FamilyRelation) => void;
  /** 12/31 ① 입력 중 새로고침 — 적던 값으로 다시 열 때 채운 데까지 건너뛴다. 지나온 단계는 다시 세지 않는다. */
  startAt?: number;
}) {
  const [family] = useState(isFamilyVisit);
  const C = family ? GRADE_STEP_FAMILY_COPY : GRADE_STEP_COPY;
  const TOTAL = family ? 3 : 4;
  const first = Math.min(Math.max(1, startAt), TOTAL);
  const [step, setStep] = useState(first);
  // W53 — 단계가 열릴 때마다 한 번(이 창 수명 동안), 닫으면 어느 단계에서 어떻게 닫았는지. 입력 값은 안 보낸다.
  const stepSeen = useRef(new Set<string>(first > 1 ? Array.from({ length: first }, (_, i) => String(i + 1)) : []));
  // W61 B2 — 창을 연 뒤 초(t) · 그 단계에 머문 초(st) · 떠날 때 빈 칸 이름(miss, 값 아님)
  const missRef = useRef<() => string>(() => "");
  const clock = useInputClock("saju-grade", { on: true, step, loading, miss: () => missRef.current() });
  useEffect(() => {
    funnelOnce(stepSeen.current, String(step), () => funnel("funnel_step", "saju-grade", { n: step, name: GRADE_INPUT_STEPS[step - 1], t: clock.t() }));
  }, [step, clock.t]);
  const close = (how: "x" | "dim" | "esc") => {
    funnel("funnel_close", "saju-grade", { n: step, how, t: clock.t(), st: clock.st(), miss: missRef.current() || undefined });
    onClose();
  };
  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; });
  const [y, setY] = useState(birthDate.slice(0, 4));
  const [m, setM] = useState(birthDate ? String(+birthDate.slice(5, 7)) : "");
  const [d, setD] = useState(birthDate ? String(+birthDate.slice(8, 10)) : "");
  const [hh, setHh] = useState(birthTime ? String(+birthTime.slice(0, 2)) : "");
  const [mm, setMm] = useState(birthTime ? String(+birthTime.slice(3, 5)) : "");

  const years = useMemo(() => {
    const out: number[] = [];
    for (let v = new Date().getFullYear(); v >= 1930; v--) out.push(v);
    return out;
  }, []);
  // 양력은 그달 마지막 날까지, 음력은 30일까지
  const lastDay = calendar === "lunar" ? 30 : y && m ? new Date(+y, +m, 0).getDate() : 31;

  // 화면 뒤 랜딩이 같이 스크롤되지 않게 잠그고, Esc 로 닫는다.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !loading) closeRef.current("esc"); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [loading, onClose]);

  const pickDate = (ny: string, nm: string, nd: string) => {
    const dayMax = calendar === "lunar" ? 30 : ny && nm ? new Date(+ny, +nm, 0).getDate() : 31;
    const safeD = nd && +nd > dayMax ? "" : nd;
    setY(ny); setM(nm); setD(safeD);
    onBirth(ny && nm && safeD ? `${ny}${pad(nm)}${pad(safeD)}` : "");
  };
  const pickTime = (nh: string, nmin: string) => {
    setHh(nh); setMm(nmin);
    onTime(nh === "" ? "" : `${pad(nh)}:${pad(nmin || "0")}`, false);
  };

  const birthOk = !!birthDate && !!calendar;
  const timeOk = timeUnknown || hh !== "";
  missRef.current = () => {
    const empty: (string | false)[] = step === 1 ? [!gender && "gender"]
      : step === 2 ? [!calendar && "cal", !y && "year", !m && "month", !d && "day"]
      : step === 3 ? [!timeOk && "hour"] : [];
    return empty.filter(Boolean).join(",");
  };
  const titleId = `grade-step-title-${step}`;

  return <div className={`world-sangun ${styles.stepLayer}`} data-grade-step-form data-grade-step={step}>
    <div className={styles.stepDim} role="presentation" onClick={() => { if (!loading) close("dim"); }} />
    <form className={styles.stepPanel} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-busy={loading}
      onSubmit={e => { e.preventDefault(); if (step < TOTAL) return; if (!loading) onSubmit(); }}>
      <div className={styles.stepHead}>
        <button type="button" className={styles.stepBack} aria-label={C.back} disabled={loading}
          style={step === 1 ? { visibility: "hidden" } : undefined} onClick={() => setStep(s => Math.max(1, s - 1))}>‹</button>
        <div className={styles.stepDots} aria-label={`${TOTAL}단계 중 ${step}단계`}>
          {Array.from({ length: TOTAL }, (_, i) => <span key={i} className={i + 1 === step ? styles.stepDotOn : styles.stepDot} />)}
        </div>
        <button type="button" className={styles.stepClose} aria-label={C.close} disabled={loading} onClick={() => close("x")}>✕</button>
      </div>

      {step === 1 && <div className={styles.stepBody}>
        <p id={titleId} className={`font-myeongjo ${styles.stepTitle}`}>{C.gender}</p>
        {family && onRelation ? (
          <div className={`${styles.stepGender} ${styles.stepRelation}`}>
            {FAMILY_PICKS.map((value) =>
              <button key={value} type="button" data-grade-relation={value} data-grade-gender={FAMILY_RELATION_GENDER[value]} aria-pressed={relation === value}
                onClick={() => { onGender(FAMILY_RELATION_GENDER[value]); onRelation(value); window.setTimeout(() => setStep(2), 200); }}>
                {FAMILY_RELATION_KO[value]}
              </button>)}
          </div>
        ) : (
        <div className={styles.stepGender}>
          {([["female", "♀", C.female], ["male", "♂", C.male]] as const).map(([value, mark, label]) =>
            <button key={value} type="button" data-grade-gender={value} aria-pressed={gender === value}
              onClick={() => { onGender(value); window.setTimeout(() => setStep(2), 200); }}>
              <span aria-hidden="true">{mark}</span>{label}
            </button>)}
        </div>
        )}
      </div>}

      {step === 2 && <div className={styles.stepBody}>
        <p id={titleId} className={`font-myeongjo ${styles.stepTitle}`}>{C.birth}</p>
        <div className={styles.stepToggle} aria-label="생일 달력">
          {([["solar", C.solar], ["lunar", C.lunar]] as const).map(([value, label]) =>
            <button key={value} type="button" aria-pressed={calendar === value} onClick={() => {
              onCalendar(value);
              if (value === "lunar" && d && +d > 30) pickDate(y, m, "");
            }}>{label}</button>)}
        </div>
        <div className={styles.stepSelects}>
          <select id="grade-year" aria-label={C.year} value={y} onChange={e => pickDate(e.target.value, m, d)}>
            <option value="">{C.year}</option>
            {years.map(v => <option key={v} value={v}>{v}년</option>)}
          </select>
          <select id="grade-month" aria-label={C.month} value={m} onChange={e => pickDate(y, e.target.value, d)}>
            <option value="">{C.month}</option>
            {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i + 1}월</option>)}
          </select>
          <select id="grade-day" aria-label={C.day} value={d} onChange={e => pickDate(y, m, e.target.value)}>
            <option value="">{C.day}</option>
            {Array.from({ length: lastDay }, (_, i) => <option key={i} value={i + 1}>{i + 1}일</option>)}
          </select>
        </div>
        <button type="button" className={styles.cta} data-grade-step-next disabled={!birthOk} onClick={() => setStep(3)}>{C.next}</button>
      </div>}

      {step === 3 && <div className={styles.stepBody}>
        <p id={titleId} className={`font-myeongjo ${styles.stepTitle}`}>{C.time}</p>
        <p className={styles.stepSub}>{C.timeSub}</p>
        <div className={styles.stepSelects}>
          <select id="grade-hour" aria-label={C.hour} value={hh} disabled={timeUnknown} onChange={e => pickTime(e.target.value, mm)}>
            <option value="">{C.hour}</option>
            {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{pad(i)}시</option>)}
          </select>
          <select id="grade-minute" aria-label={C.minute} value={mm} disabled={timeUnknown || hh === ""} onChange={e => pickTime(hh, e.target.value)}>
            <option value="">{C.minute}</option>
            {Array.from({ length: 60 }, (_, i) => <option key={i} value={i}>{pad(i)}분</option>)}
          </select>
        </div>
        <label className={styles.stepUnknown} htmlFor="grade-time-unknown">
          <input id="grade-time-unknown" type="checkbox" checked={timeUnknown}
            onChange={e => onTime(e.target.checked ? "" : hh === "" ? "" : `${pad(hh)}:${pad(mm || "0")}`, e.target.checked)} />
          {C.timeUnknown}
        </label>
        {family
          ? <button type="submit" className={styles.cta} data-grade-step-submit disabled={loading || !timeOk || !birthOk || !gender}>
              {loading ? <span role="status">{C.loading}</span> : <>{C.submit} <span aria-hidden="true">→</span></>}
            </button>
          : <button type="button" className={styles.cta} data-grade-step-next disabled={!timeOk} onClick={() => setStep(4)}>{C.next}</button>}
      </div>}

      {step === 4 && <div className={styles.stepBody}>
        <p id={titleId} className={`font-myeongjo ${styles.stepTitle}`}>{C.name}</p>
        <p className={styles.stepSub}>{C.nameSub}</p>
        <input id="grade-name" className={styles.stepInput} type="text" autoComplete="given-name" placeholder={C.namePlaceholder}
          value={name} disabled={loading} onChange={e => onName(e.target.value)} />
        <button type="submit" className={styles.cta} data-grade-step-submit disabled={loading || !birthOk || !gender}>
          {loading ? <span role="status">{C.loading}</span> : <>{submitLabel ?? C.submit} <span aria-hidden="true">→</span></>}
        </button>
        <p className={styles.formPrivacy}>{C.privacy}</p>
      </div>}
    </form>
  </div>;
}
