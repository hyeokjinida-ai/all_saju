import { Fragment } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminPassword } from "@/lib/admin-auth";
import { loadFunnelReport, parseFunnelQuery, type FunnelQuery } from "@/lib/funnel-report";
import { PERIOD_LABEL, type FunnelPeriodKey } from "@/lib/funnel-aggregate";
import { FunnelQaMark } from "./FunnelQaMark";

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
            바로 나감(심사 방문일 수 있음) {r.quick}명 — 도착하고 아무것도 안 한 방문 · 도착 {r.total}명 안에 들어 있어요
          </p>
        )}
      </section>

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
