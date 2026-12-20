"use client";

import Image from "next/image";
import { PillarChart } from "@/components/saju/PillarChart";
import { ELEMENT_META, type ResultView, type ElementKey } from "@/lib/saju/result-view";
import type { SajuGrade } from "@/lib/saju/grade";
import type { ChartRow } from "@/lib/saju/teaser";
import { formatKRW } from "@/lib/utils";

export function SajuGradeTeaser({ grade, loading, name, birthDate, price, compareAtPrice, onBuyClick, payInView,
  pillars, chartRows = [] }: {
  grade: SajuGrade | null; loading: boolean; name: string; birthDate: string; price: number;
  compareAtPrice?: number | null; onBuyClick?: () => void; payInView: boolean;
  pillars?: ResultView["pillars"] | null; chartRows?: ChartRow[];
}) {
  if (loading) return <p role="status" className="py-8 text-center text-bone-soft">만세력으로 등급을 계산하고 있어요…</p>;
  if (!grade) return <p className="font-myeongjo py-6 text-center text-[13px] leading-[1.75] text-bone-soft">미리보기는 지금 준비하지 못했어요. 결과지는 정상적으로 만들어져요.</p>;
  const shown = (pillars ?? []).slice().reverse().filter(p => p.gan.char !== "?");
  const total = grade.ohaeng.reduce((n, o) => n + o.count, 0);
  return (
    <article className="world-sangun space-y-10 text-bone-soft" data-saju-grade={grade.tier}>
      <header className="text-center">
        <p className="text-[11px] tracking-[0.2em] text-gold-soft">만세력 · 등급 판정</p>
        <h2 className="font-myeongjo mt-3 text-[28px] font-bold text-gold-bright">{name ? `${name}님의 사주 등급` : "당신의 사주 등급"}</h2>
        <p className="mt-3 text-[13px]">방금 만세력으로 여덟 글자를 계산했어요</p>
        {birthDate && <p className="mt-2 text-[11px] text-gold-soft">{birthDate.replaceAll("-", ".")}</p>}
      </header>

      <section aria-label="내 등급 판정" className="relative overflow-hidden rounded-md border border-gold-line bg-[var(--sangun-ink)] px-4 py-7 text-center">
        <span aria-hidden="true" className="font-brush absolute -right-3 top-5 text-[200px] leading-none text-gold-bright opacity-[0.06]">{grade.hanja}</span>
        <p className="relative text-[11px] tracking-[0.2em] text-gold-soft">나의 타고난 자리</p>
        <p className="font-myeongjo relative mt-3 text-[60px] font-bold leading-none text-gold-bright">{grade.gradeLabel}</p>
        <p className="font-myeongjo relative mt-4 text-[28px] text-bone">{grade.animal} · {grade.hanja}</p>
        <p className="relative mt-4 inline-block rounded-full border border-gold-line px-5 py-2 text-[17px] text-gold-bright">상위 {grade.rankPercent}%</p>
        {grade.archetype && <p className="font-myeongjo relative mt-6 text-[17px] text-gold-bright">{grade.archetype}</p>}
        <h3 className="font-myeongjo relative mt-4 text-[19px] leading-relaxed text-bone">{grade.headline}</h3>
        <p className="relative mt-4 text-[13px] leading-[1.75]">{grade.verdict}</p>
        <p className="relative mt-4 text-[13px] leading-relaxed text-gold-soft">{grade.keyline}</p>
        <p className="mt-3 text-[11px] text-gold-soft">원국 지표 {grade.score} / 100</p>
      </section>

      <section aria-label="1~7등급 계단">
        <h3 className="font-myeongjo text-center text-[23px] text-gold-bright">일곱 칸 중, 나의 자리</h3>
        <ol className="mt-5 flex items-end gap-1">
          {grade.ladder.map((r, i) => <li key={r.tier} aria-current={r.mine ? "step" : undefined} className={`min-w-0 flex-1 rounded-t-md border px-0.5 pb-3 pt-2 text-center ${r.mine ? "border-gold-bright bg-gold-bright/10 text-gold-bright" : "border-gold-pale text-gold-soft"}`} style={{ minHeight: 140 - i * 8 }}>
            <span className="block min-h-4 text-[10px] font-bold">{r.mine ? "내 자리" : ""}</span><span className="font-brush mt-1 block text-[28px] leading-none">{r.hanja}</span><span className="mt-2 block text-[11px]">{r.tier}등급</span><span className="block text-[10px]">{r.animal}</span><span className="mt-1 block text-[10px]">{r.rankPercent}%</span>
          </li>)}
        </ol>
        <p className="mt-3 text-[11px] leading-relaxed text-gold-soft">등급과 상위 %는 산식에 따른 서비스 기준 지표예요. 실제 인구 통계나 사람의 가치를 뜻하지 않아요.</p>
      </section>

      <section aria-labelledby="grade-reasons"><h3 id="grade-reasons" className="font-myeongjo text-[23px] text-gold-bright">왜 이 등급인지</h3><ol className="mt-5 space-y-3">{grade.reasons.map((reason, i) => <li key={reason} className="flex gap-3 rounded-md border border-gold-pale p-4"><span className="font-myeongjo text-gold-bright">0{i + 1}</span><p className="text-[13px] leading-[1.75]">{reason}</p></li>)}</ol></section>

      <section aria-labelledby="grade-potential"><h3 id="grade-potential" className="font-myeongjo text-[23px] text-gold-bright">타고난 잠재력, 여섯 가지</h3><div className="mt-6 space-y-5">{grade.potential.map(p => <div key={p.key}><div className="flex items-baseline justify-between gap-2 text-[13px]"><span className="text-bone">{p.label}</span><span><strong className="text-[17px] text-gold-bright">{p.score}</strong><span className="ml-2 text-[11px] text-gold-soft">상위 {p.percent}%</span></span></div><div role="meter" aria-label={p.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.score} className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gold-bright" style={{ width: `${p.score}%` }} /></div></div>)}</div></section>

      <section aria-labelledby="grade-chart"><h3 id="grade-chart" className="font-myeongjo text-[23px] text-gold-bright">사주 여덟 글자</h3>
        {shown.length > 0 && <PillarChart shown={shown} rows={chartRows} />}
        {shown.length > 0 && shown.length < 4 && <p className="mt-3 text-[11px] leading-relaxed text-gold-soft">태어난 시각을 몰라 시주를 제외한 {shown.length * 2}글자로 계산했어요.</p>}
        <h4 className="font-myeongjo mt-7 text-[19px] text-bone">오행 균형</h4>
        <div className="mt-4 space-y-3">{grade.ohaeng.map(o => <div key={o.key} className="flex items-center gap-3 text-[13px]"><span className="w-12 shrink-0">{o.hanja} {o.ko}</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${total ? o.count / total * 100 : 0}%`, background: ELEMENT_META[o.key as ElementKey]?.bar }} /></div><span className="w-7 text-right text-gold-soft">{o.count}개</span></div>)}</div>
        {grade.sinsal.length > 0 && <><h4 className="font-myeongjo mt-7 text-[19px] text-bone">원국에서 확인된 신살</h4><ul className="mt-3 flex flex-wrap gap-2">{grade.sinsal.map(s => <li key={s} className="rounded-full border border-gold-line px-3 py-1.5 text-[11px] text-gold-bright">{s}</li>)}</ul></>}
      </section>

      <section aria-label="박수무당의 한마디" className="overflow-hidden rounded-md border border-gold-pale bg-[var(--sangun-ink)]">
        <Image src="/products/sangun/t2-read.webp" alt="사주 장부를 펼쳐 읽는 박수무당" width={840} height={1050} sizes="(max-width: 560px) calc(100vw - 80px), 480px" className="h-[240px] w-full object-cover object-top" />
        <div className="space-y-4 p-4"><p className="text-[11px] tracking-widest text-gold-soft">등급 판정관 · 박수무당</p>{grade.bubbles.map((b, i) => <div key={i} className="relative rounded-md border border-gold-line bg-white/[0.04] px-4 py-3 before:absolute before:-left-1 before:top-4 before:h-2 before:w-2 before:rotate-45 before:border-b before:border-l before:border-gold-line before:bg-[var(--sangun-ink)]"><p className="font-myeongjo text-[17px] leading-[1.75] text-bone">{b.text}</p><p className="mt-1 text-[11px] text-gold-soft">{b.who}</p></div>)}</div>
      </section>

      <section aria-labelledby="grade-locked"><p className="text-[11px] tracking-widest text-gold-soft">등급 다음, 내 삶에 쓰는 법</p><h3 id="grade-locked" className="font-myeongjo mt-2 text-[28px] text-gold-bright">아직 잠겨 있는 다섯 장</h3><div className="mt-6 space-y-3">{grade.lockedToc.map((chapter, i) => <div key={chapter.title} className="rounded-md border border-gold-pale bg-white/[0.025] p-4"><p className="text-[11px] text-gold-soft">0{i + 1} · 🔒 유료 풀이에서 열림</p><h4 className="font-myeongjo mt-2 text-[19px] text-bone">{chapter.title}</h4><p className="mt-2 text-[13px]">{chapter.teaser}</p><p className="mt-4 select-none text-[13px] leading-relaxed text-gold-soft">{chapter.mask.split("███").map((part, j) => <span key={j}>{j > 0 && <span aria-label="잠긴 내용" className="mx-1 inline-block rounded-sm bg-gold-soft/30 px-2 blur-[2px]">███</span>}{part}</span>)}</p></div>)}</div></section>

      <section aria-label="전체 풀이 구매" className={`rounded-md border bg-[var(--sangun-ink)] p-5 text-center ${payInView ? "border-gold-pale" : "border-gold-bright"}`}>
        <p className="font-myeongjo text-[23px] text-gold-bright">등급 너머의 이야기를 열어요</p>
        <p className="mt-4 text-[13px] leading-[1.75]">무료로 본 등급은 여기까지예요.<br />유료 풀이에서 돈·직업·연애·흉살 대처를 열어요.</p>
        <p className="mt-6">{compareAtPrice != null && compareAtPrice > price && <del className="mr-3 text-[15px] text-gold-soft">{formatKRW(compareAtPrice)}</del>}<strong className="text-[34px] text-gold-bright">{formatKRW(price)}</strong></p>
        <button type="button" onClick={onBuyClick} className="mt-5 min-h-14 w-full rounded-md bg-gold-bright px-3 text-[15px] font-bold text-[var(--sangun-ink)] hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-bright">내 사주 전체 풀이 열기 →</button>
      </section>
    </article>
  );
}
