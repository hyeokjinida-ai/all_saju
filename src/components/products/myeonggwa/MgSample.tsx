// 「지나온 해 맞혀 보기」 실제 풀이 견본(12/29) — 첫 그림 바로 아래, 묶음 고르기 위.
// 모양은 v1.6 긴 설명의 「리포트 안쪽 미리 보기」 카드(s08) 그대로: 먹 바탕 · 금 머리글 · 한지 카드 · 붉은 해 숫자 · 명조/고딕.
import { MG_SAMPLE } from "./mg-content";
import styles from "./MgProductPage.module.css";

export function MgSample() {
  const s = MG_SAMPLE;
  return (
    <section className={styles.sample} aria-labelledby="mg-sample-title" data-mg-sample>
      <p className={styles.sampleEyebrow}>실제 풀이 견본</p>
      <h2 id="mg-sample-title" className={`font-serif-kr ${styles.goldTitle} ${styles.sampleTitle}`}>지나온 해 맞혀 보기</h2>
      <div className={styles.sampleCard}>
        <div className={styles.sampleHead}>
          <span>{s.chapter}</span>
          <span className={styles.sampleWho}>{s.who}</span>
        </div>
        <h3 className={`font-serif-kr ${styles.sampleH3}`}>{s.title}</h3>
        <ol className={styles.sampleYears}>
          {s.years.map((y) => (
            <li key={y.year}>
              <p className={styles.sampleYear}><b className="font-serif-kr">{y.year}년</b><span>{y.age}세</span></p>
              <p className={styles.sampleLine}>{y.line}</p>
              <p className={styles.sampleMarkLine}><mark className={styles.sampleMark}>{y.mark}</mark></p>
            </li>
          ))}
        </ol>
        <p className={`font-serif-kr ${styles.sampleClose}`}>{s.close}</p>
        <p className={styles.sampleNext}><span aria-hidden>↓</span> {s.next}</p>
      </div>
      <p className={styles.sampleNote}>{s.note}</p>
    </section>
  );
}
