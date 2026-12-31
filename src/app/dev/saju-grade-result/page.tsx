// 사주 등급 유료 결과지(v3) 미리보기 — 개발 전용. 운영 빌드에서는 404.
// fixtures/ = W10 시험 생성 3명분(D:\saju_w10\시험생성\*\result.json 사본, 가명 「검수」).
//   ?p=a 여성 1993 · ?p=a2 같은 사람 재생성(12/22, 건너뛰기 겹침 고침 확인) · ?p=a3·b3 W15 말투개선 최종 생성기(12/22) · ?p=a4·b4 W17 최종(12/22, 사람당 6회) · ?p=b 남성 1986(여자 도사, 잠긴 풀이 1칸 pending) · ?p=c 시간 모름 1978
//   ?screen=wait&dosa=m|f — 결제 직후 대기 화면(도사가 15장 제목 체크)
//   W33 — GRADE_PREVIEW_DIR(로컬 폴더)를 env 로 주면 저장소에 사본을 넣지 않고 시험 생성 결과를 바로 본다(개발 전용):
//   ?file=전/A → <폴더>/전/A/result.json(사주 등급) · ?wealth=재물운/후_A → <폴더>/재물운/후_A.json(scripts/dump-wealth-reading.ts 출력)
//   ?xsell=guisin  W62 ② — 결과지 끝(재물운 카드 다음)에 귀신사주 권하기 시안. 귀신 값은 &free 사람(없으면 bigyeop)의 원국으로 고른다.
//   ?xsell=wealth  12/29 — 명과학 넣기 전 운영 결과지 끝(재물운 카드만) · ?xsell=mg 넣은 뒤(재물운 카드 다음 명과학 한 줄 링크, 고침4) — 앞뒤 비교용
//   ?xsell=after  12/30 feat/after-buy — 운영과 같은 함수(after-buy-cards.tsx)로 재물운 카드 다음 큰 카드 하나 + 한 줄 칸. DB 는 안 읽는다.
//     나이는 &free 사람 생일로 서버에서만 센다: siksang 1978(45세 이상 → 자식 크게) · bigyeop 1993(45세 미만 → 귀신 크게) · inseong 1968.
//     끄기·켜기는 env AFTER_BUY_PREVIEW_OFF / AFTER_BUY_PREVIEW(gradeEnd·wealthEnd·family·guisin·myeonggwa·all). &had=guisin 이미 산 귀신 빼기 · &fam=… 가족 풀이(자식 카드만)
//     &late=1  W70 — 등급 결제 뒤 24시간이 지난 손님(표 없음 → 39,900원 하나). 없으면 결제 1시간 뒤 손님(24,900원).
//     ?wealthfix=…&xsell=after 재물운 결과지 끝에도 같은 규칙(세트·등급 없는 손님 견본은 없음 — 등급 산 손님으로 본다).
//   ?wealthfix=bigyeop|siksang|inseong  12/29 고침4 — 재물운 결과지(WealthResultScreen 과 같은 조판 + 끝 명과학 카드)를 scripts/fixtures 원국으로 바로 조립
//     &facts=0 숫자 카드를 못 만든 옛 행(raw_analysis·입력 없음)처럼 · &mg=0 명과학 카드 빼고(앞 그림)
//   &fam=daughter|son|husband|wife|minor  W70 — 가족 풀이(부모가 읽는 판) 머리·맨 앞 카드. 견본엔 장마다 help 줄이 없어서 그 상자는 안 보인다. minor = 만 12세 아들.
//   &free=siksang|bigyeop|inseong  W50 — 운영 결과 화면처럼 「무료 쪽 값」을 그 원국으로 다시 돌려 넘긴다(맨 위 「왜 N등급이냐면」 확인용 · siksang 은 4등급)
import fs from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { GradeAnalyzingScreen } from "@/components/saju-grade/GradeAnalyzingScreen";
import { GradePaidResult } from "@/components/saju-grade/GradePaidResult";
import { WealthResult, wealthBirthLine } from "@/components/saju/WealthResult";
import { WealthMgTail } from "@/components/saju/WealthResultScreen";
import { composeWealthResult, parseWealthMarkdown, wealthViewFor } from "@/lib/saju/wealth-result";
import type { GradePaidResult as Result } from "@/lib/saju-grade/paid/types";
import { gradeFreeSide } from "@/lib/saju-grade/paid/free-side";
import { ganjiToMyeongsik, type SajuAnalysisResponse } from "@/lib/saju/saju-api";
import type { Myeongsik } from "@/lib/saju/manseryeok";
import { WealthUpsellCard } from "@/components/products/WealthUpsellCard";
import { GuisinCrossSell } from "@/components/saju-grade/GuisinCrossSell";
import { FamilyUpsellCard } from "@/components/products/FamilyUpsellCard";
import { issueGradeCoupon, issueGuisinBuyerToken } from "@/lib/saju-grade/coupon";
import { gradeLeakYears, gradeTurnYear } from "@/lib/saju-grade/paid/money-year";
import { GradeMgLine, GradeMgPastCard } from "@/components/saju-grade/GradeMgCard";
import { mgPastTeaserFor } from "@/lib/saju/mg-past-teaser";
import { afterBuyCards } from "@/components/saju-grade/after-buy-cards";
import { afterBuyOn } from "@/config/after-buy";
import { createServiceClient } from "@/lib/supabase/server";
import { guisinGhostPublic } from "@/lib/saju/guisin";
import { familyVoice, isFamilyRelation } from "@/lib/saju-grade/family-voice";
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

const FREE_PEOPLE: Record<string, { file: string; birthDate: string; birthTime: string | null }> = {
  siksang: { file: "grade-siksang-1978-analysis.json", birthDate: "1978-08-14", birthTime: null },
  bigyeop: { file: "saju-grade-15jang-analysis.json", birthDate: "1993-04-17", birthTime: "14:20" },
  inseong: { file: "grade-inseong-1968-analysis.json", birthDate: "1968-08-21", birthTime: "06:10" },
};

/** GRADE_PREVIEW_DIR 아래 JSON 하나 — 「..」·절대 경로는 받지 않는다. */
function readLocal(rel: string | undefined, suffix: string): unknown | null {
  const dir = process.env.GRADE_PREVIEW_DIR;
  if (!dir || !rel || !/^[\w가-힣/_-]+$/.test(rel) || rel.includes("..")) return null;
  const file = path.join(dir, rel + suffix);
  if (!file.startsWith(path.resolve(dir))) return null;
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; }
}

/** 개발 미리보기용 산 뒤 카드 — 운영과 같은 함수, DB 대신 견본 값 */
function previewAfterBuy(at: "grade" | "wealth", o: { person: { birthDate: string; birthTime: string | null }; raw: SajuAnalysisResponse; family: boolean; had?: string;
  late?: string; mine: Parameters<typeof afterBuyCards>[1]["mine"] }) {
  const input = { name: "검수", birth_date: o.person.birthDate, birth_time: o.person.birthTime, time_unknown: !o.person.birthTime, gender: "female", calendar: "solar" };
  const had: Record<string, string> = Object.fromEntries((o.had ?? "").split(",").filter(Boolean).map((k) => [k === "guisin" ? "guisin-saju" : k, "preview"]));
  return afterBuyCards(createServiceClient(), {
    at, input, own: !o.family, raw: o.raw, again: o.family, had, mine: o.mine,
    familyFrom: at === "grade" && !o.family ? "00000000-0000-4000-8000-000000000001" : undefined,
    guisinPaidAt: o.late === "1" ? new Date(Date.now() - 25 * 3_600_000).toISOString() : new Date(Date.now() - 3_600_000).toISOString(), email: null,
    preview: { guisin: { id: "00000000-0000-4000-8000-000000000000", price: 39900 }, mg: true },
  });
}

export default async function DevSajuGradeResult({ searchParams }: { searchParams: Promise<{ p?: string; screen?: string; dosa?: string; file?: string; wealth?: string; free?: string; xsell?: string; tier?: string; money?: string; wealthfix?: string; facts?: string; mg?: string; late?: string; fam?: string; had?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { p, screen, dosa, file, wealth, free: freeKey, xsell, tier, money, wealthfix, facts: factsParam, mg, late, fam, had } = await searchParams;
  if (screen === "wait") return <GradeAnalyzingScreen dosa={dosa === "f" ? "f" : "m"} name="검수" />;
  const w = readLocal(wealth, ".json") as { markdown: string; facts: Parameters<typeof WealthResult>[0]["facts"]; input: Parameters<typeof wealthBirthLine>[0] } | null;
  if (w) return <div style={{ minHeight: "100vh", background: "#0F0F12" }}><WealthResult preview chapters={parseWealthMarkdown(w.markdown)} facts={w.facts} birthLine={wealthBirthLine(w.input)} /></div>;
  const wf = FREE_PEOPLE[wealthfix ?? ""];
  if (wf) {
    const wAnalysis = JSON.parse(fs.readFileSync(path.join(process.cwd(), "scripts/fixtures", wf.file), "utf8")) as SajuAnalysisResponse;
    const wInput = { birthDate: wf.birthDate, birthTime: wf.birthTime, timeUnknown: !wf.birthTime, gender: "female" as const, calendar: "solar" as const };
    const composed = composeWealthResult(wInput, wAnalysis, wealthViewFor(wInput, wAnalysis, ganjiToMyeongsik(wAnalysis) as unknown as Myeongsik));
    const tail = xsell === "after" ? await previewAfterBuy("wealth", { person: wf, raw: wAnalysis, family: false, had, late, mine: { tier: 3, turn: null, leakYear: null } }) : undefined;
    if (xsell === "after") return (
      <div style={{ minHeight: "100vh", background: "#0F0F12" }}>
        <WealthResult chapters={parseWealthMarkdown(composed.markdown)} facts={factsParam === "0" ? null : composed.facts}
          name="검수" birthLine={wealthBirthLine(wInput)} recordedAt="2026-12-24T03:00:00.000Z" />
        {tail && <div style={{ width: "100%", maxWidth: 448, margin: "0 auto", padding: "0 0 calc(40px + env(safe-area-inset-bottom))" }} data-wealth-cross-sell>{tail}</div>}
      </div>
    );
    return (
      <div style={{ minHeight: "100vh", background: "#0F0F12" }}>
        <WealthResult chapters={parseWealthMarkdown(composed.markdown)} facts={factsParam === "0" ? null : composed.facts}
          name="검수" birthLine={wealthBirthLine(wInput)} recordedAt="2026-12-24T03:00:00.000Z" />
        {mg !== "0" && <WealthMgTail />}
      </div>
    );
  }
  const loaded = (readLocal(file, "/result.json") as Result | null) ?? SAMPLES[p ?? "a"] ?? SAMPLES.a;
  const moneyed = /^20\d\d$/.test(money ?? "") ? { ...loaded, money: { year: Number(money), age: null } } : loaded;
  const famVoice = fam === "minor" ? familyVoice({ relation: "son", birthDate: "2014-03-02" })
    : fam && isFamilyRelation(fam) ? familyVoice({ relation: fam, birthDate: "1993-04-17" }) : null;
  const result: Result = famVoice ? { ...moneyed, family: famVoice } : moneyed;
  const who = FREE_PEOPLE[freeKey ?? ""];
  const analysis = who ? JSON.parse(fs.readFileSync(path.join(process.cwd(), "scripts/fixtures", who.file), "utf8")) as SajuAnalysisResponse : null;
  const base = who && analysis ? gradeFreeSide({ analysis, myeongsik: ganjiToMyeongsik(analysis),
    input: { name: "검수", birthDate: who.birthDate, birthTime: who.birthTime, timeUnknown: !who.birthTime, gender: "female", calendar: "solar" } }) : null;
  const free = base && /^[1-4]$/.test(tier ?? "") ? { ...base, tier: Number(tier) } : base; // ?tier=1~4 · &money=해 등급 첫 화면 보기
  // W62 ② — 운영 결과 화면처럼 끝에 재물운 카드를 놓고, 그 다음에 귀신사주 시안(결제 안 붙음).
  let upsell: ReactNode = undefined;
  let crossSell: ReactNode = undefined;
  // ?xsell=family — 12/26 결과지 끝 「자식 앞길은 언제 트일까?」 카드(운영과 같은 값으로)
  if (xsell === "family") crossSell = <FamilyUpsellCard coupon={issueGradeCoupon("family", Date.now(), "00000000-0000-4000-8000-000000000001")}
    mine={{ tier: free?.tier ?? 3, turn: gradeTurnYear(result, free?.flowYear), leakYear: gradeLeakYears(result)[0] ?? null }} />;
  if (xsell === "guisin") {
    const person = FREE_PEOPLE[freeKey ?? ""] ?? FREE_PEOPLE.bigyeop;
    const gAnalysis = analysis ?? JSON.parse(fs.readFileSync(path.join(process.cwd(), "scripts/fixtures", person.file), "utf8")) as SajuAnalysisResponse;
    const input = { name: "검수", birthDate: person.birthDate, birthTime: person.birthTime, timeUnknown: !person.birthTime, gender: "female" as const, calendar: "solar" as const };
    upsell = <WealthUpsellCard input={input} email="preview@example.com" placement="grade-result-end" />;
    crossSell = <><FamilyUpsellCard coupon={issueGradeCoupon("family", Date.now(), "00000000-0000-4000-8000-000000000001")}
      mine={{ tier: free?.tier ?? 3, turn: gradeTurnYear(result, free?.flowYear), leakYear: gradeLeakYears(result)[0] ?? null }} /><GuisinCrossSell ghost={guisinGhostPublic(gAnalysis, input.gender)} input={input} productId="00000000-0000-4000-8000-000000000000" regular={39900} offer={late === "1" ? null : issueGuisinBuyerToken(Date.now() - 3_600_000)} email={null} /></>;
  }
  if (xsell === "after") {
    const person = FREE_PEOPLE[freeKey ?? ""] ?? FREE_PEOPLE.bigyeop;
    const aAnalysis = analysis ?? JSON.parse(fs.readFileSync(path.join(process.cwd(), "scripts/fixtures", person.file), "utf8")) as SajuAnalysisResponse;
    const input = { name: "검수", birthDate: person.birthDate, birthTime: person.birthTime, timeUnknown: !person.birthTime, gender: "female" as const, calendar: "solar" as const };
    // 12/31 — 운영과 같게: 가족 풀이(&fam=…)엔 재물운 카드가 없다(results/[resultId]/page.tsx).
    upsell = famVoice ? undefined : <WealthUpsellCard input={input} email="preview@example.com" placement="grade-result-end" />;
    crossSell = afterBuyOn("gradeEnd") ? await previewAfterBuy("grade", { person, raw: aAnalysis, family: !!famVoice, had, late,
      mine: { tier: free?.tier ?? 3, turn: gradeTurnYear(result, free?.flowYear), leakYear: gradeLeakYears(result)[0] ?? null } }) : undefined;
  }
  if (xsell === "wealth" || xsell === "mg") {
    const person = FREE_PEOPLE[freeKey ?? ""] ?? FREE_PEOPLE.bigyeop;
    const input = { name: "검수", birthDate: person.birthDate, birthTime: person.birthTime, timeUnknown: !person.birthTime, gender: "female" as const, calendar: "solar" as const };
    upsell = <WealthUpsellCard input={input} email="preview@example.com" placement="grade-result-end" />;
    const mAnalysis = analysis ?? JSON.parse(fs.readFileSync(path.join(process.cwd(), "scripts/fixtures", person.file), "utf8"));
    const past = mgPastTeaserFor(input.gender, mAnalysis);
    if (xsell === "mg") crossSell = past ? <GradeMgPastCard past={past} input={input} /> : <GradeMgLine placement="grade-result-line" />;
  }
  return (
    <div style={{ minHeight: "100vh", background: "#0F0F12" }}>
      <GradePaidResult result={result} free={free} upsell={upsell} crossSell={crossSell} />
    </div>
  );
}
