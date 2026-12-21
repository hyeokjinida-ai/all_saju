// 운영 반영 전용 준비물. 검증 작업 중에는 실행하지 않는다.
import { createClient } from "@supabase/supabase-js";
import { productsSeed } from "../src/config/products.seed";
for (const file of [".env.local", ".env"]) {
  try { process.loadEnvFile(file); } catch { /* 다음 파일 */ }
}
async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Supabase 환경변수가 없습니다.");
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: existing, error: readError } = await client.from("products").select("slug, id, price").eq("slug", "guisin-saju").maybeSingle();
  if (readError) throw new Error(readError.message);
  if (existing) { console.log("이미 있음", existing); return; }
  const source = productsSeed.find(product => product.slug === "guisin-saju");
  if (!source) throw new Error("귀신사주 시드가 없습니다.");
  const { data, error } = await client.from("products").insert({ slug: "guisin-saju", name: "귀신사주",
    description: source.description, price: 39900, compare_at_price: 500000, display_order: 25, is_active: true })
    .select("slug, id, price").single();
  if (error) {
    // 동시에 다른 등록이 완료돼도 기존 값을 덮어쓰지 않는다.
    if (error.code === "23505") {
      const { data: row, error: retryError } = await client.from("products").select("slug, id, price").eq("slug", "guisin-saju").single();
      if (!retryError && row) { console.log("이미 있음", row); return; }
    }
    throw new Error(error.message);
  }
  console.log(data);
}
main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : "등록 실패"); process.exitCode = 1; });
