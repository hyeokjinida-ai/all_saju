import { Fragment, type ReactNode } from "react";

// 산 뒤 결과지 끝 한 구역(12/30, feat/after-buy). GradePaidResult 는 편지 다음에 재물운 카드(upsell)를 먼저 그리고 바로 그 밑에 이 묶음을 붙인다.
// 그래서 차례는 늘 재물운 → 자식 → 명과학 → 귀신사주. 켜진 카드가 하나도 없으면 undefined — 결과지 끝 조판이 지금 운영과 글자·칸까지 같다.
// 운영 결과지(/results/[id])와 개발 미리보기(/dev/saju-grade-result?xsell=after)가 이 한 함수로 차례를 정한다.
export function afterBuyCrossSell(cards: { family?: ReactNode; mg?: ReactNode; guisin?: ReactNode }): ReactNode | undefined {
  const list = [["family", cards.family], ["mg", cards.mg], ["guisin", cards.guisin]] as const;
  const on = list.filter(([, node]) => node != null && node !== false);
  if (!on.length) return undefined;
  return <>{on.map(([key, node]) => <Fragment key={key}>{node}</Fragment>)}</>;
}
