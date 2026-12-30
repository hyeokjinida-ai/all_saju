import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MG_PACKS } from "@/config/myeonggwa";
import { mgSalePacks, mgSwitchOn } from "@/lib/mg-sale";
import { createServiceClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { directPayReady } from "@/lib/toss/keys";
import { MgProductPage } from "@/components/products/myeonggwa/MgProductPage";

// 명운록 · 명과학 운명 기록(12/28 형님 「그냥 저 명과학 팔게 세팅해줘」) — 12/2 v1.6 상품 페이지 그림 그대로.
// 이 서버 쪽은 두 가지만 정한다: 묶음 4개의 상품 행 id(주문 만들기에 쓴다) · 토스 자체창(간편결제 큰 단추)을 켤 수 있는지.
// 값·권 이름은 화면도 주문도 src/config/myeonggwa.ts 한 표를 쓴다.

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "명운록 · 명과학 운명 기록",
  description: "조선 명과학 3법(녹명·복서·추택)으로 타고난 그릇과 길흉, 돈·인연이 찾아오는 달까지 적어 드립니다.",
};

/** Supabase 가 없는 로컬 화면에서만 쓰는 자리표 id — 주문 요청 모양을 볼 수 있게. 운영은 항상 DB 의 id 다. */
const PREVIEW_IDS: Record<string, string> = Object.fromEntries(
  MG_PACKS.map((p, i) => [p.slug, `00000000-0000-4000-8000-00000000000${i + 1}`]),
);

function directReady(): boolean {
  try {
    return directPayReady();
  } catch {
    return false;
  }
}

// W75 — props 를 선택값(= {})으로 두면 next build 의 페이지 타입 검사가 막힌다(2b18532 그대로는 build 실패). 시험은 빈 searchParams 를 넘긴다.
export default async function MyeonggwaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // 스위치가 꺼졌거나 상품 행이 없으면 화면째 막는다 — 보이는데 결제가 안 되는 상태를 만들지 않는다(lib/mg-sale.ts)
  const ids = !mgSwitchOn() ? null : isSupabaseConfigured() ? await mgSalePacks(createServiceClient()) : PREVIEW_IDS;
  if (!ids) notFound();
  return <MgProductPage packIds={ids} directPay={directReady()} startOne={(await searchParams)?.n === "1"} />;
}
