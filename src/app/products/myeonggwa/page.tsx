import type { Metadata } from "next";
import { MG_PACKS } from "@/config/myeonggwa";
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

/** DB 를 쓸 수 없는 미리보기(로컬·개발 서버)에서만 쓰는 자리표 id — 주문 요청 모양을 볼 수 있게. 운영은 항상 DB 의 id 다. */
const PREVIEW_IDS: Record<string, string> = Object.fromEntries(
  MG_PACKS.map((p, i) => [p.slug, `00000000-0000-4000-8000-00000000000${i + 1}`]),
);

async function packIds(): Promise<Record<string, string>> {
  if (!isSupabaseConfigured()) return PREVIEW_IDS;
  try {
    const { data } = await createServiceClient()
      .from("products")
      .select("id, slug, is_active")
      .in("slug", MG_PACKS.map((p) => p.slug));
    const ids: Record<string, string> = Object.fromEntries((data ?? []).filter((row) => row.is_active).map((row) => [row.slug, row.id]));
    // 개발 서버(가짜 DB 주소)에서만 자리표로 — 운영 빌드는 DB 에 없는 묶음이면 주문을 막는다(화면이 「지금은 받을 수 없어요」)
    if (!Object.keys(ids).length && process.env.NODE_ENV !== "production") return PREVIEW_IDS;
    return ids;
  } catch {
    return process.env.NODE_ENV !== "production" ? PREVIEW_IDS : {};
  }
}

function directReady(): boolean {
  try {
    return directPayReady();
  } catch {
    return false;
  }
}

export default async function MyeonggwaPage() {
  const ids = await packIds();
  return <MgProductPage packIds={ids} directPay={directReady()} />;
}
