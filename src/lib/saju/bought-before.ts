import type { SupabaseClient } from "@supabase/supabase-js";
import { ownWealthOrder } from "./grade-wealth-addon";

// 12/26 이어 팔기 — 같은 손님(계정 또는 결과 이메일)이 같은 사주로 이미 산 풀이의 결과지 id. 이미 산 것을 또 권하지 않으려고 본다.
// 이메일을 안 적은 비회원은 누구인지 알 수 없어 빈 값. 못 읽어도 빈 값(카드가 한 번 더 보일 뿐 결과지는 그대로 열린다).
export async function boughtBefore(
  service: SupabaseClient,
  who: { userId: string | null; email: string | null },
  mine: { orderUuid: string; birthDate: string; gender: string },
  slugs: readonly string[],
): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (!who.userId && !who.email) return out;
  try {
    const { data: orders } = await service.from("orders").select("id").eq("status", "paid")
      .eq(who.userId ? "user_id" : "guest_email", (who.userId ?? who.email)!).order("created_at", { ascending: false }).limit(30);
    const ids = (orders ?? []).map((o) => o.id as string).filter((id) => id !== mine.orderUuid);
    if (!ids.length) return out;
    const [{ data: results }, { data: inputs }] = await Promise.all([
      service.from("saju_results").select("id, order_id, product_slug").in("order_id", ids),
      service.from("saju_inputs").select("order_id, birth_date, gender, concerns").in("order_id", ids),
    ]);
    const inputOf = new Map((inputs ?? []).map((i) => [i.order_id as string, i as { birth_date: string; gender: string; concerns?: string[] | null }]));
    for (const r of results ?? []) {
      const slug = r.product_slug as string;
      if (!slugs.includes(slug) || out[slug]) continue;
      const input = inputOf.get(r.order_id as string);
      if (!input) continue;
      const own = slug === "saju-grade-wealth" ? ownWealthOrder(input.concerns) : null; // 세트의 재물운은 주문 생일(가족)이 아니라 적힌 주문의 사주다
      if (own ? own === mine.orderUuid : input.birth_date === mine.birthDate && input.gender === mine.gender) out[slug] = r.id as string;
    }
  } catch { /* 카드만 한 번 더 보인다 */ }
  return out;
}
