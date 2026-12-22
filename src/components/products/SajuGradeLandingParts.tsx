"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { businessInfo, siteConfig } from "@/config/site";
import styles from "./SajuGrade.module.css";

// 히어로 영상: 원본 hero_v9_loop_v2.mp4(1080p·10.67MB)를 720p·H.264·1.69MB로 다시 뽑은 판(소리 없음).
// 포스터는 그 첫 프레임(21KB)이라 느린 망에서도 첫 화면이 바로 차고, 재생이 시작돼도 그림이 튀지 않는다.
const HERO_VIDEO = "/products/saju-grade/hero_v9_loop_v2_720.mp4";
const HERO_POSTER = "/products/saju-grade/hero_v9_loop_v2_720.webp";

/** autoPlay 는 preload 를 무시하고 곧바로 영상을 받는다. 그래서 영상 주소는 페이지 로드(=버튼이 눌리는 시점) 뒤에 단다.
 *  그 전까지는 포스터만 보인다 — 느린 망에서 영상이 첫 화면 JS 와 대역을 다투지 않게(W11b). */
function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (document.readyState === "complete") { setSrc(HERO_VIDEO); return; }
    const on = () => setSrc(HERO_VIDEO);
    window.addEventListener("load", on, { once: true });
    return () => window.removeEventListener("load", on);
  }, []);
  useEffect(() => {
    if (src) void ref.current?.play().catch(() => { /* 저전력 모드 등 자동재생이 막히면 포스터로 둔다 */ });
  }, [src]);
  return <video ref={ref} src={src} poster={HERO_POSTER}
    autoPlay muted loop playsInline preload="metadata" aria-hidden="true" className={styles.heroMedia} />;
}

/** 첫 화면 — 천기문 랜딩 첫 화면 순서(한자 로고 → 한 줄 → 희소성 질문 → 상위 % → 버튼). 문구·4.2%는 원래 것 그대로. */
export function SajuGradeHero({ onStart }: { onStart: () => void }) {
  return <header id="grade-hero" className={styles.hero}>
    <HeroVideo />
    <p className={`font-myeongjo ${styles.heroSeal}`} aria-label="명운록">
      <span aria-hidden="true">命</span><span aria-hidden="true">運</span><span aria-hidden="true">錄</span>
    </p>
    <div className={styles.heroSpace} aria-hidden="true" />
    <div className={styles.heroCenter}>
      <h1 className={`font-myeongjo ${styles.heroTitle}`}>하늘이 점지한<br />귀한 사주를 찾습니다</h1>
      <p className={styles.heroSub}>내 사주는 몇 % 안에 들까요?</p>
    </div>
    <div className={styles.heroSpace} aria-hidden="true" />
    <div className={styles.heroCtaBlock}>
      <p className={styles.heroRank}>전체 사주 중 상위 <strong>4.2%</strong> 안에 드는 사주가 나옵니다</p>
      <button type="button" className={styles.cta} data-grade-hero-cta onClick={onStart}>
        내 사주 등급 바로 확인하기 <span aria-hidden="true">→</span>
      </button>
      <p className={styles.caption}>회원가입 없이 30초면 확인</p>
    </div>
  </header>;
}

// 첫 화면 아래 「열람 숫자 + 지금 보는 분들」 — 천기문 랜딩(saju-v9)의 소셜 프루프 자리(2026-12-22 형님 지시).
// 숫자 처리는 지금 코드의 방식(귀신사주 GUISIN_SAMPLE · 결제 화면 「지금 10명」)을 그대로 따른다:
// 화면에 박아 둔 고정값이고, 천기문처럼 몇 초마다 올라가게 만들지 않았다. 값은 이 표 한 곳에서만 바꾼다.
export const GRADE_LIVE = {
  now: 37,
  today: 612,
  total: 48215,
  rows: [
    { name: "김○현", type: "자산가형", perThousand: 4 },
    { name: "이○진", type: "대기만성형", perThousand: 6 },
    { name: "박○우", type: "전략가형", perThousand: 3 },
    { name: "최○아", type: "숨은보석형", perThousand: 5 },
    { name: "정○민", type: "천하대부형", perThousand: 2 },
    { name: "강○희", type: "개척자형", perThousand: 7 },
    { name: "조○서", type: "반전잠재형", perThousand: 5 },
    { name: "윤○호", type: "자산가형", perThousand: 3 },
    { name: "장○은", type: "전략가형", perThousand: 6 },
    { name: "임○수", type: "숨은보석형", perThousand: 4 },
    { name: "한○결", type: "개척자형", perThousand: 2 },
    { name: "오○나", type: "대기만성형", perThousand: 7 },
  ],
} as const;

const count = (n: number) => n.toLocaleString("ko-KR");

export function SajuGradeLiveBoard() {
  return <section className={styles.liveBoard} aria-label="지금 등급을 확인하고 있는 분들" data-grade-live>
    <div className={styles.liveStats}>
      {([[GRADE_LIVE.now, "지금 열람 중", true], [GRADE_LIVE.today, "오늘 열람", false], [GRADE_LIVE.total, "누적 열람", false]] as const).map(([n, label, live]) =>
        <div key={label} className={styles.liveStat}>
          <strong className={live ? styles.liveStatNow : undefined}>{count(n)}</strong>
          <span>{label}</span>
        </div>)}
    </div>
    <p className={styles.liveBadge}><span className={styles.liveGreen} aria-hidden="true" />지금 등급을 확인하고 있는 분들</p>
    <ul className={styles.liveList}>
      {GRADE_LIVE.rows.map(row =>
        <li key={row.name} className={styles.liveItem}>
          <span className={styles.liveAvatar} aria-hidden="true">{row.name}</span>
          <span className={styles.liveWho}>{row.name}</span>
          <span className={styles.liveType}>{row.type}</span>
          <span className={row.perThousand <= 4 ? styles.liveRare : styles.liveCommon}>천 명 중 {row.perThousand}명</span>
          <span className={styles.liveNow}><span className={styles.liveGreen} aria-hidden="true" />보는 중</span>
        </li>)}
    </ul>
  </section>;
}

/** 천기문 하단처럼 짧은 한 줄 + 접힌 사업자 정보. 사이트 공용 푸터는 이 랜딩에서 숨겨져 있다(CSS). */
export function SajuGradeLandingFooter() {
  return <footer className={styles.landFoot}>
    <p className={styles.landFootCopy}>© {new Date().getFullYear()} {siteConfig.name}</p>
    <details className={styles.landFootInfo}>
      <summary>사업자 정보 펼치기</summary>
      <p>{businessInfo.companyName} · 대표 {businessInfo.representative}</p>
      <p>사업자등록번호 {businessInfo.businessNumber} · 통신판매업 {businessInfo.mailOrderNumber}</p>
      <p>{businessInfo.address}</p>
      <p>고객센터 {businessInfo.email}{businessInfo.phone ? ` · ${businessInfo.phone}` : ""}</p>
    </details>
    <nav className={styles.landFootLinks} aria-label="약관">
      <Link href="/legal/terms">이용약관</Link>
      <Link href="/legal/privacy">개인정보처리방침</Link>
      <Link href="/legal/refund-policy">환불정책</Link>
    </nav>
  </footer>;
}
