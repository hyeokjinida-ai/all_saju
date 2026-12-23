"use client";

// W61 B5 — 유료 결과지를 읽다 떠난 자리(funnel_after s=read). 화면엔 아무것도 안 그린다. 자체 DB 전용.
import { useResultReadLook } from "@/lib/funnel-look";
import type { FunnelSlug } from "@/lib/funnel-points";

export function ResultReadLook({ slug }: { slug: FunnelSlug }) {
  useResultReadLook(slug);
  return null;
}
