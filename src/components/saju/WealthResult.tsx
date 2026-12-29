import type { ReactNode } from "react";
import { InkMark } from "@/components/saju/InkMark";
import { WealthResultCopyLink } from "@/components/saju/WealthResultActions";
import type { ParsedWealthChapter, WealthFacts } from "@/lib/saju/wealth-result";
import { chrono } from "@/lib/saju/wealth-result";
import { wealthBowl } from "@/lib/saju/wealth-story";
import type { WealthTone } from "@/lib/saju/wealth-lines";
import styles from "./WealthResult.module.css";

// 재물운 사주 결과지(12/26 웹툰판) — 장마다 「질문 → 그림 한 컷 + 상단 주인 한마디 → 큰 답 → 숫자 그림 → 짧은 글 → 할 일」.
// 글은 저장된 md 그대로, 숫자 그림은 facts 로 그린다. 말풍선이 없는 옛 결과지도 같은 화면으로 열린다(옛 글은 첫 문단만 펼치고 접는다).

const MARK = { backgroundColor: "transparent", backgroundImage: "linear-gradient(#FFE27A, #FFE27A)", backgroundRepeat: "no-repeat", color: "#1D1A22", padding: "0.05em 0.15em", WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone" } as const;
const CUT = "/products/wealth/toon/";
const bowlCut = { big: "bowl-big", crack: "bowl-crack", small: "bowl-small" } as const;
/** 2부부터 8부까지의 그림. 1부는 그릇 모양에 따라 고른다. */
const CUTS = ["", "months", "leak", "work", "people", "year", "stop", "end"];
/** 그림 위 소리 글자 */
const SFX: Record<string, { text: string; at: string }> = {
  leak: { text: "또르르", at: "sfxLeak" }, stop: { text: "멈춰!", at: "sfxStop" }, year: { text: "활짝!", at: "sfxYear" },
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

const monthOnly = (label: string) => label.match(/(\d{1,2})월/)?.[0] ?? label;
const toneClass = (tone: WealthTone) => (tone === "in" ? styles.in : tone === "out" ? styles.out : "");
const toneWord: Record<WealthTone, string> = { in: "들어와요", out: "새요", plain: "" };

function Cut({ name, tall, bubble, side = "left", eager }: { name: string; tall?: boolean; bubble?: ReactNode; side?: "left" | "right"; eager?: boolean }) {
  const sfx = SFX[name];
  return (
    <figure className={styles.cut}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${CUT}${name}.webp`} alt="" width={900} height={tall ? 1125 : 675} loading={eager ? "eager" : "lazy"} decoding="async" />
      {sfx && <span className={`${styles.sfx} ${styles[sfx.at]}`} aria-hidden>{sfx.text}</span>}
      {bubble && <figcaption className={`${styles.bubble} ${side === "right" ? styles.bubbleRight : ""}`}>{bubble}</figcaption>}
    </figure>
  );
}

/** 열두 달 띠 — 2부는 들어오는 달만, 7부는 새는 달만 칠한다. */
function MonthStrip({ facts, only }: { facts: WealthFacts; only: "in" | "out" }) {
  return (
    <div className={styles.months}>
      {facts.months.map((m) => <span key={m.label} className={m.tone === only ? toneClass(only) : ""}>{m.short}</span>)}
    </div>
  );
}

function Pair({ left, right, note }: { left: [string, number]; right: [string, number]; note: string }) {
  const total = Math.max(left[1] + right[1], 1);
  const share = left[1] + right[1] ? (left[1] / total) * 100 : 50;
  return (
    <>
      <div className={styles.pairHead}><span>{left[0]} <b>{left[1]}</b></span><span><b>{right[1]}</b> {right[0]}</span></div>
      <div className={styles.pairBar}><i style={{ width: `${share}%` }} /></div>
      <p className={styles.cardNote}>{note}</p>
    </>
  );
}

/** 장마다 숫자 그림 하나. 값은 전부 계산값이다. */
function Figure({ no, facts, oldBook }: { no: number; facts: WealthFacts; oldBook: boolean }) {
  const { bigyeop, gwanseong } = facts.sip;
  let title = "";
  let body: ReactNode = null;
  if (no === 1) {
    title = "내 재물그릇 점수";
    body = (
      <>
        <p className={styles.big}>{facts.score}<small>점</small></p>
        <div className={styles.gauge}><i style={{ width: `${Math.max(0, Math.min(100, facts.score))}%` }} /></div>
        <div className={styles.gaugeScale}><span>작은 그릇</span><span>금 간 그릇</span><span>큰 그릇</span></div>
      </>
    );
  } else if (no === 2 || no === 7) {
    const list = no === 2 ? facts.top : facts.bad;
    title = no === 2 ? "돈이 들어오는 달" : "돈이 새는 달";
    body = <><MonthStrip facts={facts} only={no === 2 ? "in" : "out"} />{list[0] && <p className={styles.cardNote}>{no === 2 ? "제일 많이 들어오는 달" : "제일 크게 새는 달"}은 <b>{monthOnly(list[0].label)}</b></p>}</>;
  } else if (no === 3 && facts.ohaeng.length) {
    const max = Math.max(...facts.ohaeng.map((o) => o.count), 1);
    const lack = new Set(facts.lack.map((o) => o.ko));
    title = "내가 타고난 다섯 기운";
    body = (
      <div className={styles.bars}>
        {facts.ohaeng.map((o) => (
          <div key={o.ko} className={lack.has(o.ko) ? styles.barLack : ""}>
            <b>{o.count}</b><i style={{ height: `${8 + (o.count / max) * 56}px` }} /><span>{o.ko}({o.hanja})</span>{lack.has(o.ko) && <em>부족</em>}
          </div>
        ))}
      </div>
    );
  } else if (no === 4) {
    title = "어느 쪽으로 기우나";
    body = <Pair left={["내 일", bigyeop]} right={["월급", gwanseong]} note="타고난 글자 중 내 뜻대로 하는 글자와 조직에 맞추는 글자 수" />;
  } else if (no === 5) {
    title = "사람과 어떻게 얽히나";
    body = <Pair left={["잘 붙는 데", facts.hap]} right={["부딪히는 데", facts.chung]} note="타고난 글자끼리 손잡는 데와 부딪히는 데" />;
  } else if (no === 6 && !oldBook && facts.fiveYears?.length) {
    title = "앞으로 다섯 해";
    body = (
      <div className={styles.years}>
        {facts.fiveYears.map((y) => (
          <div key={y.year} className={`${toneClass(y.tone)} ${y.year === facts.best ? styles.best : ""}`}>
            <span>{y.year}</span><i /><em>{y.year === facts.best ? "제일 큰 해" : y.tone === "in" ? "좋은 해" : y.tone === "out" ? "새는 해" : "보통"}</em>
          </div>
        ))}
      </div>
    );
  } else if (no === 8) {
    title = "열두 달 한눈에";
    body = <div className={styles.months}>{facts.months.map((m) => <span key={m.label} className={toneClass(m.tone)}>{m.short}</span>)}</div>;
  }
  return body ? <div className={styles.card} data-wealth-card><p className={styles.cardTitle}>{title}</p>{body}</div> : null;
}

/** 문단 앞 「[7월] 」은 달 표시로 떼어 보여 준다. */
function Para({ text }: { text: string }) {
  const m = text.match(/^\[(\d{1,2}월)\]\s*([\s\S]*)$/);
  return <p className={styles.para}>{m && <b className={styles.paraMonth}>{m[1]}</b>}{m ? m[2] : text}</p>;
}

export function WealthResult({ chapters, facts, name, birthLine, recordedAt, preview }: WealthResultProps) {
  const who = name?.trim() ? `${name.trim()}님` : "손님";
  // 예전에 산 결과지(말풍선 없는 글)는 「크게 벌리는 해」를 두 해까지 적었다 — 새 기준 그림(한 해·새는 해)을 붙이면 글과 어긋나므로 그때 고른 해를 그대로 보여 준다.
  const oldBook = chapters.every((ch) => !ch.bubble);
  const bigYears = !facts ? "" : oldBook ? facts.years.map((y) => `${parseInt(y.label, 10)}년`).join(" · ") : facts.best ? `${facts.best}년` : "";
  const skim = facts
    ? [
        { no: 2, label: "돈 들어오는 달", value: facts.top.length ? chrono(facts, facts.top).map((m) => monthOnly(m.label)).join(" · ") : "다달이 고르게", tone: "in" },
        { no: 7, label: "돈 새는 달", value: facts.bad.length ? chrono(facts, facts.bad).map((m) => monthOnly(m.label)).join(" · ") : "크게 새는 달 없음", tone: "out" },
        ...(bigYears ? [{ no: 6, label: oldBook ? "크게 벌리는 해" : "제일 크게 벌리는 해", value: bigYears, tone: "in" }] : []),
        ...(facts.lack.length ? [{ no: 3, label: "제일 부족한 기운", value: facts.lack.map((o) => `${o.ko}(${o.hanja})`).join(" · "), tone: "" }] : []),
      ]
    : [];
  return (
    <div className={styles.page} data-wealth-result>
      <header className={styles.hero}>
        <p className={styles.brand}>명운록 · 재물운 사주{preview ? " · 미리보기" : ""}</p>
        <h1 className={styles.h1}>{who} 돈은<br />어디로 들어와서 어디로 샐까</h1>
        <p className={styles.sub}>{birthLine}</p>
        <Cut name="cover" tall eager bubble={<>손님 돈 문, 열어 봤어요.<br />하나씩 보여 줄게요.</>} />
      </header>

      {facts && (
        <section className={styles.skim} aria-label="바쁘면 여기만">
          <h2>바쁘면 여기만 봐요</h2>
          <a href="#wealth-1" className={styles.skimScore}><span>재물그릇</span><strong>{facts.score}<small>점</small></strong></a>
          {skim.map((row) => (
            <a key={row.no} href={`#wealth-${row.no}`} className={styles.skimRow}>
              <span>{row.label}</span>
              <strong className={row.tone === "in" ? styles.inText : row.tone === "out" ? styles.outText : ""}>{row.value}</strong>
            </a>
          ))}
        </section>
      )}

      {chapters.map((ch, i) => {
        const no = i + 1;
        const cut = no === 1 ? bowlCut[facts ? wealthBowl(facts.score) : "crack"] : CUTS[i];
        const old = !ch.bubble;
        const [first, ...rest] = ch.paragraphs;
        return (
          <article key={ch.no} id={`wealth-${ch.no}`} className={styles.chapter} data-testid="wealth-chapter">
            <div className={styles.top}>
              <p className={styles.no}>{ch.no}부</p>
              <h2 className={styles.title}>{ch.title}</h2>
              {cut && <Cut name={cut} tall={cut === "year"} bubble={ch.bubble} side={i % 2 ? "right" : "left"} />}
            </div>
            <div className={styles.body}>
              {ch.oneLine && <p className={styles.answer} data-wealth-one-line><InkMark style={MARK}>{ch.oneLine}</InkMark></p>}
              {facts && <Figure no={no} facts={facts} oldBook={oldBook} />}
              {old ? (
                <>
                  {first && <Para text={first} />}
                  {rest.length > 0 && <details className={styles.more}><summary>이어서 읽기</summary>{rest.map((p, k) => <Para key={k} text={p} />)}</details>}
                </>
              ) : ch.paragraphs.map((p, k) => <Para key={k} text={p} />)}
              {!!ch.lines?.length && (
                <ul className={styles.lines}>
                  {ch.lines.map((m) => (
                    <li key={m.label} className={toneClass(m.tone)}>
                      <b>{/월$/.test(m.label) ? m.short : m.label}{toneWord[m.tone] && <em>{toneWord[m.tone]}</em>}</b>
                      <p><strong>{m.what}</strong>{m.todo && <span>{m.todo}</span>}</p>
                    </li>
                  ))}
                </ul>
              )}
              {ch.todo && <div className={styles.todo}><span>이것만 해요</span><strong>{ch.todo}</strong></div>}
            </div>
          </article>
        );
      })}

      <footer className={styles.footer}>
        <p className={styles.footerTitle}>{who} 돈 이야기는 여기까지예요.<br />들어오는 달에 다시 펴 봐요.</p>
        {recordedAt && <p>{new Date(recordedAt).toLocaleDateString("ko-KR")}에 썼어요</p>}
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
