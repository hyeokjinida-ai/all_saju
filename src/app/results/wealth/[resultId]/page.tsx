import { cookies } from "next/headers";
import Link from "next/link";
import { authorizedPreviewOrder, PREVIEW_COOKIE } from "@/lib/saju/wealth-preview-store";
import { composeWealthResult, parseWealthMarkdown } from "@/lib/saju/wealth-result";
import { WealthResult, wealthBirthLine } from "@/components/saju/WealthResult";
export const dynamic = "force-dynamic";
export default async function Page({ params, searchParams }: { params: Promise<{ resultId: string }>; searchParams: Promise<{ grade?: string }> }) {
  const { resultId } = await params;
  const order = await authorizedPreviewOrder(resultId, (await cookies()).get(PREVIEW_COOKIE)?.value);
  const gradeMode = (await searchParams).grade === '1';
  if (!order || (gradeMode ? !order.grade : !order.wealth)) return <main className="mx-auto max-w-md px-6 py-24 text-bone"><h1 className="font-myeongjo text-2xl mb-6">잠긴 풀이예요</h1><p>이 브라우저에서 결제를 마친 주문만 열 수 있어요.</p><Link href="/products/saju-grade/wealth" className="block mt-8 underline">재물운 사주로 돌아가기</Link></main>;
  // 로컬 미리보기도 운영(/results/<id>)과 같은 조판·같은 조립 함수를 쓴다 — 화면 확인이 운영과 어긋나지 않게.
  if (!gradeMode) {
    const { markdown, facts } = composeWealthResult(order.input, order.analysis, order.view);
    return <div style={{ minHeight: "100vh", background: "#0F0F12" }}><WealthResult preview chapters={parseWealthMarkdown(markdown)} facts={facts}
      birthLine={wealthBirthLine(order.input)} /></div>;
  }
  return <main className="mx-auto max-w-md px-6 py-10 bg-[#171512] text-[#e6ddcb] break-words">
    <p className="text-sm text-[#c5a46c] mb-4">결제완료 · 미리보기</p>
    <h1 className="font-myeongjo text-3xl mb-4">사주 등급</h1>
    <p className="text-sm leading-7 mb-6">{order.input.birthDate} · {order.input.timeUnknown || !order.input.birthTime ? '시각 모름' : order.input.birthTime} · {order.input.gender === 'female' ? '여성' : '남성'} · {order.input.calendar === 'lunar' ? '음력' : '양력'}</p>
    <Link href="/mypage/orders?preview=1" className="underline text-[#c5a46c]">주문내역</Link>
    <GradePreview order={order} />
    <p className="text-sm leading-7 mt-12 text-[#b5a68e]">이 풀이는 전통 명리의 해석을 생활 기록에 연결한 참고 글이에요. 실제 거래는 조건과 감당할 비용을 확인하고 결정해 주세요.</p>
  </main>;
}
import { buildSajuGrade } from "@/lib/saju/grade";
import type { PreviewOrder } from "@/lib/saju/wealth-preview-store";
function GradePreview({ order }: { order: PreviewOrder }) {
  const grade = buildSajuGrade({ analysis: order.analysis, view: order.view, ...order.input });
  return <section className="pt-8"><h2 className="text-2xl mb-6">{grade.typeName}</h2>{grade.freeReadings?.map(r => <article key={r.key} className="mb-8"><h3 className="text-xl mb-4">{r.title}</h3>{r.paragraphs.map((p, i) => <p key={i} className="leading-8 mb-4">{p}</p>)}</article>)}</section>;
}
