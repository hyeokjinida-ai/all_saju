// 사주 등급 무료 결과(웹툰) 미리보기 — 개발 전용. 운영 빌드에서는 404. 저장해 둔 원국으로 그려 만세력 API·DB·결제를 안 부른다.
//   ?p=siksang  1978-08-14 여 · 시 모름 · 戊申 · 식신 셋(마음 구간 만화가 나오는 손님) — scripts/fixtures/grade-siksang-1978-analysis.json
//   ?p=bigyeop  1993-04-17 14:20 여 · 戊辰 · 비겁 갈래(만화 없이 돌아서는 말 세 줄) — scripts/fixtures/saju-grade-15jang-analysis.json
//   ?p=inseong  1968-08-21 06:10 여 · 인성 갈래(W36 실제 원국 p50) — scripts/fixtures/grade-inseong-1968-analysis.json
//   &g=male     같은 원국을 남자 손님으로(여자 도사 · 만화 없음)
//   &n=이름      손님 이름(기본 「검수」) — 긴 이름 줄바꿈 보기
//   &money=0|1  W41 「돈이 크게 붙는 해」 장면 끄기·켜기(없으면 운영 MONEY_SCENE_ON 그대로) · &money=no 는 해가 없는 손님처럼
//   &binder=0|1 W50 「네 앞을 막은 사람」 장면 끄기·켜기(없으면 운영 BINDER_SCENE_ON 그대로 · W50부터 남녀 모두)
//   &bf=borrow|elder|boss|money|flame|steady|praise  W50 장면 4번 칸 큰 글자 앞 토막을 그 유형으로(일곱 갈래 캡처용)
//   &set=a|b|c  W50 세 벌(가·나·다) 바꿔 보기 — 개발 미리보기만. 배포판은 grade-blocker-scene.ts 의 GRADE_W50_SET 하나로만 정한다
//   &mg=jaeseong 그 갈래 손님 흉내(희소 카드 십성만 「정재 셋」으로 덮음) — 그 갈래 실제 원국 표본이 없어 이음매만 보는 용도
//   &fam=daughter|son|husband|wife|minor  W70 가족 풀이(부모가 읽는 판). minor = 만 12세 아들(생일만 2014-03-02로 바꿈) — 끝 카드 「아직 안 푼 네 가지」 확인용
//   ?ep=bigyeop|jaeseong|gwanseong|inseong|siksang  만화 한 편만(꺼진 편도) — 그림을 넣고 켜기 전에 자리 확인용
import fs from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { buildSajuGrade } from "@/lib/saju/grade";
import { isFamilyRelation, type FamilyRelation } from "@/lib/saju-grade/family-voice";
import { gradeMoneyAhead } from "@/lib/saju/grade-money-ahead";
import { GRADE_BINDER_TYPES, gradeBinderType, type GradeBinderKey } from "@/lib/saju/grade-binder";
import { allMangaEpisodes, MANGA_MEMBERS, mangaGroundLine } from "@/lib/saju/grade-manga";
import { buildResultView } from "@/lib/saju/result-view";
import { ganjiToMyeongsik, type SajuAnalysisResponse } from "@/lib/saju/saju-api";
import { buildChartRows } from "@/lib/saju/teaser";
import type { GradeW50Set } from "@/lib/saju/grade-blocker-scene";
import { MangaOnly, Preview } from "./Preview";

export const dynamic = "force-dynamic";

const PEOPLE = {
  siksang: { file: "grade-siksang-1978-analysis.json", birthDate: "1978-08-14", birthTime: null },
  bigyeop: { file: "saju-grade-15jang-analysis.json", birthDate: "1993-04-17", birthTime: "14:20" },
  inseong: { file: "grade-inseong-1968-analysis.json", birthDate: "1968-08-21", birthTime: "06:10" },
} as const;

export default async function DevSajuGradeFree({ searchParams }: { searchParams: Promise<{ p?: string; g?: string; ep?: string; n?: string; money?: string; mg?: string; binder?: string; bf?: string; set?: string; fam?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { p, g, ep, n, money, mg, binder, bf, set, fam } = await searchParams;
  const family: { relation: FamilyRelation | null } | null = fam === "minor" ? { relation: "son" } : fam && isFamilyRelation(fam) ? { relation: fam } : null;
  const name = (n ?? "").trim() || "검수";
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
  const view = buildResultView({ myeongsik, rawAnalysis: analysis, name, birthDate: who.birthDate, birthTime: who.birthTime,
    timeUnknown: !who.birthTime, gender, calendar: "solar", concerns: [], showScores: true, showDaeun: false });
  const grade = { ...buildSajuGrade({ analysis, view, name, gender, birthDate: who.birthDate, birthTime: who.birthTime, calendar: "solar" }),
    moneyAhead: money === "no" ? false : gradeMoneyAhead(analysis), // 운영 /api/saju/chart 와 같이
    binderFront: bf && GRADE_BINDER_TYPES[bf as GradeBinderKey] ? GRADE_BINDER_TYPES[bf as GradeBinderKey].front : gradeBinderType(analysis, gender).front };
  const MG: Record<string, string> = { bigyeop: "비견", jaeseong: "정재", gwanseong: "정관", inseong: "편인", siksang: "식신" };
  if (mg && MG[mg] && grade.rarity) grade.rarity = { ...grade.rarity, sipseong: MG[mg], sipseongCount: 3 };
  return <Preview grade={grade} name={name} birthDate={fam === "minor" ? "2014-03-02" : who.birthDate} family={family} gender={gender} pillars={view.pillars} chartRows={buildChartRows(analysis)}
    moneyScene={money === "1" ? true : money === "0" ? false : undefined}
    binderScene={binder === "1" ? true : binder === "0" ? false : undefined}
    w50Set={set === "a" || set === "b" || set === "c" ? (set as GradeW50Set) : undefined} />;
}
