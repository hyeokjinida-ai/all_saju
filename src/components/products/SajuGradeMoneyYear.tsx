"use client";

// W41 — 「돈이 크게 붙는 해」 장면(형님 확정 12/23, D:/saju_funnel_1222/만화_W41/돈들어오는해_확정.html).
// 자리: 귀인 이야기가 컷 61·62(「그 사람 얼굴은…」「여기까지가 네 사주 첫 부분이야」)로 끊긴 다음, 잠긴 총평 카드 바로 앞.
//   앞쪽 컷 32 「그게 언제 터지는지는… 아직 안 봤지.」를 여기서 받는다.
// 조건: grade.moneyAhead(유료 4장 세운 표에 「돈이 크게 붙는 해」 꼬리표가 서는 손님, 서버에서 유료와 같은 계산).
//   해·나이의 진짜 값은 화면에 오지 않는다 — 흐린 두 자리는 늘 같은 가짜 숫자이고, 화면 낭독기에는 「가린 해」로 읽힌다.
// 글·버튼 글은 형님 확정 그대로. 버튼은 결제 이동(onBuyClick), 높이 52px 이상.
// 바탕 그림 M2_2(바위가 갈라지고 붉은 실이 끊기며 곳간 문이 열림, 밝기 1.12배를 구워 넣음). 화면에 들어오면 어둠에서 천천히 떠오른다.
// 움직임 줄이기를 켠 휴대폰에서는 멈춘 그림.
// 비율 재기: 이 자리에 닿은 손님마다 grade_money_year(at=slot · money=1|0|na) 한 번, 버튼을 누르면 at=pay. 해 숫자는 안 보낸다.
//   자체 기록(/api/track → analytics_events)에만 남는다 — 메타로는 안 나간다(analytics.ts META_STANDARD 에 없는 이벤트).
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { isKeptView } from "@/lib/saju-grade/free-keep";
import styles from "./SajuGrade.module.css";

/** 흐린 자리에 놓는 가짜 두 자리 — 진짜 해와 상관없이 늘 같다 */
const FAKE_YY = "38";

type Money = 1 | 0 | "na";

function fire(at: "slot" | "pay", money: Money) {
  if (at === "slot" && isKeptView()) return; // 12/31 ① 다시 그린 무료 결과는 자리 닿음을 다시 세지 않는다(누름은 센다)
  const p = { slug: "saju-grade", at, money };
  if (typeof window !== "undefined" && (location.pathname.startsWith("/dev/") || ["localhost", "127.0.0.1"].includes(location.hostname))) {
    console.info("[grade-money-year]", JSON.stringify(p)); // 로컬에선 track() 이 안 나간다 — 화면 검사용
  }
  track("grade_money_year", p);
}

/** 이 자리에 닿았는지 한 번만 알린다. 빨리 넘겨 지나친 경우(이미 화면 위로 올라감)도 닿은 것으로 센다. */
function useReached<T extends Element>(threshold: number, onReach: () => void) {
  const ref = useRef<T>(null);
  const cb = useRef(onReach);
  useEffect(() => { cb.current = onReach; });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { cb.current(); return; }
    const io = new IntersectionObserver(([e]) => {
      if (!e) return;
      if ((e.isIntersecting && e.intersectionRatio >= threshold) || e.boundingClientRect.bottom < 0) { cb.current(); io.disconnect(); }
    }, { threshold: [0, threshold] });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return ref;
}

/** 해가 없는 손님 — 장면 없이 자리 기록만 */
export function SajuGradeMoneyYearSlot({ money }: { money: 0 | "na" }) {
  const sent = useRef(false);
  const ref = useReached<HTMLDivElement>(0, () => { if (!sent.current) { sent.current = true; fire("slot", money); } });
  return <div ref={ref} aria-hidden="true" data-wt-money-slot={String(money)} />;
}

export function SajuGradeMoneyYear({ onBuyClick }: { onBuyClick: () => void }) {
  const [shown, setShown] = useState(false);
  const sent = useRef(false);
  const ref = useReached<HTMLElement>(0.35, () => {
    setShown(true);
    if (!sent.current) { sent.current = true; fire("slot", 1); }
  });
  return (
    <section ref={ref} className={`${styles.wtMoney} ${shown ? styles.wtMoneyShown : ""}`} aria-labelledby="wt-money" data-wt-money-year>
      <Image className={styles.wtMoneyBg} src="/products/saju-grade/webtoon/money/m2.webp" width={1080} height={1755}
        sizes="(max-width: 480px) 100vw, 480px" loading="lazy"
        alt="막고 있던 바위가 갈라지고 붉은 실이 끊어지며, 그 너머로 문 열린 곳간이 보인다" />
      <p className={`${styles.wtMoneyT} ${styles.wtMoneyLead}`}>막힌 길이 열리는 해가 있다</p>
      <p id="wt-money" className={`${styles.wtMoneyT} ${styles.wtMoneyYear}`}>
        20<i role="img" aria-label="가린 해">{FAKE_YY}</i><small>년</small>
      </p>
      <p className={`${styles.wtMoneyT} ${styles.wtMoneyLine}`}>그해, 큰돈이 들어온다</p>
      <p className={`${styles.wtMoneyT} ${styles.wtMoneyCta}`}>
        <button type="button" onClick={() => { fire("pay", 1); onBuyClick(); }} data-webtoon-buy="money-year"
          aria-label="그해를 열어 본다 — 큰돈이 들어오는 해를 전체 풀이에서 보기">
          그해를 열어 본다
        </button>
      </p>
    </section>
  );
}
