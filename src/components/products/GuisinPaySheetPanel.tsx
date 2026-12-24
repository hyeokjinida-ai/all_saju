"use client";

// W56 — 귀신사주 결제 시트(비회원 · 토스 자체창). 12/23 광고 g01 손님이 「이어서 보기」를 누르고 이메일 칸도 안 누른 채 멈췄다 —
// 예전 시트는 이메일 칸과 「39,900원 결제하고 이어서 보기」 하나뿐이라 카카오페이가 되는지 안 보였다.
// 그래서 등급 결제의 간편결제 단추(EasyPayButtons, 귀신 결 「ledger」)를 그대로 쓴다: 카카오페이 크게 → 네이버페이·토스페이·카드.
// 한 화면(390×664)에 값 · 「이 화면에서 바로 열려요」 · 수단 넷이 다 보인다. 이메일은 결제 뒤 대기 화면에서 받는다(12/23 형님).
// 결은 낡은 장부 · 먹 · 붉은 주묵(GuisinSaju.module.css 토큰). 말풍선·매끈한 카드·등급의 색과 말은 쓰지 않는다.
// 주문·결제·기록은 부르는 쪽(SajuWizard payGuisinSheet)이 한다 — 여기는 그리기만.
import Image from "next/image";
import Link from "next/link";
import { EasyPayButtons, type PayMethodId } from "@/components/checkout/PayMethods";
import { TrustStrip } from "@/components/saju/TrustStrip";
import { formatKRW } from "@/lib/utils";
import styles from "./GuisinSaju.module.css";

// 12/24 — 가격보다 먼저 「뭘 알게 되나」 세 줄(이름 · 붙은 날 · 부리는 법). 앞은 읽히고 뒤만 흐리게 한다.
// 흐린 글자는 채움말이다. 진짜 답은 화면에 싣지 않는다(이름 글자 수·붙은 날 앞부분은 무료 결과에 이미 나온 값).
const NAME_FILL = "가려둔이름";
const Blur = ({ text }: { text: string }) => <i className={styles.payBlur} data-lock-mask aria-label="가린 말">{text}</i>;

export function GuisinPaySheetPanel({
  ghost,
  price,
  compareAtPrice,
  paying,
  method,
  onPay,
}: {
  ghost: { nameLength: number; particle: string; since: { lead: string; short?: string } } | null;
  price: number;
  compareAtPrice: number;
  paying: boolean;
  method: PayMethodId | null;
  onPay: (methodId: PayMethodId) => void;
}) {
  return (
    <div className={styles.payPanel} data-guisin-pay-sheet>
      <div className={styles.payHalmae}>
        <span className={styles.payHalmaeFace}>
          <Image src="/products/guisin-saju/halmae.webp" alt="안도순 할머니의 흑백 초상" fill sizes="56px" className={styles.portraitSmImg} />
        </span>
        <p className={`font-myeongjo ${styles.payHalmaeSay}`}>그놈 이름부터 불러 주꾸마.</p>
      </div>

      <ul className={`font-myeongjo ${styles.payLocks}`} data-guisin-pay-locks>
        <li><b>그놈 이름</b><span><Blur text={NAME_FILL.slice(0, Math.max(2, ghost?.nameLength ?? 2))} />{ghost ? `${ghost.particle} 카는 놈` : ""}</span></li>
        {ghost?.since.lead && <li><b>언제 붙었나</b><span>{ghost.since.short ?? ghost.since.lead} <Blur text="그때부터데이" /></span></li>}
        <li><b>부리는 법</b><span>쫓지 말고 <Blur text="이래 하믄 된데이" /></span></li>
      </ul>

      <div className={styles.payLedger}>
        <p className={styles.payLedgerItem}>
          총 10편 52장 · 대면 1회 <del>{formatKRW(compareAtPrice)}</del>
        </p>
        <p className={`font-myeongjo ${styles.payLedgerPrice}`} data-guisin-pay-price>{formatKRW(price)}</p>
      </div>

      <p className={styles.payOpenNote} data-guisin-sheet-open-note>결제하면 이 화면에서 바로 열려요</p>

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
