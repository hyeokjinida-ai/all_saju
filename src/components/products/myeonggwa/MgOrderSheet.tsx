"use client";

// 명과학 주문서(12/28) — 한 화면에 생년월일 · 시간(모름) · 양력/음력 · 성별 · 이름(선택) → 결제수단.
// 주문은 공용 /api/orders/create, 결제는 토스 자체창(귀신사주 결제 시트 payGuisinSheet 와 같은 길), 승인·기다림·결과지는 /checkout/success 기존 길.
// 토스 자체창이 준비 안 된 곳(directPay=false)은 주문만 만들고 기존 결제 화면(/checkout/[orderId])으로 넘긴다.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { mgListPrice, mgPickTag, type MgVolumeKey } from "@/config/myeonggwa";
import { track } from "@/lib/analytics";
import { readMgPrefill } from "@/lib/mg-prefill";
import { MG_FUNNEL_SLUG } from "@/lib/funnel-points";
import { funnel, funnelPay } from "@/lib/funnel-track";
import { fetchOrderWithDiagnostics } from "@/lib/order-create-diagnostics";
import { checkoutFailureCode, checkoutFailureMessage, checkoutFailUrl, isCheckoutCancellation, safeCheckoutTrack } from "@/lib/checkout-recovery";
import { LAST_ORDER_SLUG_KEY } from "@/components/checkout/TossWidget";
import { EasyPayButtons, easyPayCard, type PayMethodId } from "@/components/checkout/PayMethods";
import styles from "./MgProductPage.module.css";

type Pack = { slug: string; name: string; count: number; price: number };
type Field = "birth" | "time" | "gender";

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/** 8자리 → YYYY-MM-DD. 달력에 없는 날·1930년 전·올해 뒤는 ""(SajuGradePay 바로결제 칸과 같은 규칙). */
function birthFromDigits(d: string) {
  if (d.length !== 8) return "";
  const y = +d.slice(0, 4), m = +d.slice(4, 6), day = +d.slice(6, 8);
  if (y < 1930 || y > new Date().getFullYear()) return "";
  const dt = new Date(y, m - 1, day);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== day) return "";
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
}

export function MgOrderSheet({ pack, chosen, packId, directPay, onClose, onChangePack }: {
  pack: Pack;
  chosen: MgVolumeKey[];
  /** 운영 DB 의 그 묶음 상품 id — 없으면(아직 상품이 안 올라감) 주문을 막는다 */
  packId: string | null;
  directPay: boolean;
  onClose: (how: "x" | "dim" | "esc") => void;
  onChangePack: () => void;
}) {
  const router = useRouter();
  const [digits, setDigits] = useState("");
  const [time, setTime] = useState("");
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [calendar, setCalendar] = useState<"solar" | "lunar">("solar");
  const [gender, setGender] = useState<"female" | "male" | "">("");
  const [name, setName] = useState("");
  const [err, setErr] = useState<Partial<Record<Field, string>>>({});
  const [paying, setPaying] = useState(false);
  const [method, setMethod] = useState<PayMethodId | null>(null);
  const lock = useRef(false);
  const orderRef = useRef<{ orderId: string; amount: number; input: string } | null>(null);
  const birthRef = useRef<HTMLInputElement | null>(null);
  const timeRef = useRef<HTMLInputElement | null>(null);
  const genderRef = useRef<HTMLDivElement | null>(null);
  const saved = mgListPrice(pack.count) - pack.price;
  const orderName = pack.name.startsWith("명운록") ? pack.name : `명운록 ${pack.name}`;

  // 사주 등급 결과지 카드에서 온 손님은 생년월일을 채운 채 연다(고칠 수 있다)
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const p = readMgPrefill();
    if (!p) return;
    const t = !p.timeUnknown && p.birthTime ? p.birthTime.slice(0, 5) : "";
    setDigits(p.birthDate.replace(/-/g, ""));
    setTime(t);
    setTimeUnknown(!t);
    setCalendar(p.calendar === "lunar" ? "lunar" : "solar");
    setGender(p.gender);
    setName(p.name ?? "");
    setFilled(true);
  }, []);

  // 열린 동안 뒤 화면이 같이 굴러가지 않게, Esc 로 닫기
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeRef.current("esc"); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, []);

  function check(): { ok: true; body: Record<string, unknown> } | { ok: false } {
    const next: Partial<Record<Field, string>> = {};
    const birthDate = birthFromDigits(digits);
    if (!birthDate) next.birth = digits.length < 8 ? "생년월일 8자리를 적어 주세요. 예) 19750315" : "있는 날짜인지 한 번 더 봐 주세요.";
    if (!timeUnknown && !/^\d{2}:\d{2}$/.test(time)) next.time = "태어난 시간을 적거나 「시간 모름」을 눌러 주세요.";
    if (!gender) next.gender = "성별을 골라 주세요.";
    setErr(next);
    const first = (["birth", "time", "gender"] as Field[]).find((f) => next[f]);
    if (first) {
      funnel("funnel_block", MG_FUNNEL_SLUG, { field: first, code: first === "birth" && digits.length === 8 ? "invalid" : "empty", n: 1 });
      ({ birth: birthRef, time: timeRef, gender: genderRef } as const)[first].current?.scrollIntoView({ block: "center", behavior: "smooth" });
      return { ok: false };
    }
    return {
      ok: true,
      body: {
        name: name.trim() || undefined,
        birthDate,
        birthTime: timeUnknown ? null : time,
        timeUnknown,
        gender,
        calendar,
        concerns: [mgPickTag(chosen)],
      },
    };
  }

  async function pay(methodId: PayMethodId | null) {
    if (lock.current) return;
    const checked = check();
    if (!checked.ok) return;
    if (!packId) {
      funnelPay("order_fail", { code: "no_product", method: methodId ?? undefined }, MG_FUNNEL_SLUG);
      toast.error("지금은 이 구성을 받을 수 없어요. 잠시 뒤 다시 눌러 주세요.");
      return;
    }
    lock.current = true;
    setPaying(true);
    setMethod(methodId);
    let stage: "order" | "sdk" | "request" = "order";
    let orderId: string | undefined;
    try {
      // 창을 닫고 다른 수단을 누르면 같은 주문을 다시 쓴다. 입력·묶음을 바꿨으면 새로 만든다.
      const input = JSON.stringify({ packId, ...checked.body });
      let order = orderRef.current;
      if (!order || order.input !== input) {
        const json = await fetchOrderWithDiagnostics({
          slug: pack.slug,
          displayedAmount: pack.price,
          member: false,
          track,
          request: () => fetch("/api/orders/create", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId: packId, displayedAmount: pack.price, ...checked.body }),
          }),
        });
        if (!json.ok) {
          funnelPay("order_fail", { code: (json.code ?? "error").slice(0, 60), method: methodId ?? undefined }, MG_FUNNEL_SLUG);
          if (json.code === "PRICE_CHANGED") router.refresh();
          throw new Error(json.error ?? "주문을 만들지 못했어요. 한 번만 더 눌러 주세요.");
        }
        try { track("begin_checkout", { slug: pack.slug, value: json.amount, currency: "KRW", orderId: json.orderId }); } catch { /* noop */ }
        funnelPay("order", { method: methodId ?? undefined }, MG_FUNNEL_SLUG);
        order = { orderId: json.orderId, amount: json.amount, input };
        orderRef.current = order;
      }
      orderId = order.orderId;
      // 결제 뒤 기다림 화면이 상품을 알아보는 표(서버 조회가 실패했을 때만 쓰인다)
      try { sessionStorage.setItem(LAST_ORDER_SLUG_KEY, pack.slug); } catch { /* noop */ }
      if (!directPay || !methodId) {
        // 토스 자체창이 없는 곳 — 기존 결제 화면으로
        router.push(`/checkout/${orderId}`);
        return;
      }
      safeCheckoutTrack(track, "checkout_method_select", { orderId, method: methodId, checkout_mode: "direct" });
      safeCheckoutTrack(track, "checkout_pay_click", { orderId, amount: order.amount, method: methodId, ready: true, checkout_mode: "direct" });
      stage = "sdk";
      const { loadPayment } = await import("@/lib/toss/client");
      const payment = await loadPayment(`guest_${orderId}`);
      const origin = window.location.origin;
      stage = "request";
      safeCheckoutTrack(track, "checkout_pay_request", { orderId, method: methodId, variant: "direct", checkout_mode: "direct" });
      await payment.requestPayment({
        method: "CARD",
        amount: { currency: "KRW", value: order.amount },
        orderId,
        orderName,
        successUrl: `${origin}/checkout/success`,
        failUrl: checkoutFailUrl(origin, orderId, "direct"),
        card: easyPayCard(methodId),
      });
    } catch (e) {
      if (stage === "order") {
        toast.error(e instanceof Error ? e.message : "주문을 만들지 못했어요. 한 번만 더 눌러 주세요.");
      } else {
        const code = checkoutFailureCode(e);
        funnelPay("return", { code, method: methodId ?? undefined }, MG_FUNNEL_SLUG);
        // 손님이 창을 닫은 건 오류가 아니다 — 기록만 남기고 단추는 바로 다시 눌린다
        if (isCheckoutCancellation(code)) {
          safeCheckoutTrack(track, "checkout_pay_cancel", { orderId, method: methodId ?? undefined, checkout_mode: "direct" });
        } else {
          safeCheckoutTrack(track, "checkout_pay_error", { orderId, method: methodId ?? undefined, code, stage, checkout_mode: "direct" });
          toast.error(checkoutFailureMessage(code));
        }
      }
    } finally {
      lock.current = false;
      setPaying(false);
      setMethod(null);
    }
  }

  const clear = (f: Field) => setErr((cur) => (cur[f] ? { ...cur, [f]: undefined } : cur));

  return (
    <div className={styles.sheetWrap} role="dialog" aria-modal="true" aria-labelledby="mg-sheet-title" data-mg-sheet>
      <button type="button" className={styles.sheetDim} aria-label="주문서 닫기" onClick={() => onClose("dim")} />
      <div className={styles.sheet}>
        <button type="button" className={styles.sheetX} aria-label="닫기" onClick={() => onClose("x")}>×</button>
        <h2 id="mg-sheet-title" className={`font-serif-kr ${styles.sheetTitle}`}>주 문 서</h2>
        {pack.count > 1 && (
          <p className={styles.sheetStrip}>낱권으로 받는 것보다 <b>{won(saved)}</b> 덜 냅니다</p>
        )}

        <p className={styles.sheetLabel}>고르신 구성</p>
        <div className={styles.sheetPack}>
          <div>
            <p className={`font-serif-kr ${styles.sheetPackName}`}>{pack.name}</p>
            <p className={styles.sheetPackPicks}>{chosen.length >= 10 ? "열 가지 운 모두" : chosen.join(" · ")}</p>
            <p className={styles.sheetPackSub}>한 권은 운 한 가지를 풀어 쓴 글입니다</p>
          </div>
          <div className={styles.sheetPackPrice}>
            <b className="font-serif-kr">{won(pack.price)}</b>
            {pack.count > 1 && <s>{won(mgListPrice(pack.count))}</s>}
          </div>
        </div>
        <button type="button" className={styles.sheetChange} onClick={onChangePack}>다른 묶음으로 바꾸기 ›</button>

        <p className={styles.sheetLabel}>태어난 날</p>
        {filled && <p className={styles.sheetPackSub} data-mg-filled>사주 등급에서 보신 그대로 채워 두었습니다. 맞으면 바로 결제하시면 됩니다.</p>}
        <label className={styles.field}>
          <span className={styles.fieldName}>생년월일</span>
          <input ref={birthRef} className={styles.input} inputMode="numeric" autoComplete="bday" placeholder="예) 19750315" maxLength={8}
            value={digits} aria-invalid={!!err.birth} data-mg-input="birth"
            onChange={(e) => { setDigits(e.target.value.replace(/\D/g, "").slice(0, 8)); clear("birth"); }} />
        </label>
        <div className={styles.seg} role="radiogroup" aria-label="양력 음력">
          {(["solar", "lunar"] as const).map((c) => (
            <button key={c} type="button" role="radio" aria-checked={calendar === c} data-mg-cal={c}
              className={`${styles.segBtn} ${calendar === c ? styles.segOn : ""}`} onClick={() => setCalendar(c)}>
              {c === "solar" ? "양력" : "음력"}
            </button>
          ))}
        </div>
        {err.birth && <p role="alert" className={styles.fieldErr}>{err.birth}</p>}

        <label className={styles.field}>
          <span className={styles.fieldName}>태어난 시간</span>
          <input ref={timeRef} className={styles.input} type="time" value={timeUnknown ? "" : time} disabled={timeUnknown}
            aria-invalid={!!err.time} data-mg-input="time" onChange={(e) => { setTime(e.target.value); clear("time"); }} />
        </label>
        <button type="button" aria-pressed={timeUnknown} data-mg-input="time-unknown"
          className={`${styles.unknown} ${timeUnknown ? styles.unknownOn : ""}`}
          onClick={() => { setTimeUnknown((v) => !v); clear("time"); }}>
          <span className={styles.box} aria-hidden>{timeUnknown ? "✓" : ""}</span>시간 모름
        </button>
        {err.time && <p role="alert" className={styles.fieldErr}>{err.time}</p>}

        <div ref={genderRef} className={styles.field}>
          <span className={styles.fieldName}>성별</span>
          <div className={styles.seg} role="radiogroup" aria-label="성별">
            {(["female", "male"] as const).map((g) => (
              <button key={g} type="button" role="radio" aria-checked={gender === g} data-mg-gender={g}
                className={`${styles.segBtn} ${gender === g ? styles.segOn : ""}`} onClick={() => { setGender(g); clear("gender"); }}>
                {g === "female" ? "여성" : "남성"}
              </button>
            ))}
          </div>
        </div>
        {err.gender && <p role="alert" className={styles.fieldErr}>{err.gender}</p>}

        <label className={styles.field}>
          <span className={styles.fieldName}>이름 <em>(선택)</em></span>
          <input className={styles.input} autoComplete="name" maxLength={20} placeholder="글에 부를 이름" value={name}
            data-mg-input="name" onChange={(e) => setName(e.target.value)} />
        </label>

        <p className={styles.sheetLabel}>결제</p>
        {directPay ? (
          <EasyPayButtons tone="grade" amount={pack.price} paying={paying} method={method} onPay={(m) => void pay(m)} />
        ) : (
          <button type="button" className={`font-serif-kr ${styles.cta}`} disabled={paying} onClick={() => void pay(null)} data-mg-pay="page">
            {paying ? "주문을 만드는 중…" : `${won(pack.price)} 결제하고 명운록 받기`}
          </button>
        )}
        <p className={styles.terms}>결제하면 바로 쓰기 시작합니다 · 받으신 뒤 7일 안에 말씀하시면 전액 돌려드립니다.</p>
      </div>
    </div>
  );
}
