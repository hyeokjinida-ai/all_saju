// 테스트가 남긴 샘플을 실제 결과지와 같은 조판으로 미리 본다.
//   /dev/guisin-result          → os.tmpdir()/guisin-sample-result.md (scripts/test-guixin-result-flow.ts 가 남긴 것)
//   /dev/guisin-result?p=이름    → os.tmpdir()/guisin-sample-result.이름.md (같은 명식, 다른 본문 — 고치기 전/모의 글 비교용)
//   &a=꼬리표                    → os.tmpdir()/guisin-sample-analysis.꼬리표.json 명식(W32: 손님 여럿 전/후 비교)
//   &look=hp                     → 홈페이지 판(수정 4), 없으면 메신저 판
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { notFound } from "next/navigation";
import { GuisinResult } from "@/components/saju/GuisinResult";
import { GuisinResultHp } from "@/components/saju/GuisinResultHp";
import { guisinLook } from "@/lib/saju/guisin-paid";
import { buildGuisinReading } from "@/lib/saju/guisin";
import { buildResultView } from "@/lib/saju/result-view";
import { ganjiToMyeongsik, type SajuAnalysisResponse } from "@/lib/saju/saju-api";
import { buildChartRows } from "@/lib/saju/teaser";
import { parseProfileTags } from "@/lib/saju/profile-tags";
export const dynamic = "force-dynamic";
export default async function DevGuisinResult({ searchParams }: { searchParams: Promise<{ p?: string; a?: string; look?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { p, a, look } = await searchParams;
  const Screen = guisinLook(look) === "hp" ? GuisinResultHp : GuisinResult;
  const variant = p && /^[\w가-힣-]{1,40}$/.test(p) ? `.${p}` : "";
  const mdPath = path.join(os.tmpdir(), `guisin-sample-result${variant}.md`);
  const analysisTag = a && /^[\w가-힣-]{1,40}$/.test(a) ? `.${a}` : "";
  const analysisPath = path.join(os.tmpdir(), `guisin-sample-analysis${analysisTag}.json`);
  if (!fs.existsSync(mdPath) || !fs.existsSync(analysisPath)) return <p>샘플 결과가 없습니다 — scripts/test-guixin-result-flow.ts 실행 필요</p>;
  const { input, analysis } = JSON.parse(fs.readFileSync(analysisPath, "utf8")) as {
    input: { name: string; birthDate: string; birthTime: string | null; timeUnknown: boolean; gender: "female" | "male"; calendar: "solar" | "lunar"; concerns: string[] };
    analysis: SajuAnalysisResponse;
  };
  const myeongsik = ganjiToMyeongsik(analysis);
  if (!myeongsik) return <p>샘플 명식이 없습니다 — 검증 스크립트를 다시 실행하세요.</p>;
  const view = buildResultView({ ...input, myeongsik, rawAnalysis: analysis, showScores: false });
  const reading = buildGuisinReading({ ...input, analysis, view, relationship: parseProfileTags(input.concerns).relationship ?? null });
  return <div style={{ background: "#000", minHeight: "100vh", padding: "30px 12px 64px" }}><div style={{ maxWidth: 420, margin: "0 auto" }}><Screen view={view} markdown={fs.readFileSync(mdPath, "utf8")} reading={reading} name={input.name} chartRows={buildChartRows(analysis)} /></div></div>;
}
