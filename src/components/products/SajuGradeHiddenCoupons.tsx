"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GRADE_COUPON_KINDS, GRADE_HIDDEN_COUPON_MS, SAJU_GRADE_HIDDEN_COUPONS, SAJU_GRADE_PRICE, gradeCouponPrice } from "@/config/saju-grade-checkout";
import {
  claimGradeCoupon, readGradeCoupon, readStoredCoupon, writeStoredCoupon, type StoredGradeCoupon,
} from "@/lib/saju-grade/coupon-client";
import {
  enterRevisit, markGradeResultSeen, markRevisitGiftSeen, readRevisitState, revisitGiftSeen, revisitOfferActive, touchRevisit,
  type RevisitOffer,
} from "@/lib/saju-grade/revisit-offer";
import { track } from "@/lib/analytics";
import s from "./SajuGradeHiddenCoupons.module.css";

// 숨은 쿠폰 두 가지 — 천기문 v9 실측·번들 코드의 자리·흐름 그대로, 글은 우리 말(2026-12-22 형님 「쿠폰 따라해」, W23g).
// ① 결제 단계 머뭇거림 쿠폰(천기문 PayExitCouponSheet · exp_pay_exit_return)
// ② 다시 온 손님 선물(천기문 RevisitOfferBanner · exp_revisit_deadline_offer)
// 금액은 서버가 서명 토큰으로만 정한다(coupon.ts). 여기선 토큰을 받아 두고 화면만 그린다.

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const pad = (n: number) => String(n).padStart(2, "0");
function clock(ms: number) {
  const t = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(t / 3600))}:${pad(Math.floor((t % 3600) / 60))}:${pad(t % 60)}`;
}
function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [on]);
  return now;
}

// ───────────────────────── ① 결제 단계 머뭇거림 쿠폰 ─────────────────────────

/** 결제하려는 뜻으로 보는 손길(천기문: phone · saju_info · pay_method · pay_button). */
export type PayAction = "phone" | "saju_info" | "pay_method" | "pay_button";
type ExitSignal = "dwell" | "return" | "back";
export type ExitPhase = "none" | "sheet" | "mini" | "applied";
/** 나가려 할 때 묻는 창(12/23 형님). offer = 지금 나가면 끝나는 15,000원, keep = 이미 값에 들어간 할인이 마감 전, plain = 할인 없이 막은 사람 얘기만. */
export type LeaveAsk = { mode: "offer" | "keep"; coupon: StoredGradeCoupon } | { mode: "plain"; coupon: null };
/** 결제 화면 맨 위와 같은 그림자 — 화면을 내려 둔 손님에게도 같은 질문이 이어지게 창 안에 다시 둔다 */
export const PAY_LEAVE_ART = "/products/saju-grade/tier/shadow.webp";
const LEFT_KEY = "saju-grade-exit-left"; // 「할인 없이 나갈게」를 누른 기기 — 15,000원은 거기서 정말 끝난다
const LEAVE_WAIT_MS = 2_500;             // 쿠폰을 못 받아 오면 이만큼만 기다리고 그대로 보낸다
const leftBefore = () => { try { return !!localStorage.getItem(LEFT_KEY); } catch { return false; } };
const leftNow = () => { try { return !!sessionStorage.getItem(LEFT_KEY); } catch { return false; } };
const DWELL_MS = 120_000;       // 아무것도 안 하고 화면이 보이는 시간 2분
const RETURN_MIN_MS = 3_000;    // 다른 앱 갔다 3초 ~
const RETURN_MAX_MS = 1_800_000; // ~ 30분 안에 돌아옴

/** 쿠폰을 띄우지 않는 까닭(천기문 판정 순서 그대로). null 이면 띄운다. */
function exitBlocked(signal: ExitSignal, acted: Set<PayAction>): string | null {
  // 뒤로 가기는 아무것도 안 눌렀어도 묻는다(12/23 형님 — 천기문은 누른 손님에게만).
  if (signal !== "back" && acted.size > 0) return "action";
  if (leftBefore()) return "left";
  if (readStoredCoupon("exit")) return "excluded_entry";            // 기기당 하나(살아 있는 동안)
  if (readRevisitState().n > 1 || revisitOfferActive()) return "revisit"; // 다시 온 기기는 ② 쪽
  if (readGradeCoupon()) return "other_coupon";                      // 이미 값이 깎인 손님
  return null;
}

/**
 * /pay 머뭇거림 쿠폰. enabled = 무료 결과를 본 손님의 결제 단계(천기문: resultId 가 있어야 함).
 * reprice = 저장된 쿠폰으로 서버 값을 다시 받아 오기(성공하면 true).
 */
export function usePayExitCoupon({ enabled, reprice }: { enabled: boolean; reprice: () => Promise<boolean> }) {
  const [phase, setPhase] = useState<ExitPhase>("none");
  const [coupon, setCoupon] = useState<StoredGradeCoupon | null>(null);
  const [applying, setApplying] = useState(false);
  const [leave, setLeave] = useState<LeaveAsk | null>(null);
  const asked = useRef(false);    // 나갈 때 묻기는 이 화면에서 한 번
  const acted = useRef(new Set<PayAction>());
  const done = useRef(false);     // 이 화면에서 한 번 받으면 끝(천기문 p.current)
  const inflight = useRef(false);
  const seen = useRef(new Set<ExitSignal>());
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const repriceRef = useRef(reprice); repriceRef.current = reprice;
  const enabledRef = useRef(enabled); enabledRef.current = enabled;

  const markAction = useCallback((action: PayAction) => {
    if (acted.current.has(action)) return;
    acted.current.add(action);
  }, []);

  const trigger = useCallback(async (signal: ExitSignal) => {
    if (!enabledRef.current || done.current || inflight.current) return false;
    const blocked = exitBlocked(signal, acted.current);
    if (!seen.current.has(signal)) { seen.current.add(signal); track("pay_exit_signal", { signal, blocked: blocked ?? "none" }); }
    if (blocked) return false;
    inflight.current = true;
    const got = await claimGradeCoupon("exit", { save: false }).catch(() => null);
    inflight.current = false;
    done.current = true;
    // 받는 사이에 손님이 입력을 시작했으면 띄우지 않는다(뒤로 가기는 예외).
    if (!got || (signal !== "back" && acted.current.size > 0)) return false;
    writeStoredCoupon("exit", got);
    setCoupon(got); setPhase("sheet");
    track("pay_exit_sheet_shown", { signal });
    return true;
  }, []);

  // 이미 받아 둔 쿠폰 — 쓴 쿠폰이면 그대로 적용, 안 쓴 쿠폰이면 결제 버튼 위 알약.
  useEffect(() => {
    if (!enabled || done.current) return;
    const stored = readStoredCoupon("exit");
    if (!stored) return;
    done.current = true;
    setCoupon(stored);
    setPhase(stored.applied ? "applied" : "mini");
  }, [enabled]);

  // 2분 머묾 · 다른 앱 갔다 돌아옴.
  useEffect(() => {
    if (!enabled) return;
    let idle = 0;
    let hiddenAt: number | null = null;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      idle += 1000;
      if (idle >= DWELL_MS && !seen.current.has("dwell")) void trigger("dwell");
    }, 1000);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") { idle = 0; hiddenAt = Date.now(); return; }
      if (hiddenAt === null) return;
      const away = Date.now() - hiddenAt;
      hiddenAt = null;
      if (away >= RETURN_MIN_MS && away < RETURN_MAX_MS) void trigger("return");
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisibility); };
  }, [enabled, trigger]);

  /** 나가려는 손님을 한 번 붙잡는다. 줄 할인이 없으면 막은 사람 얘기만, 이미 「나갈게」를 누른 기기는 그대로 보낸다. */
  const askLeave = useCallback(async () => {
    if (!enabledRef.current || asked.current || leftBefore() || leftNow()) return false;
    const show = (next: LeaveAsk) => { asked.current = true; setLeave(next); track("pay_leave_ask", { mode: next.mode }); return true; };
    const held = readGradeCoupon();
    if (held) return Date.parse(held.expiresAt) - Date.now() <= GRADE_HIDDEN_COUPON_MS ? show({ mode: "keep", coupon: held }) : show({ mode: "plain", coupon: null });
    let got = readStoredCoupon("exit");
    if (!got) {
      const blocked = exitBlocked("back", acted.current);
      track("pay_exit_signal", { signal: "back", blocked: blocked ?? "none" });
      if (blocked) return show({ mode: "plain", coupon: null });
      got = await Promise.race([
        claimGradeCoupon("exit", { save: false }).catch(() => null),
        new Promise<null>(done => window.setTimeout(() => done(null), LEAVE_WAIT_MS)),
      ]);
      if (!got) return show({ mode: "plain", coupon: null });
      writeStoredCoupon("exit", got);
    }
    done.current = true;
    setCoupon(got); setPhase("mini");
    return show({ mode: "offer", coupon: got });
  }, []);

  // 뒤로 가기 — 한 칸을 걸어 두고, 할 말이 없으면 그대로 뒤로 보낸다.
  useEffect(() => {
    if (!enabled) return;
    try { window.history.pushState({ ...(window.history.state ?? {}), __gradePayExit: 1 }, "", window.location.href); } catch { return; }
    let fired = false;
    const onPop = () => {
      if (fired) return;
      fired = true;
      void askLeave().then(ok => { if (!ok) window.history.back(); });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [enabled, askLeave]);

  // 3시간이 지나면 쿠폰을 지우고(썼던 쿠폰이면 값도 되돌린다) 화면에서 내린다.
  useEffect(() => {
    if (!coupon) return;
    const left = Date.parse(coupon.expiresAt) - Date.now();
    const expire = () => {
      writeStoredCoupon("exit", null);
      if (phaseRef.current === "applied") void repriceRef.current();
      setPhase("none"); setCoupon(null);
    };
    if (left <= 0) { expire(); return; }
    const timer = window.setTimeout(expire, Math.min(left, 2 ** 31 - 1));
    return () => window.clearTimeout(timer);
  }, [coupon]);

  const apply = useCallback(async () => {
    if (!coupon || applying) return false;
    setApplying(true);
    const applied = { ...coupon, applied: true };
    writeStoredCoupon("exit", applied);
    const ok = await repriceRef.current();
    setApplying(false);
    if (ok) { setCoupon(applied); setPhase("applied"); track("pay_exit_applied", {}); return true; }
    writeStoredCoupon("exit", null);
    setCoupon(null); setPhase("none");
    void repriceRef.current();
    return false;
  }, [coupon, applying]);

  return {
    phase, coupon, applying, markAction, apply, leave,
    /** 창을 닫고 남는다 — 안 쓴 할인은 결제 버튼 위 알약으로 */
    stay: useCallback((how: "apply" | "close") => { track("pay_leave_stay", { how }); setLeave(null); }, []),
    /** 그대로 나간다 — 안 쓴 15,000원은 여기서 끝난다(창에 적은 그대로) */
    goOut: useCallback(() => {
      track("pay_leave_go", { mode: leave?.mode ?? "" });
      if (leave?.mode === "offer") {
        writeStoredCoupon("exit", null);
        try { localStorage.setItem(LEFT_KEY, String(Date.now())); } catch { /* noop */ }
        setPhase("none"); setCoupon(null);
      }
      try { sessionStorage.setItem(LEFT_KEY, "1"); } catch { /* noop */ } // 이 방문에서는 다시 안 묻는다
      setLeave(null);
      const here = window.location.pathname;
      window.history.back();
      // 돌아갈 앞 화면이 없는 손님(메일·새 창)은 상품 첫 화면으로
      window.setTimeout(() => { if (window.location.pathname === here && document.visibilityState === "visible") window.location.assign("/products/saju-grade"); }, 1200);
    }, [leave]),
    open: useCallback(() => setPhase("sheet"), []),
    close: useCallback(() => { track("pay_exit_closed", {}); setPhase("mini"); }, []),
  };
}

/** 머뭇거림 쿠폰 창 — 천기문 결제 단계 시트 자리 그대로(아래에서 올라옴, 파란 버튼). */
export function PayExitSheet({ coupon, applying, onApply, onClose }: {
  coupon: StoredGradeCoupon; applying: boolean; onApply: () => void; onClose: () => void;
}) {
  const now = useNow(true);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return null;
  return createPortal(<>
    <button type="button" className={s.pexDim} aria-label="닫기" onClick={onClose} />
    <section className={s.pexSheet} role="dialog" aria-modal="true" aria-label="결제 할인 쿠폰" data-pay-exit-sheet>
      <div className={s.pexEyebrow}>연말 감사 선물</div>
      <h2 className={s.pexTitle}>올해가 가기 전에<br />풀이 값을 덜어 드릴게요</h2>
      <div className={s.pexTicket}>
        <div className={s.pexAmount}><b>{coupon.discount.toLocaleString("ko-KR")}</b>원</div>
        <div className={s.pexTicketName}>사주 등급 전체 풀이 할인권</div>
      </div>
      <div className={s.pexPrice}><s>{won(coupon.listPrice || SAJU_GRADE_PRICE)}</s> 대신 <b>{won(coupon.amount)}</b></div>
      <p className={s.pexExpire}><b data-pay-exit-clock>{clock(Date.parse(coupon.expiresAt) - now)}</b> 지나면 쿠폰이 사라져요</p>
      <button type="button" className={s.pexApply} disabled={applying} onClick={onApply} data-pay-exit-apply>{applying ? "쿠폰 넣는 중…" : "지금 쿠폰 쓰기"}</button>
      <button type="button" className={s.pexSkip} onClick={onClose} data-pay-exit-skip>다음에 쓸게요</button>
    </section>
  </>, document.body);
}

/** 값이 눈앞에서 내려간다(34,900 → 19,900). 움직임을 끈 휴대폰은 바로 내린 값. */
function useDropPrice(from: number, to: number) {
  const [value, setValue] = useState(from);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setValue(to); return; }
    const start = performance.now() + 450;
    let raf = 0;
    const step = (at: number) => {
      const x = Math.min(1, Math.max(0, (at - start) / 750));
      setValue(x >= 1 ? to : Math.round((from - (from - to) * (1 - (1 - x) ** 3)) / 100) * 100);
      if (x < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [from, to]);
  return value;
}

/** 나가려 할 때 묻는 창 — 결제 화면 맨 위의 그림자 질문을 그대로 잇고, 할인은 천기문처럼 쿠폰 한 장으로(12/25 형님 「올려」).
 *  앞 판(「내 앞길 막는 사람 / 누군지 모르고 갈 거야?」)은 7일 동안 본 34명 중 3명만 남았다. */
export function PayLeaveSheet({ ask, applying, onKeep, onClose, onGo, lead = "용인지 호랑이인지" }: {
  ask: LeaveAsk; applying: boolean; onKeep: () => void; onClose: () => void; onGo: () => void;
  /** W70 3차 — 첫 줄. 가족 결제 화면은 「이 아이가 용인지 호랑이인지」(family-voice.ts gradePayVoice). 없으면 본인 글 그대로 */
  lead?: string;
}) {
  return createPortal(<>
    <button type="button" className={s.pexDim} aria-label="닫기" onClick={onClose} />
    <section className={`${s.pexSheet} ${s.leaveSheet}`} role="dialog" aria-modal="true" aria-label="나가기 전에" data-pay-leave={ask.mode}>
      <div className={s.leaveArt}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={PAY_LEAVE_ART} alt="" />
        <h2 className={s.leaveSay}>{lead}<br /><em>안 보고 갈래?</em></h2>
      </div>
      {ask.coupon && <LeaveTicket coupon={ask.coupon} mode={ask.mode} />}
      <button type="button" className={`${s.pexApply} ${s.leaveKeep}`} disabled={applying} onClick={onKeep} data-pay-leave-keep>
        {applying ? "할인 넣는 중…" : ask.coupon ? `${won(ask.coupon.amount)}에 보기` : "보고 갈래"}
      </button>
      <button type="button" className={`${s.pexSkip} ${s.leaveGo}`} onClick={onGo} data-pay-leave-go>그냥 나갈게</button>
    </section>
  </>, document.body);
}

/** 나가기 창 속 쿠폰 한 장 — 깎아 주는 까닭 한 줄 · 깎이는 돈 · 34,900 → 19,900 · 남은 시간. 「처음 왔으니까」는 처음 온 기기에만 주는 쿠폰(offer)일 때만 쓴다. */
function LeaveTicket({ coupon, mode }: { coupon: StoredGradeCoupon; mode: LeaveAsk["mode"] }) {
  const list = coupon.listPrice || SAJU_GRADE_PRICE;
  const price = useDropPrice(list, coupon.amount);
  const now = useNow(true);
  return (
    <>
      <p className={s.leaveWhy}>{mode === "offer" ? "처음 왔으니까 깎아 줄게" : "깎아 준 값, 아직 살아 있어"}</p>
      <div className={s.leaveTicket}>
        <p><b>{coupon.discount.toLocaleString("ko-KR")}</b>원 할인</p>
        <div className={s.leaveNow}><s>{won(list)}</s><span data-pay-leave-price aria-label={won(coupon.amount)}>{price.toLocaleString("ko-KR")}원</span></div>
      </div>
      <p className={s.leaveLeft}>안 쓰면 <b>{clock(Date.parse(coupon.expiresAt) - now)}</b> 뒤에 사라져</p>
    </>
  );
}

/** 「다음에 쓸게요」 뒤 결제 버튼 바로 위에 남는 알약 — 누르면 창이 다시 열린다. */
export function PayExitPill({ coupon, onOpen }: { coupon: StoredGradeCoupon; onOpen: () => void }) {
  const now = useNow(true);
  return (
    <button type="button" className={s.pexMini} onClick={onOpen} data-pay-exit-pill>
      <span>{Math.round((coupon.discount / (coupon.listPrice || SAJU_GRADE_PRICE)) * 100)}% 할인({won(coupon.discount)}) 아직 안 썼어요</span>
      <em>{clock(Date.parse(coupon.expiresAt) - now)}</em>
    </button>
  );
}

// ───────────────────────── ② 다시 온 손님 선물 ─────────────────────────

const RV = GRADE_COUPON_KINDS.revisit;
const RV_PRICE = gradeCouponPrice("revisit");

/** 선물이 살아 있는 동안 쓸 서명 토큰 — 이번 선물(s 이후)에 받은 것이 없으면 새로 받는다. 못 받으면 선물도 띄우지 않는다. */
async function ensureRevisitToken(offer: Extract<RevisitOffer, { kind: "active" }>) {
  const stored = readStoredCoupon("revisit");
  if (stored && stored.claimedAt >= offer.state.s - 60_000) return true;
  try { await claimGradeCoupon("revisit", { until: offer.deadline }); return true; } catch { return false; }
}

/**
 * 다시 온 손님 선물. surface:
 *  - "entry"(랜딩)·"result"(무료 결과): 봉투 창(처음 한 번) + 하단 「선물 · 마감까지 · 결제」 바. onPay = 결제로 가기.
 *  - "pay"(/pay): 맨 위 붉은 띠 하나(천기문 결제 단계 그대로).
 * markResult = 무료 결과 화면(본 시각을 남긴다).
 */
export function SajuGradeRevisitGift({ surface, markResult = false, onPay }: {
  surface: "entry" | "result" | "pay"; markResult?: boolean; onPay?: () => void;
}) {
  const [offer, setOffer] = useState<{ deadline: number; last: boolean } | null>(null);
  const [envelope, setEnvelope] = useState(false);
  const [opened, setOpened] = useState(false);
  const [mounted, setMounted] = useState(false);
  const now = useNow(!!offer);
  const hasBar = surface !== "pay";

  useEffect(() => {
    setMounted(true);
    if (!SAJU_GRADE_HIDDEN_COUPONS) return;
    let alive = true;
    if (markResult) markGradeResultSeen();
    if (readStoredCoupon("family")) return; // 가족 값(19,900)이 이미 더 싸다 — 24,900원 선물로 헷갈리게 하지 않는다
    const got = enterRevisit();
    const touch = window.setInterval(() => touchRevisit(), 60_000);
    if (got.kind === "active") {
      void ensureRevisitToken(got).then(ok => {
        if (!alive || !ok) return;
        setOffer({ deadline: got.deadline, last: got.last });
        if (surface !== "pay" && !revisitGiftSeen(got.last)) setEnvelope(true);
        track("revisit_offer_shown", { surface, visit_n: got.state.n, last_chance: got.last });
      });
    }
    return () => { alive = false; window.clearInterval(touch); };
    // 화면이 열릴 때 한 번만 센다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const left = offer ? offer.deadline - now : 0;
  const live = !!offer && left > 0;

  // 선물 바가 떠 있는 동안 원래 하단 바(⏰ 타이머 바)는 숨긴다(천기문 .rvg-bar-on).
  useEffect(() => {
    if (!live || !hasBar) return;
    document.body.classList.add(s.rvBarOn);
    return () => document.body.classList.remove(s.rvBarOn);
  }, [live, hasBar]);

  if (!mounted || !live || !offer) return null;
  const last = offer.last;
  const closeEnvelope = (how: string) => {
    markRevisitGiftSeen(last);
    setEnvelope(false);
    track("revisit_gift_closed", { surface, how, opened, last_chance: last });
  };

  if (!hasBar) {
    return <>
      <div role="status" className={s.rvStrip} data-revisit-strip>
        <span>또 오신 분만</span>
        <span className={s.rvStripPrice}><s>{won(SAJU_GRADE_PRICE)}</s> → <b>{won(RV_PRICE)}</b></span>
        <b className={s.rvStripClock}>{clock(left)}</b>
      </div>
      <div aria-hidden="true" className={s.rvStripSpacer} />
    </>;
  }

  return createPortal(<>
    {envelope && (
      <div className={s.rvgLayer} data-revisit-gift>
        <button type="button" className={s.rvgDim} aria-label="닫기" onClick={() => closeEnvelope("dismiss")} />
        <div className={s.rvgSheet} role="dialog" aria-modal="true" aria-label={last ? "마지막 선물" : "다시 온 분 선물"}>
          <button type="button" className={s.rvgX} aria-label="닫기" onClick={() => closeEnvelope("dismiss")}>✕</button>
          {opened ? (
            <div className={s.rvgCard} data-revisit-card>
              <span className={s.rvgChip}>⏱ {clock(left).replace(/^0(\d)/, "$1")}{last ? " · 마지막" : ""}</span>
              <div className={s.rvgFirst}>{last ? "마지막으로 한 번 더" : "다시 온 분께"}</div>
              <div className={s.rvgOff}>{won(RV.discount)}</div>
              <div className={s.rvgOffSub}>깎아 드려요</div>
              <div className={s.rvgPrice}>사주 등급 전체 풀이 <b>{won(RV_PRICE)}</b></div>
              <button type="button" className={s.rvgBtn} onClick={() => closeEnvelope("accept")} data-revisit-accept>
                {last ? "마지막 선물도 챙겨 둘게요" : "고마워요, 챙겨 둘게요"}
              </button>
              {last && <p className={s.rvgLastNote}>이 선물은 다시 오지 않아요. 시간 안에 챙겨 주세요.</p>}
            </div>
          ) : (
            <button type="button" className={s.rvgEnvelope} data-revisit-envelope
              onClick={() => { setOpened(true); track("revisit_gift_opened", { surface, last_chance: last }); }}>
              {last && <span className={s.rvgLastTag}>마지막</span>}
              <span className={s.rvgEnvTitle}>{last ? "한 번만 더 선물을 챙겨 드려요" : "다시 와 주셔서 선물을 준비했어요"}</span>
              <EnvelopeArt />
              {/* 12/29 형님 「선물받기 버튼이 안 보이는 오류」 — 회색 안내 글 대신 버튼. 봉투 전체가 한 단추라 모양만 버튼(span). */}
              <span className={s.rvgBtn} data-revisit-open>선물 받기</span>
            </button>
          )}
        </div>
      </div>
    )}
    <div aria-hidden="true" className={s.rvBarSpacer} />
    <div className={s.rvBar} data-revisit-bar>
      <div className={s.rvBarTop}>
        🎁 {last && <><b className={s.rvBarLast}>마지막</b> </>}선물 {won(RV.discount)} · 끝나기까지 <b className={s.rvBarClock} data-revisit-clock>{clock(left)}</b>
      </div>
      <div className={s.rvDrain}><i style={{ width: `${Math.max(0, Math.min(100, (left / GRADE_HIDDEN_COUPON_MS) * 100))}%` }} /></div>
      <button type="button" className={s.rvBarBtn} data-revisit-pay
        onClick={() => { track("revisit_pay_bar_clicked", { surface, remaining_sec: Math.round(left / 1000) }); onPay?.(); }}>
        선물 쓰고 결제하기
      </button>
    </div>
  </>, document.body);
}

/** 붉은 봉투 + 명운록 命 도장(천기문은 붉은 복주머니 사진 — 우리 그림이 생기면 바꾼다). */
function EnvelopeArt() {
  return (
    <span className={s.rvgEnvArt} aria-hidden="true">
      <svg viewBox="0 0 168 168" width="168" height="168">
        <rect x="22" y="46" width="124" height="86" rx="8" fill="#B8231F" />
        <path d="M22 54 L84 98 L146 54" fill="none" stroke="#8E1814" strokeWidth="3" />
        <path d="M27 128 L70 92 M141 128 L98 92" stroke="#9E1C18" strokeWidth="2" strokeLinecap="round" />
        <rect x="22" y="46" width="124" height="86" rx="8" fill="none" stroke="#D9A441" strokeWidth="2" />
      </svg>
      <Image src="/products/saju-grade/seal-myeong.webp" alt="" width={46} height={46} className={s.rvgEnvSeal} />
    </span>
  );
}
