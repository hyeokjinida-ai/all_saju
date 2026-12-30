// 사주 등급 유료 결과지(v3 · 짧은 유료 웹툰) — 390px 모바일 한 줄 조판.
// 시안: W5 v3 — Figma MYoz7XjrYdcYhbZRG7Rh9Z 프레임 203:3 `AFTER_v3_웹툰형_390`, PNG `D:\saju_paid_1222\export_v3\`.
//   히어로·총 잠재력·바쁘면 여기만 → 들어가며 → 잠겨 있던 네 가지 → 목차 → 1~15장 → 도사의 편지 → 업셀 자리.
//   W26: 첫 카드·잠긴 넷은 무료 결과(웹툰판)와 같은 숫자·같은 말 — 무료 쪽 값(free-side.ts)을 결과 화면이 넘긴다.
//   장 틀: 표지 컷+말풍선 → 말풍선 칸 2개 → 계산 카드 → 형광펜 한 줄 → 도사의 직언 → 자세히 보기(접힘) → 다음 장 예고. 소품 칸 없음.
//   시안의 「새 컷 D○○ · 지금 m○○ 임시」 딱지는 손님 화면에 넣지 않는다.
// 칸 이름과 순서는 Figma `AFTER_v2.1_읽을곳_390`과 같다: skim → (장마다) one_line · jikeon · detail(bold) · next.
// 색·글꼴은 W5 spec.md 토큰. 숫자는 전부 저장된 JSON(코드 계산값)에서 온다 — 이 화면은 계산하지 않는다.
//
// 서버 컴포넌트다. 접힘은 <details>, 형광펜은 InkMark(클라이언트 조각), 주소 복사만 GradeSaveLink(클라이언트).
import { GradeTierOpen } from "./GradeTierOpen";
import type { CSSProperties, ReactNode } from "react";
import { InkMark } from "@/components/saju/InkMark";
import { artRatio, artSrc, CHAPTER_ART, HERO_ART, INTRO_ART, LETTER_ART, MONEY_BG, SECRETS_ART, WHY_ART } from "@/lib/saju-grade/paid/art";
import type { GradeFreeSide } from "@/lib/saju-grade/paid/free-side";
import { HOWTO_LINES, isDeep } from "@/lib/saju-grade/paid/outline";
import { buildGradePromises, type GradeBinderExtra, type GradePromise } from "@/lib/saju-grade/paid/promise";
import { gradeTotalPotential } from "@/lib/saju/grade-potential";
import type { Bubble, GradeCard, GradeChapter, GradeExtra, GradePaidResult as Result, GradeTodo, GradeWhy } from "@/lib/saju-grade/paid/types";
import { GradeSaveLink } from "./GradeSaveLink";
import { gradeLeakYears, gradeTurnYear } from "@/lib/saju-grade/paid/money-year";
import { familyYouLine, josa as fjosa, type FamilyVoice } from "@/lib/saju-grade/family-voice";
import { GRADE_BLOCKER_FIX, GRADE_BLOCKER_TITLE } from "@/lib/saju/grade-blocker-scene";
import { GradeMidUpsell, MID_UPSELL_AFTER_CHAPTER } from "./GradeMidUpsell";

const C = {
  ink: "#0F0F12", hanji: "#EFE7D6", card: "#F6EDD9", stroke: "#D5AC91", inset: "#EFE6D3",
  gold: "#D4A037", goldHi: "#F5C76B", seal: "#9E3B2E", bubble: "#FFFDF7", bubbleLine: "#1A1410", bubbleText: "#111111",
  text: "#2A2219", desc: "#64543E", dim: "#8A7C66", onDark: "#F6EDD9", onDarkSoft: "#C9BFA9", darkBox: "#1B1712",
  leaf: "linear-gradient(160deg,#F8EBC4 0%,#EED690 55%,#E0BE6E 100%)",
};
const SERIF = "var(--font-serif-kr), 'Noto Serif KR', serif";
const PENDING_LINE = "도사가 아직 이 장을 쓰고 있어요. 잠시 뒤 다시 열어 주세요.";
const HL: CSSProperties = {
  backgroundColor: "transparent", backgroundImage: "linear-gradient(rgba(158,59,46,.22), rgba(158,59,46,.22))",
  backgroundRepeat: "no-repeat", color: C.text, padding: "0.04em 0.2em", borderRadius: 2,
  boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone",
};

// ── 그림 + 말풍선 ──────────────────────────────────────────
function Img({ src, ratio = "2 / 3", fit = "cover", style }: { src: string; ratio?: string; fit?: "cover" | "contain"; style?: CSSProperties }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" decoding="async"
      style={{ display: "block", width: "100%", aspectRatio: ratio, objectFit: fit, objectPosition: "50% 20%", ...style }} />
  );
}

/** W59 — 말풍선은 끊어 읽히게: 문장마다 줄을 바꾸고, 도사의 짧은 말은 크게. */
const beatsOf = (t: string) => t.split(/(?<=[.?!…])\s+/).filter(Boolean);
const dosaSize = (t: string) => (t.length <= 14 ? { fontSize: 22, lineHeight: "32px" } : t.length <= 26 ? { fontSize: 18, lineHeight: "27px" } : { fontSize: 16, lineHeight: "25px" });

function BubbleBox({ b, guestName }: { b: Bubble; guestName: string }) {
  const guest = b.speaker === "guest";
  return (
    <div style={{ display: "flex", justifyContent: guest ? "flex-end" : "flex-start" }}>
      <div style={{ position: "relative", maxWidth: "80%" }}>
        {guest && (
          <span style={{ position: "absolute", top: -11, right: 12, background: C.seal, color: "#fff", fontSize: 10, fontWeight: 700,
            padding: "2px 7px", borderRadius: 999 }}>{guestName}</span>
        )}
        <p data-bubble={b.speaker} style={{ margin: 0, background: guest ? "#FBF3E2" : C.bubble, color: C.bubbleText, border: `1.5px solid ${C.bubbleLine}`,
          borderRadius: 17, padding: "11px 15px", fontSize: 15, lineHeight: "23px", fontWeight: 700, boxShadow: "0 3px 0 rgba(0,0,0,.35)",
          wordBreak: "keep-all", ...(guest ? {} : dosaSize(b.text)) }}>{beatsOf(b.text).map((t, i) => <span key={i} style={{ display: "block" }}>{t} </span>)}</p>
      </div>
    </div>
  );
}

/** 컷 한 장 위에 그 칸 말풍선을 대화 순서대로 아래쪽에 쌓는다(도사 왼쪽 · 손님 오른쪽). */
function Panel({ src, ratio, bubbles, guestName, top }: { src: string; ratio?: string; bubbles: Bubble[]; guestName: string; top?: ReactNode }) {
  return (
    <div style={{ position: "relative", background: C.ink }}>
      <Img src={src} ratio={ratio} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(15,15,18,.0) 55%, rgba(15,15,18,.55) 100%)" }} />
      {top}
      {bubbles.length > 0 && (
        <div style={{ position: "absolute", left: 16, right: 16, bottom: 18, display: "flex", flexDirection: "column", gap: 14 }}>
          {bubbles.map((b, i) => <BubbleBox key={i} b={b} guestName={guestName} />)}
        </div>
      )}
    </div>
  );
}

// ── W59 큰 장면 ────────────────────────────────────────────
/** 맨 위 — 무료에서 멈춘 물음 「왜 남들보다 뒤처지는 것 같지?」에 세 칸으로 답한다: 찌르기 → 까닭 → 풀리는 해. 옛 저장본엔 없다. */
function WhyScene({ why, year, dosa, guestName, fam }: { why: GradeWhy; year: number | null; dosa: "m" | "f"; guestName: string; fam?: FamilyVoice }) {
  const cap: CSSProperties = { position: "absolute", top: 0, left: 0, right: 0, textAlign: "center", fontFamily: SERIF, wordBreak: "keep-all", textShadow: "0 2px 14px rgba(8,8,12,.95), 0 0 4px rgba(8,8,12,.9)" };
  const say = (text: string): Bubble[] => [{ slot: 1, speaker: "dosa", text }];
  return (
    <section data-why aria-label="왜 남들보다 뒤처지는 것 같지?" style={{ marginTop: 34 }}>
      <Panel src={artSrc(WHY_ART[0], dosa)} bubbles={say(why.hit)} guestName={guestName} top={
        <h2 style={{ ...cap, margin: 0, padding: "34px 20px 0", fontSize: 27, lineHeight: "41px", fontWeight: 800, color: "#F3EAD8" }}>
          <span style={{ display: "block", fontSize: 18, lineHeight: "30px", fontWeight: 700, color: "#CFC3A8" }}>이렇게 타고났는데</span>{fam ? <>왜 {fjosa(fam.self, "은")}<br />마음만큼 안 풀릴까?</> : <>왜 남들보다<br />뒤처지는 것 같지?</>}
        </h2>} />
      <Panel src={artSrc(WHY_ART[1], dosa)} bubbles={say(why.reason)} guestName={guestName} />
      <Panel src={artSrc(WHY_ART[2], dosa)} bubbles={say(why.turn)} guestName={guestName} top={year ? (
        <p data-why-year style={{ ...cap, margin: 0, padding: "26px 0 0", fontSize: 66, lineHeight: "76px", fontWeight: 800, letterSpacing: "-.03em", color: "#F0CF86" }}>{year}<span style={{ fontSize: 32 }}>년</span></p>) : null} />
    </section>
  );
}

/** 4장 — 무료 돈 장면(형님 확정: 갈라지는 바위와 곳간 · 큰 숫자)과 같은 그림·같은 말인데, 흐렸던 해를 연다. */
function MoneyYearScene({ year, age, fam }: { year: number; age: number | null; fam?: FamilyVoice }) {
  const t: CSSProperties = { position: "relative", zIndex: 2, margin: 0, textShadow: "0 2px 14px rgba(8,8,12,.95), 0 0 4px rgba(8,8,12,.9)" };
  return (
    <div data-money-scene style={{ position: "relative", overflow: "hidden", aspectRatio: "390 / 700", background: C.ink, textAlign: "center", wordBreak: "keep-all", fontFamily: SERIF }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={MONEY_BG} alt="막고 있던 바위가 갈라지고 붉은 실이 끊어지며, 그 너머로 문 열린 곳간이 보인다" loading="lazy" decoding="async"
        style={{ position: "absolute", left: 0, bottom: 0, width: "100%", height: "auto", display: "block" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(#0F0F12 0, #0F0F12 8%, rgba(15,15,18,.45) 22%, rgba(15,15,18,.35) 36%, rgba(15,15,18,0) 48%, rgba(15,15,18,0) 88%, #0F0F12 100%)" }} />
      <p style={{ ...t, paddingTop: 48, fontSize: 19, fontWeight: 700, color: "#CFC3A8" }}>막힌 길이 열리는 해</p>
      <p data-money-year style={{ ...t, marginTop: 26, fontSize: 96, lineHeight: 1, fontWeight: 800, letterSpacing: "-.04em", color: "#F0CF86" }}>{year}<span style={{ fontSize: 42 }}>년</span></p>
      {age != null && <p style={{ ...t, marginTop: 12, fontSize: 17, fontWeight: 700, color: "#CFC3A8" }}>{fam ? (fam.topic === "이 사람" ? "그때 나이" : `${fam.topic} 나이`) : "네 나이"} {age}세</p>}
      <p style={{ ...t, marginTop: 14, fontSize: 26, lineHeight: 1.5, fontWeight: 800, color: "#FBF1DA" }}>그해, 큰돈이 들어온다</p>
    </div>
  );
}

// ── 데이터 카드(계산값) ─────────────────────────────────────
function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const w = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div style={{ flex: 1, height: 7, background: "#E4D9C3", borderRadius: 4, overflow: "hidden" }}>
      <div style={{ width: `${w}%`, height: "100%", background: color, borderRadius: 4 }} />
    </div>
  );
}

function CardBody({ card }: { card: GradeCard }) {
  const row: CSSProperties = { display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: C.text, padding: "6px 0" };
  switch (card.kind) {
    case "bars":
      return <>{card.rows.map(([label, score, note]) => (
        <div key={label} style={row}>
          <span style={{ width: 84, flex: "none", fontWeight: 700 }}>{label}</span>
          <Bar value={score} max={card.max ?? 100} color={C.seal} />
          <span style={{ width: 30, textAlign: "right", fontFamily: SERIF, fontWeight: 700 }}>{score}</span>
          {note && <span style={{ width: 54, fontSize: 11, color: C.dim }}>{note}</span>}
        </div>))}</>;
    case "sip5":
    case "ohaeng5": {
      const items = card.kind === "sip5"
        ? card.items.map(([label, n, color, note]) => ({ key: label, head: label, n, color, note }))
        : card.items.map(([hanja, ko, n, color]) => ({ key: ko, head: `${hanja} ${ko}`, n, color, note: "" }));
      const max = Math.max(1, ...items.map((i) => i.n));
      return <>{items.map((i) => (
        <div key={i.key} style={row}>
          <span style={{ width: 46, flex: "none", fontWeight: 700, fontFamily: SERIF }}>{i.head}</span>
          <Bar value={i.n} max={max} color={i.n === max ? C.seal : C.gold} />
          <span style={{ width: 30, textAlign: "right", fontWeight: 700, color: i.n === max ? C.seal : C.text }}>{i.n}개</span>
          {i.note ? <span style={{ width: 52, fontSize: 11, color: C.dim }}>{i.note}</span> : null}
        </div>))}</>;
    }
    case "timeline": {
      // 저장된 옛 결과도 해 오름차순으로(W26 「지금 2029 2028」) — 「지금」 같은 글자 칸은 앞에 둔다.
      const yearOf = (w: string) => (/^\d{4}$/.test(w) ? Number(w) : 0);
      const items = [...card.items].sort((a, b) => yearOf(a.when) - yearOf(b.when));
      return (
        <div style={{ display: "flex", justifyContent: "space-between", gap: 4, padding: "6px 0" }}>
          {items.map((it, i) => (
            <div key={i} style={{ flex: 1, textAlign: "center" }}>
              <div style={{ fontFamily: SERIF, fontSize: 15, fontWeight: 700, color: it.state === "past" ? C.desc : C.seal }}>{it.when}</div>
              <div style={{ width: 14, height: 14, margin: "8px auto", borderRadius: 999, border: `2px solid ${it.state === "past" ? "#B9AC93" : C.gold}`,
                background: it.state === "now" ? C.gold : it.state === "next" ? "#F3D99A" : "transparent" }} />
              <div style={{ fontSize: 11, lineHeight: "15px", color: it.state === "now" ? C.text : C.desc, fontWeight: it.state === "now" ? 700 : 400 }}>{it.label}</div>
            </div>
          ))}
        </div>
      );
    }
    case "years":
      return <>{card.items.map((y) => (
        <div key={y.year} style={{ ...row, justifyContent: "space-between", borderBottom: "1px solid #E4D9C3" }}>
          <span style={{ fontFamily: SERIF, fontWeight: 700 }}>{y.year}년{y.age != null ? <span style={{ fontSize: 11, color: C.dim, fontFamily: "inherit" }}> · {y.age}세</span> : null}</span>
          <span style={{ fontWeight: 700, color: y.tone === "up" ? "#2f6b4a" : y.tone === "down" ? C.seal : C.desc }}>
            {y.tone === "up" ? "▲ " : y.tone === "down" ? "▼ " : "― "}{y.verdict}
          </span>
        </div>))}</>;
    case "months12": {
      const color = Object.fromEntries(card.legend) as Record<string, string>;
      return (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
            {card.items.map((m) => (
              <div key={m.label} style={{ textAlign: "center", padding: "8px 0", borderRadius: 7, fontSize: 12, fontWeight: 700,
                background: color[m.cls] ?? C.inset, color: m.cls === "점검" ? C.text : "#fff" }}>
                {m.label}<div style={{ fontSize: 10, fontWeight: 400, opacity: 0.9 }}>{m.cls}</div>
              </div>
            ))}
          </div>
        </>
      );
    }
    case "sinsal":
      return <>{card.items.map(([kind, name, meaning]) => (
        <div key={name} style={{ ...row, alignItems: "baseline", borderBottom: "1px solid #E4D9C3" }}>
          <span style={{ width: 86, flex: "none", fontFamily: SERIF, fontWeight: 700, color: C.seal }}>{name}</span>
          <span style={{ flex: 1, lineHeight: "19px" }}>{meaning}<span style={{ fontSize: 11, color: C.dim }}> · {kind}</span></span>
        </div>))}</>;
    case "roadmap3":
      return <>{card.items.map(([when, head, todo], i) => (
        <div key={i} style={{ display: "flex", gap: 12, padding: "8px 0", borderBottom: i < 2 ? "1px solid #E4D9C3" : "none" }}>
          <span style={{ width: 26, height: 26, flex: "none", borderRadius: 999, background: i === 0 ? C.seal : C.gold, color: "#fff",
            fontWeight: 700, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</span>
          <div>
            <div style={{ fontSize: 11, color: C.dim }}>{when}</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{head}</div>
            <div style={{ fontSize: 12, color: C.desc }}>{todo}</div>
          </div>
        </div>))}</>;
    case "ilgan":
      return (
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <div style={{ width: 84, height: 96, flex: "none", borderRadius: 10, background: C.darkBox, border: `1.5px solid ${C.gold}`, display: "flex",
            flexDirection: "column", alignItems: "center", justifyContent: "center", color: C.goldHi, fontFamily: SERIF }}>
            <span style={{ fontSize: 44, lineHeight: "48px", fontWeight: 700 }}>{card.hanja}</span>
            <span style={{ fontSize: 13 }}>{card.element}</span>
          </div>
          <div style={{ fontSize: 13, color: C.text, lineHeight: "24px" }}>
            <div><span style={{ color: C.dim, display: "inline-block", width: 44 }}>일간</span><b>{card.ko}({card.hanja})</b></div>
            <div><span style={{ color: C.dim, display: "inline-block", width: 44 }}>오행</span><b>{card.element}</b></div>
            <div><span style={{ color: C.dim, display: "inline-block", width: 44 }}>강약</span><b>{card.strength || "-"}</b></div>
            <div style={{ color: C.desc }}>{card.line}</div>
          </div>
        </div>
      );
    case "facts":
      return <>{card.rows.map(([k, v]) => (
        <div key={k} style={{ ...row, justifyContent: "space-between", borderBottom: "1px solid #E4D9C3" }}>
          <span style={{ color: C.desc }}>{k}</span><b style={{ textAlign: "right" }}>{v}</b>
        </div>))}</>;
    case "gauge": {
      const steps = Array.from({ length: card.max }, (_, i) => i + 1);
      return (
        <>
          <div style={{ display: "flex", gap: 4 }}>
            {steps.map((s) => (
              <div key={s} style={{ flex: 1, height: 12, borderRadius: 3, background: card.level != null && s <= card.level ? (s === card.level ? C.seal : C.gold) : "#E4D9C3" }} />
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: C.dim, marginTop: 6 }}>
            <span>{card.left}</span><b style={{ color: C.seal, fontSize: 13 }}>{card.label}</b><span>{card.right}</span>
          </div>
        </>
      );
    }
    case "versus": {
      const max = Math.max(1, card.left.score, card.right.score);
      return (
        <>
          {[card.left, card.right].map((s) => (
            <div key={s.label} style={row}>
              <span style={{ width: 56, flex: "none", fontWeight: 700 }}>{s.label}</span>
              <Bar value={s.score} max={max} color={s.score === max ? C.seal : C.gold} />
              <span style={{ width: 30, textAlign: "right", fontWeight: 700 }}>{s.score}</span>
            </div>
          ))}
          <p style={{ margin: "8px 0 0", textAlign: "center", fontFamily: SERIF, fontWeight: 700, color: C.seal, fontSize: 15 }}>{card.verdict}</p>
        </>
      );
    }
  }
}

function DataCard({ card }: { card: GradeCard }) {
  const tip = "tip" in card ? card.tip : undefined;
  const sub = "sub" in card ? card.sub : undefined;
  return (
    <div data-card={card.kind} style={{ background: C.card, border: `1px solid ${C.stroke}`, borderRadius: 11, padding: 14 }}>
      <div style={{ background: C.inset, borderRadius: 9, padding: "12px 14px" }}>
        <div style={{ fontSize: 12, color: C.desc, marginBottom: 8 }}>{card.title}{sub ? <span style={{ color: C.dim }}> · {sub}</span> : null}</div>
        <CardBody card={card} />
        {tip && <p style={{ margin: "10px 0 0", fontSize: 12, fontWeight: 700, color: C.seal, lineHeight: "18px" }}>{tip}</p>}
      </div>
    </div>
  );
}

// ── W15 덧칸 · 그래서 이렇게 ─────────────────────────────────
const MONEY_UP_TAG = "돈이 크게 붙는 해";
const MONEY_LEAK_TAG = "돈이 새기 쉬운 해";
/** 4장 덧칸 — 그해 전체 운(▲▼ 길흉)과 돈 표시가 거꾸로 가는 해는 길흉을 빼고 돈 표시만 남긴다(12/22 형님: A 2030년 「▼ 소흉 · 돈이 크게 붙는 해」). */
export function yearPlanMoneyOnly(y: { tone: string; tag: string }): boolean {
  return (y.tag === MONEY_UP_TAG && y.tone === "down") || (y.tag === MONEY_LEAK_TAG && y.tone === "up");
}

/** W59 — 새 결과는 가장 큰 해가 하나다. 나머지 「돈이 크게 붙는 해」는 「돈이 붙는 해」로 보여 준다(옛 저장본은 best 가 없어 그대로). */
export function yearPlanLabel(y: { tag: string; best?: boolean }, items: { best?: boolean }[]): string {
  if (y.tag !== MONEY_UP_TAG || !items.some((i) => i.best)) return y.tag;
  return y.best ? "가장 큰돈이 들어오는 해" : "돈이 붙는 해";
}

/** ★장 덧칸 — 4장 해마다 할 일 · 5장 멈출 제안 · 15장 달별 순서. 해·나이·길흉은 저장된 계산값.
 *  copy: 「잠겨 있던 네 가지」에 다시 보여 주는 사본 — 장 안 덧칸과 표시(data-*)를 나눈다. */
function ExtraBox({ x, copy }: { x: GradeExtra; copy?: boolean }) {
  if (x.kind === "binder") return <BinderBox x={x} />;
  const box: CSSProperties = { marginTop: 12, background: C.card, border: `1px solid ${C.stroke}`, borderRadius: 11, padding: 14, color: C.text }; // 장 바탕이 어두워 글자색이 밝게 물려 옴 — 칸 안은 짙게 고정(12/22 4장 연도 안 보임)
  const head = <div style={{ fontSize: 12, color: C.desc, marginBottom: 8 }}>{x.title}</div>;
  if (x.kind === "yearPlan") {
    return (
      <div data-extra={copy ? undefined : "yearPlan"} data-promise-extra={copy ? "yearPlan" : undefined} style={box}>
        <div style={{ background: C.inset, borderRadius: 9, padding: "12px 14px" }}>
          {head}
          {x.items.map((y, i) => {
            const moneyOnly = yearPlanMoneyOnly(y);
            return (
            <div key={y.year} style={{ padding: "8px 0", borderBottom: i < x.items.length - 1 ? "1px solid #E4D9C3" : "none" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                <span style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 15, color: C.text }}>{y.year}년{y.age != null ? <span style={{ fontSize: 11, color: C.dim, fontFamily: "inherit" }}> · {y.age}세</span> : null}</span>
                <span data-year-tag={moneyOnly && !copy ? "money-only" : undefined} style={{ fontSize: 12, fontWeight: 700,
                  color: moneyOnly ? (y.tag === MONEY_UP_TAG ? "#2f6b4a" : C.seal) : y.tone === "up" ? "#2f6b4a" : y.tone === "down" ? C.seal : C.desc }}>
                  {moneyOnly || y.best ? yearPlanLabel(y, x.items) : <>{y.tone === "up" ? "▲ " : y.tone === "down" ? "▼ " : "― "}{y.verdict} · {yearPlanLabel(y, x.items)}</>}
                </span>
              </div>
              {y.act && <div style={{ fontSize: 14, lineHeight: "21px", color: C.text, marginTop: 3, wordBreak: "keep-all" }}>{y.act}</div>}
            </div>
            );
          })}
        </div>
      </div>
    );
  }
  if (x.kind === "stops") {
    return (
      <div data-extra={copy ? undefined : "stops"} data-promise-extra={copy ? "stops" : undefined} style={box}>
        {head}
        {x.items.map((t, i) => (
          <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "7px 0", borderTop: i ? "1px dashed #E4D9C3" : "none" }}>
            <span style={{ flex: "none", width: 22, height: 22, borderRadius: 999, background: C.seal, color: "#fff", fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>멈</span>
            <span style={{ fontSize: 14, lineHeight: "21px", fontWeight: 700, color: C.text, wordBreak: "keep-all" }}>「{t}」</span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div data-extra={copy ? undefined : "steps"} data-promise-extra={copy ? "steps" : undefined} style={box}>
      {head}
      {x.goal && <p style={{ margin: "0 0 10px", fontFamily: SERIF, fontSize: 17, fontWeight: 700, color: C.seal, wordBreak: "keep-all" }}>{x.goal}</p>}
      {x.items.map((it, i) => (
        <div key={i} style={{ display: "flex", gap: 12, padding: "7px 0", borderTop: i ? "1px solid #E4D9C3" : "none" }}>
          <span style={{ width: 24, height: 24, flex: "none", borderRadius: 999, background: C.gold, color: "#fff", fontWeight: 700, fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</span>
          <div>
            <div style={{ fontSize: 11, color: C.dim }}>{it.when}</div>
            <div style={{ fontSize: 14, lineHeight: "21px", fontWeight: 700, color: C.text, wordBreak: "keep-all" }}>{it.what}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** W70 가족 풀이 — 「네 앞을 막은 사람」 제목의 부르는 말. 미성년은 앞으로의 일로 */
const familyBinderTitle = (fam: FamilyVoice) => (fam.minor ? `${fam.ne} 앞을 막을 사람` : `${fam.ne} 앞을 막은 사람`);

/** W49·W50 10장 「네 앞을 막은 사람」 — 무료 장면에서 가린 답부터: 자주 하는 첫 말 전체(가린 뒷부분 형광) → 어디 사람(가린 곳 형광)
 *  → 어떤 사람 → 다른 말버릇 → 비켜서게 하는 법. 제목은 저장값이 아니라 지금 이름(W49 저장본 「네 줄을 쥔 사람」도 같은 이름으로 보인다).
 *  top: 「잠겨 있던 네 가지」 ② 맨 위에 크게 보여 주는 사본(장 안 칸과 표시를 나눈다). */
function BinderBox({ x, top, fam }: { x: GradeBinderExtra; top?: boolean; fam?: FamilyVoice }) {
  const say0 = x.says[0] ?? "";
  const front = x.front && say0.startsWith(x.front) ? x.front : "";
  const whereHead = x.where.replace(/\s*쪽$/, "");
  return (
    <div data-extra={top ? undefined : "binder"} data-promise-binder={top ? x.type : undefined}
      style={{ marginTop: top ? 4 : 0, background: C.card, border: `1.5px solid ${C.seal}`, borderRadius: 11, padding: "16px 16px 14px", color: C.text }}>
      <div data-binder-title style={{ fontSize: 12, fontWeight: 700, color: C.seal, letterSpacing: 1 }}>{fam ? familyBinderTitle(fam) : GRADE_BLOCKER_TITLE}</div>
      <div style={{ marginTop: 8, fontSize: 13, color: C.desc }}>이 말을 자주 해</div>
      <p data-binder-say0 style={{ margin: "4px 0 0", fontFamily: SERIF, fontSize: top ? 23 : 22, lineHeight: top ? "34px" : "33px", fontWeight: 800, wordBreak: "keep-all" }}>
        “{front}{front && /^\s/.test(say0.slice(front.length)) ? " " : ""}<InkMark style={HL}>{say0.slice(front.length).trimStart()}</InkMark>”
      </p>
      <p data-binder-where style={{ margin: "12px 0 0", fontSize: 16, lineHeight: "25px", fontWeight: 700, wordBreak: "keep-all" }}>
        <InkMark style={HL}>{whereHead}</InkMark> 쪽 사람이야.
      </p>
      <p data-binder-who style={{ margin: "8px 0 0", fontSize: 15, lineHeight: "23px", color: C.desc, wordBreak: "keep-all" }}>{fam ? familyYouLine(x.who, fam) : x.who}</p>
      {x.says.length > 1 && (
        <div style={{ marginTop: 12, background: C.inset, borderRadius: 9, padding: "12px 12px 8px" }}>
          <div style={{ fontSize: 12, color: C.desc, marginBottom: 8 }}>이런 말도 해</div>
          {x.says.slice(1).map((t, i) => (
            <div key={i} data-binder-say style={{ display: "table", maxWidth: "88%", marginBottom: 6, background: "#fff", border: `1px solid ${C.stroke}`,
              borderRadius: "4px 14px 14px 14px", padding: "7px 12px", fontSize: 15, lineHeight: "22px", fontWeight: 700, color: C.bubbleText, wordBreak: "keep-all" }}>{t}</div>
          ))}
        </div>
      )}
      <div style={{ marginTop: 12 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: C.seal }}>{GRADE_BLOCKER_FIX}</div>
        <div data-binder-first style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "6px 0 3px" }}>
          <span style={{ flex: "none", fontSize: 12, fontWeight: 700, color: "#2f6b4a", lineHeight: "22px" }}>먼저</span>
          <span style={{ fontSize: 15, lineHeight: "22px", fontWeight: 700, wordBreak: "keep-all" }}>「{x.first}」</span>
        </div>
        <div data-binder-dont style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "3px 0 0" }}>
          <span style={{ flex: "none", width: 24, textAlign: "center", fontSize: 15, fontWeight: 700, color: C.seal, lineHeight: "22px" }}>✕</span>
          <span style={{ fontSize: 15, lineHeight: "22px", fontWeight: 700, wordBreak: "keep-all" }}>{x.dont}</span>
        </div>
      </div>
    </div>
  );
}

/** 「그래서 이렇게」 세 줄 — 카드 아래 · 한 줄 결론 위 */
function TodoBox({ t, copy }: { t: GradeTodo; copy?: boolean }) {
  const line = (mark: string, color: string, text: string, k: string) => (
    <div key={k} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "5px 0" }}>
      <span style={{ flex: "none", width: 20, textAlign: "center", fontWeight: 700, fontSize: 15, color }}>{mark}</span>
      <span style={{ fontSize: 15, lineHeight: "22px", fontWeight: 700, color: C.text, wordBreak: "keep-all" }}>{text}</span>
    </div>
  );
  return (
    <div data-todo={copy ? undefined : ""} data-promise-todo={copy ? "" : undefined} style={{ marginTop: 14, background: "#FFFDF7", border: `1.5px solid ${C.bubbleLine}`, borderRadius: 11, padding: "12px 14px" }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: C.seal, marginBottom: 4 }}>그래서 이렇게</div>
      {t.do.map((d, i) => line("✓", "#2f6b4a", d, `d${i}`))}
      {t.dont && line("✕", C.seal, t.dont, "x")}
    </div>
  );
}

// ── 본문 조각 ───────────────────────────────────────────────
const BOLD_STYLE: CSSProperties = { color: C.text, background: "rgba(212,160,55,.18)" };
/**
 * 자세히 보기 굵게. 생성기는 본문에서 별표를 떼고 굵게 낱말을 `bold[]`에 따로 둔다(본문에 글자 그대로 있는 것만) —
 * 그 낱말을 본문에서 찾아 칠한다(긴 것부터, 한 문단에 낱말마다 한 번). 별표가 남은 옛 저장본은 별표 짝으로 칠한다.
 */
function withBold(text: string, bold: string[]): ReactNode {
  if (text.includes("**")) {
    const parts = text.split("**");
    if (parts.length < 3 || parts.length % 2 === 0) return text.replace(/\*\*/g, "");
    return parts.map((p, i) => (i % 2 ? <strong key={i} style={BOLD_STYLE}>{p}</strong> : p));
  }
  const words = [...bold].filter((w) => w && text.includes(w)).sort((a, b) => b.length - a.length);
  if (!words.length) return text;
  const hits: { at: number; w: string }[] = [];
  for (const w of words) {
    const at = text.indexOf(w);
    if (hits.some((h) => at < h.at + h.w.length && h.at < at + w.length)) continue; // 겹치면 긴 쪽만
    hits.push({ at, w });
  }
  hits.sort((a, b) => a.at - b.at);
  const out: ReactNode[] = [];
  let last = 0;
  hits.forEach((h, i) => {
    if (h.at > last) out.push(text.slice(last, h.at));
    out.push(<strong key={i} style={BOLD_STYLE}>{h.w}</strong>);
    last = h.at + h.w.length;
  });
  if (last < text.length) out.push(text.slice(last));
  return out;
}
const plainLen = (t: string[]) => t.join("").replace(/\*\*/g, "").length;

function StarBadge() {
  return <span style={{ display: "inline-block", background: C.seal, color: "#fff", fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 999 }}>★ 꼭 읽어</span>;
}

function ChapterView({ ch, partTitle, guestName, dosa, money, fam }: { ch: GradeChapter; partTitle: string; guestName: string; dosa: "m" | "f"; money?: Result["money"]; fam?: FamilyVoice }) {
  const art = CHAPTER_ART[ch.no];
  const by = (slot: number) => ch.bubbles.filter((b) => b.slot === slot);
  const binder = ch.extra?.kind === "binder" ? ch.extra : null;
  const head = (
    <div style={{ position: "absolute", top: 0, left: 0, right: 0, padding: "26px 20px 60px", textAlign: "center",
      background: "linear-gradient(180deg, rgba(15,15,18,.92) 0%, rgba(15,15,18,.7) 60%, rgba(15,15,18,0) 100%)" }}>
      <div style={{ fontFamily: SERIF, color: C.gold, fontSize: 13, letterSpacing: 4 }}>第 {ch.no} 章</div>
      <div style={{ width: 28, height: 1, background: C.gold, margin: "8px auto 10px", opacity: 0.7 }} />
      <h2 style={{ margin: 0, fontFamily: SERIF, fontSize: 22, lineHeight: "31px", fontWeight: 700, color: C.onDark, wordBreak: "keep-all" }}>{ch.title}</h2>
      <div style={{ fontSize: 12, color: C.onDarkSoft, marginTop: 6 }}>{ch.part}부 · {partTitle}</div>
      {ch.star && <div style={{ marginTop: 10 }}><StarBadge /></div>}
    </div>
  );
  return (
    <section id={`ch-${ch.no}`} data-chapter={ch.no} style={{ scrollMarginTop: 8 }}>
      <Panel src={artSrc(art.cover, dosa)} bubbles={ch.pending ? [] : by(1)} guestName={guestName} top={head} />
      {/* W50 — 10장은 무료 장면이 가린 답(말버릇 전체·어디 사람)을 장 맨 앞에서 먼저 */}
      {!ch.pending && binder && <div data-binder-front style={{ background: C.hanji, padding: "20px 20px 4px" }}><BinderBox x={binder} fam={fam} /></div>}
      {ch.pending ? (
        <div style={{ background: C.hanji, padding: "28px 20px", textAlign: "center", color: C.desc, fontSize: 14 }} data-pending>{PENDING_LINE}</div>
      ) : (
        <>
          {by(2).length > 0 && <Panel src={artSrc(art.scenes[0], dosa)} ratio={artRatio(art.scenes[0])} bubbles={by(2)} guestName={guestName} />}
          {/* W59 — 4장은 도사가 한 칸을 금빛으로 칠한 다음 그해를 화면 가득 연다 */}
          {ch.no === 4 && money && <MoneyYearScene year={money.year} age={money.age} fam={fam} />}
          {by(3).length > 0 && <Panel src={artSrc(art.scenes[1], dosa)} ratio={artRatio(art.scenes[1])} bubbles={by(3)} guestName={guestName} />}
          <div style={{ background: C.hanji, padding: "22px 20px 30px" }}>
            {/* W59 — 결론과 겪은 일을 먼저, 계산 카드·할 일은 그 뒤에(찌르기 → 까닭 → 풀림 → 할 일). 접힌 장도 첫 문단은 펼쳐 둔다 */}
            <div style={{ fontSize: 12, fontWeight: 700, color: C.seal }}>한 줄 결론</div>
            <p data-one-line style={{ margin: "6px 0 0", fontFamily: SERIF, fontSize: 23, lineHeight: "36px", fontWeight: 800, color: C.text, wordBreak: "keep-all" }}>
              <InkMark style={HL}>{ch.one_line}</InkMark>
            </p>
            {ch.detail.length > 0 && isDeep(ch.no) && (
              // ★ 4·5·15장과 9장은 돈 낸 값이 나는 장 — 접지 않고 펼친 채 둔다(W15)
              <div data-detail="open" style={{ marginTop: 16, background: "#FFFDF7", border: `1px solid ${C.stroke}`, borderRadius: 11, padding: "14px 16px 16px" }}>
                {ch.detail.map((d, i) => (
                  <p key={i} style={{ margin: i ? "14px 0 0" : 0, fontSize: 16, lineHeight: "28px", color: C.text, wordBreak: "keep-all" }}>{withBold(d, ch.bold)}</p>
                ))}
              </div>
            )}
            {ch.detail.length > 0 && !isDeep(ch.no) && (
              <>
                <p data-detail-first style={{ margin: "16px 0 0", fontSize: 16, lineHeight: "28px", color: C.text, wordBreak: "keep-all" }}>{withBold(ch.detail[0], ch.bold)}</p>
                {ch.detail.length > 1 && (
                  <details data-detail style={{ marginTop: 14, background: "#FFFDF7", border: `1px solid ${C.stroke}`, borderRadius: 11 }}>
                    <summary style={{ listStyle: "none", cursor: "pointer", padding: "14px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <b style={{ fontSize: 15, color: C.text }}>이어서 읽기</b>
                      <span style={{ fontSize: 12, color: C.dim }}>{plainLen(ch.detail.slice(1))}자 · 펼치기 +</span>
                    </summary>
                    <div style={{ padding: "0 16px 16px" }}>
                      {ch.detail.slice(1).map((d, i) => (
                        <p key={i} style={{ margin: i ? "14px 0 0" : 0, fontSize: 16, lineHeight: "28px", color: C.text, wordBreak: "keep-all" }}>{withBold(d, ch.bold)}</p>
                      ))}
                    </div>
                  </details>
                )}
              </>
            )}
            {ch.card && <div style={{ marginTop: 20 }}><DataCard card={ch.card} /></div>}
            {ch.card2 && <div style={{ marginTop: 12 }}><DataCard card={ch.card2} /></div>}
            {ch.extra && !binder && <ExtraBox x={ch.extra} />}
            {ch.todo && <TodoBox t={ch.todo} />}
            <p data-jikeon style={{ margin: "18px 0 0", fontSize: 17, lineHeight: "27px", fontWeight: 700, color: C.text, wordBreak: "keep-all" }}>
              <span style={{ color: C.seal }}>[도사의 직언]</span> {ch.jikeon}
            </p>
            {/* W70 가족 풀이만 — 장 끝 「부모가 해 줄 한 가지」 */}
            {ch.help && (
              <div data-help style={{ margin: "16px 0 0", background: "#FFFDF7", border: `1.5px solid ${C.seal}`, borderRadius: 11, padding: "12px 16px" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: C.seal }}>{fam?.helpLabel ?? "해 줄 한 가지"}</div>
                <p style={{ margin: "4px 0 0", fontSize: 16, lineHeight: "26px", fontWeight: 700, color: C.text, wordBreak: "keep-all" }}>{ch.help}</p>
              </div>
            )}
            {ch.next && (
              <div data-next style={{ margin: "22px auto 0", maxWidth: 300, background: "#FFFDF7", border: `1.5px solid ${C.bubbleLine}`, padding: "12px 16px", textAlign: "center" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: C.seal }}>다음 장</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginTop: 3, wordBreak: "keep-all" }}>{ch.next}</div>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

// ── 잠겨 있던 네 가지(W26) — 무료 잠긴 넷 머리 줄 그대로 + 15장에서 고른 대목 ─────────────
function PromiseCard({ p, i, guestName, fam }: { p: GradePromise; i: number; guestName: string; fam?: FamilyVoice }) {
  return (
    <div data-promise={p.key} style={{ background: C.card, border: `1px solid ${C.stroke}`, borderRadius: 11, padding: 16, marginBottom: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, color: C.desc }}>
        <span><b style={{ color: C.seal, fontFamily: SERIF, fontSize: 14 }}>0{i + 1}</b> 무료에서 잠가 둔 것</span>
        <span style={{ color: C.seal, fontWeight: 700 }}>풀림</span>
      </div>
      {p.open ? (
        <h3 data-promise-head data-promise-open={i + 1} style={{ margin: "14px 0 18px", fontFamily: SERIF, textAlign: "center", fontSize: 18, lineHeight: "28px", fontWeight: 700, wordBreak: "keep-all" }}>
          {p.open.pre}{" "}
          <span data-promise-answer style={{ display: "block", margin: "6px 0", fontWeight: 800, color: C.seal, letterSpacing: "-.02em",
            ...(p.open.big.length <= 6 ? { fontSize: 60, lineHeight: "70px" } : p.open.big.length <= 14 ? { fontSize: 30, lineHeight: "42px" } : { fontSize: 24, lineHeight: "36px" }) }}>{p.open.big}</span>{" "}
          {p.open.post}
          {p.open.sub && <span style={{ display: "block", marginTop: 6, fontSize: 18, lineHeight: "28px" }}><InkMark style={HL}>{p.open.sub}</InkMark></span>}
        </h3>
      ) : (
        <h3 data-promise-head style={{ margin: "8px 0 12px", fontFamily: SERIF, fontSize: 19, lineHeight: "27px", wordBreak: "keep-all" }}>{p.head}</h3>
      )}
      {p.pending ? (
        <p style={{ fontSize: 14, color: C.desc }}>{PENDING_LINE}</p>
      ) : (
        <>
          {p.binder && <div style={{ marginBottom: 14 }}><BinderBox x={p.binder} top fam={fam} /></div>}
          <BubbleBox b={{ slot: 1, speaker: "dosa", text: p.dosa }} guestName={guestName} />
          {p.knots && p.knots.length > 0 && (
            <ol data-promise-knots style={{ margin: "14px 0 0", padding: 0, listStyle: "none", background: C.inset, borderRadius: 9 }}>
              {p.knots.map((k, j) => (
                <li key={k.no} style={{ display: "flex", gap: 12, padding: "11px 14px", borderTop: j ? "1px solid #E4D9C3" : "none" }}>
                  <span style={{ flex: "none", width: 22, fontFamily: SERIF, fontWeight: 700, fontSize: 18, color: C.seal, lineHeight: "24px" }}>{k.no}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, lineHeight: "21px", fontWeight: 700, color: C.text, wordBreak: "keep-all" }}>{k.title}</div>
                    <div style={{ fontSize: 13.5, lineHeight: "21px", color: C.desc, marginTop: 2, wordBreak: "keep-all" }}>
                      {k.line}{k.ch ? <a href={`#ch-${k.ch}`} style={{ marginLeft: 6, color: C.seal, fontWeight: 700, fontSize: 12, textDecoration: "none", whiteSpace: "nowrap" }}>→ {k.ch}장</a> : null}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {p.lines.map((l, j) => (
            <div key={j} data-promise-line={l.label} style={{ marginTop: j || p.knots?.length ? 14 : 12 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: C.seal }}>{l.no}장 · {l.label}</div>
              {l.strong ? (
                <p style={{ margin: "4px 0 0", fontFamily: SERIF, fontSize: 17, lineHeight: "27px", fontWeight: 700, color: C.text, wordBreak: "keep-all" }}>
                  <InkMark style={HL}>{l.text}</InkMark>
                </p>
              ) : (
                <p style={{ margin: "4px 0 0", fontSize: 14.5, lineHeight: "23px", fontWeight: 700, color: C.text, wordBreak: "keep-all" }}>{l.text}</p>
              )}
            </div>
          ))}
          {p.extra && <ExtraBox x={p.extra} copy />}
          {p.todo && <TodoBox t={p.todo} copy />}
          {p.cards.map((c, j) => <div key={j} style={{ marginTop: 12 }}><DataCard card={c} /></div>)}
          {p.chapters.length > 0 && (
            <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "flex-end" }}>
              {p.chapters.map((no) => (
                <a key={no} href={`#ch-${no}`} style={{ background: C.seal, color: "#fff", fontSize: 12, fontWeight: 700, padding: "3px 10px", borderRadius: 999, textDecoration: "none" }}>→ {no}장 자세히</a>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** 옛 저장본의 들어가며 말풍선이 원국 지표 총점·상위 %를 짚었으면 무료 「총 잠재력」 말로 바꿔 보여 준다(W26 — 무료 카드와 숫자가 달랐다). */
function introWithPotential(bubbles: Bubble[], summary: Result["summary"], total: number | null, typeName: string): Bubble[] {
  const old = (t: string) => !t.includes("총 잠재력") && ((summary.score > 0 && new RegExp(`(?<!\\d)${summary.score}\\s?점`).test(t))
    || (summary.rankPercent > 0 && new RegExp(`상위\\s?${summary.rankPercent}\\s?%`).test(t)));
  if (!bubbles.some((b) => old(b.text))) return bubbles;
  const line = total != null ? `${typeName}, 총 잠재력 ${total}점이야. 이제 다 풀어 줄게.` : `${typeName}, 이제 다 풀어 줄게.`;
  return bubbles.filter((b) => b.speaker === "dosa" || !old(b.text)).map((b) => (old(b.text) ? { ...b, text: line } : b));
}

// ── 전체 ────────────────────────────────────────────────────
/** upsell: 편지 다음 자리에 넣을 카드(재물운 WealthUpsellCard). 결과 화면이 주문·명식을 알아서 만들어 넘긴다. */
/** free: 무료 쪽 값(같은 원국·입력으로 무료 함수를 다시 돌린 값) — 없으면 저장된 값으로 같은 셈을 한다. */
/** crossSell: 재물운 카드 다음·바닥글 앞에 붙일 다른 상품 칸(W62 귀신사주 시안 — 지금은 개발 미리보기만 넘긴다). */
export function GradePaidResult({ result, upsell, free, crossSell }: { result: Result; upsell?: ReactNode; free?: GradeFreeSide | null; crossSell?: ReactNode }) {
  const { summary, dosa } = result;
  const name = summary.person || "손님";
  // W70 가족 풀이 — 읽는 사람이 부모·식구. 손님 말풍선 이름표·고정 글의 부르는 말을 바꾼다(본인 풀이는 그대로)
  const fam = result.family;
  const guest = fam ? fam.reader : name;
  const chapters = result.parts.flatMap((p) => p.chapters);
  const done = chapters.filter((c) => !c.pending).length;
  const topBars = chapters.find((c) => c.no === 1)?.card;
  const bars = topBars && topBars.kind === "bars" ? topBars.rows.slice(0, 4) : [];
  // 총 잠재력 — 무료 카드와 같은 함수·같은 값. 무료 쪽 값 → 저장된 값 → 1장 재능 막대(같은 잠재력 상위 넷) 순.
  const totalPotential = free?.totalPotential ?? summary.totalPotential ?? gradeTotalPotential(bars.map(([, score]) => ({ score }))) ?? null;
  const typeName = free?.typeName || summary.typeName;
  const typeLine = free?.typeLine || summary.typeLine;
  const introBubbles = introWithPotential(result.intro.bubbles, summary, totalPotential, typeName);
  const introSlot = (s: number) => introBubbles.filter((b) => b.slot === s);
  const promises = buildGradePromises(result, free);
  const howto = result.intro.howto?.length ? result.intro.howto : [...HOWTO_LINES];

  return (
    <article data-grade-result style={{ width: "100%", maxWidth: 390, margin: "0 auto", background: C.ink, color: C.onDark,
      fontFamily: "Pretendard, 'Noto Sans KR', system-ui, sans-serif" }}>
      {/* ── 히어로 ── */}
      <header style={{ position: "relative" }}>
        <div style={{ position: "absolute", top: 16, left: 20, zIndex: 2, border: `1.5px solid ${C.gold}`, borderRadius: 999, padding: "6px 14px",
          fontSize: 12, fontWeight: 700, color: C.goldHi, background: "rgba(15,15,18,.6)" }}>결제 완료 · 전체 풀이 해금</div>
        <Panel src={artSrc(HERO_ART, dosa)} guestName={guest}
          bubbles={[{ slot: 1, speaker: "dosa", text: "다 열었어. 하나도 빼놓지 말고 끝까지 봐." }]} />
      </header>
      <div style={{ padding: "26px 20px 8px", textAlign: "center" }}>
        <p style={{ margin: 0, color: C.gold, fontSize: 11, letterSpacing: 2.4, fontFamily: SERIF }}>— 全 書 · 5 部 15 章 —</p>
        <h1 style={{ margin: "12px 0 0", fontFamily: SERIF, fontSize: 26, lineHeight: "37px", fontWeight: 700 }}>{fam ? `${fam.ne} 사주,` : `${name}님의 사주,`}<br />전부 열었어.</h1>
        <p style={{ margin: "10px 0 0", fontSize: 14, lineHeight: "22px", color: C.onDarkSoft }}>무료에서 멈췄던 자리부터 이어서,<br />다섯 부 열다섯 장을 끝까지 풀어 줄게.</p>
      </div>

      {/* 12/24 — 결제 화면에서 가린 「내 등급」을 맨 먼저 연다. 무료 쪽 값이 없으면(원국 없음) 그리지 않는다. */}
      {free && <GradeTierOpen name={name} tier={free.tier} why={free.tierWhy} moneyYear={result.money?.year ?? null}
        {...(fam ? { family: { self: fam.self, topic: fam.topic, leakYear: gradeLeakYears(result)[0] ?? null, turn: gradeTurnYear(result, free.flowYear), minor: fam.minor } } : {})} />}

      {/* 총 잠재력 — 무료 결과 「총 잠재력」 카드와 같은 숫자·같은 이름(W26). 원국 지표 총점·상위 %는 무료에 없던 숫자라 쓰지 않는다. */}
      <div data-first-card style={{ margin: "20px 20px 0", background: C.leaf, borderRadius: 14, padding: "22px 18px", color: C.text, textAlign: "center" }}>
        <div style={{ width: 40, height: 40, margin: "0 auto", border: `1.5px solid ${C.seal}`, borderRadius: 4, color: C.seal, fontFamily: SERIF,
          fontSize: 22, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>符</div>
        <div style={{ fontSize: 12, color: C.desc, marginTop: 10 }}>{fam ? `${fam.ne} 타고난 사주팔자` : `${name}님의 타고난 사주팔자`}{summary.ilju ? ` · ${summary.ilju}` : ""}</div>
        <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 700, marginTop: 4 }}>총 잠재력</div>
        {totalPotential != null && <div data-total-potential style={{ fontFamily: SERIF, fontSize: 56, lineHeight: "64px", fontWeight: 700 }}>{totalPotential}<span style={{ fontSize: 18 }}> 점</span></div>}
        <div style={{ fontSize: 12, fontWeight: 700, color: C.desc }}>{typeName}</div>
        {bars.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px 18px", marginTop: 14, textAlign: "left" }}>
            {bars.map(([label, score]) => (
              <div key={label}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700 }}>
                  <span>{label}</span><span style={{ fontFamily: SERIF, fontSize: 16 }}>{score}</span>
                </div>
                <div style={{ height: 5, background: "rgba(42,34,25,.15)", borderRadius: 3, marginTop: 4 }}>
                  <div style={{ width: `${score}%`, height: "100%", background: C.seal, borderRadius: 3 }} />
                </div>
              </div>
            ))}
          </div>
        )}
        <p style={{ margin: "14px 0 0", fontSize: 13, color: C.desc, wordBreak: "keep-all" }}>{typeLine}</p>
      </div>

      {/* ── W59 왜 뒤처지는 것 같지 ── */}
      {result.why && <WhyScene why={result.why} year={result.money?.year ?? null} dosa={dosa} guestName={guest} fam={fam} />}

      {/* ── 바쁘면 여기만 ── */}
      <nav data-skim aria-label="바쁘면 여기만" style={{ margin: "16px 20px 0", border: `1.5px solid ${C.gold}`, borderRadius: 14, padding: "16px 18px", background: C.darkBox }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <b style={{ fontFamily: SERIF, fontSize: 19, color: C.goldHi }}>바쁘면 여기만</b>
          <span style={{ fontSize: 12, color: C.onDarkSoft }}>세 줄만 보고 가도 돼</span>
        </div>
        {result.skim.map((s) => (
          <a key={s.no} href={`#ch-${s.no}`} style={{ display: "block", borderTop: "1px solid #3a3226", marginTop: 12, paddingTop: 12, color: "inherit", textDecoration: "none" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: C.gold }}>{s.label}</span>
              <span style={{ background: C.seal, color: "#fff", fontSize: 12, fontWeight: 700, padding: "3px 10px", borderRadius: 999 }}>→ {s.no}장</span>
            </div>
            <div style={{ fontSize: 15, lineHeight: "23px", fontWeight: 700, marginTop: 4, color: C.onDark, wordBreak: "keep-all" }}>{s.text}</div>
          </a>
        ))}
      </nav>
      <p style={{ textAlign: "center", fontSize: 12, color: C.dim, margin: "14px 0 26px" }}>나머지는 그림 따라 내려가면 돼</p>

      {/* ── 들어가며 ── */}
      <section id="intro" data-intro>
        {INTRO_ART.scenes[0] === INTRO_ART.cover ? (
          <Panel src={artSrc(INTRO_ART.cover, dosa)} ratio={artRatio(INTRO_ART.cover)} bubbles={[...introSlot(1), ...introSlot(2)]} guestName={guest} />
        ) : (
          <>
            <Panel src={artSrc(INTRO_ART.cover, dosa)} ratio={artRatio(INTRO_ART.cover)} bubbles={introSlot(1)} guestName={guest} />
            {introSlot(2).length > 0 && <Panel src={artSrc(INTRO_ART.scenes[0], dosa)} ratio={artRatio(INTRO_ART.scenes[0])} bubbles={introSlot(2)} guestName={guest} />}
          </>
        )}
        <div style={{ background: C.hanji, padding: "22px 20px", color: C.text }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: C.seal }}>이 풀이 읽는 법</div>
          <ol style={{ margin: "8px 0 0", padding: 0, listStyle: "none", fontSize: 14, lineHeight: "24px" }}>
            {howto.map((h, i) => (
              <li key={i} style={{ display: "flex", gap: 8, marginTop: i ? 4 : 0, wordBreak: "keep-all" }}>
                <b style={{ color: C.seal, fontFamily: SERIF, flex: "none" }}>{i + 1}</b><span>{h}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── 잠겨 있던 네 가지(W26) — 무료 결제 직전 칸의 잠긴 넷(= /pay 표)과 같은 말. 답은 15장 대목에서 고른다 ── */}
      <section id="secrets" data-secrets>
        <Panel src={artSrc(SECRETS_ART, dosa)} ratio={artRatio(SECRETS_ART)} guestName={guest} bubbles={[{ slot: 1, speaker: "dosa", text: "무료에선 잠가 뒀던 네 가지야. 지금 다 풀어 줄게." }]} />
        <div style={{ background: C.hanji, padding: "24px 20px 8px", color: C.text }}>
          <p style={{ margin: 0, textAlign: "center", fontSize: 11, letterSpacing: 2, color: C.gold, fontFamily: SERIF }}>— 四 秘 · 잠긴 풀이 —</p>
          <h2 style={{ margin: "6px 0 0", textAlign: "center", fontFamily: SERIF, fontSize: 21 }}>잠겨 있던 네 가지를 풀어요</h2>
          <p style={{ margin: "4px 0 18px", textAlign: "center", fontSize: 12, color: C.desc }}>무료 결과에서 자물쇠로 닫혀 있던 줄이에요.</p>
          {promises.map((p, i) => <PromiseCard key={p.key} p={p} i={i} guestName={guest} fam={fam} />)}
        </div>
      </section>

      {/* ── 목차 ── */}
      <nav aria-label="목차" data-toc style={{ background: C.hanji, padding: "8px 20px 28px" }}>
        <div style={{ background: C.card, border: `1px solid ${C.stroke}`, borderRadius: 12, padding: 18, color: C.text }}>
          <div style={{ fontSize: 11, letterSpacing: 2, color: C.gold, fontFamily: SERIF }}>— 深 層 報 告 —</div>
          <div style={{ fontFamily: SERIF, fontSize: 24, fontWeight: 700 }}>5부 · 15장</div>
          <p style={{ margin: "4px 0 12px", fontSize: 13, color: C.desc }}>바쁘면 ★ 붙은 세 장부터 봐.</p>
          {result.parts.map((p) => (
            <div key={p.no} style={{ borderTop: "1px solid #E4D9C3", padding: "10px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <b style={{ fontSize: 15 }}><span style={{ color: C.seal, fontFamily: SERIF }}>{p.no}부</span> {p.title}</b>
                <span style={{ fontSize: 11, color: C.dim }}>{p.sub}</span>
              </div>
              {p.chapters.map((c) => (
                <a key={c.no} href={`#ch-${c.no}`} style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 0", fontSize: 13.5, color: C.text, textDecoration: "none" }}>
                  <span style={{ width: 20, color: C.gold, fontFamily: SERIF, fontWeight: 700 }}>{String(c.no).padStart(2, "0")}</span>
                  <span style={{ flex: 1, wordBreak: "keep-all" }}>{c.title}</span>
                  {c.star && <StarBadge />}
                </a>
              ))}
            </div>
          ))}
        </div>
      </nav>

      {/* ── 1~15장 ── */}
      {result.parts.map((p) => p.chapters.flatMap((c) => [<ChapterView key={c.no} ch={c} partTitle={p.title} guestName={guest} dosa={dosa} money={result.money} fam={fam} />,
        ...(c.no === MID_UPSELL_AFTER_CHAPTER ? [<GradeMidUpsell key="mid-upsell" upsell={upsell} />] : [])]))}

      {/* ── 도사의 편지 ── */}
      <section id="letter" data-letter style={{ paddingTop: 30 }}>
        <p style={{ margin: 0, textAlign: "center", fontSize: 11, letterSpacing: 2, color: C.gold, fontFamily: SERIF }}>— 書 · 도사의 편지 —</p>
        <h2 style={{ margin: "6px 0 18px", textAlign: "center", fontFamily: SERIF, fontSize: 22 }}>마지막 장</h2>
        <Panel src={artSrc(LETTER_ART, dosa)} ratio={artRatio(LETTER_ART)} guestName={guest} bubbles={[{ slot: 1, speaker: "dosa", text: "마지막으로 한 장 적어 뒀어. 이건 너한테만 쓰는 거야." }]} />
        <div style={{ margin: "18px 20px 0", background: C.card, padding: 8, borderRadius: 4 }}>
          <div style={{ border: `1px solid ${C.gold}`, padding: "22px 20px", color: C.text }}>
            {result.letter.pending ? (
              <p style={{ fontSize: 14, color: C.desc }}>{PENDING_LINE}</p>
            ) : (
              <>
                <div style={{ fontFamily: SERIF, fontSize: 20, fontWeight: 700 }}>{result.letter.greeting}</div>
                {result.letter.body.split(/\n+/).map((para, i) => (
                  <p key={i} style={{ margin: "12px 0 0", fontFamily: SERIF, fontSize: 15, lineHeight: "27px", wordBreak: "keep-all" }}>{para}</p>
                ))}
                <div style={{ marginTop: 16, display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 10, fontFamily: SERIF, color: C.desc }}>
                  — {result.letter.sign}
                  <span style={{ width: 36, height: 36, background: C.seal, color: "#fff", borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>命</span>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* W13 재물운 업셀 — 도사의 편지 끝 「재물운은 따로 더 봐 줄게」 바로 다음. 카드는 좌우 여백을 넣는 쪽이 준다. */}
      {upsell && <div data-grade-upsell style={{ padding: "0 20px" }}>{upsell}</div>}
      {crossSell && <div data-grade-cross-sell>{crossSell}</div>}

      <footer style={{ padding: "22px 20px 44px", textAlign: "center" }}>
        <div style={{ fontSize: 12, color: C.dim }}>열람 완료 · {done} / {chapters.length}장</div>
        <GradeSaveLink />
      </footer>
    </article>
  );
}
