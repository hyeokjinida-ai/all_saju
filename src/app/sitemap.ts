import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { isSupabaseConfigured } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";
import { productsSeed } from "@/config/products.seed";

// 검색 색인용 사이트맵 — 정적 공개 페이지 + 활성 상품 상세 페이지
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url;
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/products`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/legal/terms`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/legal/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/legal/refund-policy`, changeFrequency: "yearly", priority: 0.3 },
  ];

  let slugs: string[] = [];
  try {
    if (isSupabaseConfigured()) {
      const supabase = createServiceClient();
      // is_addon(번들·추가질문권)은 전용 랜딩이 없다 — 색인되면 빈 페이지가 걸린다.
      const { data } = await supabase.from("products").select("slug").eq("is_active", true).eq("is_addon", false);
      slugs = (data ?? []).map((d) => d.slug);
    } else {
      slugs = productsSeed.filter((p) => p.is_active && !p.is_addon).map((p) => p.slug);
    }
  } catch {
    slugs = productsSeed.filter((p) => p.is_active && !p.is_addon).map((p) => p.slug);
  }

  // DB 등록 전에도 코드 폴백으로 공개되는 신규 상품은 색인할 수 있다.
  if (!slugs.includes("saju-grade")) slugs.push("saju-grade");

  const productRoutes: MetadataRoute.Sitemap = slugs.map((slug) => ({
    url: `${base}/products/${slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...productRoutes];
}
