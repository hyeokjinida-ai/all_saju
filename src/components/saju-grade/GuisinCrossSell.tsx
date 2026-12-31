"use client";

// 12/26 이어 팔기 — 사주 등급을 산 손님의 결과지 맨 끝(가족 카드 아래)에서 귀신사주를 권한다(24,900원, 따로 사면 39,900원).
//
// 귀신사주 옷 그대로 — 낡은 장부 종이·먹·붉은 주묵, 할매 반말. 말풍선·매끈 카드·웹툰 컷 없음(사주 등급 옷과 섞지 않는다).
// 「떼 준다」는 말은 쓰지 않는다 — 이 상품이 주는 건 이름·언제부터(붙은 날)·쫓지 말고 부리는 법.
// 귀신 값은 서버가 guisinGhostPublic(원국, 성별)으로 만든 무료 공개 값만 받는다(이름 글자·버릇은 여기 안 온다).
// 값은 서버가 서명한 표(buyerToken)로만 24,900원이 된다 — 표 없이는 정가.
// W70 — 표의 끝은 등급 결제 + 24시간(until). 표가 없으면(지남·결제 시각 모름) 정가 하나만 보이고 줄 그은 값·「등급 보신 분만」은 없다.
//   화면을 열어 둔 채 끝이 지나 누르면 서버가 정가를 알려 오고(PRICE_CHANGED), 카드는 그 자리에서 정가로 바뀐다. 연장 없음.
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { track } from "@/lib/analytics";
import { GUISIN_BUYER_PRICE } from "@/config/saju-grade-checkout";
import { xsellPlaceOf } from "@/config/after-buy";
import type { WealthUpsellInput } from "@/lib/saju/wealth-order";
import type { GuisinGhostPublic } from "@/lib/saju/guisin-ghosts";
import s from "./GuisinCrossSell.module.css";

const CHAPTERS = 10, PAGES = 52, SLUG = "guisin-saju";

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const lines = (t: string) => t.split("\n").map((l, i) => <span key={i} className={s.ln}>{l}</span>);

/** 가린 말 — 흐리게만. 실제 말은 응답에 없어서 뜻 없는 글자를 글자 수만큼 깐다. */
function Hid({ n, label }: { n: number; label: string }) {
  return <><span className={s.hid} aria-hidden="true">{"목마른그림자밤길손".slice(0, Math.max(2, n))}</span><span className={s.srOnly}>{label}</span></>;
}

export function GuisinCrossSell({ ghost, input, productId, regular, offer, email, placement = "grade-result-end" }: {
  ghost: GuisinGhostPublic | null; input: WealthUpsellInput; productId: string; regular: number;
  /** 12/30 자리(등급·재물운 결과지 끝 큰 카드 · 한 줄을 펼친 것). 봄·누름 기록과 주문(구매 장부)에 같이 실린다. */
  placement?: string;
  /** 등급 결제 + 24시간 안일 때만 서버가 만든 표. null = 정가 */
  offer: { token: string; until: string } | null; email: string | null;
}) {
  const router = useRouter();
  const root = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // 서버가 「지났다」고 알려 오면 정가로 바꾼다(다시 누르면 정가 주문).
  const [late, setLate] = useState(false);
  const cheap = !!offer && !late;
  const price = cheap ? GUISIN_BUYER_PRICE : regular;
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      track("guisin_xsell_view", { slug: "saju-grade", value: cheap ? GUISIN_BUYER_PRICE : regular, placement });
    }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  // 처음 보인 값 한 번만 센다
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function buy() {
    if (busy) return;
    setBusy(true);
    setError("");
    track("guisin_xsell_click", { slug: "saju-grade", value: price, placement });
    const time = !input.timeUnknown && input.birthTime ? input.birthTime.slice(0, 5) : null;
    try {
      const response = await fetch("/api/orders/create", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, ...(offer ? { buyerToken: offer.token } : {}), displayedAmount: price, name: (input.name ?? "").trim().slice(0, 50), birthDate: input.birthDate, birthTime: time,
          timeUnknown: !time, gender: input.gender, calendar: input.calendar, concerns: [], ...(email ? { email } : {}),
          ...(xsellPlaceOf(placement) ? { xsellAt: placement } : {}) }),
      });
      const json = await response.json().catch(() => ({}));
      if (response.status === 409 && json.code === "PRICE_CHANGED" && json.amount === regular) {
        setLate(true);
        setError(`24시간이 지나 ${won(regular)}이에요. 이 값으로 보려면 한 번 더 눌러 주세요.`);
        setBusy(false);
        return;
      }
      if (!response.ok || !json.orderId) throw new Error(json.error || "주문을 만들지 못했어요. 다시 눌러 주세요.");
      track("begin_checkout", { slug: SLUG, value: json.amount, currency: "KRW", orderId: json.orderId });
      router.push(`/checkout/${json.orderId}`);
    } catch (e) {
      setError(e instanceof TypeError ? "인터넷이 잠깐 끊겼어요. 한 번만 더 눌러 주세요." : e instanceof Error ? e.message : "다시 눌러 주세요.");
      setBusy(false);
    }
  }

  return (
    <section className={s.root} data-guisin-xsell ref={root} aria-label="같은 사주로 귀신사주 보기">
      <p className={s.seam}><span className={s.mark} aria-hidden="true">鬼</span>같은 사주로 하나 더 · 귀신사주</p>

      <div className={s.scene} aria-hidden="true">
        <Image src="/products/guisin-saju/scene_name_ledger.webp" alt="" fill sizes="(max-width: 430px) 100vw, 430px" />
      </div>
      <p className={s.lead}>
        <span className={s.ln}>사주는 다 봤제.</span>
        {/* 12/30 지니사주(뮤즈 의견): 등급 풀이의 「앞을 막은 사람」과 겹치지 않게 — 귀신은 따로 있는 이야기. 귀신 상품 무료 화면 글(guisin-reveal-talk.ts)은 그대로 */}
        {lines("니한테 붙은 놈은\n아직 못 봤데이.")}
      </p>

      <div className={s.paper}>
        {ghost && (
          <div className={s.who}>
            <div className={s.photo} aria-hidden="true">
              <Image src={ghost.image} alt="" fill sizes="96px" style={{ objectPosition: ghost.frame.pos }} />
            </div>
            <div className={s.whoText}>
              <p className={s.name}>이놈 이름은 <Hid n={ghost.nameLength} label="가린 이름" /></p>
              <p className={s.mutter}>“{ghost.line}” 카는 놈이데이.</p>
            </div>
          </div>
        )}
        {ghost && <p className={s.sting} data-guisin-xsell-sting>{lines(ghost.sting)}</p>}

        <dl className={s.rows}>
          {ghost?.since?.scene && (
            <div className={s.row}>
              <dt>붙은 날</dt>
              <dd>{ghost.since.scene} {ghost.since.lead} <Hid n={5} label="가린 말" /></dd>
            </div>
          )}
          <div className={s.row}>
            <dt>부리는 법</dt>
            <dd>쫓지 말고, 니 일에 부려 먹는 법</dd>
          </div>
        </dl>
      </div>

      <div className={s.offer}>
        <p className={s.noAsk}>생년월일은 다시 안 물어요.<br />방금 본 그 사주로 바로 봐요.</p>
        <p className={s.meta}>귀신사주 {CHAPTERS}편 · {PAGES}장{cheap ? " · 등급 보신 분만" : ""}</p>
        <p className={s.price} data-guisin-xsell-price={cheap ? "buyer" : "regular"}>
          {cheap && <><del>{won(regular)}</del><span className={s.arrow} aria-hidden="true">→</span></>}
          <b>{won(price)}</b>
        </p>
        <button type="button" className={s.buy} data-guisin-xsell-buy onClick={buy} disabled={busy}>
          {busy ? "결제창으로 가는 중…" : <>이놈 이름 들어보기 <span aria-hidden="true">→</span></>}
        </button>
        {error && <p role="alert" className={s.error}>{error}</p>}
        <p className={s.note}>한 번만 결제돼요. 매달 빠져나가지 않습니다.</p>
      </div>
    </section>
  );
}
