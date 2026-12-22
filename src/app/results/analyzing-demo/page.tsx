import type { Metadata } from "next";
import { PaidWaitScreen } from "@/components/checkout/PaidWaitScreen";
import { worldOfSlug } from "@/lib/world";

export const metadata: Metadata = { title: "분석중 미리보기", robots: { index: false } };

// 디자인 확인용 — ⑧ 결제완료·분석중 대기화면 미리보기.
// `?slug=sangun-sinjeom` / `inyeon-saju` / `reunion-saju` 로 상품별 판을 본다.
// W28: `?slug=guisin-saju`(할매 장부) · `?slug=saju-grade-wealth`(재물운 8부) · `?slug=saju-grade`(15장)도 본다.
//      재물운·사주 등급은 `&name=김민지&dosa=f` 로 이름·도사 성별을 바꿔 본다(이름을 빼면 「네」로 부른다).
// 결제 없이 판을 다 볼 수 있어야 눈검수가 결제에 안 묶인다.
// 상품 slug 를 그대로 받는 이유: 운영이 쓰는 판정(PaidWaitScreen·worldOfSlug)을 **똑같이** 태워야
// 미리보기와 실제 화면이 갈라지지 않는다. 번들 slug 를 넣어도 그대로 재현된다.
export default async function AnalyzingDemoPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string; name?: string; dosa?: string }>;
}) {
  const sp = await searchParams;
  const slug = sp.slug ?? null;
  return (
    <PaidWaitScreen
      slug={slug}
      world={worldOfSlug(slug)}
      dosa={sp.dosa === "f" ? "f" : "m"}
      name={sp.name?.trim().slice(0, 20) || null}
    />
  );
}
