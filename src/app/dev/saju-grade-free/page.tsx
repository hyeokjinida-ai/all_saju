// 사주 등급 무료 결과(웹툰) 미리보기 — 개발 전용. 운영 빌드에서는 404. 저장해 둔 원국으로 그려 만세력 API·DB·결제를 안 부른다.
//   ?p=siksang  1978-08-14 여 · 시 모름 · 戊申 · 식신 셋(마음 구간 만화가 나오는 손님) — scripts/fixtures/grade-siksang-1978-analysis.json
//   ?p=bigyeop  1993-04-17 14:20 여 · 戊辰 · 비겁 갈래(만화 없이 돌아서는 말 세 줄) — scripts/fixtures/saju-grade-15jang-analysis.json
//   &g=male     같은 원국을 남자 손님으로(여자 도사 · 만화 없음)
//   ?ep=bigyeop|jaeseong|gwanseong|inseong|siksang  만화 한 편만(꺼진 편도) — 그림을 넣고 켜기 전에 자리 확인용
import fs from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { buildSajuGrade } from "@/lib/saju/grade";
import { allMangaEpisodes, MANGA_MEMBERS, mangaGroundLine } from "@/lib/saju/grade-manga";
import { buildResultView } from "@/lib/saju/result-view";
import { ganjiToMyeongsik, type SajuAnalysisResponse } from "@/lib/saju/saju-api";
import { buildChartRows } from "@/lib/saju/teaser";
import { MangaOnly, Preview } from "./Preview";

export const dynamic = "force-dynamic";

const PEOPLE = {
  siksang: { file: "grade-siksang-1978-analysis.json", birthDate: "1978-08-14", birthTime: null },
  bigyeop: { file: "saju-grade-15jang-analysis.json", birthDate: "1993-04-17", birthTime: "14:20" },
} as const;

export default async function DevSajuGradeFree({ searchParams }: { searchParams: Promise<{ p?: string; g?: string; ep?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { p, g, ep } = await searchParams;
  if (ep) {
    const one = allMangaEpisodes().find(x => x.group === ep);
    if (!one) notFound();
    return <MangaOnly episode={one.episode} ground={mangaGroundLine([[MANGA_MEMBERS[one.group][0], 3]])} />;
  }
  const who = PEOPLE[(p as keyof typeof PEOPLE) ?? "siksang"] ?? PEOPLE.siksang;
  const gender = g === "male" ? "male" : "female";
  const analysis = JSON.parse(fs.readFileSync(path.join(process.cwd(), "scripts/fixtures", who.file), "utf8")) as SajuAnalysisResponse;
  const myeongsik = ganjiToMyeongsik(analysis);
  if (!myeongsik) notFound();
  const view = buildResultView({ myeongsik, rawAnalysis: analysis, name: "검수", birthDate: who.birthDate, birthTime: who.birthTime,
    timeUnknown: !who.birthTime, gender, calendar: "solar", concerns: [], showScores: true, showDaeun: false });
  const grade = buildSajuGrade({ analysis, view, name: "검수", gender, birthDate: who.birthDate, birthTime: who.birthTime, calendar: "solar" });
  return <Preview grade={grade} birthDate={who.birthDate} gender={gender} pillars={view.pillars} chartRows={buildChartRows(analysis)} />;
}
