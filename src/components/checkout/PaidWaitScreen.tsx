"use client";

// 결제 뒤 대기 화면 고르기 — 상품마다 따로(W28, 2026-12-22 형님 「야 이거 왜 귀신사주에서도 또 쓰는 거야?」).
// 결제 완료 화면(success-client)과 미리보기(/results/analyzing-demo)가 **같은 판정**을 탄다 — 둘이 갈라지면
// 미리보기에서 본 화면과 손님이 보는 화면이 달라진다(world.ts 와 같은 이유로 한 곳에 둔다).
//   귀신사주(guisin-saju)        → 할매 장부(GuisinAnalyzingScreen)
//   재물운(saju-grade-wealth)    → 도사·금, 재물운 8부(WealthAnalyzingScreen)
//   사주 등급(saju-grade)        → 도사·금, 15장(GradeAnalyzingScreen) — 결제 화면은 이 위에 재물운 카드를 따로 붙인다
//   명과학 묶음(mg-pack-*)       → 한지·주묵, 명과학 세 풀이법(MgWaitScreen)
//   그 밖(산군·직녀·견우 등)      → 공용 AnalyzingScreen 그대로(세계관별 칠만 갈아입는다)
// 사주 등급과 귀신사주는 섞지 않는다 — 귀신사주에서 이어지는 추가 상품은 없다.
import { AnalyzingScreen } from "@/components/saju/AnalyzingScreen";
import { GuisinAnalyzingScreen } from "@/components/saju/GuisinAnalyzingScreen";
import { GradeAnalyzingScreen } from "@/components/saju-grade/GradeAnalyzingScreen";
import { WealthAnalyzingScreen } from "@/components/saju-grade/WealthAnalyzingScreen";
import { GRADE_PAID_SLUG } from "@/lib/saju-grade/shared-flow";
import { GRADE_WEALTH_SKU } from "@/lib/saju/grade-upsell";
import { GUISIN_PAID_SLUG } from "@/lib/saju/guisin-paid";
import type { World } from "@/lib/world";
import { MgWaitScreen } from "@/components/myeonggwa/MgWaitScreen";
import { isMgPack } from "@/config/myeonggwa";

export type PaidWaitProps = {
  slug: string | null;
  world: World | null;
  /** 도사 성별(손님 성별의 반대) — 사주 등급·재물운 */
  dosa?: "m" | "f" | null;
  /** 손님 이름 — 사주 등급·재물운 말풍선. 없으면 「네」로 부른다 */
  name?: string | null;
};

export function PaidWaitScreen({ slug, world, dosa, name }: PaidWaitProps) {
  if (slug === GUISIN_PAID_SLUG) return <GuisinAnalyzingScreen />;
  if (slug === GRADE_WEALTH_SKU) return <WealthAnalyzingScreen dosa={dosa ?? "m"} name={name} />;
  if (slug === GRADE_PAID_SLUG) return <GradeAnalyzingScreen dosa={dosa ?? "m"} name={name} />;
  // 명과학 묶음(12/28) — 권 수만큼 차례로 쓴다. 한 권이면 1~2분, 여러 권이면 다 쓴 권부터 연다.
  if (slug && isMgPack(slug)) return <MgWaitScreen slug={slug} />;
  return <AnalyzingScreen variant="paid" world={world} />;
}
