// 사주 등급 유료 결과지(v3) 미리보기 — 개발 전용. 운영 빌드에서는 404.
// fixtures/ = W10 시험 생성 3명분(D:\saju_w10\시험생성\*\result.json 사본, 가명 「검수」).
//   ?p=a 여성 1993 · ?p=a2 같은 사람 재생성(12/22, 건너뛰기 겹침 고침 확인) · ?p=a3·b3 W15 말투개선 최종 생성기(12/22) · ?p=a4·b4 W17 최종(12/22, 사람당 6회) · ?p=b 남성 1986(여자 도사, 잠긴 풀이 1칸 pending) · ?p=c 시간 모름 1978
//   ?screen=wait&dosa=m|f — 결제 직후 대기 화면(도사가 15장 제목 체크)
import { notFound } from "next/navigation";
import { GradeAnalyzingScreen } from "@/components/saju-grade/GradeAnalyzingScreen";
import { GradePaidResult } from "@/components/saju-grade/GradePaidResult";
import type { GradePaidResult as Result } from "@/lib/saju-grade/paid/types";
import a from "./fixtures/a.json";
import b from "./fixtures/b.json";
import c from "./fixtures/c.json";
import a2 from "./fixtures/a2.json";
import a3 from "./fixtures/a3.json";
import b3 from "./fixtures/b3.json";
import a4 from "./fixtures/a4.json";
import b4 from "./fixtures/b4.json";

export const dynamic = "force-dynamic";
const SAMPLES: Record<string, Result> = { a: a as unknown as Result, a2: a2 as unknown as Result, a3: a3 as unknown as Result, b3: b3 as unknown as Result, a4: a4 as unknown as Result, b4: b4 as unknown as Result, b: b as unknown as Result, c: c as unknown as Result };

export default async function DevSajuGradeResult({ searchParams }: { searchParams: Promise<{ p?: string; screen?: string; dosa?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { p, screen, dosa } = await searchParams;
  if (screen === "wait") return <GradeAnalyzingScreen dosa={dosa === "f" ? "f" : "m"} name="검수" />;
  const result = SAMPLES[p ?? "a"] ?? SAMPLES.a;
  return (
    <div style={{ minHeight: "100vh", background: "#0F0F12" }}>
      <GradePaidResult result={result} />
    </div>
  );
}
