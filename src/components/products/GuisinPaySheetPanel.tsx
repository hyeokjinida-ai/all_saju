"use client";

// W56 — 귀신사주 결제 시트(비회원 · 토스 자체창). 12/23 광고 g01 손님이 「이어서 보기」를 누르고 이메일 칸도 안 누른 채 멈췄다 —
// 예전 시트는 이메일 칸과 「39,900원 결제하고 이어서 보기」 하나뿐이라 카카오페이가 되는지 안 보였다.
// 그래서 등급 결제의 간편결제 단추(EasyPayButtons, 귀신 결 「ledger」)를 그대로 쓴다: 카카오페이 크게 → 네이버페이·토스페이·카드.
// 한 화면(390×664)에 값 · 「이 화면에서 바로 열려요」 · 이메일 칸 · 수단 넷이 다 보인다. 이메일은 등급처럼 단추를 누를 때 본다.
// 결은 낡은 장부 · 먹 · 붉은 주묵(GuisinSaju.module.css 토큰). 말풍선·매끈한 카드·등급의 색과 말은 쓰지 않는다.
// 주문·결제·기록은 부르는 쪽(SajuWizard payGuisinSheet)이 한다 — 여기는 그리기만.
import Image from "next/image";
import Link from "next/link";
import type { RefObject } from "react";
import { EasyPayButtons, type PayMethodId } from "@/components/checkout/PayMethods";
import { TrustStrip } from "@/components/saju/TrustStrip";
import { formatKRW } from "@/lib/utils";
import styles from "./GuisinSaju.module.css";

export function GuisinPaySheetPanel({
  price,
  compareAtPrice,
  email,
  emailRef,
  hint,
  paying,
  method,
  onEmailChange,
  onEmailFocus,
  onEmailBlur,
  onPay,
}: {
  price: number;
  compareAtPrice: number;
  email: string;
  emailRef: RefObject<HTMLInputElement | null>;
  /** 단추를 눌렀는데 이메일이 비었거나(empty) 덜 적혔을 때(invalid) — 칸 바로 밑에 무엇을 적을지 */
  hint: "empty" | "invalid" | null;
  paying: boolean;
  method: PayMethodId | null;
  onEmailChange: (value: string) => void;
  onEmailFocus: () => void;
  onEmailBlur: () => void;
  onPay: (methodId: PayMethodId) => void;
}) {
  return (
    <div className={styles.payPanel} data-guisin-pay-sheet>
      <div className={styles.payHalmae}>
        <span className={styles.payHalmaeFace}>
          <Image src="/products/guisin-saju/halmae.webp" alt="안도순 할머니의 흑백 초상" fill sizes="56px" className={styles.portraitSmImg} />
        </span>
        <p className={`font-myeongjo ${styles.payHalmaeSay}`}>그놈 이름부터 바로 불러 주꾸마.</p>
      </div>

      <div className={styles.payLedger}>
        <p className={styles.payLedgerItem}>
          총 10편 52장 · 대면 1회 <del>{formatKRW(compareAtPrice)}</del>
        </p>
        <p className={`font-myeongjo ${styles.payLedgerPrice}`} data-guisin-pay-price>{formatKRW(price)}</p>
      </div>

      <p className={styles.payOpenNote} data-guisin-sheet-open-note>결제하면 이 화면에서 바로 열려요(메일은 보관용)</p>

      <label htmlFor="guest-email" className={styles.payEmailLabel}>결과 받을 이메일</label>
      <input
        id="guest-email"
        ref={emailRef}
        className={styles.payEmail}
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        aria-invalid={hint ? true : undefined}
        aria-describedby={hint ? "guisin-email-hint" : undefined}
        placeholder="you@naver.com"
        value={email}
        onChange={(e) => onEmailChange(e.target.value)}
        onFocus={onEmailFocus}
        onBlur={onEmailBlur}
      />
      {hint && (
        <p id="guisin-email-hint" role="alert" className={styles.payEmailHint} data-guisin-email-hint={hint}>
          {hint === "empty" ? "결과 받을 이메일부터 적어 주세요." : "이메일 주소를 끝까지 적어 주세요."} 예) you@naver.com
        </p>
      )}

      <div className={styles.payButtons}>
        {/* priceMark — 예전 결제 단추처럼 카카오페이 칸이 「결제 단추가 보였다」(pay_action_view)·price_view 기록의 표지가 된다 */}
        <EasyPayButtons tone="ledger" amount={price} paying={paying} method={method} onPay={onPay} priceMark />
      </div>

      <p className={styles.payOnce}>한 번만 결제돼요. 매달 빠져나가지 않아요.</p>
      {/* 결제 페이지(PayMethods)를 거치지 않으니 그 페이지 버튼 밑 동의 문장과 신뢰 줄(안전결제·환불 안내)을 여기로 옮긴다 */}
      <p className={styles.payTerms}>
        결제 정보를 확인했으며,{" "}
        <Link href="/legal/privacy" target="_blank" className="underline underline-offset-2">개인정보처리방침</Link>{" "}
        및 결제 진행 필수 동의에 동의합니다.
      </p>
      <TrustStrip className="mt-1.5" />
    </div>
  );
}
