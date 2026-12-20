"use client";

import { useState, type FormEvent } from "react";
import type { GradeResultInput } from "@/lib/saju-grade/schema";
import type { SajuGrade } from "@/lib/saju/grade";
import styles from "./SajuGradeCheckout.module.css";

function fmtBirth(digits: string) {
  const s = digits.slice(0, 8);
  return [s.slice(0, 4), s.slice(4, 6), s.slice(6, 8)].filter(Boolean).join(".");
}
function isValidBirth(d: string) {
  if (d.length !== 8) return false;
  const y = +d.slice(0, 4), m = +d.slice(4, 6), day = +d.slice(6, 8);
  if (y < 1930 || y > new Date().getFullYear() || m < 1 || m > 12 || day < 1 || day > 31) return false;
  const dt = new Date(y, m - 1, day);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === day;
}

type Props = {
  sessionId: string; couponToken?: string; paymentKey: string; orderId: string; depositor?: string;
  onDone: (snapshot: unknown) => void;
};

/**
 * 선결제(바로 결제) 뒤에 나오는 생년월일시 입력 폼.
 * 여기서 실제 만세력(/api/saju/chart)으로 여덟 글자를 계산하고, 이미 승인된 결제 영수증과 함께
 * /api/saju-grade status 로 유료 결과지 다섯 장을 받아 연다. 추가 결제는 없다.
 */
export function SajuGradeDirectBirthForm({ sessionId, couponToken, paymentKey, orderId, depositor, onDone }: Props) {
  const [name, setName] = useState("");
  const [gender, setGender] = useState<"" | "male" | "female">("");
  const [birthRaw, setBirthRaw] = useState("");
  const [calendar, setCalendar] = useState<"solar" | "lunar">("solar");
  const [birthTime, setBirthTime] = useState("");
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const birthDate = birthRaw.length === 8 && isValidBirth(birthRaw)
    ? `${birthRaw.slice(0, 4)}-${birthRaw.slice(4, 6)}-${birthRaw.slice(6, 8)}` : "";
  const valid = !!birthDate && !!gender;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || busy) return;
    setBusy(true); setError(""); setMessage("만세력으로 여덟 글자를 계산하고 있어요…");
    try {
      const chartResponse = await fetch("/api/saju/chart", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: name.trim() || undefined, birthDate,
          birthTime: timeUnknown ? null : birthTime || null, timeUnknown,
          gender, calendar, concerns: [], slug: "saju-grade", teaser: true,
        }),
      });
      const chart = await chartResponse.json().catch(() => ({}));
      if (!chartResponse.ok || !chart?.ok || !chart?.grade) {
        throw new Error(chart?.reason === "rate_limited" ? "잠시 뒤 다시 시도해 주세요." : "만세력 계산에 실패했어요. 잠시 후 다시 시도해 주세요.");
      }
      const grade = chart.grade as SajuGrade;
      const input: GradeResultInput = {
        sessionId, name: name.trim(), birthDate, birthTime: timeUnknown ? "" : birthTime,
        timeUnknown, gender: gender as "male" | "female", calendar,
        grade: { ...grade, daeunYears: grade.daeunYears ?? [] },
      };
      const statusResponse = await fetch("/api/saju-grade", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionId}` },
        body: JSON.stringify({ action: "status", input, depositor, paymentKey, orderId, couponToken }),
      });
      const snapshot = await statusResponse.json().catch(() => ({}));
      if (!statusResponse.ok) throw new Error(snapshot?.error || "결과지를 열지 못했어요. 잠시 후 다시 시도해 주세요.");
      try {
        localStorage.setItem(`saju-grade-result:${sessionId}`, JSON.stringify({
          resultId: sessionId, name: name.trim(), birthDate, birthTime: timeUnknown ? "" : birthTime,
          timeUnknown, gender, calendar, grade,
        }));
      } catch { /* 저장소가 막혀도 이번 화면에서는 결과지를 연다 */ }
      setMessage("");
      onDone(snapshot);
    } catch (err) {
      setMessage("");
      setError(err instanceof Error ? err.message : "결과지를 열지 못했어요. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return <form className={styles.birthCard} onSubmit={(e) => void submit(e)} aria-labelledby="direct-birth-title" data-grade-birth-form>
    <h2 id="direct-birth-title" className="font-myeongjo">생년월일시 입력</h2>
    <p className={styles.lead}>입력한 정보는 방금 결제한 유료 결과지 계산에만 쓰입니다.</p>
    <div className={styles.formGrid}>
      <label className={styles.field} htmlFor="direct-name"><span>이름 <em>(선택)</em></span>
        <input className={styles.input} id="direct-name" type="text" autoComplete="given-name" maxLength={30}
          placeholder="예: 박지수" value={name} onChange={e => setName(e.target.value)} />
      </label>
      <fieldset className={styles.field}>
        <legend>성별</legend>
        <div className={styles.toggle} role="group" aria-label="성별">
          {([["male", "남자"], ["female", "여자"]] as const).map(([value, label]) =>
            <button key={value} type="button" aria-pressed={gender === value} className={`${styles.toggleBtn} ${gender === value ? styles.toggleOn : ""}`}
              onClick={() => setGender(value)}>{label}</button>)}
        </div>
      </fieldset>
      <div className={styles.field}>
        <label htmlFor="direct-birth"><span>생년월일</span></label>
        <input className={styles.input} id="direct-birth" type="text" inputMode="numeric" placeholder="1994.06.15" maxLength={10}
          value={fmtBirth(birthRaw)} onChange={e => setBirthRaw(e.target.value.replace(/\D/g, "").slice(0, 8))} />
        {birthRaw.length > 0 && birthRaw.length < 8 && <p className={styles.formHint}>숫자 여덟 자리(연4 · 월2 · 일2)를 이어서 입력해 주세요</p>}
        {birthRaw.length === 8 && !isValidBirth(birthRaw) && <p className={styles.formHint}>올바른 날짜가 아니에요</p>}
        <div className={styles.toggle} role="group" aria-label="생일 달력">
          {([["solar", "양력"], ["lunar", "음력"]] as const).map(([value, label]) =>
            <button key={value} type="button" aria-pressed={calendar === value} className={`${styles.toggleBtn} ${calendar === value ? styles.toggleOn : ""}`}
              onClick={() => setCalendar(value)}>{label}</button>)}
        </div>
      </div>
      <div className={styles.field}>
        <label htmlFor="direct-time"><span>태어난 시간</span></label>
        <div className={styles.timeRow}>
          <input className={styles.input} id="direct-time" type="time" value={birthTime} disabled={timeUnknown}
            onChange={e => setBirthTime(e.target.value)} />
          <label className={styles.checkboxRow} htmlFor="direct-time-unknown">
            <input id="direct-time-unknown" type="checkbox" checked={timeUnknown} onChange={e => setTimeUnknown(e.target.checked)} />
            <span>태어난 시간 몰라요</span>
          </label>
        </div>
      </div>
    </div>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    <button type="submit" className={`${styles.button} ${styles.birthSubmit}`} disabled={!valid || busy} data-grade-birth-submit>
      {busy ? (message || "결과지를 여는 중…") : <>유료 결과지 열기 <span aria-hidden="true">→</span></>}
    </button>
    <p className={styles.birthNote}>결제는 이미 끝났습니다. 추가 결제 없이 다섯 장을 엽니다.</p>
  </form>;
}
