import styles from "./WealthUpsellCard.module.css";
import { WealthOwnedLink } from "./WealthOwnedLink";

// W63 — 결제 화면에서 「재물운 같이 보기」를 체크하고 산 손님(등급 묶음 주문)에게 재물운 추가 판매 카드 대신 보이는 카드.
// 같은 자리(대기 화면 · 결과지 5장 뒤 · 결과지 끝)에 들어가고, 결제 없이 재물운 결과지로 바로 간다.
// 결과지 5장 뒤 자리는 GradeMidUpsell 이 placement·variant 를 바꿔 끼운다(variant="mid" = 짧은 판).
// resultId 가 없으면 아직 재물운을 만드는 중(등급을 먼저 열고 재물운은 뒤에서 이어서 만든다) — 단추 자리에 「지금 이어서 풀고 있어」,
// gradeResultId 가 있으면 몇 초마다 물어 다 되면 그 자리에서 「재물운 보기」로 바뀐다(WealthOwnedLink).
export function WealthOwnedCard({ resultId, gradeResultId = null, placement = "grade-result-end", variant = "full", waiting = false, own = false, bought = false }: {
  /** 재물운을 따로 샀던 손님 — 「같이 받음」이라고 하지 않는다 */
  bought?: boolean;
  /** 12/26 세트 — 풀이 주인(가족)이 아니라 산 손님의 재물운 */
  own?: boolean;
  /** 재물운 결과지 id(같은 주문의 saju-grade-wealth 행). 없으면 만드는 중 */
  resultId?: string | null;
  /** 같은 주문의 등급 결과지 id — 재물운이 생겼는지 물을 때 쓴다 */
  gradeResultId?: string | null;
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
        {bought ? "재물운 8부는 벌써 받았지?" : own ? "네 재물운 8부도 같이 받았어." : "재물운 8부도 같이 받았어."}
        <br />
        돈 들어오는 달, 새는 달까지 적어 뒀어.
      </p>
      <div className={styles.card}>
        {!mid && <span className={`${styles.serif} ${styles.seal}`}>財</span>}
        <p className={`${styles.serif} ${styles.name}`}>재물운 사주 · 8부</p>
        <p className={styles.meta}>{bought ? "이미 받은 풀이 · 다시 결제 없음" : "결제할 때 같이 받음 · 따로 결제 없음"}</p>
        <WealthOwnedLink resultId={resultId} gradeResultId={gradeResultId} waiting={waiting} />
      </div>
      <p className={styles.note}>{mid ? "6장은 바로 아래에서 이어져." : own ? "손님 사주로 풀었어요 · 언제든 다시 열려요" : "같은 원국으로 풀었어요 · 언제든 다시 열려요"}</p>
    </section>
  );
}
