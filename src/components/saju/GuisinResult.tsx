// 귀신사주 유료 결과지 — 실제 결과 라우트와 개발 미리보기가 함께 쓰는 한지 조판.
// W18(2026-12-22): 편마다 같은 틀 — 할매 그림·말풍선 → 형광펜 결론 → 할매 한마디 → 그라이 이래 해라
//   → 찬찬히 더 들어 볼래(본문, ★편만 펼친 채) → 다음 편에는. 맨 위에 「바쁘믄 이것만 봐라」 세 줄.
//   머리 줄이 없는 예전 결과지는 예전처럼 본문 카드만 보여 준다.
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { makeMarkdownComponents } from "./ResultBody";
import { PillarChart } from "./PillarChart";
import { splitChapters, isPendingChapter } from "@/lib/saju/chapters";
import { GUISIN_CHAPTERS, splitGuisinChapterPages, type GuisinReading } from "@/lib/saju/guisin";
import {
  GUISIN_COPY, GUISIN_LETTER_SCENE, GUISIN_NEXT, GUISIN_SCENES, GUISIN_STAR_CHAPTERS,
  guisinBusyLines, guisinGo, parseGuisinChapter, type GuisinChapterParts,
} from "@/lib/saju/guisin-paid";
import type { ResultView } from "@/lib/saju/result-view";
import type { ChartRow } from "@/lib/saju/teaser";

const GOLD = "#E5C16C";
const INK = "#B84333";
const HANJI = "#F7F2E7";
const paper: CSSProperties = {
  background: "radial-gradient(120% 70% at 50% 0%,#fffaf0aa,transparent 65%),linear-gradient(180deg,#F7F2E7,#e9dfca)",
  color: "#29231d", padding: "28px 22px", marginTop: 16, borderRadius: 3,
  boxShadow: "0 10px 30px #0006", borderTop: "1px solid #B8433333",
  ["--gold" as string]: "#B84333", ["--gold-bright" as string]: "#B84333",
  ["--gold-soft" as string]: "#994236", ["--gold-pale" as string]: "#B8433322",
  ["--gold-line" as string]: "#B8433344",
};
const darkCard: CSSProperties = { marginTop: 14, padding: "16px 18px", background: "#1c160f", border: `1px solid ${GOLD}33`, borderRadius: 10 };
const chip: CSSProperties = { display: "inline-block", fontSize: 12, letterSpacing: 2, color: "#0d0c0a", background: GOLD, padding: "3px 10px", borderRadius: 999, fontWeight: 700 };
const ink = makeMarkdownComponents("ink");
const destinations = [1, 6, 5, 3, 10];
const sepia = "sepia(.38) saturate(.85) contrast(1.03)";

function Md({ children }: { children: string }) {
  return <ReactMarkdown remarkPlugins={[[remarkGfm, { singleTilde: false }]]} components={ink}>{children}</ReactMarkdown>;
}

function GoLink({ no, children }: { no: number; children?: ReactNode }) {
  return <a href={`#guisin-ch-${no}`} style={{ color: GOLD, fontSize: 13.5, whiteSpace: "nowrap", textDecoration: "none" }}>{children ?? guisinGo(no)}</a>;
}

/** 할매 그림 + 말풍선 */
function Scene({ no, bubbles }: { no: number; bubbles: string[] }) {
  const scene = GUISIN_SCENES[no];
  return <figure style={{ margin: "6px 0 0" }}>
    {scene && <div style={{ position: "relative", borderRadius: 10, overflow: "hidden", border: `1px solid ${GOLD}33` }}>
      <Image src={scene.src} alt={scene.alt} width={720} height={960} sizes="(max-width: 440px) 100vw, 420px"
        style={{ display: "block", width: "100%", height: 250, objectFit: "cover", objectPosition: scene.pos ?? "50% 30%", filter: sepia }} />
      <div aria-hidden style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,transparent 55%,#0d0c0acc)" }} />
    </div>}
    <div style={{ display: "grid", gap: 8, marginTop: scene ? -34 : 0, position: "relative", padding: "0 10px" }}>
      {bubbles.map((b, i) => <p key={i} style={{
        position: "relative", justifySelf: i % 2 ? "end" : "start", maxWidth: "88%",
        background: HANJI, color: "#29231d", borderRadius: 14, padding: "10px 14px",
        fontSize: 15.5, fontWeight: 600, lineHeight: 1.55, boxShadow: "0 6px 16px #0007", wordBreak: "keep-all",
      }}>
        <span aria-hidden style={{ position: "absolute", top: -6, [i % 2 ? "right" : "left"]: 22, width: 12, height: 12, background: HANJI, transform: "rotate(45deg)" } as CSSProperties} />
        <span style={{ position: "relative" }}>{b}</span>
      </p>)}
    </div>
  </figure>;
}

function Pages({ no, pages, from = 1 }: { no: number; pages: string[]; from?: number }) {
  return <>{pages.map((page, k) => <div key={k} style={paper} data-guisin-page={`${no}-${k + from}`}>
    <p style={{ fontSize: 11, letterSpacing: 3, color: INK, marginBottom: 18 }}>第 {k + from} 張</p>
    <Md>{page}</Md>
  </div>)}</>;
}

/** W18 편 틀 */
function ChapterV2({ no, title, pageCount, parts }: { no: number; title: string; pageCount: number; parts: GuisinChapterParts }) {
  const h = parts.head!;
  const star = GUISIN_STAR_CHAPTERS.includes(no);
  const all = splitGuisinChapterPages(parts.detail, pageCount);
  const letter = no === 10 && all.length > 1 ? all[all.length - 1] : null;
  const pages = letter ? all.slice(0, -1) : all;
  const next = GUISIN_NEXT[no + 1];
  return <section id={`guisin-ch-${no}`} style={{ marginTop: 56, scrollMarginTop: 20 }} data-guisin-chapter={no}>
    <header style={{ padding: "12px 4px 8px", color: GOLD }}>
      <p style={{ letterSpacing: 3, fontSize: 12, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <span>第 {no} 篇 · {pageCount}장</span>
        {star && <span style={{ ...chip, fontSize: 11, letterSpacing: 1 }}>{GUISIN_COPY.star}</span>}
      </p>
      {parts.label && <p style={{ fontSize: 13, marginTop: 10, color: `${GOLD}cc` }}>{parts.label}</p>}
      <h2 className="font-myeongjo" style={{ fontSize: 24, lineHeight: 1.5, marginTop: 8, wordBreak: "keep-all" }}>{title}</h2>
    </header>

    <Scene no={no} bubbles={h.bubbles} />

    {h.conclusion && <p className="font-myeongjo" data-guisin-conclusion style={{ marginTop: 18, padding: "16px 18px", background: HANJI, borderRadius: 4, color: "#29231d", fontSize: 19, fontWeight: 700, lineHeight: 1.6, wordBreak: "keep-all" }}>
      <mark style={{ background: "linear-gradient(transparent 56%, #E5C16Caa 56%)", color: "inherit", padding: "0 2px" }}>{h.conclusion}</mark>
    </p>}

    {h.word && <div style={darkCard} data-guisin-word>
      <span style={chip}>{GUISIN_COPY.word}</span>
      <p style={{ marginTop: 10, fontSize: 17, lineHeight: 1.65, color: HANJI, fontWeight: 600, wordBreak: "keep-all" }}>{h.word}</p>
    </div>}

    {(h.dos.length > 0 || h.donts.length > 0) && <div style={darkCard} data-guisin-todo>
      {h.dos.length > 0 && <>
        <p style={{ color: GOLD, fontWeight: 700, fontSize: 15, letterSpacing: 1 }}>{GUISIN_COPY.todo}</p>
        <ul style={{ listStyle: "none", padding: 0, margin: "8px 0 0" }}>
          {h.dos.map((d, i) => <li key={i} style={{ display: "flex", gap: 10, padding: "6px 0", color: HANJI, fontSize: 15.5, lineHeight: 1.6, wordBreak: "keep-all" }}><span style={{ color: GOLD, fontWeight: 700 }}>✓</span><span>{d}</span></li>)}
        </ul>
      </>}
      {h.donts.length > 0 && <>
        <p style={{ color: "#e0857a", fontWeight: 700, fontSize: 15, letterSpacing: 1, marginTop: h.dos.length ? 10 : 0 }}>{GUISIN_COPY.dont}</p>
        <ul style={{ listStyle: "none", padding: 0, margin: "8px 0 0" }}>
          {h.donts.map((d, i) => <li key={i} style={{ display: "flex", gap: 10, padding: "6px 0", color: HANJI, fontSize: 15.5, lineHeight: 1.6, wordBreak: "keep-all" }}><span style={{ color: "#e0857a", fontWeight: 700 }}>✕</span><span>{d}</span></li>)}
        </ul>
      </>}
    </div>}

    {pages.length > 0 && <details open={star} style={{ marginTop: 16 }} data-guisin-detail={star ? "open" : "closed"}>
      <summary style={{ cursor: "pointer", listStyle: "none", padding: "13px 16px", border: `1px solid ${GOLD}55`, borderRadius: 8, color: GOLD, fontSize: 15, textAlign: "center", background: "#14100b" }}>
        {GUISIN_COPY.detail} ▾
      </summary>
      <Pages no={no} pages={pages} />
    </details>}

    {letter && <div style={{ marginTop: 28 }} data-guisin-letter>
      <div style={{ display: "flex", alignItems: "center", gap: 12, color: GOLD }}>
        <Image src={GUISIN_LETTER_SCENE.src} alt={GUISIN_LETTER_SCENE.alt} width={72} height={72} style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover", objectPosition: GUISIN_LETTER_SCENE.pos, filter: sepia }} />
        <p className="font-myeongjo" style={{ fontSize: 19, fontWeight: 700 }}>{GUISIN_COPY.letter}</p>
      </div>
      <div style={{ ...paper, borderTop: `3px solid ${INK}` }} data-guisin-page={`10-${all.length}`}>
        <p style={{ fontSize: 11, letterSpacing: 3, color: INK, marginBottom: 18 }}>第 {all.length} 張</p>
        <Md>{letter}</Md>
      </div>
    </div>}

    {next && <p style={{ marginTop: 22, padding: "12px 4px", borderTop: `1px dashed ${GOLD}33`, color: `${HANJI}bb`, fontSize: 14, lineHeight: 1.7, wordBreak: "keep-all" }}>
      <span style={{ color: GOLD, marginRight: 8 }}>{GUISIN_COPY.next}</span>{next} <GoLink no={no + 1} />
    </p>}
  </section>;
}

/** 머리 줄이 없는 예전 결과지 — 본문 카드만 */
function ChapterOld({ no, title, pageCount, body }: { no: number; title: string; pageCount: number; body: string }) {
  return <section id={`guisin-ch-${no}`} style={{ marginTop: 48, scrollMarginTop: 20 }}>
    <header style={{ padding: "12px 8px", color: GOLD }}>
      <p style={{ letterSpacing: 3, fontSize: 12 }}>第 {no} 篇 · {pageCount}장</p>
      <h2 className="font-myeongjo" style={{ fontSize: 24, lineHeight: 1.6, marginTop: 12 }}>{title}</h2>
    </header>
    {isPendingChapter(body) ? <p style={paper}>{GUISIN_COPY.pending}</p> : <Pages no={no} pages={splitGuisinChapterPages(body, pageCount)} />}
  </section>;
}

export function GuisinResult({ view, markdown, reading, name, chartRows = [], recordedAt }: {
  view: ResultView; markdown: string; reading?: GuisinReading | null; name?: string | null;
  chartRows?: ChartRow[]; recordedAt?: string | null;
}) {
  const { chapters } = splitChapters(markdown);
  const parsed = chapters.map((c) => (isPendingChapter(c.body) ? null : parseGuisinChapter(c.body)));
  const busy = guisinBusyLines(parsed.map((p) => p?.head ?? null));
  const title = markdown.match(/^##[ \t]+(.+)$/m)?.[1]?.trim() || "귀신사주 풀이";
  const locks = reading?.locks.length === 5 ? reading.locks : [{ hanja: "鬼", title: "니 발목 잡은 그놈" }, { hanja: "欲", title: "기회인 척하는 헛것" }, { hanja: "情", title: "니 곁에 올 사람" }, { hanja: "財", title: "니가 쥘 돈의 그릇" }, { hanja: "運", title: "니 황금기가 트이는 때" }];
  return <article style={{ color: HANJI, width: "100%" }}>
    <style>{"[data-guisin-detail]>summary::-webkit-details-marker{display:none}[data-guisin-detail][open]>summary{border-color:#E5C16C99}"}</style>
    <header style={{ textAlign: "center", padding: "30px 12px", color: GOLD }}>
      <Image src="/products/guisin-saju/halmae.webp" alt="명운록 창작 캐릭터 안도순 할매" width={84} height={84} style={{ borderRadius: "50%", margin: "0 auto 18px", objectFit: "cover" }} />
      <p style={{ letterSpacing: 4, fontSize: 13 }}>鬼神四柱 · 安道順</p>
      <h1 className="font-myeongjo" style={{ fontSize: 28, margin: "22px 0", lineHeight: 1.6, overflowWrap: "anywhere" }}>{title}</h1>
      <p>{name || reading?.name || "손님"}님의 장부</p>
      {reading?.metaLine && <p style={{ fontSize: 12, marginTop: 10, color: `${HANJI}aa` }}>{reading.metaLine}</p>}
      <p style={{ margin: "24px 0", letterSpacing: 4 }}>{GUISIN_COPY.ledger}</p>
      {!!chartRows.length && <div className="world-sangun" style={{ padding: 14, border: `1px solid ${GOLD}33`, borderRadius: 12 }}><PillarChart shown={view.pillars} rows={chartRows} /></div>}
    </header>

    {busy.length > 0 && <section aria-label={GUISIN_COPY.busyTitle} data-guisin-busy style={{ padding: "20px 18px", background: "#1c160f", border: `1.5px solid ${GOLD}88`, borderRadius: 12, marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Image src="/products/guisin-saju/halmae.webp" alt="" width={44} height={44} style={{ width: 44, height: 44, borderRadius: "50%", objectFit: "cover", filter: sepia }} />
        <h2 className="font-myeongjo" style={{ color: GOLD, fontSize: 20, fontWeight: 700 }}>{GUISIN_COPY.busyTitle}</h2>
      </div>
      <ol style={{ listStyle: "none", padding: 0, margin: "14px 0 0" }}>
        {busy.map((line, i) => <li key={i} style={{ padding: "12px 0", borderTop: i ? `1px solid ${GOLD}22` : "none" }}>
          <p style={{ display: "flex", gap: 10, color: HANJI, fontSize: 16.5, lineHeight: 1.6, fontWeight: 600, wordBreak: "keep-all" }}>
            <span style={{ color: GOLD, fontFamily: "serif" }}>{["一", "二", "三"][i]}</span><span>{line.text}</span>
          </p>
          <p style={{ textAlign: "right", marginTop: 4 }}><GoLink no={line.no} /></p>
        </li>)}
      </ol>
    </section>}

    <nav aria-label="다섯 갈래 잠금 해제" style={{ padding: 22, background: "#1c160f", border: `1px solid ${GOLD}33`, borderRadius: 10 }}>
      <h2 style={{ color: GOLD, marginBottom: 16 }}>{GUISIN_COPY.nav}</h2>
      {locks.map((lock, i) => <a key={lock.hanja} href={`#guisin-ch-${destinations[i]}`} style={{ display: "block", padding: "12px 0", color: HANJI, borderBottom: `1px solid ${GOLD}22`, lineHeight: 1.7 }}><span style={{ color: GOLD, marginRight: 12 }}>{lock.hanja}</span>{lock.title} <span style={{ color: GOLD, whiteSpace: "nowrap" }}>{guisinGo(destinations[i])}</span></a>)}
    </nav>

    {chapters.map((chapter, i) => {
      const spec = reading?.chapters[i] ?? GUISIN_CHAPTERS[i];
      const pageCount = spec?.pages ?? 1;
      const chapterTitle = spec?.title ?? chapter.title.replace(/^\d+\.\s*/, "");
      const parts = parsed[i];
      return parts?.head
        ? <ChapterV2 key={i} no={i + 1} title={chapterTitle} pageCount={pageCount} parts={parts} />
        : <ChapterOld key={i} no={i + 1} title={chapterTitle} pageCount={pageCount} body={chapter.body} />;
    })}
    {chapters.length < 10 && <p style={{ padding: "30px 12px", lineHeight: 1.8 }}>{GUISIN_COPY.partial}</p>}
    <footer style={{ marginTop: 40, padding: "20px 8px", fontSize: 11, lineHeight: 1.9, color: `${HANJI}99` }}>
      <p>안도순 할매는 명운록의 창작 캐릭터입니다. 만세력 계산을 바탕으로 한 참고용 콘텐츠이며 의학적·법률적·재정적 결정을 대신하지 않습니다.</p>
      {recordedAt && <p>기록일 · {recordedAt.slice(0, 10)}</p>}
    </footer>
  </article>;
}
