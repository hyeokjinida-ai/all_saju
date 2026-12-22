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

/** 첫 화면 왼쪽 위 낙관(12/22 형님) — 천기문 도장(세로 네모 테두리)과 닮지 않게 붉은 인주 정사각 면에
 *  흰 글씨를 파낸 전각(白文印)으로 찍는다. 2x2 배치로 오른줄 命·運, 왼줄 錄·印(넷째 칸은 인장에 흔히 넣는 「印」).
 *  錄 한 글자를 세로로 늘인 3자 배치는 작게 보면 두 글자처럼 갈라져 보여서 뺐다.
 *  가장자리·면이 살짝 닳은 느낌은 SVG 필터(잡음으로 가장자리 흔들기 + 군데군데 인주 빠짐)로 낸다 — 그림 파일 없음. */
function HeroSeal() {
  return <span className={styles.heroSeal} role="img" aria-label="명운록">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <filter id="mr-hero-seal-worn" x="-6%" y="-6%" width="112%" height="112%">
          <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="11" result="edge" />
          <feDisplacementMap in="SourceGraphic" in2="edge" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="rough" />
          <feTurbulence type="fractalNoise" baseFrequency="0.18" numOctaves="3" seed="4" result="spots" />
          <feColorMatrix in="spots" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -16 12.3" result="wear" />
          <feComposite in="rough" in2="wear" operator="in" />
        </filter>
      </defs>
      <g filter="url(#mr-hero-seal-worn)">
        <rect x="5" y="5" width="90" height="90" rx="3" fill="#B3261E" />
        <g fill="#F7F2E7" textAnchor="middle" dominantBaseline="central"
          style={{ fontFamily: "var(--font-serif-kr), 'Noto Serif KR', var(--font-myeongjo), serif", fontWeight: 700 }}>
          <text x="70" y="30" fontSize="35">命</text>
          <text x="70" y="70" fontSize="35">運</text>
          <text x="30" y="30" fontSize="35">錄</text>
          <text x="30" y="70" fontSize="35">印</text>
        </g>
      </g>
    </svg>
  </span>;
}

/** 첫 화면 — 천기문 랜딩 첫 화면 순서(한자 로고 → 한 줄 → 작은 줄 → 상위 % → 버튼)는 그대로, 말만 바꿨다.
 *  W34(12/22 형님 「내 인생이 왜 이렇게 애매하지? 라는 사람들을 잡아야 돼」): 망한 것도 잘된 것도 아닌 「제자리」 장면 →
 *  「거의 3~5등급에 몰려 있다」로 잇는다(광고 N2와 같은 숫자, 천기문 광고 「대부분 3~5등급」과 6글자 겹침은 피함). 4.2%는 그대로.
 *  12/22 밤 형님 「애매한 뒤처지는 것 같은 감정」: 남과 비교되는 장면으로 다시 바꿨다.
 *  이전 제목은 「하늘이 선택한 / 사주를 찾습니다」(12/22 형님). */
export const GRADE_HERO_COPY = {
  title: ["남들만큼은 했는데", "왜 나만 늦는 것 같지"],
  sub: "누구는 집 샀다는데, 나는 작년이랑 똑같고.",
} as const;

export function SajuGradeHero({ onStart }: { onStart: () => void }) {
  return <header id="grade-hero" className={styles.hero}>
    <HeroVideo />
    <HeroSeal />
    <div className={styles.heroSpace} aria-hidden="true" />
    <div className={styles.heroCenter}>
      <h1 className={`font-myeongjo ${styles.heroTitle}`}>{GRADE_HERO_COPY.title[0]}<br />{GRADE_HERO_COPY.title[1]}</h1>
      <p className={styles.heroSub}>{GRADE_HERO_COPY.sub}</p>
    </div>
    <div className={styles.heroSpace} aria-hidden="true" />
    <div className={styles.heroCtaBlock}>
      <p className={styles.heroRank}>이런 사주는 거의 <strong>3~5등급</strong>에 몰려 있어요<br />1등급은 상위 4.2%뿐</p>
      <button type="button" className={styles.cta} data-grade-hero-cta onClick={onStart}>
        내 사주 등급 바로 확인하기 <span aria-hidden="true">→</span>
      </button>
      <p className={styles.caption}>회원가입 없이 30초면 확인</p>
    </div>
  </header>;
}

// 첫 화면 아래 「열람 숫자 + 지금 보는 분들」 — 천기문 랜딩(saju-v9)의 소셜 프루프 자리(2026-12-22 형님 지시).
// 숫자는 화면에 박아 둔 시작값(GRADE_LIVE)에서 출발해 천기문처럼 몇 초마다 조금씩 오른다(12/22 형님 결정).
// 새로고침해도 크게 안 튀게 마지막 값을 이 브라우저(localStorage)에 두고 거기서 이어 간다.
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
const LIVE_KEY = "saju-grade-live-v1";
const kstDay = (t: number) => new Date(t + 9 * 3600_000).toISOString().slice(0, 10);
const between = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));

type LiveCounts = { now: number; today: number; total: number };

/** 오늘·누적은 6~14초마다 1씩 오르고, 지금 열람 중은 33~42 안에서 1씩 오르내린다.
 *  다시 들어오면 저장해 둔 값에서 이어 가되, 떠나 있던 시간만큼은 최대 20까지만 따라잡는다. */
function useLiveCounts(): LiveCounts {
  const [c, setC] = useState<LiveCounts>({ now: GRADE_LIVE.now, today: GRADE_LIVE.today, total: GRADE_LIVE.total });
  useEffect(() => {
    let cur: LiveCounts = { now: GRADE_LIVE.now, today: GRADE_LIVE.today, total: GRADE_LIVE.total };
    const at = Date.now();
    try {
      const saved = JSON.parse(localStorage.getItem(LIVE_KEY) ?? "null") as (LiveCounts & { at: number }) | null;
      if (saved && saved.total >= GRADE_LIVE.total && saved.at <= at) {
        const gain = Math.min(20, Math.floor((at - saved.at) / 30_000));
        cur = {
          now: Math.min(42, Math.max(33, saved.now)),
          today: (kstDay(saved.at) === kstDay(at) ? saved.today : GRADE_LIVE.today) + gain,
          total: saved.total + gain,
        };
      }
    } catch { /* 저장소가 막혀 있으면 시작값에서 */ }
    const save = () => { try { localStorage.setItem(LIVE_KEY, JSON.stringify({ ...cur, at: Date.now() })); } catch { /* noop */ } };
    setC(cur); save();
    let timer = 0;
    const tick = () => {
      const wobble = Math.random() < 0.5 ? between(-1, 1) : 0;
      cur = { now: Math.min(42, Math.max(33, cur.now + wobble)), today: cur.today + 1, total: cur.total + 1 };
      setC(cur); save();
      timer = window.setTimeout(tick, between(6, 14) * 1000);
    };
    timer = window.setTimeout(tick, between(6, 14) * 1000);
    return () => window.clearTimeout(timer);
  }, []);
  return c;
}

export function SajuGradeLiveBoard() {
  const live = useLiveCounts();
  return <section className={styles.liveBoard} aria-label="지금 등급을 확인하고 있는 분들" data-grade-live>
    <div className={styles.liveStats}>
      {([[live.now, "지금 열람 중", true], [live.today, "오늘 열람", false], [live.total, "누적 열람", false]] as const).map(([n, label, isNow]) =>
        <div key={label} className={styles.liveStat}>
          <strong className={isNow ? styles.liveStatNow : undefined}>{count(n)}</strong>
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
