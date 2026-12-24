import Link from "next/link";
import styles from "./WealthUpsellCard.module.css";

// W63 — 결제 화면에서 「재물운 같이 보기」를 체크하고 산 손님(등급 묶음 주문)에게 재물운 추가 판매 카드 대신 보이는 카드.
// 같은 자리(대기 화면 · 결과지 5장 뒤 · 결과지 끝)에 들어가고, 결제 없이 재물운 결과지로 바로 간다.
// 결과지 5장 뒤 자리는 GradeMidUpsell 이 placement·variant 를 바꿔 끼운다(variant="mid" = 짧은 판).
// resultId 가 없으면 아직 재물운을 만드는 중 — 단추 대신 짧은 안내(자동 복구가 채우면 다음에 열 때 단추가 생긴다).
export function WealthOwnedCard({ resultId, placement = "grade-result-end", variant = "full", waiting = false }: {
  /** 재물운 결과지 id(같은 주문의 saju-grade-wealth 행). 없으면 만드는 중 */
  resultId?: string | null;
  placement?: string;
  variant?: "full" | "mid";
  /** 대기 화면에서 등급 풀이가 아직 안 나온 동안 — 「등급 다음에 열려」 */
  waiting?: boolean;
}) {
  const mid = variant === "mid";
  return (
    <section className={`${styles.wrap} ${mid ? styles.wrapMid : ""}`} aria-label="같이 받은 재물운 사주" data-wealth-owned={placement} data-wealth-owned-ready={resultId ? "1" : "0"}>
      <p className={`${styles.serif} ${styles.eyebrow}`}>— 同 封 · 財 運 —</p>
      <p className={styles.bubble}>
        재물운 8부도 같이 받았어.
        <br />
        돈 들어오는 달, 새는 달까지 적어 뒀어.
      </p>
      <div className={styles.card}>
        {!mid && <span className={`${styles.serif} ${styles.seal}`}>財</span>}
        <p className={`${styles.serif} ${styles.name}`}>재물운 사주 · 8부</p>
        <p className={styles.meta}>결제할 때 같이 받음 · 따로 결제 없음</p>
        {resultId ? (
          <Link href={`/results/${resultId}`} className={styles.cta} data-wealth-open style={{ textDecoration: "none" }}>
            재물운 보기 →
          </Link>
        ) : (
          <p className={styles.star} data-wealth-making>
            {waiting ? "등급 풀이가 나오면 바로 이어서 열려." : "재물운 8부를 마무리하는 중이야. 조금 뒤 이 화면을 다시 열면 [재물운 보기]가 생겨."}
          </p>
        )}
      </div>
      <p className={styles.note}>{mid ? "6장은 바로 아래에서 이어져." : "같은 원국으로 풀었어요 · 언제든 다시 열려요"}</p>
    </section>
  );
}
