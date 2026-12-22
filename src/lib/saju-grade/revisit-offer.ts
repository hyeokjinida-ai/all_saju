"use client";

import { GRADE_HIDDEN_COUPON_MS } from "@/config/saju-grade-checkout";
import { readStoredCoupon } from "./coupon-client";

// 다시 온 손님 선물 — 천기문 v9 exp_revisit_deadline_offer 의 규칙 그대로(2026-12-22, W23g).
//  - 이 기기가 무료 결과를 본 뒤(r) 30분 넘게 비웠다가 다시 오면 방문 +1(n). 두 번째 방문부터 선물.
//  - 마감: 이 기기에서 선물을 처음 띄운 시각(s) + 3시간.
//  - 마감 뒤 새 방문(30분 공백)으로 다시 오면 딱 한 번 3시간을 더 준다(k=1, 「마지막」).
//  - 열어 둔 화면은 1분마다 마지막 활동 시각(l)을 고친다(열어 둔 채로는 새 방문이 아니다).
//  - 제외: 결제 단계 쿠폰(exit)·예전 랜딩 쿠폰을 쥔 기기(천기문: 결제 쿠폰·링크 쿠폰을 쥔 기기 제외).
// 저장은 이 브라우저 localStorage 하나(우리는 입구·결과가 같은 도메인).

export type RevisitState = { r: number; n: number; s: number; x: number; l: number; k: number };
const KEY = "saju-grade-rv";
const GIFT_KEY = "saju-grade-rv-g";
const GAP_MS = 30 * 60 * 1000;
const EMPTY: RevisitState = { r: 0, n: 0, s: 0, x: 0, l: 0, k: 0 };
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };

export function readRevisitState(): RevisitState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY };
    const o = JSON.parse(raw) as Partial<RevisitState>;
    return { r: num(o.r), n: num(o.n), s: num(o.s), x: num(o.x), l: num(o.l), k: num(o.k) };
  } catch { return { ...EMPTY }; }
}
function writeRevisitState(state: RevisitState) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 저장소가 막히면 선물도 없다 */ }
}
export const revisitDeadline = (state: RevisitState) => (state.s ? state.s + GRADE_HIDDEN_COUPON_MS : 0);

/** 결제 단계 쿠폰·랜딩 쿠폰을 쥔 기기는 선물 대상이 아니다. */
function excluded() {
  return !!readStoredCoupon("exit") || !!readStoredCoupon("landing");
}

/** 지금 선물이 살아 있는가(결제 단계 쿠폰 판정용 — 천기문 isRevisitOfferActive). */
export function revisitOfferActive(now = Date.now()): boolean {
  if (typeof window === "undefined" || readStoredCoupon("exit")) return false;
  const state = readRevisitState();
  return state.s > 0 && now < revisitDeadline(state);
}

/** 무료 결과를 처음 본 시각을 남긴다(이미 있으면 그대로). */
export function markGradeResultSeen(now = Date.now()) {
  const state = readRevisitState();
  if (!state.r) writeRevisitState({ ...state, r: now, n: Math.max(state.n, 1), l: now });
}

/** 열어 둔 화면의 마지막 활동 시각. */
export function touchRevisit(now = Date.now()) {
  writeRevisitState({ ...readRevisitState(), l: now });
}

export type RevisitOffer =
  | { kind: "none" }
  | { kind: "expired"; state: RevisitState }
  | { kind: "active"; state: RevisitState; deadline: number; started: boolean; last: boolean };

/** 화면이 열릴 때 한 번 — 방문을 세고, 선물이 살아 있으면 마감을 돌려준다. */
export function enterRevisit(now = Date.now()): RevisitOffer {
  if (typeof window === "undefined" || excluded()) return { kind: "none" };
  let state = readRevisitState();
  const newVisit = !state.l || now - state.l > GAP_MS;
  state = { ...state, n: newVisit && state.r ? Math.max(state.n, 1) + 1 : state.n, l: now };
  writeRevisitState(state);
  const eligible = state.r > 0 && state.n >= 2;
  if (state.s && now >= revisitDeadline(state)) {
    if (state.k >= 1 || !newVisit || !eligible) return { kind: "expired", state };
    state = { ...state, s: now, x: 0, k: 1 };
    writeRevisitState(state);
    return { kind: "active", state, deadline: revisitDeadline(state), started: true, last: true };
  }
  if (!eligible && !state.s) return { kind: "none" };
  const started = !state.s;
  if (started) { state = { ...state, s: now }; writeRevisitState(state); }
  return { kind: "active", state, deadline: revisitDeadline(state), started, last: state.k >= 1 };
}

/** 봉투를 이미 봤는가(1 = 첫 선물, 2 = 마지막 선물까지). */
export function revisitGiftSeen(last: boolean): boolean {
  try { return num(localStorage.getItem(GIFT_KEY)) >= (last ? 2 : 1); } catch { return true; }
}
export function markRevisitGiftSeen(last: boolean) {
  try { localStorage.setItem(GIFT_KEY, last ? "2" : "1"); } catch { /* noop */ }
}
