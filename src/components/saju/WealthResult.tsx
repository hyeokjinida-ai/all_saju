import type { CSSProperties } from "react";
import { InkMark } from "@/components/saju/InkMark";
import { WealthResultCopyLink } from "@/components/saju/WealthResultActions";
import type { ParsedWealthChapter, WealthCard, WealthFacts } from "@/lib/saju/wealth-result";
import { chrono, wealthCards } from "@/lib/saju/wealth-result";
import styles from "./WealthResult.module.css";

// 재물운 사주 결과지 — 손님은 글을 다 읽지 않는다.
// 그래서 장마다 「한 줄 결론(형광펜) → 숫자 카드 → 첫 문단」만 펼쳐 두고 나머지 문단은 접는다.
// 맨 위 금박 카드는 「바쁘면 여기만」 — 들어오는 달·새는 달·크게 벌리는 해·부족한 기운을 장 링크와 함께 보여 준다.

const highlight: CSSProperties = {
  backgroundColor: "transparent",
  backgroundImage: "linear-gradient(rgba(212,160,55,.42), rgba(212,160,55,.42))",
  backgroundRepeat: "no-repeat",
  color: "#2A2219",
  padding: "0.06em 0.2em",
  borderRadius: 2,
  WebkitBoxDecorationBreak: "clone",
  boxDecorationBreak: "clone",
};

export type WealthResultProps = {
  chapters: ParsedWealthChapter[];
  facts: WealthFacts | null;
  name?: string | null;
  birthLine: string;
  recordedAt?: string | null;
  /** 로컬 미리보기(가상 결제) 표시 — 운영 결과에서는 쓰지 않는다 */
  preview?: boolean;
};

function Card({ card, focusMonth }: { card: WealthCard; focusMonth?: number }) {
  return (
    <div className={styles.card} data-wealth-card>
      <p className={styles.cardKicker}>{card.kicker}</p>
      <div className={styles.cardValue}>
        <strong className={styles.serif}>{card.value}</strong>
        {card.unit && <span>{card.unit}</span>}
      </div>
      <p className={styles.cardNote}>{card.note}</p>
      {!!card.chips?.length && (
        <div className={styles.chips}>
          {card.chips.map((chip) => (
            <span key={chip.text} className={`${styles.chip} ${chip.tone === "in" ? styles.chipIn : chip.tone === "out" ? styles.chipOut : ""}`}>
              {chip.text}
            </span>
          ))}
        </div>
      )}
      {!!card.months?.length && (
        <div className={styles.months} aria-label="열두 달 달력">
          {card.months.map((m) => (
            <span
              key={m.label}
              title={m.label}
              className={`${styles.month} ${m.tone === "in" ? styles.monthIn : m.tone === "out" ? styles.monthOut : ""} ${
                focusMonth && m.short === `${focusMonth}월` ? styles.monthFocus : ""
              }`}
            >
              {m.short}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

const monthOnly = (label: string) => label.match(/(\d{1,2})월/)?.[0] ?? label;

export function WealthResult({ chapters, facts, name, birthLine, recordedAt, preview }: WealthResultProps) {
  const who = name?.trim() ? `${name.trim()}님` : "당신";
  const cards = facts ? wealthCards(facts) : [];
  const skim = facts
    ? [
        { href: "#wealth-2", label: "돈이 들어오는 달", value: facts.top.length ? chrono(facts, facts.top).map((m) => monthOnly(m.label)).join(" · ") : "—", tag: "2부" },
        { href: "#wealth-7", label: "돈이 새는 달", value: facts.bad.length ? chrono(facts, facts.bad).map((m) => monthOnly(m.label)).join(" · ") : "크게 새는 달 없음", tag: "7부" },
        { href: "#wealth-6", label: "크게 벌리는 해", value: facts.years.length ? facts.years.map((y) => y.label.match(/\d{4}년/)?.[0] ?? y.label).join(" · ") : "—", tag: "6부" },
        { href: "#wealth-3", label: "가장 부족한 기운", value: facts.lack.length ? facts.lack.map((o) => `${o.ko}(${o.hanja})`).join(" · ") : "—", tag: "3부" },
      ]
    : [];
  return (
    <div className={styles.page} data-wealth-result>
      <header className={styles.hero}>
        <nav className={styles.nav}>
          <span>명운록 · 정통 사주</span>
          <span>재물운 사주</span>
        </nav>
        <span className={styles.pill}>{preview ? "미리보기 · 가상 결제" : "결제 완료 · 8부 전체 열람"}</span>
        <p className={`${styles.serif} ${styles.eyebrow}`}>— 財 運 · 8 部 —</p>
        <h1 className={`${styles.serif} ${styles.h1}`}>
          {who}의 돈 이야기,
          <br />
          여덟 장에 다 적었어요
        </h1>
        <p className={styles.sub}>{birthLine}</p>

        {facts && (
          <section className={styles.goldCard} aria-label="바쁘면 여기만">
            <span className={`${styles.serif} ${styles.seal}`}>財</span>
            <p className={styles.goldKicker}>바쁘면 여기만 보세요</p>
            <p className={`${styles.serif} ${styles.goldTitle}`}>재물그릇 점수</p>
            <p className={`${styles.serif} ${styles.score}`}>
              {facts.score}
              <small>점</small>
            </p>
            <div className={styles.skim}>
              {skim.map((row) => (
                <a key={row.href} href={row.href} className={styles.skimRow}>
                  <span>{row.label}</span>
                  <strong>
                    {row.value}
                    <em>{row.tag} ›</em>
                  </strong>
                </a>
              ))}
            </div>
          </section>
        )}
        <p className={styles.scrollHint}>1부부터 차례로 읽어 내려가세요 ▾</p>
      </header>

      <section className={styles.hanji}>
        <nav className={styles.toc} aria-label="8부 목차">
          <div className={styles.tocHead}>
            <h2 className={styles.serif}>8부 목차</h2>
            <span>모두 열람 · {chapters.length} / {chapters.length}</span>
          </div>
          <ol>
            {chapters.map((ch) => (
              <li key={ch.no}>
                <a href={`#wealth-${ch.no}`}>
                  <b className={styles.serif}>{ch.no}부</b>
                  {ch.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {chapters.map((ch, i) => {
          const [first, ...rest] = ch.paragraphs;
          const card = cards[i];
          return (
            <article key={ch.no} id={`wealth-${ch.no}`} className={styles.chapter} data-testid="wealth-chapter">
              <div className={styles.chHead}>
                <b className={styles.serif}>第 {ch.no} 部</b>
                <span>재물운 사주</span>
              </div>
              <h2 className={`${styles.serif} ${styles.chTitle}`}>{ch.title}</h2>
              {ch.oneLine && (
                <p className={styles.oneLine} data-wealth-one-line>
                  <InkMark style={highlight}>{ch.oneLine}</InkMark>
                </p>
              )}
              {card && <Card card={card} focusMonth={facts?.focusMonth} />}
              {first && <p className={styles.para}>{first}</p>}
              {rest.length > 0 && (
                <details className={styles.more}>
                  <summary>자세히 보기 · {rest.length}문단 더</summary>
                  {rest.map((p, k) => (
                    <p key={k} className={styles.para}>
                      {p}
                    </p>
                  ))}
                </details>
              )}
            </article>
          );
        })}
      </section>

      <footer className={styles.footer}>
        <p className={`${styles.serif} ${styles.footerTitle}`}>{who}의 재물운 8부, 여기까지예요.</p>
        <p>열람 완료 · 재물운 사주 · {chapters.length} / {chapters.length}부{recordedAt ? ` · ${new Date(recordedAt).toLocaleDateString("ko-KR")} 작성` : ""}</p>
        <WealthResultCopyLink />
      </footer>
    </div>
  );
}

export function wealthBirthLine(input: { birthDate: string; birthTime?: string | null; timeUnknown?: boolean; gender: "male" | "female"; calendar: "solar" | "lunar" }) {
  const [y, m, d] = input.birthDate.split("-").map(Number);
  const time = !input.timeUnknown && input.birthTime ? input.birthTime.slice(0, 5) : "시각 모름";
  return `${y}년 ${m}월 ${d}일 · ${time} · ${input.calendar === "lunar" ? "음력" : "양력"} · ${input.gender === "female" ? "여성" : "남성"}`;
}
