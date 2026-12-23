// 귀신사주 무료 결과(티저) 미리 보기 — 화면 검수·캡처용(W24). 개발 서버에서만 열린다.
//   /dev/guisin-free               → os.tmpdir()/guisin-sample-analysis.json(견본 손님)의 무료 결과, 귀신은 명식으로 고른 것
//   /dev/guisin-free?ghost=agwi    → 귀신만 갈아 끼워 본다(다른 손님 귀신 그림 확인용)
//   &gv=a|b                        → 화면이 읽는 덮어쓰기 그대로(준비 안 된 판은 A)
//   &name=지수 | &name=-            → 부르는 이름만 바꿔 본다(- 는 이름 없음, W55)
// API·DB·결제를 부르지 않는다. 결제 단추는 콘솔에 기록만 남긴다.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { notFound } from "next/navigation";
import guisinStyles from "@/components/products/GuisinSaju.module.css";
import { GuisinSajuTeaser } from "@/components/products/GuisinSajuTeaser";
import { buildGuisinReading, ghostPublicOf } from "@/lib/saju/guisin";
import { guisinStarYear } from "@/lib/saju/guisin-year";
import { GUISIN_GHOSTS, type GhostId } from "@/lib/saju/guisin-ghosts";
import { buildResultView } from "@/lib/saju/result-view";
import { ganjiToMyeongsik, type SajuAnalysisResponse } from "@/lib/saju/saju-api";
import { parseProfileTags } from "@/lib/saju/profile-tags";

export const dynamic = "force-dynamic";

export default async function DevGuisinFree({ searchParams }: { searchParams: Promise<{ ghost?: string; name?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { ghost, name: nameParam } = await searchParams;
  const analysisPath = path.join(os.tmpdir(), "guisin-sample-analysis.json");
  if (!fs.existsSync(analysisPath)) return <p>견본 명식이 없습니다 — scripts/test-guixin-result-flow.ts 실행 필요</p>;
  const { input, analysis } = JSON.parse(fs.readFileSync(analysisPath, "utf8")) as {
    input: { name: string; birthDate: string; birthTime: string | null; timeUnknown: boolean; gender: "female" | "male"; calendar: "solar" | "lunar"; concerns: string[] };
    analysis: SajuAnalysisResponse;
  };
  const myeongsik = ganjiToMyeongsik(analysis);
  if (!myeongsik) return <p>견본 명식이 없습니다.</p>;
  const view = buildResultView({ ...input, myeongsik, rawAnalysis: analysis, showScores: false });
  const reading = buildGuisinReading({ ...input, analysis, view, relationship: parseProfileTags(input.concerns).relationship ?? null });
  const swap = ghost && ghost in GUISIN_GHOSTS ? GUISIN_GHOSTS[ghost as GhostId] : null;
  if (swap && reading) {
    reading.ghost = ghostPublicOf(swap, { young: reading.ghost?.young ?? "", near: reading.ghost?.near ?? "", hasYear: guisinStarYear(analysis) != null });
  }
  const shownName = nameParam === "-" ? "" : nameParam ?? input.name;
  if (nameParam !== undefined) reading.name = shownName || null;
  return <div className={`world-sangun ${guisinStyles.resultRoot}`}>
    <GuisinSajuTeaser reading={reading} loading={false} name={shownName} gv="a"
      price={39900} compareAtPrice={500000} payInView={false} pillars={view.pillars} />
  </div>;
}
