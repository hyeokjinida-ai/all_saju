"use client";

import { useCallback, useEffect, useState, type ComponentProps } from "react";
import { SajuWizard } from "@/components/saju/SajuWizard";
import styles from "./GuisinSaju.module.css";

type Phase = "intro" | "form" | "result";
type Props = Omit<ComponentProps<typeof SajuWizard>, "onGradePhase" | "onGradeBack">;

// 할매가 풀어 주는 다섯 갈래 — 무료 결과의 잠금 카드와 같은 다섯이다(lib/saju/guisin.ts 의 GUISIN_LOCKS).
const GUISIN_FIVE = [
  { hanja: "鬼", title: "니 발목 잡은 그놈", line: "무엇이 니 길을 막고 있는지, 언제부터 따라왔는지, 어떻게 다룰 수 있는지" },
  { hanja: "欲", title: "기회인 척하는 헛것", line: "눈앞에 번쩍이는 게 진짜 길인지, 꿈인지 가려내는 법" },
  { hanja: "情", title: "니 곁에 올 사람", line: "누가 귀인이고 누가 액운인지, 인연이 오는 때" },
  { hanja: "財", title: "니가 쥘 돈의 그릇", line: "얼마나 담을 수 있는지, 어디로 새는지, 크게 불어나는 때" },
  { hanja: "運", title: "니 황금기가 트이는 때", line: "판이 크게 벌어지는 시절, 그 전에 해 둬야 할 한 가지" },
];

const GUISIN_FAQ: [string, string][] = [
  ["태어난 시각을 몰라도 되나요?", "됩니다. ‘태어난 시간 몰라요’에 체크하시면 여섯 글자로 봅니다. 시각을 아시면 시주까지 더해 더 자세히 봅니다."],
  ["음력 생일만 알아요", "생년월일을 넣을 때 ‘음력’을 고르시면 됩니다. 만세력으로 바꿔서 사주를 세웁니다."],
  ["이거 진짜 할머니가 봤던 건가요?", "안도순 할머니는 명운록이 새로 만든 가상의 인물입니다. 할매의 말투와 세계관으로 정통 명리 계산을 풀어내는 명운록의 창작 상품입니다."],
  ["결과는 언제 받나요?", "입력을 마치면 무료 풀이를 바로 보여 드립니다. 결제하시면 이메일로 전체 풀이 링크를 보내 드립니다."],
  ["마음에 안 들면요?", "결과지를 열기 전이면 구매 후 7일 안에 취소할 수 있습니다. 결과지가 제대로 만들어지지 않은 경우에는 전액 돌려드립니다."],
];

export function GuisinSajuFunnel(props: Props) {
  const [phase, setPhase] = useState<Phase>(props.demo ? "result" : "intro");
  const [notice, setNotice] = useState(false);
  const [showSticky, setShowSticky] = useState(false);

  const start = useCallback(() => setNotice(true), []);

  useEffect(() => {
    if (phase !== "intro") return;
    const onScroll = () => {
      const hero = document.getElementById("guisin-hero");
      if (!hero) return;
      setShowSticky(hero.getBoundingClientRect().bottom <= 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [phase]);

  useEffect(() => {
    if (!notice) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotice(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [notice]);

  return (
    <div className={`world-sangun mx-auto w-full max-w-[560px] ${styles.page}`} data-guisin-phase={phase}>
      {phase === "intro" ? (
        <>
          <header id="guisin-hero" className={styles.hero}>
            <video
              className={styles.heroMedia}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              poster="/products/guisin-saju/halmae_hero.webp"
              aria-hidden="true"
              tabIndex={-1}
            >
              <source src="/products/guisin-saju/halmae_hero.mp4" type="video/mp4" />
            </video>
            <div className={styles.heroShade} aria-hidden="true" />
            <p className={styles.brand}>명운록</p>
            <div className={styles.brandRule} aria-hidden="true" />
            <div className={styles.heroSealRow}>
              <span className={styles.heroSeal} aria-hidden="true">鬼神</span>
              <h1 className={styles.heroTitle}>귀신사주</h1>
            </div>
            <p className={styles.heroSub}>봉화 귀신 할매의 생전 사주 풀이</p>

            <div className={styles.heroFaceSpace} aria-hidden="true" />

            {/* W34(12/22 형님 「내 인생이 왜 이렇게 애매하지?」) — 「애매한 건 니 탓이 아이다, 붙은 놈 때문이다」 결을 첫 화면에.
                점검: 첫 버튼이 922px 이라 844 첫 화면에 안 보였다 → 할매 한마디 + 무료 버튼을 얼굴 바로 밑으로 올리고, 옛이야기는 버튼 뒤로. */}
            <p className={styles.heroHook} data-guisin-hero-hook>“돈은 버는데 안 남고,<br />사람은 있는데 내 편은 없제?<br />그거 니 탓 아이다. 붙은 놈이 있데이.”</p>

            <div className={styles.heroCtaWrap}>
              <button type="button" className={styles.cta} onClick={start} data-guisin-hero-cta>
                누가 붙었는지 무료로 보기 <span aria-hidden="true">→</span>
              </button>
              <p className={styles.caption}>생년월일만 있으면 30초 · 무료로 먼저 봅니다</p>
            </div>

            <div className={`${styles.heroStory} ${styles.heroStoryAfter}`}>
              <p>
                1970년대, 경상북도 봉화 산골.<br />
                새벽마다 촛불 한 자루 켜 놓고<br />
                사람들 사주를 보던 할머니가 있었다.
              </p>
              <p>
                <strong>故 안도순 할머니 (1918 ~ 2005)</strong>
              </p>
              <p>
                할매는 사주만 보지 않았다.<br />
                니가 모르고 데리고 다니는 게 뭔지,<br />
                그게 니 기운을 막고 있는 건 아닌지,<br />
                어떻게 다뤄야 길이 트이는지까지 짚어 줬다.<br />
                그래서 사람들이 할매를 부르던 이름이<br />
                <strong>봉화 귀신 할매</strong>였제.
              </p>
            </div>

            <p className={styles.heroFine}>
              ※ 안도순 할머니는 명운록이 만든 가상의 인물이며, 이 풀이는 정통 명리에
              토속적 해석을 더한 창작 콘텐츠입니다.
            </p>
          </header>

          <section className={styles.section} aria-labelledby="guisin-five">
            <div className={styles.sectionHead}>
              <p className={styles.eyebrow}>— 五 劫 —</p>
              <h2 id="guisin-five" className={styles.heading}>할매가 풀어 주는<br />다섯 갈래</h2>
            </div>
            <ul className={styles.fiveList}>
              {GUISIN_FIVE.map((it) => (
                <li key={it.hanja} className={styles.fiveItem}>
                  <span className={styles.fiveHanja} aria-hidden="true">{it.hanja}</span>
                  <div>
                    <p className={styles.fiveTitle}>{it.title}</p>
                    <p className={styles.fiveLine}>{it.line}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className={styles.section} aria-labelledby="guisin-open">
            <div className={styles.sectionHead}>
              <p className={styles.eyebrow}>먼저 무료로, 그리고 열면</p>
              <h2 id="guisin-open" className={styles.heading}>무료로 ‘니 넋에 박힌 결’부터.<br />나머지는 열어야 보인다.</h2>
            </div>
            <div className="mt-7 grid grid-cols-2 divide-x divide-gold-line">
              <div className="pr-4">
                <h3 className="font-myeongjo text-[17px] text-bone">무료로 보는 것</h3>
                <ul className="mt-4 space-y-3 text-[12px] leading-relaxed text-[#bfb29b]">
                  {["니 넋에 박힌 결 — 타고난 기질", "사주팔자", "빠진 기운과 센 기운", "액운의 윤곽"].map((t) => <li key={t}>✓ {t}</li>)}
                </ul>
              </div>
              <div className="pl-4">
                <h3 className="font-myeongjo text-[17px] text-gold-bright">열면 보이는 것</h3>
                <ul className="mt-4 space-y-3 text-[12px] leading-relaxed text-[#d7c8a9]">
                  {["그놈 다루는 법과 달래는 수", "돈그릇 · 불어나는 때", "니 곁에 올 사람과 귀인", "판이 벌어지는 그해"].map((t) => <li key={t}>↗ {t}</li>)}
                </ul>
              </div>
            </div>
          </section>

          <section className={styles.section} aria-labelledby="guisin-price">
            <div className={styles.sectionHead}>
              <p className={styles.eyebrow}>— 대면 사주 앵커 —</p>
              <h2 id="guisin-price" className={styles.heading}>할매가 직접 보면<br />한 번에 50만 원이었다.</h2>
            </div>
            <div className={styles.anchorBox}>
              <p className={styles.anchorOld}>
                안도순 할머니 대면 사주 1회 <del>500,000원</del>
              </p>
              <div className={styles.anchorRow}>
                <span className={styles.anchorNew}>39,900원</span>
                <span className={styles.anchorBadge}>92% ↓</span>
              </div>
              <p className={styles.anchorMeta}>
                귀신사주 풀이 · 열 편 쉰 두 장<br />
                무료 결과를 본 뒤에 결제 여부를 정하셔도 됩니다.
              </p>
              <div className={styles.centerCta}>
                <button type="button" className={styles.cta} onClick={start}>
                  사주 풀이 보기 <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </section>

          <section className={styles.section} aria-labelledby="guisin-faq">
            <div className={styles.sectionHead}>
              <p className={styles.eyebrow}>자주 묻는 이야기</p>
              <h2 id="guisin-faq" className={styles.heading}>궁금한 점</h2>
            </div>
            <div className={styles.faq}>
              {GUISIN_FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p className={styles.body}>{a}</p>
                </details>
              ))}
            </div>
          </section>

          <footer className={styles.landingFoot}>
            <a href="/legal/refund-policy">환불 안내 자세히 →</a>
            <p className={styles.note}>
              안도순 할머니는 명운록의 창작 캐릭터입니다. 모든 풀이는 만세력 계산을 바탕으로 한
              참고용 콘텐츠이며, 의학적·법률적·재정적 결정을 대신하지 않습니다.
            </p>
          </footer>

          {showSticky && (
            <aside className={styles.sticky} aria-label="사주 풀이 바로가기">
              <button type="button" className={styles.cta} onClick={start}>
                사주 풀이 보기 <span aria-hidden="true">→</span>
              </button>
            </aside>
          )}
        </>
      ) : (
        <SajuWizard {...props} onGradePhase={setPhase} onGradeBack={() => setPhase("intro")} />
      )}

      {notice && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="guisin-notice-title"
          onClick={(e) => { if (e.target === e.currentTarget) setNotice(false); }}
        >
          <div className={styles.modalBox}>
            <p id="guisin-notice-title" className={styles.modalTitle}>할매가 보는 법</p>
            <div className={styles.modalText}>
              <p>
                할매가 보는 사주는 정통 명리학을 바탕으로 하되, 사람마다 처한 형편을 곁들여
                풀어내는 토속 사주입니다.
              </p>
              <p>
                같은 날 태어나도 태어난 시각, 지금 누구 곁에 있는지에 따라 다르게 읽힙니다.
                재미와 참고로 봐 주십시오.
              </p>
            </div>
            <button
              type="button"
              className={`${styles.cta} ${styles.modalBtn}`}
              onClick={() => { setNotice(false); setPhase("form"); }}
            >
              확인
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
