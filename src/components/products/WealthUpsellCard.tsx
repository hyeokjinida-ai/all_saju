"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { GRADE_WEALTH_SKU, gradeRequestQuote } from "@/lib/saju/grade-upsell";
import { WEALTH_TOC } from "@/lib/saju/wealth-toc";
import { wealthOrderBody, type WealthUpsellInput } from "@/lib/saju/wealth-order";
import styles from "./WealthUpsellCard.module.css";

// 재물운 사주 업셀 — 사주 등급을 산 손님이 명식을 다시 넣지 않고 한 번 눌러 결제창으로 간다.
//
// 넣는 자리: 사주 등급 결제 완료 화면(SajuGradeCheckout 결과 영역) · 유료 결과지 맨 끝(도사의 편지 다음).
// 다른 화면이 가져다 쓰기 쉽게 props 는 「명식 + (알면) 이메일」뿐이다.
//
// 흐름: /api/orders/create(checkoutSku=saju-grade-wealth, 금액은 서버 견적) → /checkout/<주문번호>(토스)
//       → /checkout/success → /api/orders/confirm → saju_results 저장 → /results/<id>
// ⚠ 비회원 주문은 결과 받을 이메일이 필수다(orders 테이블 제약). 이메일을 아는 화면은 email 을 넘기면
//   입력칸 없이 버튼 하나로 끝나고, 모르면 이 카드가 이메일 한 칸만 받는다(명식은 다시 안 묻는다).

export type { WealthUpsellInput };
export { wealthOrderBody };

export type WealthUpsellCardProps = {
  /** 사주 등급을 산 손님의 명식. 없으면 카드를 그리지 않는다. */
  input: WealthUpsellInput | null | undefined;
  /** 결과 받을 이메일(첫 결제 때 받은 것). 있으면 입력칸을 숨긴다. */
  email?: string | null;
  /** 로그인한 회원이면 이메일 없이 계정으로 받는다. */
  member?: boolean;
  /** 분석용 자리 이름 — "grade-paid"(결제 완료 화면) · "grade-result-end"(유료 결과지 끝) · "grade-wait"(결제 대기 화면) 등 */
  placement?: string;
  /** 값이 있으면 버튼을 잠시 막고 이 글을 보인다 — 대기 화면에서 15장 결과 주소가 나오기 전(먼저 떠나면 결과를 잃는다). */
  holdLabel?: string | null;
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

export function WealthUpsellCard({ input, email, member = false, placement = "grade-paid", holdLabel = null }: WealthUpsellCardProps) {
  const router = useRouter();
  const quote = gradeRequestQuote({ sku: GRADE_WEALTH_SKU });
  const price = quote && !quote.conflict ? quote.price : 14900;
  const knownEmail = email?.trim() || "";
  const needEmail = !member && !knownEmail;
  const [typedEmail, setTypedEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const viewed = useRef(false);

  useEffect(() => {
    if (!input || viewed.current) return;
    viewed.current = true;
    track("wealth_upsell_view", { slug: GRADE_WEALTH_SKU, placement, value: price, currency: "KRW" });
  }, [input, placement, price]);

  if (!input?.birthDate) return null;
  const saved = input;

  async function buy() {
    if (busy || holdLabel) return;
    const mail = knownEmail || typedEmail.trim();
    if (needEmail && !EMAIL.test(mail)) {
      setError("결과 주소를 받을 이메일을 적어 주세요.");
      return;
    }
    setBusy(true);
    setError("");
    track("wealth_upsell_click", { slug: GRADE_WEALTH_SKU, placement, value: price, currency: "KRW" });
    try {
      const response = await fetch("/api/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(wealthOrderBody(saved, price, member ? null : mail)),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          json.code === "CHECKOUT_NOT_CONFIGURED"
            ? "지금은 재물운 결제를 받지 않고 있어요. 잠시 뒤 다시 눌러 주세요."
            : json.error || "주문을 만들지 못했어요. 다시 눌러 주세요.",
        );
      }
      if (json.preview && typeof json.redirect === "string") {
        router.push(json.redirect);
        return;
      }
      track("begin_checkout", { slug: GRADE_WEALTH_SKU, value: json.amount, currency: "KRW", orderId: json.orderId });
      router.push(`/checkout/${json.orderId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "다시 눌러 주세요.");
      setBusy(false);
    }
  }

  return (
    <section className={styles.wrap} aria-label="재물운 사주 이어서 보기" data-wealth-upsell={placement}>
      <p className={`${styles.serif} ${styles.eyebrow}`}>— 次 章 · 財 運 —</p>
      <p className={styles.bubble}>
        네 그릇은 봤으니,
        <br />
        이제 돈이 언제 들어오는지 볼 차례야.
      </p>
      <p className={styles.body}>
        이번 풀이는 타고난 그릇까지야. 재물운 사주에서는 앞으로 열두 달 — 돈이 들어오는 달 셋, 돈이 새는 달,
        크게 벌리는 해까지 짚어 줘.
      </p>
      <ul className={styles.bullets}>
        <li>앞으로 열두 달, 돈이 들어오는 달 셋</li>
        <li>돈이 새는 달과 멈춰야 할 신호</li>
        <li>가장 부족한 기운과 새는 돈 막는 습관</li>
      </ul>

      <div className={styles.card}>
        <span className={`${styles.serif} ${styles.seal}`}>財</span>
        <p className={`${styles.serif} ${styles.name}`}>재물운 사주</p>
        <p className={styles.meta}>8부 풀이 · 1회 결제</p>
        <p className={`${styles.serif} ${styles.price}`} data-wealth-price={price}>{won(price)}</p>
        <p className={styles.desc}>사주 등급과 같은 생년월일로 이어서 봐. 다시 입력할 필요 없어.</p>
        <ol className={styles.toc} aria-label="재물운 사주 8부 목차">
          {WEALTH_TOC.map((title, i) => (
            <li key={title}>
              <b>{i + 1}부</b>
              {title}
            </li>
          ))}
        </ol>
        {needEmail && (
          <label className={styles.label}>
            결과 받을 이메일
            <input
              className={styles.input}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="example@email.com"
              value={typedEmail}
              onChange={(e) => {
                setTypedEmail(e.target.value);
                setError("");
              }}
              data-wealth-email
            />
            <span className={styles.hint}>결과 주소를 이 메일로 보내 드려요. 명식은 다시 안 물어요.</span>
          </label>
        )}
        <button type="button" className={styles.cta} onClick={buy} disabled={busy || !!holdLabel} data-wealth-buy data-wealth-hold={holdLabel ? "1" : undefined}>
          {busy ? "결제창으로 가는 중…" : holdLabel ? holdLabel : `재물운도 보기 · ${won(price)} →`}
        </button>
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </div>
      <p className={styles.note}>같은 원국으로 이어서 풀어요 · 결제하면 바로 열려요</p>
    </section>
  );
}
