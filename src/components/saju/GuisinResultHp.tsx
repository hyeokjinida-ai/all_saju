// 귀신사주 유료 결과지 — 홈페이지 판(?look=hp). 수정 4(2026-12-22 형님 「이걸로도」).
// 초안 화면초안_뒷골목/c.html 그대로: 2000년대 음침한 개인 홈페이지.
//   흐르는 붉은 글줄 → 鬼 神 帳 簿 → 다녀간 사람 숫자판 → 붉은 테 표(할매 흑백 사진 · 손님 장부 · ▶ 그놈 · 최종 수정)
//   → ■ 바쁘믄 이것만 봐라 ■ ①②③ [N편] → 편마다 第N篇 → 붉은 테 상자 할매 말 두 줄(- 할매) → 결론(검붉은 바탕)
//   → · 언제 / · 해라 / · 마라 → [찬찬히 더 들어 볼래 ▽](★편 펼침) → 본문 → 다음 편에는, 편 사이 붉은 점선
//   → 이 페이지는 800×600에 맞춰져 있습니다.
// 글·분량·훑어 읽기 장치는 메신저 판(GuisinResult)과 같다. 둥근 모서리·그라데이션 없음.
import Image from "next/image";
import { PillarChart } from "./PillarChart";
import { Talk } from "./GuisinResult";
import { splitChapters, isPendingChapter } from "@/lib/saju/chapters";
import { GUISIN_CHAPTERS, splitGuisinChapterPages, type GuisinReading } from "@/lib/saju/guisin";
import {
  GUISIN_COPY, GUISIN_HP, GUISIN_NEXT, GUISIN_PORTRAIT, GUISIN_STAR_CHAPTERS,
  guisinBusyLines, guisinGhostLabel, guisinGhostName, parseGuisinChapter, type GuisinChapterParts,
} from "@/lib/saju/guisin-paid";
import type { ResultView } from "@/lib/saju/result-view";
import type { ChartRow } from "@/lib/saju/teaser";

const CSS = `
.gh{color:#b9b2a0;font-family:Gulim,'굴림',Dotum,'돋움',system-ui,sans-serif;font-size:12.5px;width:100%;line-height:1.65}
.gh p{margin:5px 0}
.gh .h-my{font-family:var(--font-myeongjo),'Gowun Batang',Batang,'바탕',serif}
.gh table{border-collapse:collapse;width:100%}
.gh td{border:1px solid #4a0d0d;padding:6px;vertical-align:top}
.gh .red{color:#e0412f}.gh .yel{color:#d9c36a}.gh .wht{color:#e6e0cf}
.gh a{color:#8fa8ff;text-decoration:none}
.gh hr{border:0;border-top:1px dashed #4a0d0d;margin:16px 0 12px}
.gh .h-mq{background:#1a0303;color:#d23a2a;padding:3px 0;white-space:nowrap;overflow:hidden;border:1px solid #4a0d0d}
.gh .h-mq-in{display:inline-block;padding-left:4px;animation:gh-mq 30s linear infinite}
@keyframes gh-mq{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@media (prefers-reduced-motion:reduce){.gh .h-mq-in{animation:none}}
.gh h1{font-size:24px;color:#c9301f;margin:8px 0 4px;text-align:center;letter-spacing:8px;font-weight:700}
.gh .h-cnt{font-family:Consolas,'Courier New',monospace;background:#111;color:#7cff6b;padding:1px 4px;letter-spacing:2px;border:2px inset #333}
.gh .h-ph{width:40%;padding:4px}
.gh .h-ph img{display:block;width:100%;height:auto;image-rendering:pixelated;filter:grayscale(1) contrast(1.35) brightness(.7)}
.gh .h-upd{font-size:11px;color:#6d6658}
.gh .h-sec{color:#e0412f;margin-top:12px}
.gh .h-busy{color:#e6e0cf;font-size:13.5px;word-break:keep-all}
.gh .h-busy li{margin:3px 0;list-style:none}
.gh .h-busy ol{margin:0;padding:0}
.gh .h-idx{font-size:12px;color:#6d6658}
.gh .h-idx a{margin-right:6px;white-space:nowrap}
.gh .h-title{font-size:15px;margin:0 0 8px;word-break:keep-all}
.gh .h-box td{color:#e6e0cf;font-size:14px;line-height:1.7;padding:8px 10px;word-break:keep-all}
.gh .h-by{color:#6d6658}
.gh .g-hl{background:#5a0f08;color:#fff;box-decoration-break:clone;-webkit-box-decoration-break:clone;padding:0 2px}
.gh .h-concl{font-size:15px;margin:10px 0 8px;line-height:1.8;word-break:keep-all}
.gh .h-todo{font-size:13.5px;line-height:1.85;word-break:keep-all}
.gh .h-todo b{font-weight:700}
.gh details>summary{list-style:none;cursor:pointer;color:#8fa8ff;font-size:13.5px;margin:8px 0}
.gh details>summary::-webkit-details-marker{display:none}
.gh .h-page{color:#e6e0cf;font-size:14px;line-height:1.8;word-break:keep-all;overflow-wrap:anywhere;margin:0 0 18px}
.gh .h-page p{margin:0 0 12px}
.gh .h-page .g-sub{color:#d9c36a;font-weight:700}
.gh .h-page b{color:#fff}
.gh .h-letter{text-align:center;margin:14px 0 8px}
.gh .h-next{font-size:12.5px;color:#8a8270;word-break:keep-all}
.gh .h-next .yel{margin-right:6px}
.gh .h-chart{margin:4px 0 8px;padding:8px;border:1px solid #4a0d0d}
.gh [data-guisin-chapter]{scroll-margin-top:10px}
.gh .h-foot{text-align:center;font-size:11px;color:#5a5446}
.gh .h-legal{font-size:11px;line-height:1.9;color:#4d4a42;margin-top:10px}
.gh .h-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
`;

/** 결과 만든 때(한국 시각) → 「2026.12.22 03:33」 */
function updatedAt(recordedAt?: string | null): string {
  const d = recordedAt ? new Date(recordedAt) : new Date();
  const k = new Date((Number.isNaN(d.getTime()) ? Date.now() : d.getTime()) + 9 * 3600e3);
  const z = (n: number) => String(n).padStart(2, "0");
  return `${k.getUTCFullYear()}.${z(k.getUTCMonth() + 1)}.${z(k.getUTCDate())} ${z(k.getUTCHours())}:${z(k.getUTCMinutes())}`;
}

/** 「1994년 6월 1일 · 여」(음력이면 날짜 뒤에 (음력)) */
function birthLine(reading?: GuisinReading | null): string {
  if (!reading) return "";
  const date = reading.metaLine.match(/\d{4}년 \d{1,2}월 \d{1,2}일/)?.[0] ?? "";
  const lunar = reading.calendarLabel === "음력" ? "(음력)" : "";
  const sex = reading.genderLabel === "남성" ? "남" : reading.genderLabel === "여성" ? "여" : "";
  return [date + lunar, sex].filter(Boolean).join(" · ");
}

const said = (s: string) => (/[.?!…]$/.test(s) ? s : `${s}.`);

function ChapterHp({ no, title, pageCount, parts }: { no: number; title: string; pageCount: number; parts: GuisinChapterParts }) {
  const h = parts.head!;
  const star = GUISIN_STAR_CHAPTERS.includes(no);
  const all = splitGuisinChapterPages(parts.detail, pageCount);
  const letter = no === 10 && all.length > 1 ? all[all.length - 1] : null;
  const pages = letter ? all.slice(0, -1) : all;
  const next = GUISIN_NEXT[no + 1];
  return <section id={`guisin-ch-${no}`} data-guisin-chapter={no}>
    <hr />
    <p className="h-title"><span className="yel">第{no}篇</span> <span className="wht">{title}</span>{star && <span className="red"> ★</span>}</p>
    {h.bubbles.length > 0 && <table className="h-box"><tbody><tr><td data-guisin-head>
      &quot;{h.bubbles.map((b, i) => <span key={i}>{i > 0 && <br />}{said(b)}</span>)}&quot;<br /><span className="h-by">{GUISIN_HP.by}</span>
    </td></tr></tbody></table>}
    {h.conclusion && <p className="h-concl" data-guisin-conclusion><span className="g-hl">{h.conclusion}</span></p>}
    <p className="h-todo">
      {h.word && <span data-guisin-word>· <b className="wht">{GUISIN_HP.when}</b> {h.word}<br /></span>}
      {h.dos.length > 0 && <span data-guisin-todo>· <b className="wht">{GUISIN_HP.doIt}</b> {h.dos.join(" / ")}<br /></span>}
      {h.donts.length > 0 && <span data-guisin-dont>· <b className="red">{GUISIN_HP.dont}</b> {h.donts.join(" / ")}</span>}
    </p>
    {pages.length > 0 && <details open={star} data-guisin-detail={star ? "open" : "closed"}>
      <summary>[{GUISIN_COPY.detail} ▽]</summary>
      {pages.map((page, k) => <div key={k} className="h-page" data-guisin-page={`${no}-${k + 1}`}><Talk text={page} /></div>)}
    </details>}
    {letter && <>
      <p className="h-letter red">― {GUISIN_COPY.letter} ―</p>
      <div className="h-page" data-guisin-letter="" data-guisin-page={`${no}-${all.length}`}><Talk text={letter} /></div>
    </>}
    {next && <p className="h-next" data-guisin-next={no + 1}><span className="yel">{GUISIN_COPY.next}</span>{next} <a href={`#guisin-ch-${no + 1}`}>[{no + 1}편]</a></p>}
  </section>;
}

/** 머리 줄이 없는 예전 결과지 · 아직 못 쓴 편 */
function ChapterHpPlain({ no, title, pageCount, body }: { no: number; title: string; pageCount: number; body: string }) {
  const pending = isPendingChapter(body);
  return <section id={`guisin-ch-${no}`} data-guisin-chapter={no}>
    <hr />
    <p className="h-title"><span className="yel">第{no}篇</span> <span className="wht">{title}</span></p>
    {pending
      ? <p className="h-page">{GUISIN_COPY.pending}</p>
      : splitGuisinChapterPages(body, pageCount).map((page, k) => <div key={k} className="h-page" data-guisin-page={`${no}-${k + 1}`}><Talk text={page} /></div>)}
  </section>;
}

export function GuisinResultHp({ view, markdown, reading, name, chartRows = [], recordedAt }: {
  view: ResultView; markdown: string; reading?: GuisinReading | null; name?: string | null;
  chartRows?: ChartRow[]; recordedAt?: string | null;
}) {
  const { chapters } = splitChapters(markdown);
  const parsed = chapters.map((c) => (isPendingChapter(c.body) ? null : parseGuisinChapter(c.body)));
  const busy = guisinBusyLines(parsed.map((p) => p?.head ?? null));
  const title = markdown.match(/^##[ \t]+(.+)$/m)?.[1]?.trim() || "귀신사주 풀이";
  const guest = name || reading?.name || "손님";
  const conclusion = parsed[0]?.head?.conclusion;
  // W24: 사전 귀신 이름이 결론에 있으면 「▶ {이름} : {버릇}」, 옛 결과지는 예전 「▶ 그놈 : …」 그대로
  const named = guisinGhostLabel(conclusion, reading?.ghost?.id);
  const ghost = named ? `▶ ${named.name} : ${named.habit}` : (() => { const g = guisinGhostName(conclusion); return g ? `${GUISIN_HP.ghost}${g}` : ""; })();
  const birth = birthLine(reading);
  return <article className="gh" data-guisin-hp>
    <style>{CSS}</style>
    <h2 className="h-sr">{title}</h2>
    <div className="h-mq" aria-hidden data-guisin-marquee><span className="h-mq-in">{GUISIN_HP.marquee.repeat(4)}</span></div>
    <h1 className="h-my">{GUISIN_HP.title}</h1>
    <p className="yel" style={{ textAlign: "center" }}>{GUISIN_HP.site} &nbsp;|&nbsp; {GUISIN_HP.visitors} <span className="h-cnt">{GUISIN_HP.counter}</span></p>

    <table data-guisin-gate><tbody><tr>
      <td className="h-ph">
        <Image src={GUISIN_PORTRAIT.src} alt={GUISIN_PORTRAIT.alt} width={360} height={450} priority sizes="160px" />
      </td>
      <td>
        <span className="wht">{guest}</span> {GUISIN_HP.ledger}<br />
        {birth && <>{birth}<br /></>}
        <br />
        {ghost && <><span className="red" data-guisin-ghost>{ghost}</span><br /><br /></>}
        <span className="h-upd">{GUISIN_HP.updated} {updatedAt(recordedAt)}</span>
      </td>
    </tr></tbody></table>

    {busy.length > 0 && <section aria-label={GUISIN_COPY.busyTitle} data-guisin-busy>
      <p className="h-sec">■ {GUISIN_COPY.busyTitle} ■</p>
      <div className="h-busy"><ol>{busy.map((line, i) => <li key={i}>{["①", "②", "③"][i]} {line.text} <a href={`#guisin-ch-${line.no}`}>[{line.no}편]</a></li>)}</ol></div>
    </section>}

    <p className="h-idx" data-guisin-index>{GUISIN_HP.index} : {chapters.map((_, i) => <a key={i} href={`#guisin-ch-${i + 1}`}>[{i + 1}]</a>)}</p>

    {!!chartRows.length && <details data-guisin-chart>
      <summary>[{GUISIN_HP.chartOpen}]</summary>
      <div className="h-chart world-sangun"><PillarChart shown={view.pillars} rows={chartRows} /></div>
    </details>}

    {chapters.map((chapter, i) => {
      const spec = reading?.chapters[i] ?? GUISIN_CHAPTERS[i];
      const pageCount = spec?.pages ?? 1;
      const chapterTitle = spec?.title ?? chapter.title.replace(/^\d+\.\s*/, "");
      const parts = parsed[i];
      return parts?.head
        ? <ChapterHp key={i} no={i + 1} title={chapterTitle} pageCount={pageCount} parts={parts} />
        : <ChapterHpPlain key={i} no={i + 1} title={chapterTitle} pageCount={pageCount} body={chapter.body} />;
    })}
    {chapters.length < 10 && <p className="h-page">{GUISIN_COPY.partial}</p>}

    <hr />
    <p className="h-foot">{GUISIN_HP.footer}</p>
    <footer className="h-legal">
      <p>안도순 할매는 명운록의 창작 캐릭터입니다. 만세력 계산을 바탕으로 한 참고용 콘텐츠이며 의학적·법률적·재정적 결정을 대신하지 않습니다.</p>
      {recordedAt && <p>기록일 · {recordedAt.slice(0, 10)}</p>}
    </footer>
  </article>;
}
