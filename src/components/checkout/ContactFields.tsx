"use client";

// 결제 직전 연락처 — 휴대폰(선택) + 마케팅 수신 동의(선택).
//
// 레퍼런스: 청월당은 휴대폰을 **필수**로 받고("사주 결과 확인 및 안내메시지 발송에 이용됩니다"),
// 타이트는 마케팅 수신 동의를 **기본 체크**로 받는다. 둘 다 리텐션 채널을 결제 순간에 확보한다.
//
// 우리는 둘 다 낮춰 잡았다(형님 결정 D3·D4):
//   · 휴대폰 = **선택** — 알림톡 채널이 아직 없어 필수로 받을 명분이 약하다. 채널 열리면 필수로.
//   · 동의   = **기본 해제** — 기본 체크는 법적으로 다툼이 있는 자리다. 켜려면 defaultChecked 한 글자.
//
// ⚠ 순서: **결제 위젯·버튼이 먼저, 연락처가 그 아래**다 (2026-09-20).
//    전엔 휴대폰 칸 + 소식받기가 위에 있어 결제 버튼이 y=860 — 폰 첫 화면(844) 밖으로 밀렸다.
//    결제하러 온 손님이 도착하자마자 누를 것이 안 보였다[9/20 실측 co01].
//    번호는 지금 아무 데도 안 쓰는데(문자 발송 미구현) 결제자의 55%가 「선택」인데도 적고 있었다.
//    자리를 내리면 수집은 줄지만, 줄어도 잃을 것이 없는 값이다. 로직은 그대로 — 저장은
//    여전히 결제 직전 beforePay() 에서 한다(DOM 순서와 무관한 state).
//
// ⚠ 이 입력 때문에 결제가 막히면 안 된다. 저장 실패는 삼키고 결제를 진행시킨다
//    (형식이 틀린 번호만 막는다 — 그건 손님이 고칠 수 있는 것).
import { useRef, useState } from "react";
import { TossWidget } from "./TossWidget";
import { PayMethods } from "./PayMethods";
import { safeCheckoutTrack, saveOptionalCheckoutContact } from "@/lib/checkout-recovery";
import { track } from "@/lib/analytics";

// 결제수단을 직접 그릴지(몽연식 4줄 → 자체창)는 **결제 페이지(서버)** 가 두 키를 다 보고 정해 내려준다
// (lib/toss/keys.ts). 아니면 토스 결제위젯 그대로 — 키를 빼고 재배포하면 원복된다(2026-09-21).

const fmt = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
};

export function CheckoutForm({
  orderId,
  amount,
  customerKey,
  productName,
  productSlug,
  customerEmail,
  defaultPhone,
  ctaLabel,
  directPay,
  savedContact,
  beforeButton,
}: {
  orderId: string;
  amount: number;
  customerKey: string;
  productName: string;
  productSlug: string | null;
  customerEmail: string | null;
  defaultPhone: string | null;
  ctaLabel: string;
  directPay: boolean;
  savedContact?: { phone: string | null; marketingOptIn: boolean } | null;
  /** 결제 버튼 바로 위 한 줄(예: 귀신사주 간편결제 줄) — 결제 페이지가 정해 내려준다. */
  beforeButton?: React.ReactNode;
}) {
  const Pay = directPay ? PayMethods : TossWidget;
  const [phone, setPhone] = useState(fmt(defaultPhone ?? ""));
  const [optIn, setOptIn] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const savedContactRef = useRef(savedContact ? { orderId, ...savedContact } : null);

  const digits = phone.replace(/\D/g, "");

  async function beforePay(): Promise<boolean> {
    if (digits && !/^01[016789]\d{7,8}$/.test(digits)) {
      setErr("휴대폰 번호를 다시 확인해 주세요");
      safeCheckoutTrack(track, "checkout_validation_error", { orderId, field: "phone", checkout_mode: directPay ? "direct" : "widget" });
      return false;
    }
    setErr(null);
    const previous = savedContactRef.current;
    if (previous?.orderId === orderId && previous.phone === (digits || null) && previous.marketingOptIn === optIn) {
      safeCheckoutTrack(track, "checkout_contact_save", { orderId, outcome: "unchanged", durationMs: 0, checkout_mode: directPay ? "direct" : "widget" });
      return true;
    }
    savedContactRef.current = null;
    const startedAt = Date.now();
    const outcome = await saveOptionalCheckoutContact(orderId, { phone: digits || null, marketingOptIn: optIn });
    safeCheckoutTrack(track, "checkout_contact_save", { orderId, outcome, durationMs: Math.max(0, Date.now() - startedAt), checkout_mode: directPay ? "direct" : "widget" });
    return true;
  }

  return (
    <div className="space-y-4">
      <Pay
        orderId={orderId}
        amount={amount}
        customerKey={customerKey}
        productName={productName}
        productSlug={productSlug}
        customerEmail={customerEmail}
        customerMobilePhone={digits || null}
        onBeforePay={beforePay}
        ctaLabel={ctaLabel}
        beforeButton={beforeButton}
      />

      {/* ↓ 결제 버튼 아래 — 선택 항목이 버튼을 화면 밖으로 밀지 않게 */}
      <div className="space-y-4 pt-1">
        <div>
          <label htmlFor="checkout-phone" className="mb-1.5 block text-[13px] text-bone-soft">
            휴대폰 번호 <span className="text-bone-faint">(선택)</span>
          </label>
          <input
            id="checkout-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            value={phone}
            onChange={(e) => {
              setPhone(fmt(e.target.value));
              setErr(null);
            }}
            placeholder="010-0000-0000"
            className="w-full rounded-md border border-hairline px-3 py-2.5 text-[15px] text-ink outline-none focus:border-gold"
          />
          <p className="mt-1.5 text-[12px] text-bone-faint">
            {/* ⚠ 「문자로 알려드려요」였다. 문자 발송이 구현돼 있지 않아(발송 라이브러리 0개, 번호는
                저장만 된다) 손님 앞에 빈 약속이 서 있었다 — 2026-09-07 광고 발사 점검에서 잡아 뺐다.
                알림톡·SMS 를 실제로 붙이는 날 이 문장을 되살릴 것. */}
            {err ?? "주문에 문제가 있으면 이 번호로 연락드려요."}
          </p>
        </div>

        <label className="flex cursor-pointer items-start gap-2 text-[13px] text-bone-soft">
          <input
            type="checkbox"
            checked={optIn}
            onChange={(e) => setOptIn(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--gold)]"
          />
          <span>
            <span className="text-bone-faint">(선택)</span> 할인·새 풀이 소식 받기
          </span>
        </label>
      </div>
    </div>
  );
}
