import styles from "./SajuGrade.module.css";

/** 꼬리 있는 말풍선 — 도사 쪽(가운데)을 향해 컷 안쪽 위/아래로 꼬리가 붙는다.
 *  운영 웹툰(SajuGradeWebtoon)과 마음 구간 만화(SajuGradeManga)가 같이 쓴다(W41 — 새 풍선 모양을 만들지 않는다). */
export function WtBubbleTail() {
  return (
    <svg className={styles.wtBubbleTail} viewBox="0 0 24 14" aria-hidden="true" focusable="false">
      <path d="M2 0 C7 1.5 10 7 12 13 C14 7 17 1.8 22 0 Z" fill="#FFFDF7" />
      <path d="M2 0 C7 1.5 10 7 12 13 C14 7 17 1.8 22 0" fill="none" stroke="#1A1410" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
