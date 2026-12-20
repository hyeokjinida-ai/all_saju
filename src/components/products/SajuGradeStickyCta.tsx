"use client";

import { useEffect, useState } from "react";
import styles from "./SajuGrade.module.css";

export function SajuGradeStickyCta() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const hero = document.getElementById("grade-hero");
    const start = document.getElementById("start");
    if (!hero || !start) return;
    const observer = new IntersectionObserver(() => {
      // 입력 이후에는 랜딩 CTA가 결제바 위에 다시 나타나지 않는다.
      setVisible(hero.getBoundingClientRect().bottom <= 65 && start.getBoundingClientRect().top > window.innerHeight);
    }, { rootMargin: "-65px 0px 0px", threshold: 0 });
    observer.observe(hero);
    observer.observe(start);
    return () => observer.disconnect();
  }, []);
  if (!visible) return null;
  return <aside className={`world-sangun ${styles.sticky}`} aria-label="무료 등급 확인 바로가기">
    <a href="#start" className={styles.cta}>무료로 사주등급 확인하기 <span aria-hidden="true">→</span></a>
  </aside>;
}
