// 명과학 판매 스위치(12/30) — 카드(등급·재물운 결과지 끝)·상품 화면(/products/myeonggwa)·주문을 이 한 곳에서 막는다.
//
// 켜는 순서: ① 운영 DB 에 supabase/migrations/0020_myeonggwa.sql 실행(묶음 4개 is_active = true) → ② MG_SALE_ON 을 true 로 바꿔 배포.
//   순서가 뒤바뀌어도 상품 행이 넷 다 켜져 있지 않으면 카드도 상품 화면도 안 나온다 — 「보이는데 결제가 안 되는」 때가 없다.
// 끄는 법: false 로 배포. 급하면 DB 에서 묶음 넷의 is_active 를 false 로(배포 없이 바로 사라진다).
// 이미 결제된 명과학 주문의 풀이·이어 쓰기·메일·결과지는 이 스위치와 상관없이 그대로 나간다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { MG_PACKS } from "@/config/myeonggwa";

export const MG_SALE_ON: boolean = false;

/** 시험·로컬 미리보기에서만 MG_SALE_PREVIEW=1 로 켜 본다(Vercel 에서는 안 통한다) */
export const mgSwitchOn = (): boolean => MG_SALE_ON || (process.env.MG_SALE_PREVIEW === "1" && !process.env.VERCEL);

/** 지금 팔 수 있으면 묶음 slug → 상품 id. 스위치가 꺼졌거나, 묶음 넷 중 하나라도 켜진 행이 없거나, DB 를 못 읽으면 null. */
export async function mgSalePacks(service: SupabaseClient): Promise<Record<string, string> | null> {
  if (!mgSwitchOn()) return null;
  try {
    const { data } = await service.from("products").select("id, slug, is_active").in("slug", MG_PACKS.map((p) => p.slug));
    const ids = Object.fromEntries((data ?? []).filter((r) => r.is_active).map((r) => [r.slug as string, r.id as string]));
    return MG_PACKS.every((p) => ids[p.slug]) ? ids : null;
  } catch {
    return null;
  }
}
