"use client";

import Link from "next/link";
import { Fragment, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { TossPaymentsWidgets } from "@tosspayments/tosspayments-sdk";
import type { GradeResultInput } from "@/lib/saju-grade/schema";
import type { SajuGrade } from "@/lib/saju/grade";
import { gradeFillTarget, gradeFocusYear, gradePart2Asks, gradeTocAsk, gradeTocHeadline } from "@/lib/saju/grade-paywall";
import { GRADE_LOCK_HEAD, GRADE_LOCK_MASK, gradeLockLines, type GradeLockLine, type GradeLockPart } from "@/lib/saju/grade-lock-lines";
import { gradeBinderOpen, type GradeBinderOpen } from "@/lib/saju/grade-binder-open";
import { BrushMask, GradeLockText } from "./GradeLockText";
import { GRADE_PAY_OPEN, GRADE_PAY_SAMPLE, GRADE_WEALTH_ADDON, SAJU_GRADE_HIDDEN_COUPONS, SAJU_GRADE_PRICE, type GradeCouponKind } from "@/config/saju-grade-checkout";
import { GRADE_OWN_WEALTH_PRICE, GRADE_WEALTH_ADDON_PRICE } from "@/lib/saju/grade-upsell";
import { SAJU_GRADE_WEBTOON_REVIEWS } from "./SajuGradeWebtoonReviews";
import { readGradeCoupon } from "@/lib/saju-grade/coupon-client";
import { AFTER_BUY_ON, xsellPlaceOf } from "@/config/after-buy";
import { track, uid } from "@/lib/analytics";
import { funnelOnce, funnelPay } from "@/lib/funnel-track";
import { usePayLook } from "@/lib/funnel-look";
import { gradeSharedFlowEnabled } from "@/lib/saju-grade/shared-flow";
import { LAST_ORDER_SLUG_KEY } from "@/components/checkout/TossWidget";
import { PAY_RETURN_KEY, payReturnPath, takePayReturnActed } from "@/lib/saju-grade/pay-return";
import { PaidReturnBar } from "@/components/checkout/PaidReturnBar";
import { EasyPayLine } from "@/components/checkout/EasyPayLine";
import { EasyPayButtons, easyPayCard, type PayMethodId } from "@/components/checkout/PayMethods";
import { dosaFor } from "@/lib/saju-grade/paid/art";
import { paySampleVariant, type PaySampleVariant } from "@/lib/saju-grade/pay-sample";
import { GradePaySample } from "./GradePaySample";
import { NearImg } from "./NearImg";
import { PAY_LEAVE_ART, PayExitPill, PayExitSheet, PayLeaveSheet, SajuGradeRevisitGift, usePayExitCoupon, type PayAction } from "./SajuGradeHiddenCoupons";
import styles from "./SajuGradePay.module.css";
import { familyTocAsk, familyVoice, gradePayVoice, isFamilyRelation, type FamilyVoice, type GradePayVoice } from "@/lib/saju-grade/family-voice";
import { familyPayOf } from "@/lib/saju-grade/family-visit";
import { GRADE_REPORT_OUTLINE } from "@/lib/saju/grade-reading";
import { payLecPriceHidden, payLecTag, readPayLecture, type PayLecPick } from "@/lib/saju-grade/pay-lecture";
import { revisitOfferActive } from "@/lib/saju-grade/revisit-offer";

// 「사주 등급」 v11.2 /pay 결제 페이지 — 피그마 10_사주등급_v11_상페_디자인 › v11.2_결제페이지_pay_390(146:2) 정본.
// 4개 블록(항목별 구성표 · 100% 환불 보장 · 후기/분석 정보/결과 받을 휴대번호 · 결제수단) + 각 블록 하단 금빛 결제 바.
// 결제 버튼은 /api/saju-grade action=order → 토스페이먼츠 결제창(widget/direct) → /products/saju-grade/unlock?tossReturn=1 승인 확인으로 이어진다.
// 스위치(NEXT_PUBLIC_SAJU_GRADE_15JANG=1)가 켜지면: 휴대번호 칸 없음(이메일은 결제 뒤 대기 화면에서 받는다 — 12/23), 결제 버튼 → /api/saju-grade/order(공용 주문)
//   → 토스 결제창 → /checkout/success(공용 승인·구매 신호) → /results/<id>(15장 결과지). 꺼져 있으면 위 흐름 그대로.
// 스위치 켜짐 + ?direct=1(랜딩 하단 「바로 결제하기」): 무료 결과 없이 들어온 손님 — 「분석 정보」 칸이 생년월일 입력 칸이 되고,
//   그 여섯 칸으로 같은 공용 주문을 만든다. 승인은 주문번호로 하니(브라우저 저장소 없이) 카드사·간편결제 앱을 거쳐
//   다른 브라우저로 돌아와도 /checkout/success 가 승인한다.

type SavedResult = {
  name?: string; birthDate: string; birthTime?: string; timeUnknown?: boolean;
  gender?: "male" | "female"; calendar?: "solar" | "lunar"; grade?: SajuGrade;
  /** 짧은 길(/two)에서 온 손님 — 첫 칸을 그림자부터 */
  short?: boolean;
  /** W70 — 가족 풀이(for=family)에서 고른 관계. 무료 결과 저장 때 같이 담긴다 */
  family?: { relation?: string | null } | null;
};
type Snapshot = {
  person?: string; typeName?: string; price?: number; listPrice?: number;
  order?: { id: string; amount: number; status: string; method?: string } | null;
  tossUi?: "direct" | "widget" | null; liveReady?: boolean; mode?: string;
};

const won = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;
const isUuid = (value: string) => /^[0-9a-f-]{36}$/i.test(value);

function readSaved(id: string): SavedResult | null {
  try {
    const raw = localStorage.getItem(`saju-grade-result:${id}`);
    if (!raw) return null;
    const data = JSON.parse(raw) as SavedResult;
    return data && data.birthDate ? data : null;
  } catch { return null; }
}
function savedInput(id: string, saved: SavedResult | null): GradeResultInput | undefined {
  if (!saved?.grade || !saved.birthDate) return undefined;
  return {
    sessionId: id, name: saved.name ?? "", birthDate: saved.birthDate, birthTime: saved.birthTime ?? "",
    timeUnknown: !!saved.timeUnknown, gender: saved.gender ?? "female", calendar: saved.calendar ?? "solar",
    grade: { ...saved.grade, daeunYears: saved.grade.daeunYears ?? [] },
  };
}
/** 바로결제 폼 → 공용 주문 입력(생년월일 여섯 칸). 빠진 칸이 있으면 undefined. */
function directInput(saved: SavedResult | null) {
  if (!saved?.birthDate || !saved.gender) return undefined;
  const timeUnknown = !!saved.timeUnknown || !/^\d{2}:\d{2}$/.test(saved.birthTime ?? "");
  return {
    name: (saved.name ?? "").trim(), birthDate: saved.birthDate, birthTime: timeUnknown ? "" : saved.birthTime!,
    timeUnknown, gender: saved.gender, calendar: saved.calendar ?? "solar",
  };
}
function fmtBirth(digits: string) {
  return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6, 8)].filter(Boolean).join(".");
}
/** 8자리 → YYYY-MM-DD. 달력에 없는 날·1930년 전·올해 뒤는 "". */
function birthFromDigits(d: string) {
  if (d.length !== 8) return "";
  const y = +d.slice(0, 4), m = +d.slice(4, 6), day = +d.slice(6, 8);
  if (y < 1930 || y > new Date().getFullYear()) return "";
  const dt = new Date(y, m - 1, day);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== day) return "";
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
}
function dateLabel(birthDate?: string) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(birthDate ?? "");
  if (!m) return "";
  return `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일`;
}
function timeLabel(saved: SavedResult | null) {
  if (!saved) return "시간 모름";
  if (saved.timeUnknown || !saved.birthTime) return "시간 모름";
  const [h, m] = saved.birthTime.split(":").map(Number);
  if (Number.isNaN(h)) return "시간 모름";
  const ampm = h < 12 ? "오전" : "오후";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${ampm} ${hour12}시${m ? ` ${m}분` : ""}`;
}

const PAY_METHODS = [
  { id: "naverpay", label: "N pay", badge: "적립 혜택" },
  { id: "kakaopay", label: "pay" },
  { id: "tosspay", label: "toss pay" },
  { id: "card", label: "카드 결제" },
] as const;

export function SajuGradePay() {
  const [ready, setReady] = useState(false);
  const [id, setId] = useState("");
  const [saved, setSaved] = useState<SavedResult | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // W37 — 자체창 큰 버튼: 지금 여는 수단(「여는 중」 표시) + 두 번 누름 잠금(상태 갱신 전 연타도 막는다)
  const [payMethod, setPayMethod] = useState<PayMethodId | null>(null);
  const payLock = useRef(false);
  const [phone, setPhone] = useState("");
  const shared = gradeSharedFlowEnabled();
  const [method, setMethod] = useState<(typeof PAY_METHODS)[number]["id"]>("naverpay");
  const [reviewAt, setReviewAt] = useState(0);
  const [widgetReady, setWidgetReady] = useState(false);
  const widgets = useRef<TossPaymentsWidgets | null>(null);
  // 바로결제(스위치 켜짐 + ?direct=1) — 생년월일을 이 화면에서 받는다.
  const [direct, setDirect] = useState(false);
  const [birthRaw, setBirthRaw] = useState("");
  const birthRef = useRef<HTMLInputElement | null>(null);
  // 천기문 v9 결제 단계처럼: 생일이 비었는데 결제를 누르면 그 칸으로 내려가 칸 아래에 빨간 글로 알린다.
  const [fieldErr, setFieldErr] = useState<{ birth?: string }>({});
  // 값에 들어간 쿠폰 종류 — 결제 바 할인 줄 글(천기문: 결제 쿠폰은 「…쿠폰 적용」 줄, 재방문 선물은 맨 위 띠만).
  const [couponKind, setCouponKind] = useState<GradeCouponKind | null>(null);
  // 12/31 강의 판(pay-lecture.ts) — 어느 판인지(반반 시험이면 기록에 pv) · 값 없이 시작한 아래 바가 펼쳐졌는지(scroll 견본을 지남 · tap 단추 · back 결제창에서 돌아옴)
  //   · 화면을 열 때 다시 온 손님 선물이 살아 있었는지(이미 값을 본 손님). 스위치가 꺼져 있으면(기본) lecPick 은 늘 now — 화면·기록이 지금과 같다.
  const [lecPick, setLecPick] = useState<PayLecPick | null>(null);
  const [lecOpened, setLecOpened] = useState<"" | "scroll" | "tap" | "back">("");
  const [revisitAtOpen, setRevisitAtOpen] = useState(false);
  // W61 B4 — 결제 페이지 보기 기록(funnel_paylook): 본 초 · 닿은 지점 · 끝에 가운데 지점 · 나간 방법. 결제 단추를 누르면 pay().
  const payLook = usePayLook("saju-grade", ready && !!id, () => document.querySelector("[data-grade-pay]"), payLecTag(lecPick));
  // W62 「다른 분 풀이 견본」 시안(설정값 · 주소 ?sample=a|b|off)
  const [sample, setSample] = useState<PaySampleVariant | null>(null);
  useEffect(() => { setSample(paySampleVariant(window.location.search, GRADE_PAY_SAMPLE)); }, []);
  // W63 — 결제수단 바로 위 「재물운 같이 보기」 체크 한 줄(공용 주문 흐름만). 처음엔 안 체크. 값은 서버가 다시 정한다.
  // 12/26 형님 — 쿠폰 없는 제값(34,900) 손님에게만. 쿠폰 손님은 기다리는 화면·결과지 카드에서 14,900원에 산다.
  //   값을 아직 못 받았으면 안 보인다. 체크한 뒤 쿠폰이 들어가면 줄이 사라지고 체크도 풀린다. 서버도 쿠폰+묶음을 거절한다.
  // 12/26 세트(12/30 after-buy 자식 카드) — 자식 카드에서 받은 가족 쿠폰에 「내 등급 결과지」가 적혀 있으면(재물운을 아직 안 가진 손님)
  //   결제 단추를 누른 다음 같은 창이 「내 재물운도 같이 봐 줄게」(+10,000 = 29,900원)를 한 번 묻는다. 가족 쿠폰이 없는 본인 결제 화면은 그대로.
  const [ownWealth, setOwnWealth] = useState(false);
  // 12/31 — 가족 풀이·세트는 가족 카드로 들어온 풀이(for=family, saved.family)에서만(family-visit.ts familyPayOf). 가족 쿠폰만 남은 본인 풀이엔 「내 재물운도」를 안 묻는다(서버도 같은 조건).
  const famPay = familyPayOf({ direct, savedFamily: saved?.family, couponKind, ownWealth });
  const ownSet = shared && famPay.ownSet;
  // 12/30 형님 「업셀링 잘 하게」(after-buy.ts pay) — 할인 손님(첫 방문·나가기·재방문 쿠폰)에게도, 짧은 길·지금 길 둘 다 같은 창으로 묻는다.
  //   19,900→29,800 · 24,900→34,800 · 34,900→44,800(값은 서버가 다시 정한다). 가족 쿠폰은 위 세트만, 바로결제(direct)는 안 묻는다.
  //   스위치를 끄면 12/26 규칙(짧은 길 · 제값 손님만)으로 돌아간다. 화면은 설정 값(AFTER_BUY_ON.pay)을, 서버는 afterBuyOn("pay")를 본다(운영에선 같다).
  const addonShown = ownSet || (shared && GRADE_WEALTH_ADDON && !!snapshot && (AFTER_BUY_ON.pay
    ? !direct && couponKind !== "family"
    : !!saved?.short && !couponKind && (snapshot.price ?? SAJU_GRADE_PRICE) === SAJU_GRADE_PRICE));
  const addonTag = { ...(couponKind ? { cp: couponKind } : {}), ...(ownSet ? { set: 1 } : {}) };
  // 12/29 형님 「이거를 이렇게 하는데 결제가 날까?」 → 결제 바의 체크 줄을 빼고, 결제 단추를 누른 다음 한 번 묻는다.
  // 「이것만」을 고른 손님에게는 다시 안 묻는다. 「같이」를 골랐다가 결제창을 닫은 손님은 다시 물어 바꿀 수 있게 한다.
  const [ask, setAsk] = useState<{ method?: PayMethodId } | null>(null);
  const onlyGrade = useRef(false);
  // 재물운을 같이 담을 수 없게 바뀌면(가족 쿠폰이 들어옴 · 스위치 끔) 묻던 창을 닫는다(열어 둔 채 「같이」를 누르면 등급만 주문되던 구멍).
  useEffect(() => { if (!addonShown) setAsk(null); }, [addonShown]);
  const refresh = useCallback(async (resultId: string, input?: GradeResultInput) => {
    const coupon = readGradeCoupon();
    const token = coupon?.token;
    const response = await fetch("/api/saju-grade", {
      method: "POST", cache: "no-store",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${resultId}` },
      body: JSON.stringify({ action: "status", input, couponToken: token }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "결제 정보를 불러오지 못했어요.");
    setSnapshot(data as Snapshot);
    setCouponKind(coupon?.kind ?? (coupon ? "landing" : null));
    setOwnWealth(coupon?.kind === "family" && !!coupon.ownWealth);
    return data as Snapshot;
  }, []);

  // 숨은 쿠폰 ① — 무료 결과를 본 손님이 결제 단계에서 머뭇거리면 15,000원 쿠폰(천기문 exp_pay_exit_return 그대로, W23g).
  // 값은 쿠폰을 넣은 뒤 서버(status)가 서명 토큰으로 다시 정한다.
  const exit = usePayExitCoupon({
    enabled: SAJU_GRADE_HIDDEN_COUPONS && ready && !!id && !direct,
    reprice: async () => {
      try { await refresh(id, savedInput(id, saved)); return true; } catch { return false; }
    },
  });
  const lecPickRef = useRef(lecPick); lecPickRef.current = lecPick;
  // 12/31 강의 판 — 결제 단추를 누른 손님(실패 화면에서 돌아온 손님 포함)은 이미 값을 본 손님이니 아래 바를 값으로 둔다. 지금 판에선 아무것도 안 바뀐다.
  //   1/1 — 판을 보지 않고 남긴다. 실패 화면에서 돌아온 손님은 판이 정해지기 전에 불려서(lecPick 이 아직 null) 강의 판 바가 닫힌 채였다.
  //   이 값은 강의 판 바(priceHidden)에만 쓰여 지금 판에선 여전히 아무것도 안 바뀐다.
  const { markAction: exitMark } = exit;
  const markAction = useCallback((action: PayAction) => {
    if (action === "pay_button") setLecOpened(cur => cur || "back");
    exitMark(action);
  }, [exitMark]);
  // 12/31 ② 실패 화면에서 돌아온 손님 — 떠나기 전 결제 단추를 누른 화면을 이어 받는다(숨은 쿠폰 판정이 떠나기 전과 같게, 기록은 안 보냄).
  useEffect(() => { if (takePayReturnActed()) markAction("pay_button"); }, [markAction]);
  // 토스 결제수단 칸(iframe)을 누르면 「결제수단을 건드림」으로 본다(천기문 pay_method).
  useEffect(() => {
    const onBlur = () => window.setTimeout(() => {
      const el = document.activeElement;
      if (el?.tagName === "IFRAME" && el.closest("#saju-grade-pay-methods")) markAction("pay_method");
    }, 0);
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, [markAction]);

  useEffect(() => {
    if (gradeSharedFlowEnabled() && new URLSearchParams(window.location.search).get("direct") === "1") {
      // 무료 결과 없이 들어온 손님. 세션 키는 토스 customerKey·쿠폰 값 확인(status)에만 쓴다 — 결과는 공용 주문에 붙는다.
      const sessionId = uid();
      setDirect(true);
      setId(sessionId);
      funnelPay("arrive", { direct: 1 });
      setSaved({ birthDate: "", birthTime: "", timeUnknown: false, calendar: "solar" });
      void refresh(sessionId)
        .catch(err => setError(err instanceof Error ? err.message : "결제 정보를 불러오지 못했어요."))
        .finally(() => setReady(true));
      return;
    }
    let resultId = window.location.hash.slice(1);
    if (!isUuid(resultId)) {
      try { resultId = localStorage.getItem("saju-grade-latest") ?? ""; } catch { /* noop */ }
    }
    if (!isUuid(resultId)) { funnelPay("arrive", { found: 0 }); setReady(true); return; }
    const record = readSaved(resultId);
    // 12/31 강의 판은 본인 풀이 · 지금 길 · 그림자 첫 칸 손님만(짧은 길·가족 풀이·말버릇 첫 칸은 지금 판 그대로)
    const pick = !record?.short && !record?.family && !(GRADE_PAY_OPEN && gradeBinderOpen(record?.grade?.binderFront)) ? readPayLecture() : null;
    setLecPick(pick);
    setRevisitAtOpen(revisitOfferActive());
    funnelPay("arrive", { found: 1, ...payLecTag(pick) });
    setId(resultId);
    setSaved(record);
    try {
      const cachedPhone = localStorage.getItem("saju-grade-pay-phone");
      if (cachedPhone) setPhone(cachedPhone);
    } catch { /* noop */ }
    void refresh(resultId, savedInput(resultId, record))
      .then(data => {
        if (data.order?.status === "paid") window.location.assign(`/products/saju-grade/unlock#${resultId}`);
      })
      .catch(err => setError(err instanceof Error ? err.message : "결제 정보를 불러오지 못했어요."))
      .finally(() => setReady(true));
  }, [refresh]);

  // 토스 결제위젯 모드 — 결제수단 목록과 약관을 실제 위젯으로 렌더한다(승인 전 결제창 호출에 필요).
  useEffect(() => {
    if (!id || !snapshot || snapshot.mode === "manual" || !snapshot.liveReady) return;
    if (snapshot.tossUi !== "widget" || snapshot.order?.status === "paid") return;
    let cancelled = false;
    const rendered: { destroy: () => Promise<void> }[] = [];
    setWidgetReady(false);
    void (async () => {
      const { loadWidgets } = await import("@/lib/toss/client");
      const instance = await loadWidgets(id);
      if (cancelled) return;
      await instance.setAmount({ currency: "KRW", value: snapshot.price ?? SAJU_GRADE_PRICE });
      let methods;
      try { methods = await instance.renderPaymentMethods({ selector: "#saju-grade-pay-methods", variantKey: "new" }); }
      catch { if (cancelled) return; methods = await instance.renderPaymentMethods({ selector: "#saju-grade-pay-methods", variantKey: "DEFAULT" }); }
      rendered.push(methods);
      if (cancelled) { await methods.destroy(); return; }
      const agreement = await instance.renderAgreement({ selector: "#saju-grade-pay-agreement", variantKey: "AGREEMENT" });
      rendered.push(agreement);
      if (cancelled) { await agreement.destroy(); return; }
      widgets.current = instance;
      setWidgetReady(true);
    })().catch(() => { if (!cancelled) setError("결제수단을 띄우지 못했어요. 화면을 새로 열어 주세요."); });
    return () => { cancelled = true; widgets.current = null; setWidgetReady(false); for (const view of rendered) void view.destroy().catch(() => {}); };
  }, [id, snapshot]);

  const price = snapshot?.price ?? SAJU_GRADE_PRICE;
  // 결제 단추·결제창 금액 = 등급 값(쿠폰이면 쿠폰가) + 재물운 같이(+9,900). 쿠폰 할인 줄은 등급 값 기준 그대로.
  // 정상가 = 34,900(다른 화면과 같은 34,900 → 24,900). grade-upsell 의 compareAtPrice(54,600)는 업셀 카드용이라 여기서 쓰지 않는다.
  const listPrice = SAJU_GRADE_PRICE;
  const displayName = saved?.name?.trim() || snapshot?.person || "";
  const personLabel = displayName ? `${displayName}님` : "고객님";
  const dateText = dateLabel(saved?.birthDate) || dateLabel("");
  const calendarKo = saved?.calendar === "lunar" ? "음력" : "양력";
  // 나가기 창 그림(네 앞을 막은 사람) — 뒤로 가기 전에 미리 받아 둔다.
  useEffect(() => { new window.Image().src = PAY_LEAVE_ART; }, []);
  const genderKo = saved?.gender === "male" ? "남성" : saved?.gender === "female" ? "여성" : "-";
  // W23 — 무료 결과 총평의 잠긴 넷과 같은 손님 말(웹툰 미끼를 받는 말, 유료 15장에 실제로 있는 장만). 머리글도 무료 목차와 같은 꼴.
  // W50 — 무료 카드와 같은 「아직 안 푼 네 가지」(앞은 읽히고 핵심만 가림, 답은 화면에 없다)
  const open = !GRADE_PAY_OPEN || direct || saved?.short ? null : gradeBinderOpen(saved?.grade?.binderFront);
  // W70 3차 — 가족 결제 화면(자식 카드에서 온 풀이 · 가족 쿠폰): 부모(식구)가 읽는 말로. 부르는 말은 family-voice.ts(자식=아이, 남편·며느리…, 모르면 이 사람).
  //   fam 이 null 이면(본인 결제 화면) 글은 한 글자도 안 바뀐다 — 고정 글은 gradePayVoice 한 곳(test-grade-family-voice 「본인 결제 화면」).
  const famRelation = saved?.family?.relation;
  //   12/31 — 가족 풀이인지는 가족 카드로 들어온 무료 풀이(saved.family)로만 정한다. 가족 쿠폰만 남은 본인 풀이는 본인 글, 가족 쿠폰이 만료된 가족 풀이는 가족 글(주문 표시도 같은 기준).
  const fam: FamilyVoice | null = famPay.reading && saved?.birthDate
    ? familyVoice({ relation: isFamilyRelation(famRelation) ? famRelation : null, birthDate: saved.birthDate }) : null;
  const voice = gradePayVoice(fam);
  const lockLines = gradeLockLines({ focusYear: gradeFocusYear(), fillTarget: saved?.grade ? gradeFillTarget(saved.grade).target : "",
    ...(fam ? { who: { topic: fam.topic, minor: fam.minor } } : {}) });
  // W30 — 토스 결제(위젯·자체창)에서는 우리가 그린 수단 칸(N pay·pay·toss pay·카드 결제)을 그리지 않는다.
  //   그 칸에서 고른 값은 결제에 쓰이지 않아, 카카오페이를 눌러도 위젯 기본값(계좌이체) 창이 열릴 수 있었다(손님은 수단을 두 번 고른다).
  //   위젯이면 토스 위젯 칸 하나만, 자체창이면(카드 창을 바로 연다) 수단 칸 자체가 없다. 무통장·수동은 그대로.
  const tossPay = !!snapshot?.liveReady && snapshot?.mode !== "manual" && (snapshot?.tossUi === "widget" || snapshot?.tossUi === "direct");
  const widgetPay = tossPay && snapshot?.tossUi === "widget";
  const tocHeadline = fam ? gradeTocHeadline(15).replace(/^네 /, `${fam.ne} `) : gradeTocHeadline(15);
  const tocAsk = (title: string) => (fam && familyTocAsk(title, fam, gradeFocusYear())) || gradeTocAsk(title);
  // W63 — 위젯이면 체크할 때마다 위젯 금액도 합계로(결제창은 주문 응답 금액으로 한 번 더 맞춘다).
  useEffect(() => {
    if (!widgetReady || !widgets.current) return;
    void widgets.current.setAmount({ currency: "KRW", value: price }).catch(() => {});
  }, [widgetReady, price]);
  const part2Asks = fam ? GRADE_REPORT_OUTLINE[1].solved.map(tocAsk) : gradePart2Asks();
  // 12/31 강의 판 — 본인 풀이 · 지금 길 · 그림자 첫 칸에서만. 아래 바는 이미 값을 본 손님이 아니면 값 없이 단추 하나로 시작한다.
  const lec = lecPick?.view === "lec" && !direct && !open && !saved?.short && !fam;
  const priceHidden = payLecPriceHidden({ lec, couponKind, exitShown: exit.phase !== "none" || !!exit.leave?.coupon, revisit: revisitAtOpen, opened: !!lecOpened });
  const priceOpenSent = useRef(false);
  const openPrice = useCallback((how: "scroll" | "tap") => {
    setLecOpened(cur => cur || how);
    if (priceOpenSent.current) return;
    priceOpenSent.current = true;
    funnelPay("price_open", { how, ...payLecTag(lecPickRef.current) });
  }, []);
  // 견본 칸 끝 표지가 아래 바 위로 올라오면(= 견본을 다 지남) 값과 결제수단을 펼친다. 한 번 펼치면 다시 접지 않는다.
  const revealAt = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = revealAt.current;
    if (!ready || !priceHidden || !el || typeof IntersectionObserver === "undefined") return;
    const barH = Math.ceil(document.querySelector("[data-grade-paybar]")?.getBoundingClientRect().height ?? 0);
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting || e.boundingClientRect.top < 0)) return;
      io.disconnect();
      openPrice("scroll");
    // 1/1 — 위쪽 여백을 아주 크게: 빠르게 내려 표지가 한 장면 만에 화면 위로 넘어가도 「닿음」으로 잡는다(0px 일 땐 12번 중 1번 놓침).
    //   아래쪽은 그대로 바 높이만큼 — 견본을 지나기 전에는 펼치지 않는다.
    }, { rootMargin: `100000px 0px -${barH}px 0px` });
    io.observe(el);
    return () => io.disconnect();
  }, [ready, priceHidden, openPrice]);

  /** methodId = 자체창 큰 버튼에서 누른 수단(W37). 위젯·무통장은 버튼 하나라 없다. */
  async function payNow(methodId?: PayMethodId, wealth?: boolean) {
    if (busy || !id || payLock.current) return;
    if (addonShown && wealth === undefined && !onlyGrade.current) { setError(""); setAsk({ method: methodId }); funnelPay("addon_view", addonTag); return; }
    if (wealth === true && !addonShown) { setError("재물운은 이번 결제에 같이 못 담아요. 지금 보이는 값으로 다시 눌러 주세요."); return; }
    const withWealth = wealth === true;
    payLock.current = true;
    payLook.pay();
    markAction("pay_button");
    setBusy(true); setError(""); setFieldErr({}); setPayMethod(methodId ?? null);
    // 기존 기록 그대로 + 누른 수단(method)만 더한다. 메타로는 slug·금액만 나간다(analytics sendMeta).
    track("grade_checkout", { slug: "saju-grade", ...(methodId ? { method: methodId } : {}) });
    track("pay_view", { slug: "saju-grade", via: "pay-page", ...(methodId ? { method: methodId } : {}) });
    try {
      if (shared) { await paySharedOrder(methodId, withWealth); return; }
      const input = savedInput(id, saved);
      const token = readGradeCoupon()?.token;
      const response = await fetch("/api/saju-grade", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${id}` },
        body: JSON.stringify({ action: "order", consent: true, depositor: saved?.name?.trim() || undefined, input, couponToken: token }),
      });
      const data = await response.json();
      if (!response.ok) { funnelPay("order_fail", { code: response.status }); throw new Error(data.error || "결제를 시작하지 못했어요."); }
      funnelPay("order", payLecTag(lecPickRef.current));
      const order = data.order as Snapshot["order"];
      if (!order || order.status === "paid") { window.location.assign(`/products/saju-grade/unlock#${id}`); return; }
      if (order.method === "toss") {
        try { localStorage.setItem("saju-grade-latest", id); } catch { /* noop */ }
        const urls = {
          orderId: order.id, orderName: "명운록 사주 등급 전체 풀이",
          successUrl: `${window.location.origin}/products/saju-grade/unlock?tossReturn=1`,
          failUrl: `${window.location.origin}/products/saju-grade/unlock?tossFailed=1`,
        };
        if (snapshot?.tossUi === "widget") {
          if (!widgets.current || !widgetReady) throw new Error("결제수단을 띄우는 중이에요. 잠깐 뒤에 다시 눌러 주세요.");
          await widgets.current.requestPayment(urls);
          return;
        }
        if (snapshot?.tossUi === "direct") {
          const { loadPayment } = await import("@/lib/toss/client");
          const payment = await loadPayment(id);
          await payment.requestPayment({ method: "CARD", amount: { currency: "KRW", value: order.amount }, ...urls, card: easyPayCard(methodId ?? "card") });
          return;
        }
      }
      // 무통장·수동 모드 등 — 기존 주문 확인 화면으로 이어 준다.
      window.location.assign(`/products/saju-grade/unlock#${id}`);
    } catch (err) {
      // 토스 결제창이 닫히거나 거절되면 SDK 가 코드(USER_CANCEL 등)를 준다 — 코드만 남긴다
      const code = (err as { code?: unknown } | null)?.code;
      if (typeof code === "string") funnelPay("return", { code: code.slice(0, 60), method: methodId });
      setError(err instanceof Error ? err.message : "결제를 시작하지 못했어요. 다시 시도해 주세요.");
    } finally { payLock.current = false; setBusy(false); setPayMethod(null); payLook.resume(); }
  }

  // 공용 주문 흐름(스위치 켜짐) — 주문은 서버가 쿠폰을 검증해 금액을 정하고, 승인은 /checkout/success 가 한다.
  async function paySharedOrder(methodId?: PayMethodId, withAddon = false) {
    const own = withAddon && ownSet; // 12/26 세트 — 같이 담는 재물운이 산 손님 본인 것(+10,000)
    const total = price + (withAddon ? (own ? GRADE_OWN_WEALTH_PRICE : GRADE_WEALTH_ADDON_PRICE) : 0);
    const input = direct ? directInput(saved) : savedInput(id, saved);
    if (!input) {
      if (!direct) { funnelPay("order_fail", { code: "no_free_result", method: methodId }); throw new Error("먼저 사주 등급 무료 풀이를 본 뒤 결제해 주세요."); }
      funnelPay("blocked", { field: "birth", method: methodId });
      setFieldErr({ birth: "생년월일과 성별을 적어 주세요." });
      birthRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    if (!snapshot?.liveReady || snapshot.mode === "manual") {
      funnelPay("order_fail", { code: "not_ready", method: methodId });
      throw new Error("카드결제 준비 중이에요. 잠시 후 다시 시도해 주세요.");
    }
    const savedRelation = direct ? null : saved?.family?.relation;
    // 12/30 — 가족 쿠폰을 받은 자리(결과지 끝 큰 카드·한 줄 …). 구매 장부에만 남아 자식 카드 매출을 따로 센다.
    const xsellAt = couponKind === "family" ? xsellPlaceOf(readGradeCoupon()?.at) : undefined;
    let response: Response;
    try {
      response = await fetch("/api/saju-grade/order", {
        method: "POST", headers: { "Content-Type": "application/json" },
        // 묶음이면 화면에 보인 합계를 같이 보낸다 — 서버 견적과 다르면 주문을 안 만들고 새 값을 알려 준다(409).
        body: JSON.stringify({ input, couponToken: readGradeCoupon()?.token, ...(withAddon ? { addon: own ? "own" : "wealth", displayedAmount: total } : {}),
          // 12/31 — 가족 카드로 들어온 풀이라는 표시. 서버는 이 표시가 있을 때만 주문에 가족 풀이·관계를 남긴다(쿠폰 종류로 정하지 않는다).
          ...(famPay.reading ? { family: true } : {}),
          ...(isFamilyRelation(savedRelation) ? { relation: savedRelation } : {}),
          ...(xsellAt ? { xsellAt } : {}) }),
      });
    } catch {
      funnelPay("order_fail", { code: "network", method: methodId });
      throw new Error("인터넷이 잠깐 끊겼어요. 한 번만 더 눌러 주세요.");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.orderId) {
      funnelPay("order_fail", { code: String(data.code ?? response.status).slice(0, 60), method: methodId, ...(withAddon ? { addon: 1 } : {}) });
      // 묶음 값이 어긋남(쿠폰 만료·옛 화면) → 값을 다시 받아 단추 금액을 새로 그린다. 묶음을 쉬는 중이면 체크도 푼다.
      if (response.status === 409 && (data.code === "PRICE_MISMATCH" || data.code === "ADDON_OFF")) {
        await refresh(id, direct ? undefined : savedInput(id, saved)).catch(() => null);
      }
      throw new Error(data.error || "결제를 시작하지 못했어요. 한 번만 더 눌러 주세요.");
    }
    funnelPay("order", { method: methodId, ...(couponKind === "family" ? { family: 1 } : {}), ...(data.addon ? { addon: 1, ...(own ? { set: 1 } : {}) } : {}), ...payLecTag(lecPickRef.current) });
    try {
      localStorage.setItem("saju-grade-latest", id);
      sessionStorage.setItem(LAST_ORDER_SLUG_KEY, "saju-grade");
      sessionStorage.setItem(PAY_RETURN_KEY, payReturnPath(direct, id)); // 12/31 ② 결제창을 닫으면 이 결제 화면으로
    } catch { /* noop */ }
    const urls = {
      orderId: data.orderId as string, orderName: data.addon ? (own ? "명운록 가족 사주 등급 + 내 재물운" : "명운록 사주 등급 전체 풀이 + 재물운") : "명운록 사주 등급 전체 풀이",
      successUrl: `${window.location.origin}/checkout/success`,
      failUrl: `${window.location.origin}/checkout/fail`,
    };
    if (snapshot.tossUi === "widget") {
      if (!widgets.current || !widgetReady) throw new Error("결제수단을 띄우는 중이에요. 잠깐 뒤에 다시 눌러 주세요.");
      await widgets.current.setAmount({ currency: "KRW", value: data.amount }); // 「같이」로 열었다 닫고 「이것만」을 고르면 앞 금액이 남아 있다 — 늘 주문 금액으로
      await widgets.current.requestPayment(urls);
      return;
    }
    const { loadPayment } = await import("@/lib/toss/client");
    const payment = await loadPayment(id);
    await payment.requestPayment({ method: "CARD", amount: { currency: "KRW", value: data.amount }, ...urls, card: easyPayCard(methodId ?? "card") });
  }

  if (!ready) return <div className={styles.page}><p className={styles.loading}>결제 정보를 확인하고 있어요…</p></div>;
  if (!id) return (
    <div className={styles.page}>
      <div className={styles.emptyCard}>
        <h1 className={`font-myeongjo ${styles.emptyTitle}`}>결제 정보를 찾지 못했어요</h1>
        <p className={styles.emptyLead}>먼저 사주 등급 무료 풀이를 본 뒤 다시 열어 주세요.</p>
        <Link href="/products/saju-grade" className={styles.emptyLink}>사주 등급 확인하러 가기</Link>
      </div>
    </div>
  );

  // 12/31 — 아래 칸들은 두 판이 같은 것을 순서만 바꿔 쓴다(지금 판: 견본 → 목차 → 지금 보는 사람 → 환불 → 후기 · 강의 판: 후기 → 비교 → 견본 → 지금 보는 사람 → 환불 → 목차).
  // W62 — 다른 분 견본. 손님 자기 10장(PayMine)을 보여 줄 때는 겹치니 뺀다.
  const sampleEl = !direct && !open && sample && <GradePaySample variant={sample} dosa={dosaFor(saved?.gender)} binderFront={saved?.grade?.binderFront} lead={voice.sampleLead} book={lec} />;
  // Screen 1 — 항목별 구성표
  const tocCard = (
    <section className={styles.card} aria-labelledby="pay-s1">
      {/* 12/24 형님 「ㄱㄱ」 — 큰 줄을 손님 마음 말로(「누구는 집 샀다는데 넌 작년이랑 똑같고」 형님 문장). 언제 풀리는지는 바로 밑 빨간 두 줄이 받는다. 전: W35(12/22 형님 「천기문 따라서」) — 무료 잠금 칸 「그래서 언제 풀리는지, 여기부터 잠겨 있어」와 같은 말이 큰 줄(유료 4·15장),
          돈 질문은 그 밑 작은 줄(유료 4장 제목 그대로 — grade-paywall.ts gradePart2Asks), 그 아래는 12/24 형님 말 「언제 뭘 조심해야 하는지」(유료 5장 조심할 해 · 6장 피할 달). 「2부」 같은 우리 말은 큰 줄에 안 쓴다. */}
      <h1 id="pay-s1" className={`font-myeongjo ${styles.heroTitle}`} data-pay-title>{voice.title[0]}<br />{voice.title[1]}</h1>
      <p className={`font-myeongjo ${styles.heroAsk}`} data-pay-ask>{part2Asks[0]}</p>
      <p className={`font-myeongjo ${styles.heroAsk} ${styles.heroAskNext}`} data-pay-ask>언제, 뭘 조심해야 할까?</p>
      <p className={styles.heroSub}>{direct ? "내 사주 그대로 답해 드려요. 아래는 무료 풀이에서 보이는 것과 전체 풀이에서 보실 것이에요." : `${displayName ? `${displayName}님` : "내"} 사주 그대로 답해 드려요. 아래는 지금까지 보신 것과 이어서 열릴 것이에요.`}</p>
      <table className={styles.table}>
        <thead>
          <tr><th>항목</th><th>방금 본 무료</th><th className={styles.thAll}>전체 풀이</th></tr>
        </thead>
        <tbody>
          <tr><td>들어가며</td><td>{saved?.short ? "맛보기" : "공개 1장"}</td><td className={styles.tdAll}>1장 <span className={styles.check}>✓</span></td></tr>
          <tr><td>1부 · 나를 알아보기</td><td>{saved?.short ? "맛보기" : "2 / 3장 공개"}</td><td className={styles.tdAll}>3장 <span className={styles.check}>✓</span></td></tr>
          <tr><td>2부 · 타이밍의 기술</td><td className={styles.muted}>[미공개]</td><td className={styles.tdAll}>3장 <span className={styles.check}>✓</span></td></tr>
          <tr className={styles.rowOpen}>
            <td>3부 · 재물과 직업</td><td className={styles.muted}>[미공개]</td><td className={styles.tdAll}>3장 <span className={styles.check}>✓</span></td>
          </tr>
          <tr className={styles.rowSub}><td colSpan={3}>
            <ol>
              <li>01　{tocAsk("맞는 일과 피해야 할 일")}</li>
              <li>02　{tocAsk("사업이냐 조직이냐 — 어느 쪽이 남는가")}</li>
              <li>03　{tocAsk("돈이 새는 선택과 거래 습관")}</li>
            </ol>
          </td></tr>
          <tr><td>4부 · 관계와 연애</td><td className={styles.muted}>[미공개]</td><td className={styles.tdAll}>3장 <span className={styles.check}>✓</span></td></tr>
          <tr><td>5부 · 실천 전략</td><td className={styles.muted}>[미공개]</td><td className={styles.tdAll}>3장 <span className={styles.check}>✓</span></td></tr>
          {!open && <>
          <tr className={styles.rowOpen} data-pay-locked>
            <td>{GRADE_LOCK_HEAD}</td><td className={styles.muted}>[미공개]</td><td className={styles.tdAll}>4가지 <span className={styles.check}>✓</span></td>
          </tr>
          <tr className={styles.rowSub}><td colSpan={3}>
            <ol>
              {lockLines.map((line, i) => <li key={line.no} data-pay-lock-line={i + 1}>0{i + 1}　<GradeLockText line={line} /></li>)}
            </ol>
          </td></tr>
          </>}
        </tbody>
      </table>
      <p className={styles.tableNote}>{tocHeadline} · 한 번 결제로 평생 다시 열어 봐요</p>
    </section>
  );
  // 1/2 강의 판 다듬기(형님 「글만 너무 많은거아냐??」) — 칸 하나에 그림 하나, 할 말 하나. 지금 판 칸(tocCard·refundCard·분석 정보 표)은 그대로 두고 강의 판만 따로 그린다.
  //   차례: 표 대신 책 다섯 권(부 이름만) + 「아직 안 푼 네 가지」 네 줄을 크게. 3부 작은 물음 셋·안내 두 줄·세 칸 머리·「언제, 뭘 조심해야 할까?」는 뺀다.
  const tocLec = (
    <section className={styles.lecToc} aria-labelledby="pay-s1">
      <h1 id="pay-s1" className={`font-myeongjo ${styles.lecTocTitle}`} data-pay-title>{voice.title[0]}<br />{voice.title[1]}</h1>
      <p className={styles.lecTocAsk} data-pay-ask>{part2Asks[0]}</p>
      <ol className={styles.lecPile} aria-label="전체 풀이 5부">
        {GRADE_REPORT_OUTLINE.map((part, i) => (
          <li key={part.title} className={styles.lecVol} data-vol={i + 1}>
            <span className={styles.srOnly}>{i + 1}부 </span>
            <span className={styles.lecVolName}>{part.title}</span>
            {i === 0
              ? <span className={styles.lecVolSeen}>두 장은 방금 봤어</span>
              : <><NearImg className={styles.lecVolSeal} src="/products/saju-grade/lock-seal-96.webp" alt="" width={36} height={36} /><span className={styles.srOnly}> [미공개]</span></>}
          </li>
        ))}
      </ol>
      {/* 1/2 가독성 — 자물쇠가 무슨 뜻인지 책 더미 바로 아래 한 줄로 */}
      <p className={styles.lecPileNote}>잠긴 네 권, 결제하면 바로 열려요</p>
      <div className={styles.lecLocked} data-pay-locked>
        <h2 className={`font-myeongjo ${styles.lecLockedHead}`}>{GRADE_LOCK_HEAD}</h2>
        <ol className={styles.lecLockedList}>
          {lockLines.map((line, i) => <li key={line.no} data-pay-lock-line={i + 1}><GradeLockText line={line} /></li>)}
        </ol>
      </div>
      <p className={styles.lecTocNote}>한 번 결제로 평생 다시 열어 봐요</p>
    </section>
  );
  //   환불: 제목 · 큰 글 「받고 7일 안에는 전액 환불」 · 붉은 도장 · 작은 한 줄 「카드 할부도 받아요」. 꼬리표·설명 세 줄은 뺀다(약속은 그대로 — 7일 안 전액, 할부 가능).
  const refundLec = (
    <section className={styles.lecCert} aria-labelledby="pay-s2">
      <h2 id="pay-s2" className={`font-myeongjo ${styles.lecCertTitle}`}>풀이가 와닿지 않으면,<br />낸 돈 전부 돌려드려요</h2>
      <div className={styles.lecCertRow}>
        <p className={`font-myeongjo ${styles.lecCertBig}`}>받고 7일 안에는<br />전액 환불</p>
        {/* 1/2 가독성 — 「命」 도장은 환불과 이어지지 않아, 같은 붉은 도장 모양에 한글 「환불 약속」(그림 글자가 아니라 글꼴). 화면 읽기에서는 장식. */}
        <span className={styles.lecStamp} aria-hidden="true"><span className={styles.lecStampText}>환불<br />약속</span></span>
      </div>
      <p className={styles.lecCertSmall}>카드 할부도 받아요</p>
    </section>
  );
  //   분석 정보: 다섯 줄 표를 한 덩이로 — 이름·성별 / 생년월일(양력·음력) 태어난 시간. 틀리면 다른 사람 풀이가 나가니 날짜·시간은 크게. MBTI 는 비어 있어 안 보인다.
  const infoLec = (
    <section className={styles.lecInfo} aria-labelledby="pay-info">
      <h2 id="pay-info" className={styles.srOnly}>분석 정보</h2>
      <p className={styles.lecInfoWho}>{displayName ? `${displayName} · ${genderKo}` : genderKo}</p>
      <Link href="/products/saju-grade" className={styles.editPill} onClick={() => markAction("saju_info")}>✎ 수정</Link>
      <p className={styles.lecInfoBirth}><span>{dateText ? `${dateText}(${calendarKo})` : "생년월일 없음"}</span> <span>{timeLabel(saved)}</span></p>
      <p className={styles.lecInfoCheck}>결제 전에 한 번 더 봐 주세요</p>
    </section>
  );
  const liveRow = (
    <section className={styles.liveRow} aria-label="지금 보는 사람">
      <span className={styles.liveDot} aria-hidden="true" />
      <span className={styles.liveText}>지금 10명이 같은 화면을 보는 중이에요</span>
      <span className={styles.liveTime}>방금 전</span>
    </section>
  );
  const refundCard = (
    <section className={styles.card} aria-labelledby="pay-s2">
      <div className={styles.refundBadge}>환불 100% 약속</div>
      <h2 id="pay-s2" className={`font-myeongjo ${styles.sectionTitle}`}>풀이가 와닿지 않으면,<br />낸 돈 전부 돌려드려요</h2>
      <p className={styles.refundSub}><strong>{personLabel}</strong> 사주 하나로만 쓴 풀이, 받아 보고 정하셔도 늦지 않아요.</p>
      <ol className={styles.refundList}>
        <li>
          <span className={styles.refundNo}>01</span>
          <div><h3>받고 7일 안에는 전액 환불</h3><p>읽고 나서 {voice.refundWho} 같지 않으면, 한 푼 남김없이 환불해 드려요.</p></div>
        </li>
        <li>
          <span className={styles.refundNo}>02</span>
          <div><h3>카드 할부도 받아요</h3><p>한꺼번에 내기 버거우시면, 몇 달로 나눠 내셔도 괜찮아요.</p></div>
        </li>
      </ol>
    </section>
  );
  const reviewCard = (<>
    {/* Screen 3 — 후기 캐러셀 + 분석 정보 + 결과 받을 휴대번호 */}
    <section className={styles.card} aria-label="이용 후기">
      {reviewAt === 0 ? (
        <>
          <div className={styles.reviewTop}>
            <span className={styles.reviewStars} aria-label="별점 5점 만점에 5점">★★★★★</span>
            <span className={styles.reviewVia}>네이버페이 결제</span>
          </div>
          <blockquote className={styles.reviewQuote}>
            애들 키우면서 진 빚은 지금도 남편만 알아요. 그런데{' '}
            <mark>돈이 새던 해가 그 해 그대로 찍혀 있어서</mark> 한참을 멈춰 있었어요. 이제 갚는 순서부터 정했습니다.
          </blockquote>
          <p className={styles.reviewWho}>정OO · 50대</p>
        </>
      ) : (
        // 2~30번째 = 이용 후기 1~29번(SajuGradeWebtoonReviews.ts) — 긴 글은 pay 줄(두세 줄)로 보여 준다(천기문 결제 단계 후기 길이)
        <ReviewSlide review={SAJU_GRADE_WEBTOON_REVIEWS[reviewAt - 1]} />
      )}
      <div className={styles.carousel} aria-label={`후기 ${reviewAt + 1} / ${REVIEW_COUNT}`}>
        <button type="button" className={styles.carouselBtn} aria-label="이전 후기"
          onClick={() => setReviewAt(i => (i + REVIEW_COUNT - 1) % REVIEW_COUNT)}>‹</button>
        <span>{reviewAt + 1} / {REVIEW_COUNT}</span>
        <button type="button" className={styles.carouselBtn} aria-label="다음 후기"
          onClick={() => setReviewAt(i => (i + 1) % REVIEW_COUNT)}>›</button>
      </div>
    </section>
  </>);

  return (
    <div className={lec ? `${styles.page} ${styles.lecPage}` : styles.page} data-grade-pay="v11.2">
      {/* 숨은 쿠폰 ② — 다시 온 손님 선물이 살아 있으면 맨 위 붉은 띠(천기문 결제 단계 그대로). */}
      <SajuGradeRevisitGift surface="pay" />
      <PaidReturnBar slug="saju-grade" />
      {/* 12/29 형님 「ㄱㄱ해봐」 — 무료 끝에서 가린 말 하나를 열어 주고 이어 간다: 막은 사람 → 그림자 → 남은 셋 → 손님 10장 한 장.
          앞 토막이 없는 옛 결과(binderFront 없음)는 예전 첫 칸 그대로. */}
      {open && <PayOpen open={open} />}
      {!direct && !saved?.short && <PayTier hint={saved?.grade?.tierHint} voice={voice} />}
      {!direct && saved?.short && <PayShort front={saved.grade?.binderFront} moneyAhead={!!saved.grade?.moneyAhead} />}
      {open && <PayRest lines={[lockLines[0], lockLines[2], lockLines[3]]} />}
      {open && <PayMine open={open} person={personLabel} />}
      {/* W70 3차 — 가족판에선 이 칸을 뺀다: 그림이 금 간 항아리에서 돈이 쏟아지는 「돈이 샌다」 그림이라 「아이가 막힌다」 글과 안 맞는다(새 그림은 안 만든다). */}
      {!direct && !open && !saved?.short && voice.hook && <PayHook bridge={lec} />}
      {/* 12/31 강의 판 — 후기를 먼저, 그다음 흔한 띠별 운세와 다른 점, 그다음 견본. 견본 끝 표지를 지나면 아래 바에 값이 나온다. 목차 표는 맨 뒤(환불 다음). */}
      {/* 1/1 디자인 — 위 두 칸(먹·금)에서 이어지는 한 권의 풀이집: 종이 띠(후기 편지) → 먹 띠(쪽지 vs 풀이집) → 종이 띠(견본 책장) → 먹 띠(약속 증서) → 종이 띠(차례). */}
      {lec ? <>
        <div className={`${styles.lecBand} ${styles.lecPaper}`}>{reviewCard}</div>
        <div className={`${styles.lecBand} ${styles.lecInk}`}><PayCompare /></div>
        <div className={`${styles.lecBand} ${styles.lecPaper}`}>
          {sampleEl}
          <div ref={revealAt} className={styles.revealAt} aria-hidden="true" data-pay-reveal />
          {liveRow}
        </div>
        <div className={`${styles.lecBand} ${styles.lecInk}`}>{refundLec}</div>
        <div className={`${styles.lecBand} ${styles.lecPaper}`}>{tocLec}</div>
      </> : <>
        {sampleEl}
        {tocCard}
        {liveRow}
        {refundCard}
        {reviewCard}
      </>}
      {!lec && <p className={styles.checkNotice}>ⓘ 생일·태어난 시간이 맞는지 결제 전에 한 번 더 봐 주세요.</p>}

      {direct ? (
      <section className={styles.card} aria-labelledby="pay-info" data-grade-direct-form>
        <h2 id="pay-info" className={`font-myeongjo ${styles.sectionTitleLeft}`}>분석 정보</h2>
        <p className={styles.phoneLead}>생년월일만 넣으면 바로 5부 15장 전체 풀이를 써 드려요</p>
        <div style={{ display: "grid", gap: 10 }}>
          <input className={styles.phoneInput} placeholder="이름 (선택)" aria-label="이름" maxLength={20} value={saved?.name ?? ""}
            onChange={e => setSaved(cur => ({ ...(cur ?? { birthDate: "" }), name: e.target.value.slice(0, 20) }))} />
          <div style={{ display: "flex", gap: 8 }}>
            {(["female", "male"] as const).map(g => (
              <button key={g} type="button" className={`${styles.methodBtn} ${saved?.gender === g ? styles.methodOn : ""}`} aria-pressed={saved?.gender === g}
                style={{ flex: 1 }} onClick={() => setSaved(cur => ({ ...(cur ?? { birthDate: "" }), gender: g }))}>{g === "female" ? "여성" : "남성"}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input ref={birthRef} className={`${styles.phoneInput} ${fieldErr.birth ? styles.inputErr : ""}`} style={{ flex: 1 }} inputMode="numeric" placeholder="생년월일 8자리 (예: 19900315)" aria-label="생년월일"
              aria-invalid={!!fieldErr.birth} aria-describedby={fieldErr.birth ? "pay-birth-err" : undefined}
              value={fmtBirth(birthRaw)} onChange={e => {
                if (fieldErr.birth) setFieldErr({});
                const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
                setBirthRaw(digits);
                setSaved(cur => ({ ...(cur ?? { birthDate: "" }), birthDate: birthFromDigits(digits) }));
              }} />
            <select className={styles.phoneInput} style={{ width: 92 }} aria-label="양력 음력" value={saved?.calendar ?? "solar"}
              onChange={e => setSaved(cur => ({ ...(cur ?? { birthDate: "" }), calendar: e.target.value === "lunar" ? "lunar" : "solar" }))}>
              <option value="solar">양력</option><option value="lunar">음력</option>
            </select>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input className={styles.phoneInput} style={{ flex: 1 }} type="time" aria-label="태어난 시간" disabled={!!saved?.timeUnknown} value={saved?.birthTime ?? ""}
              onChange={e => setSaved(cur => ({ ...(cur ?? { birthDate: "" }), birthTime: e.target.value.slice(0, 5) }))} />
            <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 14, whiteSpace: "nowrap" }}>
              <input type="checkbox" checked={!!saved?.timeUnknown}
                onChange={e => setSaved(cur => ({ ...(cur ?? { birthDate: "" }), timeUnknown: e.target.checked, birthTime: e.target.checked ? "" : cur?.birthTime ?? "" }))} />
              시간 모름
            </label>
          </div>
        </div>
        {fieldErr.birth && <p id="pay-birth-err" className={styles.fieldErr} data-field-err>{fieldErr.birth}</p>}
      </section>
      ) : lec ? infoLec : (
      <section className={styles.card} aria-labelledby="pay-info">
        <div className={styles.infoHead}>
          <h2 id="pay-info" className={`font-myeongjo ${styles.sectionTitleLeft}`}>분석 정보</h2>
          <Link href="/products/saju-grade" className={styles.editPill} onClick={() => markAction("saju_info")}>✎ 수정</Link>
        </div>
        <dl className={styles.infoList}>
          <div><dt>이름</dt><dd>{displayName || "-"}</dd></div>
          <div><dt>생년월일</dt><dd>{dateText ? `${dateText} (${calendarKo})` : "-"}</dd></div>
          <div><dt>태어난 시간</dt><dd>{timeLabel(saved)}</dd></div>
          <div><dt>성별</dt><dd>{genderKo}</dd></div>
          <div><dt>MBTI</dt><dd>-</dd></div>
        </dl>
      </section>
      )}

      {/* 12/23 형님 「이메일 결제 뒤로 옮겨」 — 광고 손님이 결제수단까지 누르고 이메일 칸에서 멈췄다. 공용 주문은 여기서 아무것도 안 묻는다. */}
      {!shared && (
      <section className={styles.card} aria-labelledby="pay-phone">
        <h2 id="pay-phone" className={`font-myeongjo ${styles.sectionTitleLeft}`}>풀이 링크 받을 번호</h2>
        <p className={styles.phoneLead}>평생 언제든 다시 열어 볼 주소를 보내 드려요</p>
        <input className={styles.phoneInput} type="tel" inputMode="numeric" placeholder="010-0000-0000" aria-label="풀이 링크 받을 번호"
          value={phone} onChange={e => {
            markAction("phone");
            const digits = e.target.value.replace(/\D/g, "").slice(0, 11);
            const fmt = digits.length <= 3 ? digits : digits.length <= 7 ? `${digits.slice(0, 3)}-${digits.slice(3)}` : `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
            setPhone(fmt);
            try { localStorage.setItem("saju-grade-pay-phone", fmt); } catch { /* noop */ }
          }} />
      </section>
      )}

      {/* Screen 4 — 결제수단. 토스 결제면 토스 위젯 칸 하나만(제목 「결제수단」 하나), 자체창이면 칸 없음, 무통장·수동은 예전 그대로. */}
      {!(tossPay && !widgetPay) && (
      <section className={styles.card} aria-labelledby="pay-s4" data-grade-pay-methods={widgetPay ? "widget" : "ours"}>
        <h2 id="pay-s4" className={`font-myeongjo ${styles.sectionTitleLeft}`}>결제수단</h2>
        {!tossPay && <>
        <p className={styles.methodTitle}>결제 방법</p>
        <div className={styles.methodGrid} role="group" aria-label="결제 방법 선택">
          {PAY_METHODS.map(m => (
            <button key={m.id} type="button" className={`${styles.methodBtn} ${styles[`method_${m.id}`]} ${method === m.id ? styles.methodOn : ""}`}
              aria-pressed={method === m.id} onClick={() => { markAction("pay_method"); setMethod(m.id); }}>
              {"badge" in m && <span className={styles.methodBadge}>{m.badge}</span>}
              {m.id === "tosspay" ? <span className={styles.tossWord}>toss <b>pay</b></span> : m.id === "kakaopay" ? <span className={styles.kakaoWord}>pay</span> : m.label}
            </button>
          ))}
        </div>
        </>}
        {/* 「pay_method」 행동 기록은 위 iframe blur 감시가 이 칸(#saju-grade-pay-methods) 클릭으로 남긴다. */}
        {widgetPay && (
          <div className={styles.widgetOnly} aria-label="결제수단 선택(토스페이먼츠)">
            <div id="saju-grade-pay-methods" />
            <div id="saju-grade-pay-agreement" />
          </div>
        )}
      </section>
      )}

      {/* 천기문 v9 결제 단계 그대로: 결제 버튼은 화면 맨 아래에 붙은 하나뿐(본문 안 버튼·요약 칸 없음). 쿠폰을 쓴 손님만 버튼 위에 할인 줄. */}
      {/* W37 — 자체창이면 결제 바 약관을 한 줄로 줄이고, 둘째 줄(안전한 결제 · 토스페이먼츠)은 본문 끝으로 내린다(바 높이). */}
      {tossPay && !widgetPay && <p className={styles.safeNote} data-grade-pay-safe>· 안전한 결제 · 토스페이먼츠</p>}
      <PayBar lec={lec} price={price} listPrice={listPrice} couponKind={couponKind} busy={busy} error={error} onPay={() => void payNow()}
        hidePrice={priceHidden} onOpen={() => openPrice("tap")}
        easyLine={widgetPay ? "widget" : false} easyPay={tossPay && !widgetPay} payMethod={payMethod} onPayMethod={m => void payNow(m)}
        pill={exit.phase === "mini" && exit.coupon ? <PayExitPill coupon={exit.coupon} onOpen={exit.open} /> : null} />
      {ask && addonShown && !exit.leave && <WealthAskSheet price={price} own={ownSet} onClose={() => setAsk(null)} onPick={wealth => {
        const { method } = ask;
        onlyGrade.current = !wealth;
        funnelPay(wealth ? "addon_on" : "addon_off", addonTag);
        setAsk(null); void payNow(method, wealth);
      }} />}
      {exit.leave && (
        <PayLeaveSheet ask={exit.leave} applying={exit.applying} lead={voice.leaveLead} onClose={() => exit.stay("close")} onGo={exit.goOut}
          onKeep={() => {
            if (exit.leave?.mode !== "offer") { exit.stay("apply"); return; }
            void exit.apply().then(ok => { exit.stay("apply"); if (!ok) setError("쿠폰을 넣지 못했어요. 원래 값으로는 그대로 결제할 수 있어요."); });
          }} />
      )}
      {!exit.leave && exit.phase === "sheet" && exit.coupon && (
        <PayExitSheet coupon={exit.coupon} applying={exit.applying} onClose={exit.close}
          onApply={() => void exit.apply().then(ok => { if (!ok) setError("쿠폰을 넣지 못했어요. 원래 값으로는 그대로 결제할 수 있어요."); })} />
      )}
    </div>
  );
}

/** 글자 폭에 맞춘 크기 — 가장 긴 말도 한 줄에 들어오게(390 기준, 좁으면 vw 로 같이 준다) */
function fitSize(text: string, max: number) {
  const units = [...text].reduce((n, c) => n + (c === " " ? 0.3 : 1), 0.6);
  const px = Math.min(max, Math.floor(330 / units));
  return `min(${px}px, ${(px / 3.9).toFixed(2)}vw)`;
}

/** 결제 첫 칸(12/29) — 무료 끝 「“역시 ██”」 그림 그대로, 붓칠이 벗겨지며 말이 드러난다. 다음 가림은 유료 10장 「먼저 할 말」. */
function PayOpen({ open }: { open: GradeBinderOpen }) {
  return (
    <section className={styles.open} aria-label="네 앞을 막은 사람이 자주 하는 말" data-pay-open data-brush>
      <div className={`font-myeongjo ${styles.openText}`}>
        <p className={styles.openSay}>
          <span style={{ fontSize: fitSize(open.front, 52) }}>“{open.front}</span><br />
          <em style={{ fontSize: fitSize(open.rest, 52) }}>{open.rest}<i aria-hidden="true" /></em><span style={{ fontSize: fitSize(open.rest, 52) }}>”</span>
        </p>
        <p className={styles.openLead}>이 말 나오면, 이렇게 말해.</p>
        <p className={styles.openReply}>“<BrushMask em={4.6} size="long" />”</p>
      </div>
    </section>
  );
}

/** 남은 셋 — 무료 「아직 안 푼 네 가지」와 같은 두루마리·같은 줄(막은 사람만 빠짐). */
function PayRest({ lines }: { lines: GradeLockLine[] }) {
  return (
    <section className={`font-myeongjo ${styles.rest}`} aria-labelledby="pay-rest" data-pay-rest data-brush>
      <h2 id="pay-rest">큰돈 들어올 해도,<br /><em>그 전까지 할 일도 같이 봐.</em></h2>
      <ol>{lines.map(line => <li key={line.no}><GradeLockText line={line} breaks /></li>)}</ol>
    </section>
  );
}

/** 손님 풀이 한 장 — 유료 10장 글 그대로(코드 표라 결제 전에도 같은 글). 위는 읽히고 아래로 갈수록 짙게 흐린다. 짙은 줄은 채움 글자(CSS)라 답이 없다. 첫 칸에 나온 첫째 말은 되풀이하지 않고 둘째 말부터(뮤즈). */
function PayMine({ open, person }: { open: GradeBinderOpen; person: string }) {
  return (
    <section className={styles.mine} aria-labelledby="pay-mine" data-pay-mine>
      <h2 id="pay-mine" className="font-myeongjo">네 풀이 한 장,<br /><em>여기까진 그냥 읽어 봐.</em></h2>
      <div className={styles.minePaper}>
        <p className={styles.mineNo}><b>10장 · 네 앞을 막은 사람</b><span>{person} 풀이에서</span></p>
        <p className={styles.mineWho}><span>{open.who}</span></p>
        <p className={styles.mineSub}>이런 말도 자주 해요</p>
        <p className={styles.mineSay}>“{open.next}”</p>
        <p className={styles.mineFill} aria-hidden="true" data-pay-mine-fill />
        <p className={styles.mineEnd}>이 사람한테 할 말, 바로 열어 줄게.</p>
      </div>
    </section>
  );
}

/** 결제 화면 맨 위(12/24 형님 「나무 패 말고 비주얼 후킹」) — 평범한 손님 뒤로 큰 짐승 그림자. 「어느 게 나인지」와 「왜」만 흐리게 가린다.
 *  답은 산 뒤 첫 화면(GradeTierOpen). 상위 %는 쓰지 않는다. 가린 자리에는 답을 싣지 않는다(채움 글자는 CSS). */
function PayTier({ hint, voice }: { hint?: GradeLockPart[]; voice: GradePayVoice }) {
  const parts = hint?.length ? hint : [{ mask: 10 }];
  // W70 3차 — 가족판: 「이 아이가 타고난 건 이거야.」 · 표 줄 「아이 팔자 / 왜 그 팔자」. 본인 글은 voice 기본값(지금 운영 글 그대로).
  const { tierWho: who, tierRow, tierSeat: seat, tierWhy } = voice;
  return (
    <section className={styles.tier} aria-label={`평범한 줄 알았지? ${who}`} data-pay-tier>
      <h2 className={`font-myeongjo ${styles.tierTitle}`}>평범한 줄 알았지?<br /><em>{who}</em></h2>
      <div className={styles.tierCard}>
        <p>이 그림자, 용일까 호랑이일까?</p>
        <dl>
          <div><dt>{tierRow}</dt><dd><span className={styles.nowrap}><BrushMask em={2.6} /> {seat}</span></dd></div>
          <div><dt>{tierWhy}</dt><dd data-pay-tier-hint>{parts.map((p, i) => {
            if (typeof p === "string") return p;
            const before = parts[i - 1], next = typeof before === "string" && before.endsWith(", "); // 앞 까닭 다음 줄 — 둘째 까닭 한 줄을 통째로 흐린다
            return <Fragment key={i}>{next && <br />}<BrushMask em={next ? 10.5 : p.mask} /></Fragment>;
          })}</dd></div>
        </dl>
      </div>
    </section>
  );
}

/** 짧은 길(/two) 첫 칸 — 방금 무료에서 가린 네 가지를 그대로 모아 준다(12/29 형님 「이렇게 나오길 의도한거야??」: 그림자 밑에 돈항아리가 붙던 것을 뺌). */
function PayShort({ front, moneyAhead }: { front?: string; moneyAhead: boolean }) {
  return (
    <section className={`${styles.tier} ${styles.tierShort}`} aria-labelledby="pay-short" data-pay-short>
      <h2 id="pay-short" className={`font-myeongjo ${styles.tierTitle}`}>이 그림자,<br /><em>용일까 호랑이일까?</em></h2>
      <div className={styles.tierCard}>
        <p>방금 가린 것, 여기 다 있어</p>
        <dl>
          <div><dt>네 진짜 팔자</dt><dd><span className={styles.nowrap}><BrushMask em={2.6} /> 팔자</span></dd></div>
          <div><dt>{moneyAhead ? "크게 붙는 해" : "돈이 새는 해"}</dt><dd>20<BrushMask em={GRADE_LOCK_MASK.year} />년</dd></div>
          <div><dt>앞을 막은 사람</dt><dd className={styles.nowrap}>{front && `“${front} `}<BrushMask em={3.4} />{front && "”"}</dd></div>
          <div><dt>제일 조심할 해</dt><dd>20<BrushMask em={GRADE_LOCK_MASK.year} />년</dd></div>
        </dl>
      </div>
    </section>
  );
}

/** 결제 화면 첫 칸(12/23 형님 「불안과 궁금증을 증폭」 → 「너 이렇지?」 → 「돈 쓸 데가 생기지?」) — 두 손으로 붙잡아도 밑으로 돈이 새는 항아리로 자기 얘기임을 짚고, 바로 밑에 가린 해 둘을 둔다.
 *  답은 둘 다 유료에 있다: 돈이 새는 해(5장) · 크게 오르는 해(4장). 답은 화면에 싣지 않는다(가림은 고정 폭). */
function PayHook({ bridge = false }: { bridge?: boolean }) {
  return (
    <section className={styles.hook} aria-label="아직 못 들은 것" data-pay-hook>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.hookArt} src="/products/saju-grade/webtoon/w51/E3_pay.webp" alt="" width={780} height={975} />
      <div className={styles.hookText}>
        {/* 12/31 강의 판 — 그림자(타고난 팔자)에서 돈 얘기로 넘어가는 자리를 한 줄로 잇는다(강의: 「뭐지?」 싶은 순간 나간다). 지금 판엔 없다. */}
        {bridge && <p className={styles.hookBridge} data-pay-hook-bridge>그 팔자, 돈에서 먼저 티가 나.</p>}
        <p className={`font-myeongjo ${styles.hookLead}`}>이제 좀 모이나 싶으면</p>
        <p className={`font-myeongjo ${styles.hookBig}`}>꼭 돈 쓸 데가 생기지?</p>
        <p className={styles.hookWhy}>새는 데가 따로 있어서야.</p>
        <dl className={styles.hookGrid}>
          <div><dt>돈이 새는 해</dt><dd>20<BrushMask em={GRADE_LOCK_MASK.year} />년</dd></div>
          <div><dt>네 큰돈 들어오는 해</dt><dd>20<BrushMask em={GRADE_LOCK_MASK.year} />년</dd></div>
        </dl>
      </div>
    </section>
  );
}

/** 12/31 강의 판 — 흔한 띠별 운세와 이 풀이. 1/2 다듬기 — 줄은 셋만, 짧고 굵게(돈은 좋다·나쁘다 줄은 돈 항아리·견본이 이미 말해서 뺐다). 오른쪽 칸은 실제 유료 풀이에서 확인되는 것만.
 *  · 태어난 해·달·날·시 — 유료 풀이 사실 묶음(paid/facts.ts FactsInput: 생년월일·태어난 시간·성별·양력/음력 → 만세력)
 *  · 15장 — GRADE_REPORT_OUTLINE 5부 × 3장(유료 시험 결과 A·B·C 모두 15장)
 *  · 5년, 그리고 열두 달 — 4장 「앞으로 5년, 해마다 할 일」(facts.years 5개) · 6장 「시험·이직·계약에 좋은 달과 피할 달」(facts.months 앞으로 12달 전부에 추진·점검·피함 표시)
 *  왼쪽 칸은 흔한 띠별·오늘의 운세의 일반적인 모습(특정 회사 아님). 다른 회사·챗GPT 이름, 지어낸 숫자·후기·판매량은 쓰지 않는다. */
const COMPARE_ROWS: readonly [string, string][] = [
  ["띠 하나", "태어난 해·달·날·시"],
  ["몇 줄", "15장"],
  ["오늘 하루", "5년, 그리고 열두 달"],
];
function PayCompare() {
  return (
    <section className={styles.compare} aria-labelledby="pay-compare" data-pay-compare>
      <h2 id="pay-compare" className={`font-myeongjo ${styles.compareTitle}`}>띠별 운세랑<br /><em>뭐가 다르냐고?</em></h2>
      {/* 왼쪽은 빛바랜 쪽지 한 장, 오른쪽은 붉은 책등·겹친 책장의 두툼한 풀이집 — 그림만 봐도 두께 차이.
          1/2 가독성 — 무엇과 무엇을 견주는지 바로 보이게 쪽지 머리 「띠별 운세」, 책 머리띠(붉은) 「내 사주 풀이」. 화면 읽기는 아래 표 머리(흔한 띠별 운세 / 내 사주 전체 풀이)가 맡아 이름표는 장식으로. */}
      <div className={styles.compareDesk}>
      <span className={styles.compareSlip} aria-hidden="true"><span className={styles.compareSlipTag}>띠별 운세</span></span>
      <span className={styles.compareBook} aria-hidden="true"><span className={styles.compareBookTag}>내 사주 풀이</span></span>
      <table className={styles.compareTable}>
        <colgroup><col className={styles.compareColFree} /><col /></colgroup>
        <thead className={styles.srOnly}><tr><th scope="col">흔한 띠별 운세</th><th scope="col">내 사주 전체 풀이</th></tr></thead>
        <tbody>
          {COMPARE_ROWS.map(([free, mine]) => (
            <tr key={free}><td>{free}</td><td className={styles.compareMine}>{mine}</td></tr>
          ))}
        </tbody>
      </table>
      </div>
    </section>
  );
}

// 첫 장(고정 문구) + 웹툰 후기 29건 = 30 — 「1 / 30」 표기 그대로.
const REVIEW_COUNT = Math.min(30, SAJU_GRADE_WEBTOON_REVIEWS.length + 1);

function ReviewSlide({ review }: { review: (typeof SAJU_GRADE_WEBTOON_REVIEWS)[number] }) {
  const stars = `${"★".repeat(Math.round(Number(review.rating) || 5))} ${review.rating}`;
  return (
    <>
      <div className={styles.reviewTop}>
        <span className={styles.reviewStars} aria-label={`별점 5점 만점에 ${review.rating}점`}>{stars}</span>
        <span className={styles.reviewVia}>{review.ilju} · {review.time}</span>
      </div>
      <blockquote className={styles.reviewQuote}>{review.pay ?? review.text}</blockquote>
      <p className={styles.reviewWho}>{review.email}</p>
    </>
  );
}

/** 결제 단추를 누른 다음 한 번 묻는 창(짧은 길만). 두 단추 모두 바로 결제창으로 간다. 달은 앞으로 열두 달(재물운 풀이가 실제로 짚는 범위)이다.
 *  own = 12/26 세트 — 자식 카드에서 온 가족 결제 화면에서 「산 손님 본인 재물운」을 +10,000원에(W63 세트 줄 글 그대로). 본인 결제 화면은 own 없이 예전 글 그대로. */
function WealthAskSheet({ price, own = false, onPick, onClose }: { price: number; own?: boolean; onPick: (wealth: boolean) => void; onClose: () => void }) {
  const add = own ? GRADE_OWN_WEALTH_PRICE : GRADE_WEALTH_ADDON_PRICE;
  const box = useRef<HTMLDivElement | null>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    return () => { document.body.style.overflow = was; window.removeEventListener("keydown", key); };
  }, []);
  return (
    <div className={styles.askWrap} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} className={styles.askSheet} role="dialog" aria-modal="true" aria-labelledby="wealth-ask" tabIndex={-1} data-wealth-ask>
        <div className={styles.askArt}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/products/wealth/toon/months.webp" alt="" width={900} height={675} />
          <button type="button" className={styles.askClose} onClick={onClose} aria-label="닫기">×</button>
          <h2 id="wealth-ask" className="font-myeongjo">{own ? <>내 재물운도<br /><em>같이 봐 줄게</em></> : <>돈 들어오는 달도<br /><em>찍어 줄까?</em></>}</h2>
        </div>
        <dl className={styles.askRows}>
          <div><dt>돈 들어오는 달</dt><dd><BrushMask em={1.7} />월</dd></div>
          <div><dt>돈 새는 달</dt><dd><BrushMask em={1.7} />월</dd></div>
        </dl>
        <p className={styles.askNote}>{own ? "내 재물운 풀이 8부 추가" : "앞으로 열두 달 재물운"} · <b>{won(add)}</b>만 더하면 돼</p>
        <button type="button" className={styles.askYes} onClick={() => onPick(true)} data-wealth-ask-yes>응, 같이 볼래 <b>{won(price + add)}</b></button>
        <button type="button" className={styles.askNo} onClick={() => onPick(false)} data-wealth-ask-no>아니, 이것만 볼래 <b>{won(price)}</b></button>
      </div>
    </div>
  );
}

function PayBar({ lec = false, price, listPrice, couponKind, busy, error, onPay, pill, easyLine = false, easyPay = false, payMethod = null, onPayMethod, hidePrice = false, onOpen }: {
  /** 1/2 강의 판 가독성 — 약속 줄을 「결제하면 바로 열려요 · 7일 안에 전액 환불」로 짧게(16px 굵게, 좁은 폰에선 가운뎃점에서 나뉨). 지금 판 바 글은 그대로. */
  lec?: boolean;
  price: number; listPrice: number; couponKind: GradeCouponKind | null; busy: boolean; error: string; onPay: () => void; pill?: ReactNode;
  /** 12/31 강의 판 — 값 없이 단추 하나(누르면 onOpen → 그 자리에서 값과 결제수단으로 펼친다). 이 상태에선 결제 단추가 아예 없다(값을 보기 전엔 결제 못 함). */
  hidePrice?: boolean; onOpen?: () => void;
  /** W30 — 결제위젯이면 버튼 바로 위에 「카카오페이·네이버페이·토스페이로 3초 결제」(운영 위젯에 켜진 수단만). */
  easyLine?: "widget" | false;
  /** W37 — 자체창이면 파란 버튼 하나 대신 큰 버튼 묶음(카카오페이 한 줄 + 네이버페이·토스페이·카드). 누른 수단 창이 바로 열린다. */
  easyPay?: boolean; payMethod?: PayMethodId | null; onPayMethod?: (methodId: PayMethodId) => void;
}) {
  const bar = useRef<HTMLDivElement | null>(null);
  // 1/1 강의 판 — 값 없는 바가 값과 결제수단으로 바뀌는 순간만 0.26초 떠오르기(움직임 줄이기 설정이면 없음). 지금 판은 값 없는 바가 없어 그대로.
  const [revealed, setRevealed] = useState(false);
  const hiddenBefore = useRef(hidePrice);
  useLayoutEffect(() => {
    if (hiddenBefore.current && !hidePrice) setRevealed(true);
    hiddenBefore.current = hidePrice;
  }, [hidePrice]);
  // 키보드가 올라와 화면이 낮아져도(360×508 등) 바닥에 붙은 결제 바가 입력칸을 가리지 않게,
  // 바 높이만큼 문서 scroll-padding-bottom 을 준다 — 브라우저가 입력칸을 화면 안으로 굴릴 때 바 위로 올린다.
  // (자체창 큰 버튼 바만 — 위젯·무통장 바는 지금 그대로 둔다)
  useEffect(() => {
    const el = bar.current;
    if (!easyPay || !el || typeof ResizeObserver === "undefined") return;
    const root = document.documentElement;
    const apply = () => { root.style.scrollPaddingBottom = `${Math.ceil(el.getBoundingClientRect().height) + 8}px`; };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => { observer.disconnect(); root.style.scrollPaddingBottom = ""; };
  }, [easyPay]);
  const promise = lec
    ? <p className={`${styles.payPromise} ${styles.lecPromise}`} data-pay-promise><span>결제하면 바로 열려요 ·</span> <b>7일 안에 전액 환불</b></p>
    : <p className={styles.payPromise} data-pay-promise>결제하면 <b>전체 풀이 15장</b>이 바로 열려요 · <b>7일 안에 전액 환불</b></p>;
  if (hidePrice) return (
    <div ref={bar} className={`${styles.payBar} ${easyPay ? styles.payBarEasy : ""}`} data-grade-paybar data-grade-paybar-closed>
      {error && <p role="alert" className={styles.payErr}>{error}</p>}
      {promise}
      <button type="button" className={styles.openBtn} onClick={onOpen} aria-expanded={false} data-grade-pay-open>내 사주 전체 풀이 보기</button>
    </div>
  );
  return (
    <div ref={bar} className={`${styles.payBar} ${easyPay ? styles.payBarEasy : ""}${revealed ? ` ${styles.barReveal}` : ""}`} data-grade-paybar data-grade-paybar-easy={easyPay ? "" : undefined}>
      {pill}
      {listPrice > price && couponKind !== "revisit" && (
        <div role="status" className={styles.couponRow} data-grade-coupon-row>
          <span><b className={styles.couponOff}>{Math.round(((listPrice - price) / listPrice) * 100)}% {couponKind === "family" ? "가족 할인" : "할인"}</b> 들어갔어요</span>
          <span><s className={styles.couponWas}>{won(listPrice)}</s> <b className={styles.couponOff}>−{won(listPrice - price)}</b></span>
        </div>
      )}
      {error && <p role="alert" className={styles.payErr}>{error}</p>}
      {easyLine && <EasyPayLine tone="grade" />}
      {easyPay && promise}
      {easyPay && onPayMethod ? (
        <EasyPayButtons tone="grade" amount={price} paying={busy} method={payMethod} onPay={onPayMethod} />
      ) : (
        <button type="button" className={styles.payBtn} disabled={busy} onClick={onPay} data-grade-pay-btn>
          {busy ? "처리 중..." : `${won(price)} 결제하기`}
        </button>
      )}
      {easyPay ? (
        <p className={`${styles.terms} ${styles.termsOne}`}>
          결제 진행 시 <Link href="/legal/privacy" className={styles.termsLink}>개인정보 처리방침</Link> 및 결제 필수 약관에 동의합니다.
        </p>
      ) : (
        <p className={styles.terms}>
          결제 진행 시 <Link href="/legal/privacy" className={styles.termsLink}>개인정보 처리방침</Link> 및 결제 필수 약관에 동의합니다.<br />
          · 안전한 결제 · 토스페이먼츠
        </p>
      )}
    </div>
  );
}
