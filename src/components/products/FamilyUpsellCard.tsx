"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { GRADE_FAMILY_SET_PRICE, SAJU_GRADE_PRICE, gradeCouponPrice } from "@/config/saju-grade-checkout";
import { GRADE_UPSELL_CATALOG } from "@/lib/saju/grade-upsell";
import { writeStoredCoupon, type StoredGradeCoupon } from "@/lib/saju-grade/coupon-client";
import { FAMILY_VISIT_URL } from "@/lib/saju-grade/family-visit";
import styles from "./FamilyUpsellCard.module.css";

// 유료 등급 결과지 끝 — 자식(가족) 등급도 보기. 12/26 형님 「추가 셀링할 수 있는 요소들 만들어줘」.
// 뮤즈: 자식을 내세우고 · 무료 풀이를 먼저 보여 주고 · 19,900원 · 첫 문장 「자식 앞길은 언제 트일까?」.
// 방금 본 내 값(등급·큰돈 오는 해·조심할 해) 옆에 자식 칸만 흐리게 둔다. 자식 칸 글자는 자리만 채운 것(답이 아니다).
// 쿠폰은 서버가 결과 화면에서 서명해 넘긴 것 — 단추를 누를 때만 이 기기에 넣는다(결제 값은 서버가 토큰으로 다시 정한다).

export type FamilyCoupon = Omit<StoredGradeCoupon, "claimedAt">;
const SLUG = "saju-grade";
const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

export function FamilyUpsellCard({ mine, coupon, placement = "grade-result-end", again = false }: {
  /** turn — W70 2차: 큰돈 오는 해(big) 또는 가장 좋은 흐름이 시작되는 해(「트이는 해」). money-year.ts gradeTurnYear */
  mine: { tier: number | null; turn: { year: number; big: boolean } | null; leakYear: number | null };
  coupon: FamilyCoupon;
  placement?: string;
  /** 가족 풀이의 결과지 끝 — 이번엔 다른 식구를 권한다 */
  again?: boolean;
}) {
  const root = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState(false);

  // 화면에 정말 들어왔을 때 한 번(결과지 끝이라 열자마자 세면 다 본 것으로 잡힌다)
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      track("family_upsell_view", { slug: SLUG, placement, set: coupon.ownWealth ? 1 : 0 });
    }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [placement, coupon.ownWealth]);

  const rows: [string, string, "tier" | "year"][] = [
    ...(mine.tier ? [["등급", `${mine.tier}등급`, "tier"] as [string, string, "tier"]] : []),
    ...(mine.turn ? [[mine.turn.big ? "큰돈 오는 해" : "트이는 해", `${mine.turn.year}년`, "year"] as [string, string, "year"]] : []),
    ...(mine.leakYear ? [["조심할 해", `${mine.leakYear}년`, "year"] as [string, string, "year"]] : []),
  ];

  function go() {
    if (busy) return;
    setBusy(true);
    writeStoredCoupon("family", { ...coupon, claimedAt: Date.now(), at: placement }); // 12/30 받은 자리 — 주문 때 구매 장부에만
    track("family_upsell_click", { slug: SLUG, placement, set: coupon.ownWealth ? 1 : 0 });
    window.location.assign(FAMILY_VISIT_URL);
  }

  return (
    <section ref={root} className={styles.wrap} aria-label="자식 사주 등급 보기" data-family-upsell>
      <div className={styles.scene}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/products/saju-grade/family/gate.webp" alt="닫힌 문 앞에 선 자식을 바라보는 엄마" width={1080} height={1230} loading="lazy" />
        <h2 className={styles.title}>{again ? "다른 식구는" : "자식 앞길은"}<br /><em>언제 트일까?</em></h2>
      </div>

      <div className={styles.body}>
        {rows.length > 0 && (
          <table className={styles.table}>
            <thead><tr><td /><th scope="col">{again ? "방금 본 사람" : "나"}</th><th scope="col" className={styles.kid}>{again ? "다른 식구" : "자식"}</th></tr></thead>
            <tbody>
              {rows.map(([label, value, kind]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{value}</td>
                  <td className={styles.kid}>
                    {kind === "tier"
                      ? <><span className={styles.blur} aria-hidden="true">8</span>등급</>
                      : <>20<span className={styles.blur} aria-hidden="true">88</span>년</>}
                    <span className={styles.srOnly}>아직 가려져 있어요</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <button type="button" className={styles.cta} onClick={go} disabled={busy} data-family-go>
          {busy ? "여는 중…" : again ? "식구 사주 무료로 먼저 보기" : "자식 사주 무료로 먼저 보기"}
        </button>
        <p className={styles.price}>가린 것까지 다 보면 <s>{won(SAJU_GRADE_PRICE)}</s> <b data-family-price>{won(gradeCouponPrice("family"))}</b></p>
        {coupon.ownWealth && <p className={styles.set} data-family-set>내 재물운까지 세트로 <s>{won(gradeCouponPrice("family") + GRADE_UPSELL_CATALOG.wealth.price)}</s> <b>{won(GRADE_FAMILY_SET_PRICE)}</b></p>}
        <p className={styles.note}>풀이 보신 분 가족만 이 값이에요<br />남편·며느리·사위도 볼 수 있어요</p>
      </div>
    </section>
  );
}
