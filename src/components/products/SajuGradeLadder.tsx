import { SAJU_GRADE_LADDER } from "@/lib/saju/grade";
import styles from "./SajuGrade.module.css";

export function SajuGradeLadder({ mine }: { mine?: number }) {
  return (
    <ol className={styles.ladder} aria-label="1등급 용부터 7등급 메기까지 사주 등급 계단">
      {SAJU_GRADE_LADDER.map((r, i) => (
        <li key={r.tier} className={styles.rung} style={{ minHeight: 218 - i * 15 }}
          data-tone={i < 2 ? "gold" : i < 4 ? "brass" : "silver"}
          aria-current={mine === r.tier ? "step" : undefined}>
          {mine === r.tier && <span className="mb-1 block text-[9px] font-bold">내 자리</span>}
          <span className={`font-brush ${styles.rungGlyph}`} aria-hidden="true">{r.hanja}</span>
          <strong className={styles.rungText}>{r.tier}등급</strong>
          <span className={styles.rungText}>{r.animal}</span>
          <span className={styles.rungRank}>상위 {r.rankPercent}%</span>
        </li>
      ))}
    </ol>
  );
}
