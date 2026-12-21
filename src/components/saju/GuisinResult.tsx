// 귀신사주 유료 결과지 — 실제 결과 라우트와 개발 미리보기가 함께 쓰는 한지 조판.
import Image from "next/image";
import type { CSSProperties } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { makeMarkdownComponents } from "./ResultBody";
import { PillarChart } from "./PillarChart";
import { splitChapters, isPendingChapter } from "@/lib/saju/chapters";
import { GUISIN_CHAPTERS, splitGuisinChapterPages, type GuisinReading } from "@/lib/saju/guisin";
import type { ResultView } from "@/lib/saju/result-view";
import type { ChartRow } from "@/lib/saju/teaser";

const paper: CSSProperties = {
  background: "radial-gradient(120% 70% at 50% 0%,#fffaf0aa,transparent 65%),linear-gradient(180deg,#F7F2E7,#e9dfca)",
  color: "#29231d", padding: "28px 22px", marginTop: 16, borderRadius: 3,
  boxShadow: "0 10px 30px #0006", borderTop: "1px solid #B8433333",
  ["--gold" as string]: "#B84333", ["--gold-bright" as string]: "#B84333",
  ["--gold-soft" as string]: "#994236", ["--gold-pale" as string]: "#B8433322",
  ["--gold-line" as string]: "#B8433344",
};
const ink = makeMarkdownComponents("ink");
const destinations = [1, 6, 5, 3, 10];
const pending = "할매가 아직 이 장을 적고 있습니더. 잠시 뒤 다시 열어 보세요.";

export function GuisinResult({ view, markdown, reading, name, chartRows = [], recordedAt }: {
  view: ResultView; markdown: string; reading?: GuisinReading | null; name?: string | null;
  chartRows?: ChartRow[]; recordedAt?: string | null;
}) {
  const { chapters } = splitChapters(markdown);
  const title = markdown.match(/^##[ \t]+(.+)$/m)?.[1]?.trim() || "귀신사주 풀이";
  const locks = reading?.locks.length === 5 ? reading.locks : [{ hanja: "鬼", title: "니 발목 잡은 그놈" }, { hanja: "欲", title: "기회인 척하는 헛것" }, { hanja: "情", title: "니 곁에 올 사람" }, { hanja: "財", title: "니가 쥘 돈의 그릇" }, { hanja: "運", title: "니 황금기가 트이는 때" }];
  return <article style={{ color: "#F7F2E7", width: "100%" }}>
    <header style={{ textAlign: "center", padding: "30px 12px", color: "#E5C16C" }}>
      <Image src="/products/guisin-saju/halmae.webp" alt="명운록 창작 캐릭터 안도순 할매" width={84} height={84} style={{ borderRadius: "50%", margin: "0 auto 18px", objectFit: "cover" }} />
      <p style={{ letterSpacing: 4, fontSize: 13 }}>鬼神四柱 · 安道順</p>
      <h1 className="font-myeongjo" style={{ fontSize: 28, margin: "22px 0", lineHeight: 1.6, overflowWrap: "anywhere" }}>{title}</h1>
      <p>{name || reading?.name || "손님"}님의 장부</p>
      {reading?.metaLine && <p style={{ fontSize: 12, marginTop: 10, color: "#F7F2E7aa" }}>{reading.metaLine}</p>}
      <p style={{ margin: "24px 0", letterSpacing: 4 }}>열 편 쉰 두 장</p>
      {!!chartRows.length && <div className="world-sangun" style={{ padding: 14, border: "1px solid #E5C16C33", borderRadius: 12 }}><PillarChart shown={view.pillars} rows={chartRows} /></div>}
    </header>
    <nav aria-label="다섯 갈래 잠금 해제" style={{ padding: 22, background: "#1c160f", border: "1px solid #E5C16C33", borderRadius: 10 }}>
      <h2 style={{ color: "#E5C16C", marginBottom: 16 }}>다섯 갈래, 이제 펼쳐 봐라</h2>
      {locks.map((lock, i) => <a key={lock.hanja} href={`#guisin-ch-${destinations[i]}`} style={{ display: "block", padding: "12px 0", color: "#F7F2E7", borderBottom: "1px solid #E5C16C22", lineHeight: 1.7 }}><span style={{ color: "#E5C16C", marginRight: 12 }}>{lock.hanja}</span>{lock.title} → {destinations[i]}편</a>)}
    </nav>
    {chapters.map((chapter, i) => {
      const spec = reading?.chapters[i] ?? GUISIN_CHAPTERS[i];
      const pages = spec?.pages ?? 1;
      return <section key={i} id={`guisin-ch-${i + 1}`} style={{ marginTop: 48, scrollMarginTop: 20 }}>
        <header style={{ padding: "12px 8px", color: "#E5C16C" }}>
          <p style={{ letterSpacing: 3, fontSize: 12 }}>第 {i + 1} 篇 · {pages}장</p>
          <h2 className="font-myeongjo" style={{ fontSize: 24, lineHeight: 1.6, marginTop: 12 }}>{spec?.title ?? chapter.title.replace(/^\d+\.\s*/, "")}</h2>
        </header>
        {isPendingChapter(chapter.body) ? <p style={paper}>{pending}</p> : splitGuisinChapterPages(chapter.body, pages).map((page, k) => <div key={k} style={paper} data-guisin-page={`${i + 1}-${k + 1}`}>
          <p style={{ fontSize: 11, letterSpacing: 3, color: "#B84333", marginBottom: 18 }}>第 {k + 1} 張</p>
          <ReactMarkdown remarkPlugins={[[remarkGfm, { singleTilde: false }]]} components={ink}>{page}</ReactMarkdown>
        </div>)}
      </section>;
    })}
    {chapters.length < 10 && <p style={{ padding: "30px 12px", lineHeight: 1.8 }}>아직 다 못 쓴 편이 있습니더 — 잠시 뒤 다시 열어 보세요.</p>}
    <footer style={{ marginTop: 40, padding: "20px 8px", fontSize: 11, lineHeight: 1.9, color: "#F7F2E799" }}>
      <p>안도순 할매는 명운록의 창작 캐릭터입니다. 만세력 계산을 바탕으로 한 참고용 콘텐츠이며 의학적·법률적·재정적 결정을 대신하지 않습니다.</p>
      {recordedAt && <p>기록일 · {recordedAt.slice(0, 10)}</p>}
    </footer>
  </article>;
}
