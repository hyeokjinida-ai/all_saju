import { WealthFunnel } from "@/components/products/WealthFunnel";
import { previewEnabled } from "@/lib/saju/wealth-preview-store";
export const metadata = { title: "재물운 사주 · 명운록" };
export default async function Page({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const query = await searchParams;
  return <WealthFunnel demo={query.demo} preview={previewEnabled()} />;
}
