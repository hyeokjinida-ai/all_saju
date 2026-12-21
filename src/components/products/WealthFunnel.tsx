"use client";
import { useEffect, useRef, useState } from "react";
import { WEALTH_TOC } from "@/lib/saju/wealth-toc";
import type { WealthInput } from "@/lib/saju/wealth-reading";
import { PaySheet } from "@/components/checkout/PaySheet";
import { WealthPreviewPay } from "./WealthPreviewPay";

export function WealthFunnel({ demo, preview }: { demo?: string; preview: boolean }) {
  const match = demo?.match(/^(\d{4})(\d{2})(\d{2})\.([mf])$/);
  const [input, setInput] = useState<WealthInput>({ birthDate: match ? `${match[1]}-${match[2]}-${match[3]}` : '1994-06-01',
    birthTime: null, timeUnknown: true, gender: match?.[4] === 'm' ? 'male' : 'female', calendar: 'solar' });
  const [stage, setStage] = useState(demo ? 'form' : 'intro');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [snippet, setSnippet] = useState('');
  const [pay, setPay] = useState(false);
  const fired = useRef(false);
  async function analyze() {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/saju/chart', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...input, slug: 'saju-grade-wealth' }) });
      const data = await response.json();
      if (!data.ok) throw new Error('명식을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.');
      const day = data.view?.pillars?.find((p: { isDay?: boolean }) => p.isDay);
      setSnippet(`${day?.gan?.char || '확인된 일간'}에서 돈을 대하는 습관을 살펴봐요. 많이 버는 날만 기다리기보다 들어온 돈이 머물 자리를 정하는 것부터 시작해요. 나머지 여덟 장은 결제를 마친 뒤 이어 읽을 수 있어요.`);
      setStage('preview');
    } catch (e) { setError(e instanceof Error ? e.message : '다시 시도해 주세요.'); } finally { setBusy(false); }
  }
  useEffect(() => { if (demo && !fired.current) { fired.current = true; void analyze(); } }, []); // initial demo only
  return <main className="mx-auto max-w-md px-6 py-10 text-[#e6ddcb] min-h-screen bg-[#171512]">
    <p className="text-[#c5a46c] tracking-widest text-sm mb-4">命運錄 · 재물 기록</p>
    <h1 className="font-myeongjo text-3xl mb-4">재물운 사주</h1>
    <p className="leading-7 mb-6">벌고 쓰고 남기는 나만의 방식을 여덟 장에 담았어요. 명식의 단서를 일상의 선택으로 옮겨 보세요.</p>
    {stage === 'intro' && <button className="w-full bg-[#c5a46c] text-black p-4 mb-8 rounded-lg" onClick={() => setStage('form')}>내 명식으로 시작하기</button>}
    {stage === 'form' && <form className="space-y-5 mb-8" onSubmit={e => { e.preventDefault(); void analyze(); }}>
      <label className="block">생년월일<input className="block w-full p-3 bg-[#2b2721] mt-2" type="date" required value={input.birthDate} onChange={e => setInput({ ...input, birthDate: e.target.value })} /></label>
      <label className="block">성별<select className="block w-full p-3 bg-[#2b2721] mt-2" value={input.gender} onChange={e => setInput({ ...input, gender: e.target.value as WealthInput['gender'] })}><option value="female">여성</option><option value="male">남성</option></select></label>
      <label className="block">달력<select className="block w-full p-3 bg-[#2b2721] mt-2" value={input.calendar} onChange={e => setInput({ ...input, calendar: e.target.value as WealthInput['calendar'] })}><option value="solar">양력</option><option value="lunar">음력</option></select></label>
      <label className="block"><input type="checkbox" checked={input.timeUnknown} onChange={e => setInput({ ...input, timeUnknown: e.target.checked })} /> 태어난 시간 모름</label>
      {!input.timeUnknown && <label className="block">태어난 시간<input className="block w-full p-3 bg-[#2b2721]" type="time" required value={input.birthTime || ''} onChange={e => setInput({ ...input, birthTime: e.target.value })} /></label>}
      <button className="w-full bg-[#c5a46c] text-black p-4 rounded-lg" disabled={busy}>{busy ? '명식을 읽고 있어요…' : '무료 한 조각 읽기'}</button>
    </form>}
    {error && <p role="alert" className="mb-4">{error}</p>}
    {stage === 'preview' && <section className="border-y border-[#65563f] py-6 mb-6" data-testid="wealth-free-preview"><h2 className="font-myeongjo text-xl mb-3">돈을 남기는 습관의 시작</h2><p className="leading-8">{snippet}</p></section>}
    <h2 className="font-myeongjo text-xl mb-3">여덟 장의 이야기</h2>
    <ol className="space-y-3 mb-8">{WEALTH_TOC.map((title, i) => <li key={title} className="border-b border-[#39332b] pb-2 text-sm">{i + 1}부 · {title}{stage === 'preview' && <span className="float-right text-[#b89b68]">잠금</span>}</li>)}</ol>
    <p className="text-3xl mb-4 font-bold">14,900원</p>
    {stage === 'preview' && <button className="w-full bg-[#c5a46c] text-black rounded-lg p-4 font-bold" onClick={() => setPay(true)}>재물운 여덟 장 열기</button>}
    <PaySheet open={pay} onClose={() => setPay(false)} dark>
      {preview ? <WealthPreviewPay sku="saju-grade-wealth" input={input} /> : <p className="p-6">현재 결제 접수를 받지 않아요.</p>}
    </PaySheet>
  </main>;
}
