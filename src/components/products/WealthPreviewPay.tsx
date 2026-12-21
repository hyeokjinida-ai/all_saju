"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { gradeRequestQuote } from "@/lib/saju/grade-upsell";
import type { WealthInput } from "@/lib/saju/wealth-reading";

export function WealthPreviewPay({ sku, input }: { sku: string; input: WealthInput }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const quote = gradeRequestQuote({ sku });
  if (!quote || quote.conflict) return null;
  return <div className="space-y-4 p-5 text-bone" data-testid="preview-payment">
    <h2 className="font-myeongjo text-xl">미리보기 · 가상 결제(실제 결제 아님)</h2>
    <p>정가 {quote.regularTotal.toLocaleString()}원</p>
    {!!quote.saleDiscount && <p>오늘만 할인 −{quote.saleDiscount.toLocaleString()}원</p>}
    {!!quote.packDiscount && <p>패키지 추가 할인 −{quote.packDiscount.toLocaleString()}원</p>}
    {!!quote.totalDiscount && <p>모두 할인 −{quote.totalDiscount.toLocaleString()}원 ({quote.discountPercent}%)</p>}
    <p className="text-2xl font-bold">{quote.price.toLocaleString()}원</p>
    <button className="w-full rounded-lg bg-[#c5a46c] px-3 py-4 text-[#181512] font-bold disabled:opacity-50" disabled={busy}
      onClick={async () => {
        setBusy(true); setError("");
        try {
          const response = await fetch('/api/orders/create', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ checkoutSku: sku, displayedAmount: quote.price, ...input,
              birthTime: input.timeUnknown ? null : input.birthTime || null }) });
          const json = await response.json();
          if (!response.ok) throw new Error(json.error || '주문을 저장하지 못했어요. 다시 시도해 주세요.');
          router.push(json.redirect);
          router.refresh();
        } catch (e) { setError(e instanceof Error ? e.message : '다시 시도해 주세요.'); setBusy(false); }
      }}>{busy ? '주문을 기록하고 있어요…' : '가상 결제 완료하기'}</button>
    {error && <p role="alert">{error}</p>}
  </div>;
}
