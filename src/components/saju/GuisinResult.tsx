// 귀신사주 유료 결과지 — 실제 결과 라우트와 개발 미리보기가 함께 쓴다.
// 수정 3(2026-12-22 형님 확정): 원조 입구 + 한밤 옛 메신저.
//   맨 위 까만 화면 타원 영정 + 「생전 풀이를 받아 옮긴 것」 명조 넉 줄
//   → 어두운 옛 메신저 대화창 하나: 첫머리(날짜·손님 인사·오프라인·10분 뒤·왔나) → 바쁘믄 이것만 봐라(붉은 테)
//   → 편마다 [시스템 줄/사진] → 할매 머리 줄(결론 붉은 밑줄) → 손님 맞장구 → 본문 덩이(지난 대화 보기 ▽, ★편은 펼침)
//   → 다음 편에는 → … → 10편 편지 → 대화창을 나갔습니다 → 창 바닥 편 이동 메뉴.
// 색은 검정·짙은 회색·누런 금·인주 빨강만. 둥근 카드·금색 그라데이션 단추·말풍선 모양·체크 아이콘 없음.
// 머리 줄이 없는 예전 결과지도 같은 창에서 본문 덩이만 보여 준다.
import Image from "next/image";
import { Fragment, type ReactNode } from "react";
import { PillarChart } from "./PillarChart";
import { GuisinToolbar, type GuisinTocItem } from "./GuisinToolbar";
import { splitChapters, isPendingChapter } from "@/lib/saju/chapters";
import { GUISIN_CHAPTERS, splitGuisinChapterPages, type GuisinReading } from "@/lib/saju/guisin";
import {
  GUISIN_ASK, GUISIN_COPY, GUISIN_GATE, GUISIN_NEXT, GUISIN_PHOTO_CHAPTERS, GUISIN_PORTRAIT, GUISIN_SCENES,
  GUISIN_STAR_CHAPTERS, GUISIN_SYS, guisinBusyLines, guisinGhostLabel, guisinGo, parseGuisinChapter, type GuisinChapterParts,
} from "@/lib/saju/guisin-paid";
import type { ResultView } from "@/lib/saju/result-view";
import type { ChartRow } from "@/lib/saju/teaser";

const CSS = `
.gm{color:#cfcac0;font-family:Gulim,'굴림',Dotum,'돋움',system-ui,sans-serif;font-size:12.5px;width:100%}
.gm .g-my{font-family:var(--font-myeongjo),'Gowun Batang',Batang,'바탕',serif}
.gm .g-gate{text-align:center;padding:26px 16px 22px}
.gm .g-ov{width:96px;height:124px;border-radius:50%;overflow:hidden;margin:0 auto 16px;border:2px solid #4a4236;box-shadow:0 0 0 4px #15120e}
.gm .g-gate p{margin:0 0 6px;line-height:1.8;font-size:14px;color:#bdb4a2;word-break:keep-all}
.gm .g-gate p.g-s{color:#7d7464;font-size:12px;margin-top:14px}
.gm .g-win{margin:6px 0 10px;background:#141517;border:1px solid #3a3a3a}
.gm .g-tt{background:linear-gradient(#34363b,#232528);color:#bbb;padding:5px 8px;display:flex;justify-content:space-between;font-size:12px}
.gm .g-tt i{font-style:normal;border:1px solid #666;padding:0 5px;margin-left:3px;color:#999}
.gm .g-log{padding:9px 10px 14px;line-height:1.75}
.gm .g-who{font-size:11.5px;color:#6f6f6f;margin-top:8px}
.gm .g-who.h{color:#b89a5a}
.gm .g-t{margin:0 0 7px 8px;word-break:keep-all;overflow-wrap:anywhere}
.gm .g-t.h{font-size:15px;line-height:1.8;color:#e0d9ca}
.gm .g-t.h>p{margin:0 0 12px}
.gm .g-t.h>p:last-child{margin-bottom:0}
.gm .g-t.h.g-lines>p{margin:0}
.gm .g-ch{font-weight:700;color:#efe8da}
.gm .g-sys{color:#5f5f5f;font-size:11px;text-align:center;margin:12px 0}
.gm .g-typing{color:#5d5d5d;font-size:11px;margin:12px 8px 8px}
.gm .g-hl{color:#fff;text-decoration:underline;text-decoration-color:#8a2418;text-decoration-thickness:2px;text-underline-offset:5px}
.gm .g-t b{color:#f1eadb;font-weight:700}
.gm .g-t .g-sub{color:#b89a5a;font-weight:700}
.gm .g-pin{border:1px solid #6a2216;background:#120807;padding:8px 10px;margin:6px 0 10px 8px;font-size:14px;line-height:1.7;color:#e0d9ca;word-break:keep-all}
.gm .g-pin h2{color:#c9473a;font-family:Gulim,'굴림',Dotum,sans-serif;font-size:14px;font-weight:700;margin:0 0 2px}
.gm .g-pin ol{list-style:none;margin:0;padding:0}
.gm .g-pin li{margin:2px 0}
.gm .g-pin .g-ghost{color:#c9473a;font-weight:700;margin:0 0 4px}
.gm a.g-go{color:#b89a5a;text-decoration:none;white-space:nowrap}
.gm .g-photo{display:block;margin:2px 0 10px 8px;width:150px;height:112px;object-fit:cover;filter:grayscale(1) contrast(1.08) brightness(.8);border:1px solid #2e2e2e}
.gm details.g-more>summary{list-style:none;cursor:pointer;color:#8b8b8b;font-size:11.5px;margin:2px 0 6px 8px;display:inline-block;border-bottom:1px solid #444}
.gm details.g-more>summary::-webkit-details-marker{display:none}
.gm details.g-more[open]>summary{display:none}
.gm .g-nx .g-nx-h{color:#b89a5a;margin-right:6px}
.gm .g-chart{margin:4px 0 10px 8px;padding:10px;border:1px solid #2c2c2c}
.gm [data-guisin-chapter]{scroll-margin-top:12px}
.gm .g-tool{position:sticky;bottom:0;z-index:5;background:#141517;border-top:1px solid #2c2c2c}
.gm .g-tool-row{padding:7px 8px;color:#666;font-size:11.5px}
.gm .g-tool button{background:none;border:0;color:#9a9a9a;font:inherit;padding:2px 0;cursor:pointer}
.gm .g-inbox{list-style:none;margin:0;padding:4px 8px;border-bottom:1px solid #2c2c2c;max-height:50vh;overflow:auto}
.gm .g-inbox button{display:block;width:100%;text-align:left;padding:7px 2px;color:#cfcac0;border-bottom:1px dotted #2c2c2c;line-height:1.5}
.gm .g-inbox-no{color:#b89a5a}
.gm .g-inbox-label{display:block;color:#6f6f6f;font-size:11px}
.gm .g-foot{margin-top:22px;padding:0 8px;font-size:11px;line-height:1.9;color:#5a5a5a}
.gm .g-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
`;

const HALMAE = GUISIN_SYS.halmae;
const START = 3 * 60 + 12; // 「왔나」 오전 3:12
const ROTATE = ["typing", "reconnect", "later"] as const;

/** 분 → 「오전 3:12」 */
function hhmm(min: number): string {
  const h = Math.floor(min / 60) % 24;
  return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${String(min % 60).padStart(2, "0")}`;
}

/** 결과 만든 날(한국 시각) → 「2026년 12월 22일 (화) 오전 3:02」 */
function dateLine(recordedAt?: string | null): string {
  const d = recordedAt ? new Date(recordedAt) : new Date();
  const k = new Date((Number.isNaN(d.getTime()) ? Date.now() : d.getTime()) + 9 * 3600e3);
  return `${k.getUTCFullYear()}년 ${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일 (${"일월화수목금토"[k.getUTCDay()]}) 오전 3:02`;
}

const hasBatchim = (s: string) => {
  const c = s.charCodeAt(s.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0;
};

/** 손님 첫 인사 — 「할매 저 검수예요. 94년 6월 1일생이요」 */
function hello(guest: string | null, metaLine?: string | null): string {
  const m = metaLine?.match(/(\d{4})년 (\d{1,2})월 (\d{1,2})일/);
  const birth = m ? ` ${metaLine?.includes("음력") ? "음력 " : ""}${m[1].slice(2)}년 ${Number(m[2])}월 ${Number(m[3])}일생이요` : "";
  return (guest ? `할매 저 ${guest}${hasBatchim(guest) ? "이에요" : "예요"}.` : "할매 저예요.") + birth;
}

/** **굵게** · ==붉은 밑줄== */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+?)\*\*|==([^=]+?)==/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(m[1] != null
      ? <b key={`${key}-${i++}`}>{m[1]}</b>
      : <span key={`${key}-${i++}`} className="g-hl" data-guisin-hl>{inline(m[2], `${key}-${i}`)}</span>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** 본문 한 덩이 — 빈 줄로 문단, 줄마다 한 문장, 굵은 소제목(g-sub)·붉은 표시(g-hl). 홈페이지 판(GuisinResultHp)도 같이 쓴다. */
export function Talk({ text }: { text: string }) {
  const paras = text.replace(/\r/g, "").split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p && !/^-{3,}$/.test(p));
  return <>{paras.map((p, i) => {
    const sub = p.match(/^\*\*([^*\n]+)\*\*$/) ?? p.match(/^#{1,6}\s+(.+)$/);
    if (sub) return <p key={i} className="g-sub">{sub[1].replace(/\*\*/g, "")}</p>;
    const lines = p.split("\n").map((l) => l.replace(/\s+$/, "").replace(/^\s*[-*]\s+/, "· ").replace(/^#{1,6}\s+/, ""));
    return <p key={i}>{lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l, `${i}-${j}`)}</Fragment>)}</p>;
  })}</>;
}

function Who({ name, at, h }: { name: string; at?: number; h?: boolean }) {
  return <div className={h ? "g-who h" : "g-who"}>{name} 님의 말{at != null ? ` (${hhmm(at)})` : ""}:</div>;
}

function HalmaeSays({ at, children, ...rest }: { at: number; children: ReactNode } & Record<`data-${string}`, string | number | undefined>) {
  return <div {...rest}><Who h name={HALMAE} at={at} /><div className="g-t h g-my">{children}</div></div>;
}

/** 편 앞 시스템 줄 — 사진 편은 「사진을 보냈습니다」+ 흑백 작은 그림, 나머지는 돌려 쓴다 */
function Lead({ kind, no }: { kind: "photo" | (typeof ROTATE)[number]; no: number }) {
  if (kind === "photo") {
    const scene = GUISIN_SCENES[no];
    return <>
      <p className="g-sys">{GUISIN_SYS.photo}</p>
      {scene && <Image className="g-photo" src={scene.src} alt={scene.alt} width={300} height={224} sizes="150px" style={{ objectPosition: scene.pos ?? "50% 30%" }} data-guisin-photo={no} />}
    </>;
  }
  if (kind === "typing") return <p className="g-typing">{GUISIN_SYS.typing}</p>;
  return <p className="g-sys">{kind === "reconnect" ? GUISIN_SYS.reconnect : GUISIN_SYS.later}</p>;
}

/** 편 하나 — 머리 줄이 있는 W18 결과지 */
function ChapterMsg({ no, title, pageCount, parts, guest, t0, lead, afterAsk }: {
  no: number; title: string; pageCount: number; parts: GuisinChapterParts; guest: string; t0: number; lead: ReactNode; afterAsk?: ReactNode;
}) {
  const h = parts.head!;
  const star = GUISIN_STAR_CHAPTERS.includes(no);
  const all = splitGuisinChapterPages(parts.detail, pageCount);
  const letter = no === 10 && all.length > 1 ? all[all.length - 1] : null;
  const pages = letter ? all.slice(0, -1) : all;
  const next = GUISIN_NEXT[no + 1];
  const at = (k: number) => t0 + 6 + 3 * k;
  return <section id={`guisin-ch-${no}`} data-guisin-chapter={no}>
    {lead}
    <Who h name={HALMAE} at={t0} />
    <div className="g-t h g-my g-lines" data-guisin-head>
      <p className="g-ch">― 第{no}篇 {title}{star ? " ★" : ""}</p>
      {h.bubbles.map((b, i) => <p key={`b${i}`}>{b}</p>)}
      {h.conclusion && <p data-guisin-conclusion><span className="g-hl">{h.conclusion}</span></p>}
      {h.word && <p data-guisin-word>{h.word}</p>}
      {h.dos.map((d, i) => <p key={`d${i}`} data-guisin-todo>{d}</p>)}
      {h.donts.map((d, i) => <p key={`x${i}`} data-guisin-dont>{d}</p>)}
    </div>
    {GUISIN_ASK[no] && <><Who name={guest} at={t0 + 2} /><div className="g-t" data-guisin-ask>{GUISIN_ASK[no]}</div></>}
    {afterAsk}
    {pages.length > 0 && <details className="g-more" open={star} data-guisin-detail={star ? "open" : "closed"}>
      <summary>{GUISIN_SYS.more}</summary>
      {pages.map((page, k) => <HalmaeSays key={k} at={at(k)} data-guisin-page={`${no}-${k + 1}`}><Talk text={page} /></HalmaeSays>)}
    </details>}
    {letter && <>
      <p className="g-sys">― {GUISIN_COPY.letter} ―</p>
      <HalmaeSays at={at(all.length - 1)} data-guisin-letter="" data-guisin-page={`${no}-${all.length}`}><Talk text={letter} /></HalmaeSays>
    </>}
    {next && <HalmaeSays at={at(all.length - 1) + 1} data-guisin-next={no + 1}>
      <p className="g-nx"><span className="g-nx-h">{GUISIN_COPY.next}</span>{next} <a className="g-go" href={`#guisin-ch-${no + 1}`}>{guisinGo(no + 1)}</a></p>
    </HalmaeSays>}
  </section>;
}

/** 머리 줄이 없는 예전 결과지 · 아직 못 쓴 편 */
function ChapterPlain({ no, title, pageCount, body, t0, lead }: {
  no: number; title: string; pageCount: number; body: string; t0: number; lead: ReactNode;
}) {
  const pending = isPendingChapter(body);
  const pages = pending ? [] : splitGuisinChapterPages(body, pageCount);
  return <section id={`guisin-ch-${no}`} data-guisin-chapter={no}>
    {lead}
    <HalmaeSays at={t0}><p className="g-ch">― 第{no}篇 {title}</p>{pending && <p>{GUISIN_COPY.pending}</p>}</HalmaeSays>
    {pages.map((page, k) => <HalmaeSays key={k} at={t0 + 3 + 3 * k} data-guisin-page={`${no}-${k + 1}`}><Talk text={page} /></HalmaeSays>)}
  </section>;
}

export function GuisinResult({ view, markdown, reading, name, chartRows = [], recordedAt }: {
  view: ResultView; markdown: string; reading?: GuisinReading | null; name?: string | null;
  chartRows?: ChartRow[]; recordedAt?: string | null;
}) {
  const { chapters } = splitChapters(markdown);
  const parsed = chapters.map((c) => (isPendingChapter(c.body) ? null : parseGuisinChapter(c.body)));
  const busy = guisinBusyLines(parsed.map((p) => p?.head ?? null));
  // W24: 1편 결론에 사전 귀신 이름이 있으면 핀 맨 위에 「▶ {이름} : {버릇}」(옛 결과지는 줄 없음)
  const named = guisinGhostLabel(parsed[0]?.head?.conclusion, reading?.ghost?.id);
  const title = markdown.match(/^##[ \t]+(.+)$/m)?.[1]?.trim() || "귀신사주 풀이";
  const guestName = name || reading?.name || null;
  const guest = guestName ?? "손님";

  // 사주표 — 1편 「왜요..?」 뒤에 할매가 사진과 같이 보낸다(1편 머리는 「바쁘믄 이것만 봐라」 바로 밑, 초안 그대로).
  const chart = chartRows.length ? <>
    <p className="g-sys">{GUISIN_SYS.chart}</p>
    <details className="g-more" data-guisin-chart>
      <summary>{GUISIN_SYS.chartOpen}</summary>
      <div className="g-chart world-sangun"><PillarChart shown={view.pillars} rows={chartRows} /></div>
    </details>
  </> : null;

  const items: GuisinTocItem[] = [];
  const rendered: ReactNode[] = [];
  let t = START + 1;
  let rot = 0;
  chapters.forEach((chapter, i) => {
    const no = i + 1;
    const spec = reading?.chapters[i] ?? GUISIN_CHAPTERS[i];
    const pageCount = spec?.pages ?? 1;
    const chapterTitle = spec?.title ?? chapter.title.replace(/^\d+\.\s*/, "");
    const parts = parsed[i];
    items.push({ no, title: chapterTitle, label: parts?.label ?? null, star: GUISIN_STAR_CHAPTERS.includes(no) });
    const kind = GUISIN_PHOTO_CHAPTERS.includes(no) && GUISIN_SCENES[no] ? "photo" : ROTATE[rot++ % ROTATE.length];
    if (kind === "later") t += 20;
    const lead = no === 1 ? null : <Lead kind={kind} no={no} />;
    const afterAsk = no === 1 ? <>{kind === "photo" && <Lead kind="photo" no={1} />}{chart}</> : null;
    if (parts?.head) {
      const pages = splitGuisinChapterPages(parts.detail, pageCount).length;
      rendered.push(<ChapterMsg key={no} no={no} title={chapterTitle} pageCount={pageCount} parts={parts} guest={guest} t0={t} lead={lead} afterAsk={afterAsk} />);
      t += 6 + 3 * Math.max(0, pages - 1) + 4;
    } else {
      const pages = parts ? splitGuisinChapterPages(chapter.body, pageCount).length : 0;
      rendered.push(<ChapterPlain key={no} no={no} title={chapterTitle} pageCount={pageCount} body={chapter.body} t0={t} lead={no === 1 ? afterAsk : lead} />);
      t += 3 + 3 * pages + 2;
    }
  });

  return <article className="gm" data-guisin-messenger>
    <style>{CSS}</style>
    <h1 className="g-sr">{title}</h1>

    <header className="g-gate g-my" data-guisin-gate>
      <div className="g-ov">
        <Image src={GUISIN_PORTRAIT.src} alt={GUISIN_PORTRAIT.alt} width={192} height={240} priority
          style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: GUISIN_PORTRAIT.pos, filter: "grayscale(1) contrast(1.1) brightness(.8) sepia(.25)" }} />
      </div>
      {GUISIN_GATE.lines.map((line) => <p key={line}>{line}</p>)}
      <p className="g-s">{GUISIN_GATE.small}</p>
    </header>

    <div className="g-win" data-guisin-window>
      <div className="g-tt"><span>{GUISIN_SYS.windowTitle}</span><span aria-hidden><i>_</i><i>x</i></span></div>
      <div className="g-log">
        <p className="g-sys">{dateLine(recordedAt)}</p>
        <Who name={guest} />
        <div className="g-t" data-guisin-hello>{hello(guestName, reading?.metaLine)}</div>
        <p className="g-sys">{GUISIN_SYS.offline}</p>
        <p className="g-sys">{GUISIN_SYS.tenLater}</p>
        <Who h name={HALMAE} at={START} />
        <div className="g-t h g-my">{GUISIN_SYS.firstWord}</div>

        {busy.length > 0 && <section className="g-pin g-my" aria-label={GUISIN_COPY.busyTitle} data-guisin-busy>
          <h2>{GUISIN_COPY.busyTitle}</h2>
          {named && <p className="g-ghost" data-guisin-ghost>▶ {named.name} : {named.habit}</p>}
          <ol>{busy.map((line, i) => <li key={i}>{["一", "二", "三"][i]}. {line.text} <a className="g-go" href={`#guisin-ch-${line.no}`}>→ {line.no}편</a></li>)}</ol>
        </section>}

        {rendered}

        {chapters.length < 10
          ? <HalmaeSays at={t}><p>{GUISIN_COPY.partial}</p></HalmaeSays>
          : <p className="g-sys" data-guisin-left>{GUISIN_SYS.left}</p>}
      </div>
      <GuisinToolbar items={items} />
    </div>

    <footer className="g-foot">
      <p>안도순 할매는 명운록의 창작 캐릭터입니다. 만세력 계산을 바탕으로 한 참고용 콘텐츠이며 의학적·법률적·재정적 결정을 대신하지 않습니다.</p>
      {recordedAt && <p>기록일 · {recordedAt.slice(0, 10)}</p>}
    </footer>
  </article>;
}
