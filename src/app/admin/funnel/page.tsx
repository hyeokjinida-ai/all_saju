import { Fragment } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminPassword } from "@/lib/admin-auth";
import { loadFunnelReport, parseFunnelQuery, type FunnelQuery } from "@/lib/funnel-report";
import { PERIOD_LABEL, type FunnelDwellRow, type FunnelLookStage, type FunnelPeriodKey, type FunnelStageRow } from "@/lib/funnel-aggregate";
import { mgSwitchOn } from "@/lib/mg-sale";
import { afterBuyOn } from "@/config/after-buy";
import type { FunnelXsellRow } from "@/lib/funnel-xsell";
import { FunnelQaMark } from "./FunnelQaMark";
import { PayViewsTable } from "./PayViewsTable";

// W53 B — 형님이 휴대폰으로 열어 3초 안에 「어디서 제일 많이 나가는지」. 집계는 lib/funnel-aggregate.ts.
export const metadata = { title: "관리자 - 어디서 나가나" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const HOT = "#F87171"; // 제일 크게 빠진 칸
const MISSING_NAME: Record<string, string> = { "saju-grade": "사주 등급", "guisin-saju": "귀신사주" };
const waited = (min: number) => (min < 60 ? `${min}분` : min < 1440 ? `${Math.floor(min / 60)}시간 ${min % 60}분` : `${Math.floor(min / 1440)}일 ${Math.floor((min % 1440) / 60)}시간`);

function href(q: FunnelQuery, patch: Partial<FunnelQuery>) {
  const n = { ...q, ...patch };
  const sp = new URLSearchParams();
  if (n.product === "guisin-saju") sp.set("p", "guisin");
  if (n.periodKey !== "today") sp.set("d", n.periodKey);
  if (n.ad) sp.set("ad", n.ad);
  if (n.who === "all") sp.set("who", "all");
  if (n.way && n.product === "saju-grade") sp.set("way", n.way);
  const s = sp.toString();
  return `/admin/funnel${s ? `?${s}` : ""}`;
}

const secLabel = (sec: number | null) => (sec === null ? "—" : sec < 60 ? `${sec}초` : `${Math.floor(sec / 60)}분 ${sec % 60}초`);

/** W61 — 줄마다 「이름 · N명」 */
function CountList({ rows, empty, hot }: { rows: { key: string; label: string; people: number }[]; empty: string; hot?: boolean }) {
  return (
    <ul className="rounded-lg border border-hairline divide-y divide-hairline text-[13px]">
      {rows.map(r => (
        <li key={r.key} className="flex justify-between gap-2 px-3 py-1.5" style={hot ? { color: HOT } : undefined}><span className={hot ? "" : "text-ink"}>{r.label}</span><b className="tabular-nums shrink-0">{r.people}명</b></li>
      ))}
      {rows.length === 0 && <li className="px-3 py-1.5 text-mute text-[12px]">{empty}</li>}
    </ul>
  );
}

/** W61 — 도착 · 결제 화면 · 구매 표(기기·앱·시간대) */
function ArriveTable({ head, rows }: { head: string; rows: { key: string; label: string; arrive: number; pay: number; purchase: number }[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-hairline">
      <table className="w-full text-[12px] tabular-nums">
        <thead className="text-mute">
          <tr className="border-b border-hairline"><th className="text-left px-2 py-1.5 font-normal">{head}</th><th className="text-right px-2 py-1.5 font-normal">도착</th><th className="text-right px-2 py-1.5 font-normal">결제 화면</th><th className="text-right px-2 py-1.5 font-normal">구매</th></tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={4} className="px-2 py-3 text-mute">아직 없음</td></tr>}
          {rows.map(r => (
            <tr key={r.key} className="border-b border-hairline last:border-0">
              <td className="px-2 py-1.5 text-ink whitespace-nowrap">{r.label}</td>
              <td className="text-right px-2 py-1.5 text-ink">{r.arrive}</td>
              <td className="text-right px-2 py-1.5 text-ink">{r.pay}{r.arrive >= FEW_ROWS ? <span className="text-mute text-[10px]"> {Math.round((r.pay / r.arrive) * 100)}%</span> : null}</td>
              <td className="text-right px-2 py-1.5 text-ink">{r.purchase}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
const FEW_ROWS = 20;

/** W61 D — 맨 위 요약표: 단계 · 온 사람 · 나간 사람 · 나간 사람이 본 시간 · 마지막에 본 곳 */
function StageTable({ rows }: { rows: FunnelStageRow[] }) {
  const worst = rows.reduce((m, r) => (r.left > m ? r.left : m), 0);
  return (
    <div className="overflow-x-auto rounded-lg border border-hairline mb-5" data-funnel-stages>
      <table className="w-full text-[12px] tabular-nums">
        <thead className="text-mute">
          <tr className="border-b border-hairline align-bottom">
            <th className="text-left px-2 py-1.5 font-normal">단계</th><th className="text-right px-1.5 py-1.5 font-normal">온 사람</th>
            <th className="text-right px-1.5 py-1.5 font-normal">나간 사람</th><th className="text-right px-1.5 py-1.5 font-normal leading-tight">나간 사람<br />본 시간</th>
            <th className="text-left px-2 py-1.5 font-normal">마지막에 본 곳</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.key} className="border-b border-hairline last:border-0 align-top" data-stage={r.key}>
              <td className="px-2 py-1.5 text-ink whitespace-nowrap">{r.label}{r.few && <div className="text-mute text-[10px]">아직 적음</div>}</td>
              <td className="text-right px-1.5 py-1.5 text-ink">{r.came}</td>
              <td className="text-right px-1.5 py-1.5" style={worst > 0 && r.left === worst ? { color: HOT, fontWeight: 600 } : { color: "inherit" }}>
                {r.left}{!r.few && r.came > 0 ? <div className="text-mute text-[10px]">{Math.round((r.left / r.came) * 100)}%</div> : null}
              </td>
              <td className="text-right px-1.5 py-1.5 text-ink whitespace-nowrap">{secLabel(r.medianSec)}</td>
              <td className="px-2 py-1.5 text-ink text-[11px] leading-snug">{r.lastSeen ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** W61 — 지점마다 화면에 보인 초(1초 넘게 본 사람의 가운데값) · 닿았는데 3초도 안 보인 사람 */
function DwellTable({ rows }: { rows: FunnelDwellRow[] }) {
  if (rows.length === 0) return <p className="text-[12px] text-mute">아직 없음</p>;
  return (
    <div className="overflow-x-auto rounded-lg border border-hairline">
      <table className="w-full text-[12px] tabular-nums">
        <thead className="text-mute">
          <tr className="border-b border-hairline"><th className="text-left px-2 py-1 font-normal">지점</th><th className="text-right px-2 py-1 font-normal">본 사람</th><th className="text-right px-2 py-1 font-normal">가운데값</th><th className="text-right px-2 py-1 font-normal">훑고 지나감(3초 미만)</th></tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.key} className="border-b border-hairline last:border-0">
              <td className="px-2 py-1 text-ink">{r.label}</td><td className="text-right px-2 py-1 text-ink">{r.people}</td>
              <td className="text-right px-2 py-1 text-ink">{secLabel(r.medianSec)}</td><td className="text-right px-2 py-1 text-ink">{r.skim}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** W61 — 한 화면 보기 기록(나간 사람만): 본 시간 · 어디까지 · 마지막에 가운데 · 떠난 방법 · 지점별 초 · 단추 아닌 곳 누름 */
function LookSection({ id, title, sub, look, leftLabel, children }: { id: string; title: string; sub: string; look: FunnelLookStage; leftLabel: string; children?: React.ReactNode }) {
  return (
    <section className="mb-5 space-y-2" data-funnel-look={id}>
      <h2 className="text-[14px] font-semibold">{title} <span className="text-mute text-[11px] font-normal">· {sub}</span></h2>
      {children}
      <p className="text-[13px] text-ink">기록 {look.came}명 중 {leftLabel} <b className="tabular-nums">{look.left}명</b> · 본 시간 가운데값 <b className="tabular-nums">{secLabel(look.medianSec)}</b>{look.few ? <span className="text-mute text-[11px]"> · 아직 적음</span> : null}</p>
      <CountList rows={look.buckets} empty="아직 없음" />
      <p className="text-[12px] text-mute">어디까지 봤나(지점마다 닿은 사람)</p>
      <CountList rows={look.reach} empty="아직 없음" />
      <p className="text-[12px] text-mute">떠날 때 화면 가운데 있던 곳</p>
      <CountList rows={look.lastSeen} empty="아직 없음" hot />
      <p className="text-[12px] text-mute">떠난 방법</p>
      <CountList rows={look.how} empty="아직 없음" />
      <p className="text-[12px] text-mute">지점마다 화면에 보인 시간</p>
      <DwellTable rows={look.dwell} />
      {(look.taps.length > 0 || look.locks.length > 0) && <>
        <p className="text-[12px] text-mute">단추 아닌 곳을 누름 · 잠긴 칸을 누름(사람 수)</p>
        <CountList rows={[...look.taps.map(t => ({ ...t, key: `t:${t.key}` })), ...look.locks.map(t => ({ ...t, key: `l:${t.key}`, label: `잠긴 칸 · ${t.label}` }))]} empty="아직 없음" />
      </>}
    </section>
  );
}

/** 12/30 — 스위치(src/config/after-buy.ts)를 꺼 둔 줄은 「꺼 둠」: 그 줄의 0은 「안 팔렸다」가 아니라 「손님에게 안 보였다」. */
function xsellOff(x: FunnelXsellRow): boolean {
  const end = x.at.startsWith("grade-result") ? afterBuyOn("gradeEnd") : x.at.startsWith("wealth-result") ? afterBuyOn("wealthEnd") : true;
  if (x.card === "wealth-cp") return !afterBuyOn("pay");
  if (x.card === "own") return !afterBuyOn("family");
  if (x.card === "family" || x.card === "guisin") return !afterBuyOn(x.card) || !end;
  if (x.card === "mg") return !afterBuyOn("myeonggwa");
  return false;
}
/** 이번에 새로 켜는 산 뒤 카드 줄(결과지 끝 자식·귀신 · 살 때 할인 손님·세트)이 모두 0이면 — 올리기 전 날짜이거나 아직 끝까지 본 손님이 없다 */
const xsellNewEmpty = (rows: FunnelXsellRow[]) => rows.filter(x => (x.card === "family" || x.card === "guisin") && x.at !== "pay" || x.card === "wealth-cp" || x.card === "own")
  .every(x => !x.view && !x.open && !x.click && !x.buy);

function Pill({ to, on, children }: { to: string; on: boolean; children: React.ReactNode }) {
  return (
    <Link href={to} className={`px-3 h-8 inline-flex items-center rounded-full text-[13px] border whitespace-nowrap ${on ? "bg-ink text-canvas border-ink" : "border-hairline text-ink"}`}>
      {children}
    </Link>
  );
}

export default async function AdminFunnelPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  // 같은 집계를 JSON 으로(마케팅 대화가 매일 읽는다) — 확인은 그쪽에서 같은 비밀번호로 한다.
  if (sp.format === "json") {
    const qs = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (v === undefined ? [] : (Array.isArray(v) ? v : [v]).map(x => [k, x] as [string, string]))));
    qs.delete("format");
    redirect(`/api/admin/funnel${qs.toString() ? `?${qs}` : ""}`);
  }
  await requireAdminPassword("/admin/funnel");
  const q = parseFunnelQuery(sp);
  const r = await loadFunnelReport(q);
  const max = Math.max(1, r.total);
  const before = r.status === "before";

  return (
    <div className="container max-w-2xl py-5" data-admin-funnel>
      <header className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono text-mute">ADMIN / FUNNEL{r.demo ? " · 가짜 자료(로컬)" : ""}</p>
          <h1 className="text-xl font-semibold tracking-tight">어디서 나가나</h1>
        </div>
        <Link href="/admin" className="text-xs text-mute underline underline-offset-2 pt-1">관리자</Link>
      </header>

      <div className="space-y-2 mb-4">
        <div className="flex gap-2 flex-wrap">
          <Pill to={href(q, { product: "saju-grade", ad: null })} on={q.product === "saju-grade"}>사주 등급</Pill>
          <Pill to={href(q, { product: "guisin-saju", ad: null })} on={q.product === "guisin-saju"}>귀신사주</Pill>
          <span className="w-px bg-hairline mx-1" />
          {(Object.keys(PERIOD_LABEL) as FunnelPeriodKey[]).map(k => <Pill key={k} to={href(q, { periodKey: k })} on={q.periodKey === k}>{PERIOD_LABEL[k]}</Pill>)}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          <Pill to={href(q, { ad: null })} on={!q.ad}>광고 전체</Pill>
          {r.adOptions.map(tag => <Pill key={tag} to={href(q, { ad: tag })} on={q.ad === tag}>{tag}</Pill>)}
        </div>
        <div className="flex gap-2">
          <Pill to={href(q, { who: "ad" })} on={q.who === "ad"}>광고 눌러 온 손님</Pill>
          <Pill to={href(q, { who: "all" })} on={q.who === "all"}>전체 방문</Pill>
        </div>
        {(r.ways.length > 0 || q.way) && <div className="flex gap-2">
          <Pill to={href(q, { way: null })} on={!q.way}>두 길 모두</Pill>
          <Pill to={href(q, { way: "old" })} on={q.way === "old"}>지금 길</Pill>
          <Pill to={href(q, { way: "two" })} on={q.way === "two"}>짧은 길</Pill>
        </div>}
        {r.ways.length > 0 && <table className="w-full text-[13px] border border-hairline rounded-lg" data-ways>
          <thead><tr className="text-mute"><th className="text-left p-2">길</th><th>도착</th><th>입력 끝</th><th>결제 화면</th><th>구매</th><th>매출</th></tr></thead>
          <tbody>{r.ways.map(w => <tr key={w.key} className="border-t border-hairline text-center"><td className="text-left p-2">{w.label}</td><td>{w.arrive}</td><td>{w.lead}</td><td>{w.pay}</td><td>{w.purchase}</td><td>{w.revenue.toLocaleString("ko-KR")}원</td></tr>)}</tbody>
        </table>}
        {/* 1/1 결제 화면 두 판(강의 판·지금 판) — 판 표시(pv)가 남은 손님만. 위 거르기(기간·광고 손님·꼬리표·길·시험 방문 뺌)를 그대로 따른다. */}
        <PayViewsTable payViews={r.payViews} />
        {q.product !== "saju-grade" && r.xsell.out.orders > 0 && <p className="text-[12px] text-mute" data-xsell-out>등급 결과지에서 권해 판 것은 따로 — 이 기간 {r.xsell.out.orders}건 · <b className="tabular-nums text-ink">{r.xsell.out.revenue.toLocaleString("ko-KR")}원</b> (위 계단·광고 매출에 안 들어감)</p>}
        {(r.mg.orders > 0 || mgSwitchOn()) && q.product === "saju-grade" && <p className="text-[12px] text-mute" data-mg-sales>명과학은 따로 — 이 기간 {r.mg.orders}건 · <b className="tabular-nums text-ink">{r.mg.revenue.toLocaleString("ko-KR")}원</b> (위 매출에 안 들어감 · 광고·길 거르기 없음)</p>}
      </div>

      {r.missing === null ? (
        <p className="text-[12px] text-mute mb-3" data-missing="unknown">결제했는데 풀이를 못 받은 주문: 지금은 확인하지 못했습니다.</p>
      ) : r.missing.count > 0 ? (
        <div className="rounded-lg p-4 mb-3 text-white" style={{ background: "#B91C1C" }} role="alert" data-missing={r.missing.count}>
          <p className="text-[17px] font-bold">결제했는데 풀이를 못 받은 손님 {r.missing.count}명</p>
          <p className="text-[13px] mt-1">{r.missing.slugs.map(s => MISSING_NAME[s] ?? s).join(", ")} · 제일 오래 기다린 분 {waited(r.missing.oldestMin)}</p>
          <p className="text-[13px] mt-1">{r.missing.stuck > 0 ? `${r.missing.stuck}명은 자동으로 여러 번 만들어도 안 됐습니다. 직접 챙겨야 합니다.` : "자동으로 다시 만들고 있습니다."}</p>
        </div>
      ) : (
        <p className="text-[12px] text-mute mb-3" data-missing="0">최근 3일 결제한 분은 모두 풀이를 받았습니다.</p>
      )}
      {r.mail === null ? (
        <p className="text-[12px] text-mute mb-3" data-mail="unknown">결과 메일을 못 받은 주문: 지금은 확인하지 못했습니다.</p>
      ) : r.mail.count > 0 ? (
        <div className="rounded-lg p-4 mb-3 text-white" style={{ background: "#B91C1C" }} role="alert" data-mail={r.mail.count}>
          <p className="text-[17px] font-bold">결과 메일을 못 받은 손님 {r.mail.count}명</p>
          <p className="text-[13px] mt-1">{r.mail.stuck > 0 ? `${r.mail.stuck}명은 자동으로는 더 안 보냅니다. 결제 내역에서 직접 챙겨야 합니다.` : "자동으로 다시 보내고 있습니다."}</p>
        </div>
      ) : null}

      <section className="rounded-lg border border-hairline p-4 mb-3" data-funnel-headline>
        <p className="text-[12px] text-mute mb-1">{r.productLabel} · {r.period.label}{q.ad ? ` · ${q.ad}` : ""}</p>
        <p className="text-[19px] leading-snug font-semibold text-ink">{r.headline}</p>
        {r.subline && <p className="text-[13px] text-mute mt-1">{r.subline}</p>}
        {r.note.map(n => <p key={n} className="text-[12px] text-mute mt-1">· {n}</p>)}
        {!before && (
          <p className="text-[12px] text-mute mt-2" data-funnel-groups>
            광고 클릭 손님 {r.groups.adClick}명 · 심사·미리보기로 보이는 방문 {r.groups.review}명 · 구분 못 함 {r.groups.unknown}명
            {r.groups.qa ? ` · 우리 시험 방문 ${r.groups.qa}명(뺌)` : ""}
          </p>
        )}
        {!before && (
          <p className="text-[12px] text-mute mt-1" data-funnel-quick={r.quick}>
            바로 나감(심사 방문일 수 있음) {r.quick}명 — 도착하고 아무것도 안 한 방문(첫 화면을 3초 넘게 본 방문은 뺌) · 도착 {r.total}명 안에 들어 있어요
          </p>
        )}
        {!before && (
          <p className="text-[12px] text-mute mt-1" data-funnel-drops={r.look.drops.ip + r.look.drops.sess + r.look.drops.bad}>
            서버가 버린 기록 {r.look.drops.ip + r.look.drops.sess + r.look.drops.bad}건(사이트 전체)
            {r.look.drops.ip + r.look.drops.sess + r.look.drops.bad > 0 ? ` — 같은 IP 한도 ${r.look.drops.ip} · 한 손님 한도 ${r.look.drops.sess} · 모양 틀림 ${r.look.drops.bad}` : ""}
          </p>
        )}
      </section>

      {!before && <StageTable rows={r.stages} />}

      {!before && (
        <ol className="rounded-lg border border-hairline divide-y divide-hairline mb-5" data-funnel-steps>
          {r.steps.map((s, i) => (
            <li key={s.key} className="px-3 py-2" style={s.biggest ? { background: "rgba(248,113,113,0.12)" } : undefined} data-step={s.key} data-biggest={s.biggest ? "" : undefined}>
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span className="text-ink truncate"><span className="text-mute tabular-nums mr-1">{i + 1}</span>{s.label}</span>
                <b className="tabular-nums text-ink shrink-0">{s.people}명</b>
              </div>
              <div className="mt-1 h-2 rounded bg-hairline overflow-hidden">
                <div className="h-full rounded" style={{ width: `${(s.people / max) * 100}%`, background: s.biggest ? HOT : "rgba(250,250,250,0.7)" }} />
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-mute tabular-nums">
                <span>{i === 0 ? "시작" : s.few ? "앞 칸 대비 · 아직 적음" : s.keptPct === null ? "—" : `앞 칸 대비 ${s.keptPct}% 남음`}</span>
                <span style={s.biggest ? { color: HOT } : undefined}>{s.left === null ? "끝" : `여기서 ${s.left}명 나감`}</span>
              </div>
            </li>
          ))}
        </ol>
      )}

      {!before && (
        <section className="mb-5" data-funnel-pay>
          <h2 className="text-[14px] font-semibold mb-2">결제 단계 자세히 <span className="text-mute text-[11px] font-normal">· 실제로 그렇게 한 사람 수</span></h2>
          <ul className="rounded-lg border border-hairline divide-y divide-hairline text-[13px]">
            {r.pay.did.map(d => (
              <li key={d.key} className="flex justify-between gap-2 px-3 py-1.5"><span className="text-ink">{d.label}</span><b className="tabular-nums shrink-0">{d.people}명</b></li>
            ))}
            {r.pay.stops.map(s => (
              <li key={`${s.kind}|${s.code}`} className="flex justify-between gap-2 px-3 py-1.5" style={{ color: HOT }} data-pay-stop={s.kind}><span>{s.label}</span><b className="tabular-nums shrink-0">{s.people}명</b></li>
            ))}
            {r.pay.stops.length === 0 && <li className="px-3 py-1.5 text-mute text-[12px]">막힘·주문 실패·결제창에서 돌아온 기록 없음</li>}
          </ul>
        </section>
      )}

      {!before && (
        <section className="mb-5" data-funnel-after-open>
          <h2 className="text-[14px] font-semibold mb-2">결제창 연 뒤 <span className="text-mute text-[11px] font-normal">· 주문이 만들어진 사람</span></h2>
          <CountList rows={r.look.afterOpen.rows} empty="아직 없음" />
          {r.look.afterOpen.methods.length > 0 && (
            <ul className="mt-2 rounded-lg border border-hairline divide-y divide-hairline text-[13px]" data-funnel-methods>
              <li className="flex justify-between gap-2 px-3 py-1 text-[11px] text-mute"><span>마지막에 고른 결제수단</span><span>고름 · 삼</span></li>
              {r.look.afterOpen.methods.map(m => (
                <li key={m.key} className="flex justify-between gap-2 px-3 py-1.5"><span className="text-ink">{m.label}</span><b className="tabular-nums shrink-0">{m.people}명 · {m.bought}명</b></li>
              ))}
            </ul>
          )}
        </section>
      )}

      {!before && (
        <section className="mb-5" data-funnel-free-look>
          <h2 className="text-[14px] font-semibold mb-2">무료 결과 본 시간 <span className="text-mute text-[11px] font-normal">· 보다 떠난 기록 {r.look.free.people}명 · 손님당 마지막 기록</span></h2>
          <p className="text-[13px] text-ink mb-2">가운데값 <b className="tabular-nums">{secLabel(r.look.free.medianSec)}</b>{r.look.free.few ? <span className="text-mute text-[11px]"> · 아직 적음</span> : null}</p>
          <CountList rows={r.look.free.buckets} empty="아직 없음" />
          <p className="text-[12px] text-mute mt-3 mb-1">결제 단추를 안 누르고 나간 {r.look.free.leftPeople}명이 마지막에 보던 곳</p>
          <CountList rows={r.look.free.lastSeen} empty="아직 없음" hot />
          <p className="text-[12px] text-mute mt-3 mb-1">지점마다 화면에 보인 시간 · 기록 {r.look.freeDwell.people}명</p>
          <DwellTable rows={r.look.freeDwell.dwell} />
          {(r.look.freeDwell.taps.length > 0 || r.look.freeDwell.locks.length > 0) && <>
            <p className="text-[12px] text-mute mt-3 mb-1">단추 아닌 곳을 누름 · 잠긴 칸을 누름(사람 수)</p>
            <CountList rows={[...r.look.freeDwell.taps.map(t => ({ ...t, key: `t:${t.key}` })), ...r.look.freeDwell.locks.map(t => ({ ...t, key: `l:${t.key}`, label: `잠긴 칸 · ${t.label}` }))]} empty="아직 없음" />
          </>}
        </section>
      )}

      {!before && (
        <LookSection id="landing" title="첫 화면" sub="시작 단추를 안 누르고 나간 사람만 · 손님당 마지막 기록" look={r.look.landing} leftLabel="시작 안 누르고 나감">
          <p className="text-[12px] text-mute">화면이 다 떠서 움직이기까지 가운데값 {r.look.landing.loadMedianSec === null ? "—" : `${r.look.landing.loadMedianSec}초`}
            {r.look.hitSeen ? ` · 주소는 열렸는데 첫 화면이 뜨기 전에 나감 ${r.look.hitOnly}명(도착 숫자에 안 들어 있음)` : ""}</p>
        </LookSection>
      )}

      {!before && (
        <section className="mb-5 space-y-2" data-funnel-input>
          <h2 className="text-[14px] font-semibold">입력 <span className="text-mute text-[11px] font-normal">· 시작 단추를 누른 {r.look.input.came}명</span></h2>
          <p className="text-[13px] text-ink">무료 결과 전에 나감 <b className="tabular-nums">{r.look.input.left}명</b> · 나간 사람이 쓴 시간 가운데값 <b className="tabular-nums">{secLabel(r.look.input.leftMedianSec)}</b> · 끝낸 사람 {secLabel(r.look.input.doneMedianSec)}{r.look.input.few ? <span className="text-mute text-[11px]"> · 아직 적음</span> : null}</p>
          <p className="text-[12px] text-mute">나간 사람이 마지막에 닿은 곳</p>
          <CountList rows={r.look.input.lastStep} empty="아직 없음" hot />
          <p className="text-[12px] text-mute">나갈 때 비어 있던 칸</p>
          <CountList rows={r.look.input.miss} empty="아직 없음" />
          <p className="text-[12px] text-mute">나간 방법</p>
          <CountList rows={r.look.input.how} empty="아직 없음" />
          <p className="text-[12px] text-mute">막힘(사람 수)</p>
          <CountList rows={r.look.input.blocks} empty="막힌 기록 없음" />
          <p className="text-[12px] text-mute" data-funnel-wait>마지막 단추 뒤 기다림 · 기록 {r.look.input.wait.people}명 · 결과까지 가운데값 {secLabel(r.look.input.wait.medianSec)} · 기다리다 나감 {r.look.input.wait.left}명 · 결과 못 받음 {r.look.input.wait.fail}명</p>
        </section>
      )}

      {!before && (
        <LookSection id="pay" title="결제칸 본 시간" sub="결제수단을 안 누르고 나간 사람만 · 결제창으로 넘어간 건 나감이 아님" look={r.look.pay} leftLabel="수단 안 누르고 나감">
          {/* W63 — 결제수단 위 「재물운 같이 보기」 체크 줄(우리 DB 기록만 · 묶음 구매는 구매 장부 + 주문 표시) */}
          {q.product === "saju-grade" && (
            <p className="text-[12px] text-mute" data-funnel-addon>재물운 같이 담기 — 체크 줄 봄 <b className="tabular-nums text-ink">{r.look.addon.view}명</b> · 체크 <b className="tabular-nums text-ink">{r.look.addon.on}명</b> · 체크 풀기 <b className="tabular-nums text-ink">{r.look.addon.off}명</b> · 묶음 구매 <b className="tabular-nums text-ink">{r.look.addon.paid}명</b></p>
          )}
        </LookSection>
      )}

      {!before && (
        <section className="mb-5 space-y-2" data-funnel-paid>
          <h2 className="text-[14px] font-semibold">결제 뒤 <span className="text-mute text-[11px] font-normal">· 산 사람 {r.look.after.came}명</span></h2>
          <p className="text-[13px] text-ink">풀이 뜨기까지 가운데값 <b className="tabular-nums">{secLabel(r.look.after.wait.medianSec)}</b> · 기록 {r.look.after.wait.people}명</p>
          <CountList rows={r.look.after.wait.rows} empty="아직 없음" />
          {q.product === "saju-grade" && <p className="text-[12px] text-mute" data-funnel-upsell>재물운 카드 봄 {r.look.after.upsell.view}명 · 누름 {r.look.after.upsell.click}명 · 가족 카드 봄 {r.look.after.family.view}명 · 누름 {r.look.after.family.click}명 · 귀신 카드 봄 {r.look.after.ghost.view}명 · 누름 {r.look.after.ghost.click}명</p>}
          {q.product === "saju-grade" && <CountList rows={r.look.after.upsellAt} empty="재물운 카드 자리별 기록 아직 없음" />}
          {q.product === "saju-grade" && r.look.after.mg.map(m => (
            <p key={m.key} className="text-[12px] text-mute" data-funnel-mg={m.key}>명과학 · {m.label} 봄 {m.view}명 · 누름 {m.click}명</p>
          ))}
          {q.product === "saju-grade" && r.xsell.rows.length > 0 && <>
            <h3 className="text-[13px] font-semibold pt-2">산 뒤 카드 자리별 <span className="text-mute text-[11px] font-normal">· 이 기간 전체(광고·길 거르기 없음) · 사람 = 방문자 · 산 사람 = 결제 건 · 위 두 길·매출에 안 들어감 · 자식 카드로 온 가족 방문 {r.xsell.famVisits}명은 도착에서 뺌</span></h3>
            <table className="w-full text-[12px] border border-hairline rounded-lg" data-xsell>
              <thead><tr className="text-mute"><th className="text-left p-2">자리</th><th className="text-left">카드</th><th>봄</th><th>펼침</th><th>누름</th><th>삼</th><th>매출</th></tr></thead>
              <tbody>{r.xsell.rows.map(x => { const off = xsellOff(x); return <tr key={`${x.at}|${x.card}`} className={`border-t border-hairline text-center${off ? " text-mute" : ""}`} data-xsell-row={`${x.at}|${x.card}`} data-xsell-off={off || undefined}>
                <td className="text-left p-2">{x.atLabel}</td><td className="text-left">{x.cardLabel}{x.size === "big" ? " · 큰 카드" : ""}{off && <span className="ml-1 px-1 rounded border border-hairline text-[10px] whitespace-nowrap">꺼 둠</span>}</td>
                <td className="tabular-nums">{x.view}</td><td className="tabular-nums">{x.open ?? "—"}</td><td className="tabular-nums">{x.click}</td>
                <td className="tabular-nums">{x.buy ?? "—"}</td><td className="tabular-nums">{x.revenue === null ? "—" : `${x.revenue.toLocaleString("ko-KR")}원`}</td>
              </tr>; })}</tbody>
            </table>
            {xsellNewEmpty(r.xsell.rows) && <p className="text-[12px] text-ink" data-xsell-empty>아직 새 산 뒤 카드(결과지 끝 자식·귀신) 기록이 없어요. 올린 뒤 유료 결과지를 끝까지 내린 손님부터 쌓여요 — 올리기 전 날짜는 0이 맞아요.</p>}
            <p className="text-[11px] text-mute">0 = 그 카드가 화면에 뜬 손님이 아직 없음 · 「꺼 둠」 = 스위치를 꺼서 손님에게 안 보이는 줄(src/config/after-buy.ts) · 살 때 재물운은 더 받은 돈(9,900원·세트 10,000원)만 매출로 셈 · 명과학은 명과학 화면에서 사서 「삼」을 못 셈(위 「명과학은 따로」 줄)</p>
          </>}
        </section>
      )}

      {!before && (
        <LookSection id="read" title="유료 결과지 읽기" sub="같은 방문에서 연 결과지 · 손님당 마지막 기록" look={r.look.after.read} leftLabel="읽다 나감" />
      )}

      {!before && (
        <section className="mb-5" data-funnel-errors={r.look.errors.total}>
          <h2 className="text-[14px] font-semibold mb-2">화면 오류 <span className="text-mute text-[11px] font-normal">· 사이트 전체 {r.look.errors.total}건 · 많은 순 10</span></h2>
          <ul className="rounded-lg border border-hairline divide-y divide-hairline text-[13px]">
            {r.look.errors.rows.map(e => (
              <li key={e.key} className="flex justify-between gap-2 px-3 py-1.5"><span className="text-ink break-all">{e.label}</span><b className="tabular-nums shrink-0">{e.people}명 · {e.count}건</b></li>
            ))}
            {r.look.errors.rows.length === 0 && <li className="px-3 py-1.5 text-mute text-[12px]">오류 기록 없음</li>}
          </ul>
        </section>
      )}

      {!before && (
        <section className="mb-5 space-y-2" data-funnel-devices>
          <h2 className="text-[14px] font-semibold">기기·앱</h2>
          <ArriveTable head="기기" rows={r.look.devices} />
          <ArriveTable head="앱" rows={r.look.apps} />
        </section>
      )}

      {!before && (
        <section className="mb-5" data-funnel-returns>
          <h2 className="text-[14px] font-semibold mb-2">같은 사람 다시 옴 <span className="text-mute text-[11px] font-normal">· 이 기간 {r.look.returns.visitors}명(같은 휴대폰·브라우저)</span></h2>
          <CountList rows={r.look.returns.rows} empty="아직 없음" />
        </section>
      )}

      {!before && (
        <section className="mb-5" data-funnel-hours>
          <h2 className="text-[14px] font-semibold mb-2">도착 시간대 <span className="text-mute text-[11px] font-normal">· 한국시간</span></h2>
          <ArriveTable head="시간" rows={r.look.hours} />
        </section>
      )}

      {!before && (
        <section className="mb-5" data-funnel-ads>
          <h2 className="text-[14px] font-semibold mb-2">광고별 <span className="text-mute text-[11px] font-normal">· 꼬리표 대소문자 구분 · {r.productLabel}만</span></h2>
          <div className="overflow-x-auto rounded-lg border border-hairline">
            <table className="w-full text-[12px] tabular-nums">
              <thead className="text-mute">
                <tr className="border-b border-hairline align-bottom">
                  <th className="text-left px-2 py-1.5 font-normal">광고</th>
                  {r.adColumns.map(c => <th key={c} className="text-right px-1.5 py-1.5 font-normal text-[11px] leading-tight">{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {r.ads.length === 0 && <tr><td colSpan={r.adColumns.length + 1} className="px-2 py-3 text-mute">아직 없음</td></tr>}
                {r.ads.map(a => (
                  <Fragment key={a.tag}>
                    <tr>
                      <td className="px-2 pt-2 align-top whitespace-nowrap">
                        <Link href={href(q, { ad: a.tag })} className="underline underline-offset-2 text-ink">{a.tag}</Link>
                      </td>
                      {a.cols.map((n, i) => (
                        <td key={i} className="text-right px-1.5 pt-2 align-top">
                          <div className="text-ink">{n}</div>
                          {i > 0 && <div className="text-mute text-[10px]">{a.few ? "" : a.cols[0] > 0 ? `${Math.round((n / a.cols[0]) * 100)}%` : ""}</div>}
                        </td>
                      ))}
                    </tr>
                    <tr className="border-b border-hairline last:border-0">
                      <td colSpan={r.adColumns.length + 1} className="px-2 pb-2 pt-0.5 text-[11px] text-mute">
                        {a.few ? `아직 적음(${a.arrive}명)` : a.worst ? <>제일 많이 나간 곳: 〈{a.worst.label}〉 전 <span style={{ color: HOT }}>{a.worst.left}명</span></> : "—"}
                        {a.quick > 0 && <span data-ad-quick={a.quick}> · 바로 나감 {a.quick}명</span>}
                      </td>
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <FunnelQaMark />
      <p className="text-[11px] text-mute mt-3">
        사람 = 방문(세션) 하나 · 가장 깊이 간 곳 기준 · 한국시간 · 읽은 줄 {r.rows.toLocaleString("ko-KR")}{r.capped ? " (너무 많아 일부만 — 기간을 줄여 보세요)" : ""}
        {" · "}<Link href={`${href(q, {})}${href(q, {}).includes("?") ? "&" : "?"}format=json`} className="underline underline-offset-2">JSON</Link>
      </p>
    </div>
  );
}
