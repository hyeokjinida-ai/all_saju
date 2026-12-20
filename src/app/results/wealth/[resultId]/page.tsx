import { cookies } from "next/headers";
import Link from "next/link";
import { authorizedPreviewOrder, PREVIEW_COOKIE } from "@/lib/saju/wealth-preview-store";
import { buildWealthReading } from "@/lib/saju/wealth-reading";
export const dynamic = "force-dynamic";
export default async function Page({ params, searchParams }: { params: Promise<{ resultId: string }>; searchParams: Promise<{ grade?: string }> }) {
  const { resultId } = await params;
  const order = await authorizedPreviewOrder(resultId, (await cookies()).get(PREVIEW_COOKIE)?.value);
  const gradeMode = (await searchParams).grade === '1';
  if (!order || (gradeMode ? !order.grade : !order.wealth)) return <main className="mx-auto max-w-md px-6 py-24 text-bone"><h1 className="font-myeongjo text-2xl mb-6">잠긴 풀이예요</h1><p>이 브라우저에서 결제를 마친 주문만 열 수 있어요.</p><Link href="/products/saju-grade/wealth" className="block mt-8 underline">재물운 사주로 돌아가기</Link></main>;
  const chapters = buildWealthReading(order.input, order.analysis, order.view);
  return <main className="mx-auto max-w-md px-6 py-10 bg-[#171512] text-[#e6ddcb] break-words">
    <p className="text-sm text-[#c5a46c] mb-4">결제완료 · 미리보기</p>
    <h1 className="font-myeongjo text-3xl mb-4">{gradeMode ? '사주 등급' : '재물운 사주'}</h1>
    <p className="text-sm leading-7 mb-6">{order.input.birthDate} · {order.input.timeUnknown || !order.input.birthTime ? '시각 모름' : order.input.birthTime} · {order.input.gender === 'female' ? '여성' : '남성'} · {order.input.calendar === 'lunar' ? '음력' : '양력'}</p>
    <Link href="/mypage/orders?preview=1" className="underline text-[#c5a46c]">주문내역</Link>
    {!gradeMode && <>{chapters.map(chapter => <article key={chapter.no} id={`chapter-${chapter.no}`} data-testid="wealth-chapter" className="pt-12"><p className="text-[#c5a46c] text-sm mb-3">제 {chapter.no} 부</p><h2 className="font-myeongjo text-2xl leading-relaxed mb-6">{chapter.title}</h2>{chapter.paragraphs.map((p, i) => <p key={i} className="leading-[2] mb-6 text-[16px]">{p}</p>)}</article>)}</>}
    {gradeMode && <GradePreview order={order} />}
    <p className="text-sm leading-7 mt-12 text-[#b5a68e]">이 풀이는 전통 명리의 해석을 생활 기록에 연결한 참고 글이에요. 실제 거래는 조건과 감당할 비용을 확인하고 결정해 주세요.</p>
  </main>;
}
import { buildSajuGrade } from "@/lib/saju/grade";
import type { PreviewOrder } from "@/lib/saju/wealth-preview-store";
function GradePreview({ order }: { order: PreviewOrder }) {
  const grade = buildSajuGrade({ analysis: order.analysis, view: order.view, ...order.input });
  return <section className="pt-8"><h2 className="text-2xl mb-6">{grade.typeName}</h2>{grade.freeReadings?.map(r => <article key={r.key} className="mb-8"><h3 className="text-xl mb-4">{r.title}</h3>{r.paragraphs.map((p, i) => <p key={i} className="leading-8 mb-4">{p}</p>)}</article>)}</section>;
}
