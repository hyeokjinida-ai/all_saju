import { Fragment, type ReactNode } from "react";
import { afterBuyPlace, type AfterBuyCard } from "@/config/after-buy";
import { AfterBuyMore } from "./AfterBuyMore";
import { AfterBuyGuard } from "./AfterBuyGuard";
import s from "./AfterBuyMore.module.css";

// 산 뒤 결과지 끝 한 구역(12/30, feat/after-buy). 결과지는 편지 다음에 재물운 카드(지금 그대로)를 먼저 그리고 그 밑에 이 구역을 붙인다.
// 12/30 형님 「업셀링 크로스셀링 잘 하게」 — 큰 카드는 하나만. order(나이로 정한 차례, config/after-buy.ts afterBuyOrder) 중
// 켜져 있고 아직 안 산 첫 카드를 크게, 나머지는 한 줄짜리 작은 칸(누르면 그 자리에서 원래 카드가 펼쳐짐)으로 둔다.
// 이미 산 카드는 부르는 쪽이 빼서 넘긴다 → 다음 카드가 올라온다. 하나도 없으면 undefined(결과지 끝이 지금 운영과 같다).
// 운영 결과지(/results/[id] 등급·재물운)와 개발 미리보기(/dev/saju-grade-result?xsell=after)가 이 한 함수로 차례를 정한다.
export type AfterBuyCardSpec = {
  /** 카드 그리기 — placement = 큰 카드면 「…-result-end」, 한 줄을 펼친 것이면 「…-result-more」 */
  node: (placement: string) => ReactNode;
  /** 한 줄 칸 글(카드 글 그대로 짧게) */
  line: { label: string; note?: ReactNode };
};

export function afterBuyEnd({ at, order, cards }: {
  at: "grade" | "wealth";
  order: readonly AfterBuyCard[];
  cards: Partial<Record<AfterBuyCard, AfterBuyCardSpec | null | false | undefined>>;
}): ReactNode | undefined {
  const on = order.flatMap(key => { const c = cards[key]; return c ? [[key, c] as const] : []; });
  if (!on.length) return undefined;
  const [[bigKey, big], ...rest] = on;
  const more = afterBuyPlace(at, "more");
  // 그리다 오류가 나면 이 구역만 빼고 결과지는 그대로(AfterBuyGuard)
  return (
    <AfterBuyGuard>
      <Fragment key={bigKey}>{big.node(afterBuyPlace(at, "big"))}</Fragment>
      {rest.length > 0 && (
        <div className={s.list} data-after-more-list>
          {rest.map(([key, c]) => (
            <AfterBuyMore key={key} card={key} placement={more} label={c.line.label} note={c.line.note}>{c.node(more)}</AfterBuyMore>
          ))}
        </div>
      )}
    </AfterBuyGuard>
  );
}
