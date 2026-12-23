"use client";

import { useRef, useState, type ComponentProps } from "react";
import { SajuGradeTeaser } from "./SajuGradeTeaser";
import { SajuGradeRevisitGift } from "./SajuGradeHiddenCoupons";
import { SAJU_GRADE_PRICE } from "@/config/saju-grade-checkout";
import { useGradeCoupon } from "@/lib/saju-grade/coupon-client";
import { useGradeResultVariant } from "@/lib/saju-grade/result-variant";
import { gradeSharedFlowEnabled } from "@/lib/saju-grade/shared-flow";
import type { GradeResultInput } from "@/lib/saju-grade/schema";
import { track } from "@/lib/analytics";
import { buyAt, funnel } from "@/lib/funnel-track";

type Props = Omit<ComponentProps<typeof SajuGradeTeaser>, "onBuyClick" | "price" | "compareAtPrice" | "payInView"> & {
  resultId?: string; birthTime: string; timeUnknown: boolean; gender: "male" | "female"; calendar: "solar" | "lunar";
};
export function SajuGradeUnlockEntry(props: Props) {
  const id = useRef<string | null>(props.resultId ?? null);
  const busy = useRef(false);
  const [message, setMessage] = useState("");
  // 랜딩에서 받은 10,000원 쿠폰이 있으면 무료 결과지 오퍼·고정바도 24,900원으로 맞춘다.
  const coupon = useGradeCoupon();
  // `?v=webtoon`/쿠키 saju_grade_rv=webtoon 이면 웹툰 말풍선형(v9)으로, 아니면 기존 v6 그대로.
  const variant = useGradeResultVariant();
  const price = coupon ? coupon.amount : SAJU_GRADE_PRICE;
  const compareAtPrice = coupon ? SAJU_GRADE_PRICE : undefined;
  async function openUnlock(at?: unknown) {
    if (busy.current || !props.grade) return;
    if (props.upsellVariant && props.packSelection === "wealth") return;
    busy.current = true;
    // W53 — 어느 단추로 결제에 갔는지(자체 DB 전용). 그 아래 grade_checkout(메타 InitiateCheckout)은 전과 똑같이 한 번.
    funnel("funnel_buy", "saju-grade", { at: buyAt(at) });
    track("grade_checkout", { slug: "saju-grade" });
    setMessage("무료 결과를 저장하고 있어요…");
    try {
      id.current ??= crypto.randomUUID();
      const input: GradeResultInput = {
        sessionId: id.current, name: props.name, birthDate: props.birthDate,
        birthTime: props.birthTime, timeUnknown: props.timeUnknown,
        gender: props.gender, calendar: props.calendar,
        grade: { ...props.grade, daeunYears: props.grade.daeunYears ?? [] },
      };
      const response = await fetch("/api/saju-grade", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "result", input }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      // 복구 편의용. 이 값으로 결제/해금 여부를 판단하지 않는다.
      try {
        localStorage.setItem(`saju-grade-result:${id.current}`, JSON.stringify({ ...props, resultId: id.current }));
        localStorage.setItem("saju-grade-latest", id.current);
      } catch { /* 저장소 차단 시에도 서버에 보관한 결과로 계속 진행 */ }
      // v11.2 웹툰형은 피그마 /pay 결제 페이지(146:2)를 거친 뒤 실결제(unlock)로 이어진다.
      // 스위치(15장 공용 흐름)가 켜지면 판과 상관없이 /pay 로 보낸다 — v6판도 「15장」을 약속하므로 옛 5장 결제(unlock)로 가면 안 된다(W13c).
      const payPath = variant === "webtoon" || gradeSharedFlowEnabled() ? "/products/saju-grade/pay" : "/products/saju-grade/unlock";
      window.location.assign(`${payPath}#${data.resultId}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "저장하지 못했어요. 다시 시도해 주세요.");
      busy.current = false;
    }
  }
  return <>
    {message && <p role="status" className="fixed left-1/2 top-4 z-50 w-[calc(100%-32px)] max-w-sm -translate-x-1/2 rounded-lg border border-[#E5C16C] bg-[#0D0C0A] p-4 text-sm text-[#F7F2E7]">{message}</p>}
    <SajuGradeTeaser {...props} variant={variant} gender={props.gender} price={price} compareAtPrice={compareAtPrice} payInView={false} onBuyClick={at => void openUnlock(at)} />
    {/* 숨은 쿠폰 ② — 결과를 본 시각을 남기고, 30분 넘게 비웠다 다시 온 기기면 봉투 + 하단 선물 바(천기문 그대로, W23g). */}
    {props.grade && <SajuGradeRevisitGift surface="result" markResult onPay={() => void openUnlock("gift")} />}
  </>;
}
