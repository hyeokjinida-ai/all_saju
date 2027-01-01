import { FEW, type FunnelReport } from "@/lib/funnel-aggregate";

/** 1/1 결제 화면 두 판(강의 판·지금 판) 견주기 — 판 표시(pv)가 남은 손님만. 위 거르기(기간·광고 손님·꼬리표·길·시험 방문 뺌)를 그대로 따른다.
 *  판 표시가 하나도 없으면(스위치 꺼짐·옛 기록) 아무것도 안 그린다. */
export function PayViewsTable({ payViews }: { payViews: FunnelReport["payViews"] }) {
  if (payViews.rows.length === 0) return null;
  return (
    <>
      <table className="w-full text-[13px] border border-hairline rounded-lg" data-pay-views>
        <thead><tr className="text-mute"><th className="text-left p-2">결제 화면</th><th>온 사람</th><th>결제수단 누름</th><th>주문</th><th>구매</th><th>매출</th><th>방문자당</th></tr></thead>
        <tbody>{payViews.rows.map(v => (
          <tr key={v.key} className="border-t border-hairline text-center" data-pay-view={v.key}>
            <td className="text-left p-2">{v.label}{v.arrive < FEW && <span className="text-mute text-[11px]"> · 아직 적음</span>}</td>
            <td>{v.arrive}</td><td>{v.method}</td><td>{v.order}</td><td>{v.purchase}</td>
            <td>{v.revenue.toLocaleString("ko-KR")}원</td><td>{v.perVisitor === null ? "—" : `${v.perVisitor.toLocaleString("ko-KR")}원`}</td>
          </tr>
        ))}</tbody>
      </table>
      <p className="text-[12px] text-mute" data-pay-views-note>결제 화면 두 판 · 사람 = 방문자(다시 와도 한 번) · 구매·매출은 구매 장부 · 두 판을 다 본 {payViews.mixed}명은 처음 본 판으로 셈 · 판 표시가 없는 옛 기록은 안 넣음</p>
    </>
  );
}
