// =====================================================
// 명운록 명과학 결과지 — 한 주문의 권들을 오가는 책장 + 지금 권 본문 + 인쇄(12/28)
// =====================================================
// 서버 컴포넌트. 데이터는 결과지 페이지가 읽어 넘긴다(DB 를 여기서 안 읽는다).
//   - 책장: 고른 권 전부. 다 된 권은 눌러서 넘어가고, 아직인 권은 「쓰는 중」.
//   - 본문: 장마다 명과학 이름표(녹명·복서·추택·당부)를 장 제목 위에 단다(myeonggwa.ts mgChapterLaws).
//   - 인쇄·저장: 브라우저 인쇄(PDF 저장 포함). 인쇄 모양은 아래 <style> 의 @media print.
import Image from "next/image";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { makeMarkdownComponents } from "@/components/saju/ResultBody";
import { splitChapters, PENDING_MARK } from "@/lib/saju/chapters";
import { MG_LAW_BADGE, MG_WAIT_LINES, mgChapterLaws, mgVolumeOf } from "@/lib/saju/myeonggwa";
import { MgLive, MgPrintButton } from "./MgLive";

export type MgShelfItem = {
  slug: string;
  /** 다 쓴 권(또는 쓰다 만 장이 남은 권)의 결과지 id — 없으면 아직 안 쓴 권 */
  resultId: string | null;
  /** done = 다 씀 · partial = 몇 장 남음 · writing = 아직 */
  status: "done" | "partial" | "writing";
};

const INK = "#241d10";
const RED = "#8f2b1e";
const PAPER = "#f6f1e6";
const md = makeMarkdownComponents("ink");

export function MgResultView(props: {
  resultId: string;
  slug: string;
  markdown: string;
  name: string | null;
  packName: string;
  shelf: MgShelfItem[];
}) {
  const vol = mgVolumeOf(props.slug);
  const laws = mgChapterLaws(props.slug);
  const { chapters } = splitChapters(props.markdown);
  const waiting = props.shelf.filter((s) => s.status !== "done").length;
  const doneCount = props.shelf.length - waiting;
  const who = props.name?.trim() ? `${props.name.trim()}님` : "당신";

  return (
    <div className="mg-page" style={{ minHeight: "100vh", width: "100%", background: PAPER, color: INK }}>
      <style>{PRINT_CSS}</style>
      <div className="mx-auto w-full max-w-[720px] px-4 pb-24 pt-8">
        {/* 머리 */}
        <header className="text-center">
          <p className="font-myeongjo text-[13px] tracking-[0.3em]" style={{ color: RED }}>明運錄 · 명운록</p>
          <h1 className="font-myeongjo mt-2 text-[22px] font-bold leading-snug">명과학 정밀분석 리포트</h1>
          <p className="mt-1 text-[14px]" style={{ color: "#5a4d38" }}>
            {who} · {props.packName} · {doneCount}/{props.shelf.length}권
          </p>
        </header>

        {/* 책장 */}
        <nav className="mg-noprint mt-6" aria-label="권 목록">
          <ul className="grid grid-cols-5 gap-2 sm:grid-cols-5">
            {props.shelf.map((s) => {
              const v = mgVolumeOf(s.slug);
              const current = s.slug === props.slug;
              const card = (
                <div
                  className="flex flex-col items-center rounded-md p-1.5 text-center"
                  style={{
                    background: current ? "rgba(143,43,30,.10)" : "transparent",
                    border: current ? `1.5px solid ${RED}` : "1px solid rgba(36,29,16,.15)",
                    opacity: s.status === "writing" ? 0.55 : 1,
                  }}
                >
                  <Image src={`/products/myeonggwa/covers/${s.slug}.webp`} alt={`${v?.key ?? s.slug} 표지`} width={120} height={160} className="h-auto w-full rounded-sm" />
                  <span className="mt-1 font-myeongjo text-[12.5px] font-semibold leading-tight">{v?.key ?? s.slug}</span>
                  <span className="text-[10.5px] leading-tight" style={{ color: s.status === "done" ? "#3e6b3a" : RED }}>
                    {current ? "읽는 중" : s.status === "done" ? "다 됨" : s.status === "partial" ? "마무리 중" : "쓰는 중"}
                  </span>
                </div>
              );
              return (
                <li key={s.slug}>
                  {s.resultId && !current ? (
                    <Link href={`/results/${s.resultId}`} aria-label={`${v?.key ?? s.slug} 열기`}>{card}</Link>
                  ) : (
                    card
                  )}
                </li>
              );
            })}
          </ul>
          {waiting > 0 && (
            <div className="mt-3 rounded-md px-4 py-3 text-[14px] leading-relaxed" style={{ background: "rgba(143,43,30,.07)", border: "1px solid rgba(143,43,30,.25)" }}>
              <p className="font-semibold" style={{ color: RED }}>{MG_WAIT_LINES.writing} — 남은 {waiting}권</p>
              <p className="mt-1">{MG_WAIT_LINES.writingSub}</p>
            </div>
          )}
          <div className="mt-3 flex justify-end">
            <MgPrintButton />
          </div>
        </nav>
        {waiting > 0 && <MgLive resultId={props.resultId} />}

        {/* 이 권 */}
        <article className="mt-8">
          <div className="mg-cover flex items-center gap-4 border-b pb-5" style={{ borderColor: "rgba(36,29,16,.2)" }}>
            <Image src={`/products/myeonggwa/covers/${props.slug}.webp`} alt="" width={96} height={128} className="h-auto w-[84px] rounded-sm shadow" />
            <div>
              <p className="text-[12.5px] tracking-[0.18em]" style={{ color: RED }}>명과학 · {vol?.key}</p>
              <h2 className="font-myeongjo mt-1 text-[21px] font-bold leading-snug">{vol ? `${who}의 ${vol.key}` : "명과학 리포트"}</h2>
              <p className="mt-0.5 text-[14px]" style={{ color: "#5a4d38" }}>{vol?.sub}</p>
            </div>
          </div>

          {chapters.length === 0 ? (
            <div className="mt-6 font-myeongjo">
              <ReactMarkdown remarkPlugins={[[remarkGfm, { singleTilde: false }]]} components={md}>{props.markdown}</ReactMarkdown>
            </div>
          ) : (
            chapters.map((c, i) => {
              const law = laws[i];
              const pending = c.body.includes(PENDING_MARK);
              return (
                <section key={i} className="mg-chapter mt-9">
                  {law && (
                    <p className="text-[12px] font-semibold tracking-[0.14em]" style={{ color: RED }}>
                      {MG_LAW_BADGE[law]}
                    </p>
                  )}
                  <h3 className="font-myeongjo mt-1 text-[19px] font-bold leading-snug" style={{ color: "#1a1309" }}>
                    {c.title.replace(/^\d+\.\s*/, `${i + 1}. `)}
                  </h3>
                  <div className="mt-2 h-px w-12" style={{ background: RED, opacity: 0.6 }} />
                  <div className="font-myeongjo mt-1" style={pending ? { opacity: 0.6 } : undefined}>
                    <ReactMarkdown remarkPlugins={[[remarkGfm, { singleTilde: false }]]} components={md}>{c.body}</ReactMarkdown>
                  </div>
                </section>
              );
            })
          )}
        </article>

        <footer className="mt-14 border-t pt-5 text-center text-[12.5px] leading-relaxed" style={{ borderColor: "rgba(36,29,16,.2)", color: "#6b5d45" }}>
          <p>명운록 명과학 정밀분석 리포트 · {vol?.key}</p>
          <p className="mg-noprint mt-1">다른 권은 위 책장에서 바로 넘겨 보실 수 있습니다.</p>
        </footer>
      </div>
    </div>
  );
}

// 인쇄 — 종이 바탕은 흰색으로, 화면용 단추·책장·사이트 머리말은 빼고, 장이 쪽 경계에서 제목만 남지 않게.
const PRINT_CSS = `
@media print {
  @page { size: A4; margin: 16mm 14mm; }
  html, body { background: #fff !important; }
  /* 사이트 머리말·꼬리말·폰 기둥 밖은 안 찍는다 — 이 판만 종이 폭으로 */
  body * { visibility: hidden; }
  .mg-page, .mg-page * { visibility: visible; }
  .mg-page { position: absolute; left: 0; top: 0; width: 100vw; background: #fff !important; min-height: 0 !important; }
  .mg-page > div { max-width: none !important; padding: 0 !important; }
  .mg-noprint { display: none !important; }
  .mg-page h3 { break-after: avoid; page-break-after: avoid; }
  .mg-page p, .mg-page li, .mg-page tr { break-inside: avoid; page-break-inside: avoid; }
  .mg-chapter { break-before: auto; }
  .mg-cover { break-after: avoid; }
  .mg-page a { color: inherit !important; text-decoration: none !important; }
  .mg-page mark { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`;
