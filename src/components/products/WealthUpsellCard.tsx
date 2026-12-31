"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { GRADE_WEALTH_SKU, gradeRequestQuote } from "@/lib/saju/grade-upsell";
import { wealthOrderBody, type WealthUpsellInput } from "@/lib/saju/wealth-order";
import { xsellPlaceOf } from "@/config/after-buy";
import {
  WEALTH_UPSELL_TILES,
  wealthLockRows,
  wealthUpsellBubble,
  type WealthUpsellHook,
  type WealthUpsellTeaser,
  type WealthUpsellVariant,
} from "@/lib/saju/wealth-upsell-copy";
import styles from "./WealthUpsellCard.module.css";

// 재물운 사주 업셀 — 사주 등급을 산 손님이 명식을 다시 넣지 않고 한 번 눌러 결제창으로 간다.
//
// 넣는 자리: 결제 대기 화면(grade-wait) · 유료 결과지 5장 뒤(grade-result-mid, W29) · 유료 결과지 끝 편지 다음(grade-result-end).
// 다른 화면이 가져다 쓰기 쉽게 props 는 「명식 + (알면) 이메일」이 기본이고, 손님 값(hook·teaser)은 있으면 쓴다.
//
// W29(12/22 형님 「재물운 추가결제 잘 좀 해봐」): 첫 줄을 손님 값(4장 「돈이 크게 붙는 해」)으로 시작하고,
//   재물운 8부를 잠긴 미리보기(1부 한 줄 펼침 · 2·7부 흐림 · 나머지 잠금)로 보인다 — 무료 결과지 잠금 칸과 같은 결.
//   훑어 읽는 손님용으로 숫자 칸·★ 한 줄·형광펜. 값은 14,900원 그대로, 할인율·마감 시각 없음.
//
// 흐름: /api/orders/create(checkoutSku=saju-grade-wealth, 금액은 서버 견적) → /checkout/<주문번호>(토스 결제 위젯)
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
  /** 분석용 자리 이름 — "grade-wait"(결제 대기) · "grade-result-mid"(결과지 5장 뒤) · "grade-result-end"(결과지 끝) · "grade-paid"(옛 해금 화면) */
  placement?: string;
  /** 값이 있으면 버튼을 잠시 막고 이 글을 보인다 — 대기 화면에서 15장 결과 주소가 나오기 전(먼저 떠나면 결과를 잃는다). */
  holdLabel?: string | null;
  /** full = 말풍선·숫자 칸·8부 미리보기 전부 · mid = 결과지 가운데용 짧은 판 */
  variant?: WealthUpsellVariant;
  /** 첫 줄 손님 값(사주 등급 4장 해·유형) */
  hook?: WealthUpsellHook | null;
  /** 1부 한 줄 미리보기(서버가 저장된 원국으로 만든 값) */
  teaser?: WealthUpsellTeaser | null;
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/** 말풍선 안 해 숫자(○○○○년)만 굵게 — 훑어 내려도 「내 해」가 걸리게 */
function withYear(line: string) {
  const parts = line.split(/(20\d{2}년)/);
  if (parts.length === 1) return line;
  return <>{parts.map((p, i) => (i % 2 ? <strong key={i} className={styles.key}>{p}</strong> : <Fragment key={i}>{p}</Fragment>))}</>;
}

export function WealthUpsellCard({
  input, email, member = false, placement = "grade-paid", holdLabel = null, variant = "full", hook = null, teaser = null,
}: WealthUpsellCardProps) {
  const router = useRouter();
  const quote = gradeRequestQuote({ sku: GRADE_WEALTH_SKU });
  const price = quote && !quote.conflict ? quote.price : 14900;
  const knownEmail = email?.trim() || "";
  const needEmail = !member && !knownEmail;
  const [typedEmail, setTypedEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const viewed = useRef(false);
  // 첫 줄에 들어간 손님 값 — 가운데 카드는 5장 새는 해(leak), 끝 카드는 4장 붙는 해(year)
  const hooked = variant === "mid" ? (hook?.leakYears?.length ? "leak" : "none") : hook?.year ? "year" : hook?.typeName ? "type" : "none";
  const peek = teaser?.first ? 1 : 0;

  useEffect(() => {
    if (!input || viewed.current) return;
    viewed.current = true;
    track("wealth_upsell_view", { slug: GRADE_WEALTH_SKU, placement, value: price, currency: "KRW", variant, hooked, peek });
  }, [input, placement, price, variant, hooked, peek]);

  if (!input?.birthDate) return null;
  const saved = input;
  const mid = variant === "mid";
  const [line1, line2] = wealthUpsellBubble({ placement, variant, hook });
  const rows = wealthLockRows(variant, teaser);

  async function buy() {
    if (busy || holdLabel) return;
    const mail = knownEmail || typedEmail.trim();
    if (needEmail && !EMAIL.test(mail)) {
      setError("결과 주소를 받을 이메일을 적어 주세요.");
      return;
    }
    setBusy(true);
    setError("");
    track("wealth_upsell_click", { slug: GRADE_WEALTH_SKU, placement, value: price, currency: "KRW", variant, hooked, peek });
    try {
      const response = await fetch("/api/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // 12/30 — 산 뒤 카드 자리(정해진 이름만)를 같이 보내 구매 장부에 남긴다(재물운 단품 매출을 자리별로 센다).
        body: JSON.stringify({ ...wealthOrderBody(saved, price, member ? null : mail), ...(xsellPlaceOf(placement) ? { xsellAt: placement } : {}) }),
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

  const lockList = (
    <ol className={styles.locks} aria-label="재물운 사주 8부 미리보기">
      {rows.map((r) => (
        <li key={r.mark} className={styles.lockRow} data-wealth-row={r.state}>
          <span className={`${styles.serif} ${styles.lockNo}`}>{r.mark}</span>
          <span className={styles.lockBody}>
            <span className={styles.lockTitle}>{r.title}</span>
            {r.state === "open" && r.line && <span className={styles.lockOpen} data-wealth-peek><mark className={styles.ink}>{r.line}</mark></span>}
            {r.state === "blur" && r.line && (
              <span className={styles.lockBlur} aria-hidden="true" data-wealth-blur>{r.line}</span>
            )}
          </span>
          <span className={r.state === "open" ? styles.stateOpen : styles.stateLock}>{r.state === "open" ? "미리보기" : "🔒 잠금"}</span>
        </li>
      ))}
    </ol>
  );

  const buyButton = (
    <>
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
        {busy ? "결제창으로 가는 중…" : holdLabel ? holdLabel : `재물운 8부 열기 · ${won(price)} →`}
      </button>
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </>
  );

  return (
    <section className={`${styles.wrap} ${mid ? styles.wrapMid : ""}`} aria-label="재물운 사주 이어서 보기" data-wealth-upsell={placement} data-wealth-variant={variant}>
      <p className={`${styles.serif} ${styles.eyebrow}`}>{mid ? "— 잠 깐 · 財 運 —" : "— 次 章 · 財 運 —"}</p>
      <p className={styles.bubble} data-wealth-hook={hooked}>
        {withYear(line1)}
        <br />
        {line2}
      </p>

      {!mid && (
        <div className={styles.tiles} aria-label="재물운 사주에 있는 것">
          {WEALTH_UPSELL_TILES.map(([big, small]) => (
            <div key={small} className={styles.tile}>
              <b className={styles.serif}>{big}</b>
              <span>{small}</span>
            </div>
          ))}
        </div>
      )}

      <div className={styles.card}>
        {mid ? (
          <>
            {lockList}
            <p className={styles.midPrice}>
              <span className={styles.serif}>재물운 사주 · 8부</span>
              <b className={styles.serif} data-wealth-price={price}>{won(price)}</b>
            </p>
            <p className={styles.star}>★ 사주 등급 산 사람만 · 생년월일 다시 안 넣어</p>
            {buyButton}
          </>
        ) : (
          <>
            <span className={`${styles.serif} ${styles.seal}`}>財</span>
            <p className={`${styles.serif} ${styles.name}`}>재물운 사주</p>
            <p className={styles.meta}>8부 풀이 · 1회 결제</p>
            <p className={`${styles.serif} ${styles.price}`} data-wealth-price={price}>{won(price)}</p>
            <p className={styles.star}>★ 사주 등급 산 사람만 · 생년월일 다시 안 넣어</p>
            {lockList}
            {buyButton}
          </>
        )}
      </div>
      {mid ? (
        <p className={styles.note}>6장은 바로 아래에서 이어져.</p>
      ) : (
        <p className={styles.note}>같은 원국으로 이어서 풀어요 · 결제하면 바로 열려요</p>
      )}
      {/* 스크린리더용 — 흐린 줄은 aria-hidden 이라 잠김을 말로 알린다 */}
      <p className={styles.srOnly}>
        {rows.filter((r) => r.state === "blur").map((r) => <Fragment key={r.mark}>{r.mark} 내용은 결제 뒤에 열려요. </Fragment>)}
      </p>
    </section>
  );
}
