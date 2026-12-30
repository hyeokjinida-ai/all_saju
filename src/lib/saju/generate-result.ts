import { buildGuisinReading } from "./guisin";
import { buildGuisinFactsBlock, GUISIN_BRANCH_LABELS } from "./guisin-prompt";
import { buildGuisinPlainBlock } from "./guisin-plain";
import { breakEndingRuns, fixStemKai, guisinChapterRetryNote } from "./guisin-check";
import { buildResultView } from "./result-view";
import { saveWealthResult, WEALTH_RESULT_SLUG } from "./wealth-result";
import { addonResultSlugs, orderResultSlugs, ownWealthOrder } from "./grade-wealth-addon";
// =====================================================
// 결과 생성 — 멱등 공유 함수
// =====================================================
// 결제 완료(paid) 주문 1건에 대해 명식 산출 + LLM 풀이를 생성하고 저장한다.
// confirm(즉시) · 클라 자가복구(/api/orders/generate) · 복구 크론 · 토스 웹훅이
// 모두 이 함수를 호출한다. 따라서 반드시 멱등이어야 한다:
//   - 이미 정상 결과가 있으면 재사용(재생성·중복저장 안 함)
//   - paid 상태가 아니면 생성하지 않음
//   - 부정확한 mock 명식은 절대 저장하지 않음(luckyloveme 정확값만)
//   - LLM 본문이 비면 저장하지 않음(나중에 다시 시도 가능하도록 '미완성'으로 둠)

import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/server";
import type { Myeongsik } from "@/lib/saju/manseryeok";
import {
  buildChapterPrompts,
  buildExtraQuestionPrompt,
  coreChapterIndexes,
  outlineTitles,
  registerDbStyle,
} from "@/lib/saju/prompt";
import { countPendingChapters, hasRealInterpretation, mergeCompletedChapters } from "@/lib/saju/chapters";
import {
  buildMonthPlan,
  generateBlueprint,
  type ResultBlueprint,
  type MonthAssignment,
} from "@/lib/saju/blueprint";
import { parseProfileTags } from "@/lib/saju/profile-tags";
import { generateByChapters, generateInterpretation } from "@/lib/saju/llm";
import { normalizeResultVoice } from "@/lib/saju/normalize-voice";
import { resultMailTarget } from "@/lib/email";
import { deliverResultMail } from "@/lib/result-mail";
import {
  isSajuApiConfigured,
  fetchSajuAnalysis,
  formatSajuCompact,
  buildKeyFactsBlock,
  buildWealthFactsBlock,
  buildInyeonFactsBlock,
  computeWealthFacts,
  computeInyeonFacts,
  computeWealthYears,
  ganjiToMyeongsik,
  type BirthInfo,
  type SajuAnalysisResponse,
} from "@/lib/saju/saju-api";
import { computePrescription, buildPrescriptionBlock } from "@/lib/saju/prescription";
import { buildPastBlock } from "@/lib/saju/teaser";
import { buildReunionFactsBlock, computeReunionFacts, type ReunionFacts } from "@/lib/saju/reunion";
import { buildAndSaveGradePaid, GRADE_PAID_SLUG } from "@/lib/saju-grade/paid/save";
import { isMgPack, mgPickedSlugs } from "@/config/myeonggwa";
import { isMgVolumeSlug } from "@/lib/saju/myeonggwa";
import { buildMgVolumeFacts, mgReviser, ensureBasisLines, insertCalendar, polishMgText, stripJari } from "@/lib/saju/myeonggwa-facts";
import {
  REUNION_SLUG,
  hasPartnerChart,
  parseReunionTags,
  partnerBirthInfo,
} from "@/lib/saju/reunion-input";

type SajuInputRow = {
  name: string | null;
  birth_date: string; // "YYYY-MM-DD"
  birth_time: string | null; // "HH:mm" | "HH:mm:ss"
  time_unknown: boolean;
  calendar: "solar" | "lunar";
  gender: "male" | "female";
  concerns: string[];
};

/** 설계도가 인생 서사를 지어내지 않게 — 대운 연대와 나이구간만 추려 준다. */
function buildArcHint(analysis: SajuAnalysisResponse): string {
  const daeun = analysis.daeun as Record<string, unknown> | undefined;
  if (!daeun) return "";
  const all = daeun.all_daeun as Array<Record<string, unknown>> | undefined;
  const lines: string[] = [];
  // ⚠ current_age 는 **세는나이**다(실측: 1993-05-15 생 → 34, 같은 날 만나이 33).
  // 라벨 없이 숫자만 주면 모델이 만나이로 읽어 한 살 많게 적는다 — 반드시 라벨을 붙인다.
  if (daeun.current_age != null) lines.push(`- 현재 나이: ${daeun.current_age}세(세는나이)`);
  if (Array.isArray(all)) {
    lines.push(
      ...all.map((d) => `- ${d.age_start}~${d.age_end}세 ${d.ganji ?? ""} 대운${d.start_date ? ` (${String(d.start_date).slice(0, 4)}년 시작)` : ""}`),
    );
  }
  return lines.join("\n");
}

/** 산군 전용 설계도 + 달 배정표 + 장별 확정값. 실패는 전부 null 로 조용히 내려앉는다. */
// 장부 설계도 + 달 배정표. 확정값(달·해)이 여러 장에 걸치는 상품만 태운다.
//  · sangun-sinjeom — 재물+인연 전부. 처방 장까지 있다.
//  · inyeon-saju    — 인연 축만. 10장 개편(2026-08-17)으로 달을 쓰는 장이 4개로 늘어
//                     배정표 없이는 같은 달이 여러 장에 반복된다. 처방 장은 없다.
async function buildChapterPlan(
  slug: string,
  rawAnalysis: unknown,
  input: SajuInputRow,
  keyFacts: string | undefined,
  /** 재회 확정값(있으면) — 배정표가 5·6장에 다른 달을 나눠 주는 근거다 */
  reunionFacts?: ReunionFacts | null,
): Promise<{
  blueprint: ResultBlueprint | null;
  monthPlan: MonthAssignment[] | null;
  pastBlock: string | null;
  prescriptionBlock: string | null;
}> {
  const none = { blueprint: null, monthPlan: null, pastBlock: null, prescriptionBlock: null };
  const isSangun = slug === "sangun-sinjeom";
  // ⚠ 결혼사주도 태운다 — 인연과 **같은 계산**을 쓰는 상품이라 설계도·달 배정표가 똑같이 필요하다.
  //    여기서 빠뜨렸더니 결과지 1·2·4장이 통째로 사라지고, 모델이 「확정값을 보내주세요」라는
  //    안내문을 본문에 뱉었다(2026-08-21 실측). 4장이 「결혼하는 해」 — 이 상품의 핵심 장이다.
  // ⚠ 재회도 태운다 — 5장(다시 잇는 달)과 6장(연락의 달)이 **같은 열두 달을 다른 이름으로**
  //    부르는 상품이라, 배정표가 없으면 두 장이 같은 달을 두 번 말한다.
  const usesPlan = isSangun || slug === "inyeon-saju" || slug === "marriage-saju" || slug === REUNION_SLUG;
  if (!usesPlan || !rawAnalysis || !keyFacts) return none;
  const analysis = rawAnalysis as SajuAnalysisResponse;
  const titles = outlineTitles(slug);

  // 배정표 + 장별 확정값 — 순수 계산. 이것만 있어도 달 반복은 죽는다.
  let monthPlan: MonthAssignment[] | null = null;
  let pastBlock: string | null = null;
  let prescriptionBlock: string | null = null;
  try {
    const { partnerSex } = parseProfileTags(input.concerns);
    monthPlan = buildMonthPlan(
      titles,
      computeWealthFacts(analysis),
      computeInyeonFacts(analysis, input.gender, partnerSex),
      computeWealthYears(analysis),
      reunionFacts ?? null,
    );
    pastBlock = buildPastBlock(analysis) || null;
    // 처방표는 산군 결과지에만 있는 장이다 — 인연에 주면 쓸 장이 없어 버려진다.
    prescriptionBlock = isSangun ? buildPrescriptionBlock(computePrescription(analysis)) || null : null;
  } catch {
    /* 확정값이 없어도 결과지는 나가야 한다 — 그 장들은 예전 방식으로 쓴다 */
  }

  // 설계도 — LLM 1회(기본 꺼짐). 실패하면 null(생성은 계속 간다).
  const concern = input.concerns.filter((c) => !c.startsWith("[프로필]")).join(", ");
  const t0 = Date.now();
  const blueprint = await generateBlueprint({
    keyFacts,
    concern,
    chapterTitles: titles,
    arcHint: buildArcHint(analysis),
  });
  if (blueprint) console.info(`[generate] 설계도 OK · ${Date.now() - t0}ms`);
  return { blueprint, monthPlan, pastBlock, prescriptionBlock };
}

// saju_inputs row → luckyloveme BirthInfo
function toBirthInfo(input: SajuInputRow): BirthInfo {
  const [y, m, d] = input.birth_date.split("-");
  const hasTime = !input.time_unknown && !!input.birth_time;
  const [hh, mm] = hasTime ? input.birth_time!.split(":") : [undefined, undefined];
  return {
    birthYear: y,
    birthMonth: String(parseInt(m, 10)),
    birthDay: String(parseInt(d, 10)),
    ...(hasTime ? { birthHour: String(parseInt(hh!, 10)), birthMinute: String(parseInt(mm!, 10)) } : {}),
    calendarType: input.calendar === "lunar" ? "음력" : "양력",
    gender: input.gender,
  };
}

// 결과지 본문이 '실제로 채워졌는지' 판정하는 자들은 `lib/saju/chapters` 한 곳에 산다 —
// 화면(조판)과 서버(출고 검사)가 같은 파서를 써야 한다.
//
// ⚠ 2026-08-29 수리: 여기 있던 챕터 경계 상수가
//   `new RegExp(String.fromCharCode(10) + "(?=###\s)")` 였다. 문자열 리터럴 안의 `\s` 는
//   이스케이프가 벗겨져 **`s` 글자**가 되므로 실제 정규식은 `/\n(?=###s)/` — 한 번도 안 맞았다.
//   되묻는 장이 몇 개든 asked 가 0~1 로만 세여, 되물음 3장짜리 결과지도 80% 게이트를 통과했다.
//   이제 되물음은 **생성 단계에서 실패로 취급**해 다시 뽑고(llm.ts genWithBackoff),
//   끝내 안 되면 자리표시가 박혀 크론이 이어 채운다.
export { looksLikeDataRequest, hasRealInterpretation } from "@/lib/saju/chapters";

export type GenerateReason =
  | "no_order"
  | "no_input"
  | "not_paid"
  | "saju_api_unconfigured"
  | "manseryeok"
  | "llm"
  | "save"
  | "no_question" // 추가질문권인데 질문 행이 없다(있을 수 없는 상태 — 방어)
  | "no_parent" // 추가질문의 원 결과지를 못 찾았다
  | "bad_pick" // 명과학 묶음인데 고른 권(「[권] …」)이 묶음 권수와 안 맞는다 — 무엇을 쓸지 모른다
  | "busy"; // 명과학 묶음을 다른 곳(결제 확인·자가복구·크론)이 지금 쓰고 있다 — 겹쳐 쓰지 않는다

export type GenerateOutcome =
  | {
      ok: true;
      resultId: string;
      reused: boolean;
      /** 저장은 됐지만 아직 자리표시로 남은 장 수. 0 이 아니면 **끝난 게 아니다** —
       *  복구 크론이 이어서 채워야 한다(안 세면 미완 결과지가 완료로 잡혀 영영 안 채워진다).
       *  W63 등급 묶음 주문에서 덧붙인 풀이(재물운)를 못 만들었으면 그 한 장도 여기에 센다. */
      pending?: number;
      /** W63 대표 말고 같이 나간 풀이(등급 묶음 주문의 재물운) — 대기 화면 「재물운 보기」·메일 둘째 단추 */
      also?: { slug: string; resultId: string }[];
      /** 명과학 묶음: 다른 곳이 지금 남은 권을 쓰고 있어 이번엔 손대지 않았다(다 쓴 권만 돌려줌) */
      busy?: boolean;
    }
  | { ok: false; reason: GenerateReason; detail?: string };

// 결과지가 아니라 '답변 한 장'을 파는 상품 — 아래 분기가 이 slug 만 특별 취급한다.
export const EXTRA_QUESTION_SLUG = "extra-question";

/** 만세력 1콜의 산출물. 패키지여도 한 번만 받아 구성품이 나눠 쓴다(API 원가·지연 절약). */
type Chart = {
  myeongsik: Myeongsik;
  manseryeokText?: string;
  baseKeyFacts?: string;
  rawAnalysis: unknown;
};

/** 명식 조회 + 공통 확정값 카드. 상품별 확정값(재물·인연)은 keyFactsFor 가 얹는다. */
async function fetchChart(input: SajuInputRow): Promise<Chart | { error: string }> {
  try {
    const birthInfo = toBirthInfo(input);
    const analysis = await fetchSajuAnalysis(birthInfo, [], { source: "confirm" }); // [] = 16종 전체
    const converted = ganjiToMyeongsik(analysis);
    if (!converted) return { error: "ganji missing" };
    return {
      myeongsik: converted,
      manseryeokText: formatSajuCompact(analysis, birthInfo),
      baseKeyFacts: buildKeyFactsBlock(analysis, birthInfo),
      rawAnalysis: analysis,
    };
  } catch (apiErr) {
    return { error: apiErr instanceof Error ? apiErr.message : String(apiErr) };
  }
}

/**
 * 재회 확정값 — 상대 명식이 필요하면 만세력을 **한 번 더** 부른다(엔진 포크 없음, 같은 함수).
 *
 * 상대 생일을 안 받았으면 콜을 아예 안 한다(빈 콜 = 한도 낭비). 콜이 실패해도 null 로 내려앉지
 * 않는다 — 상대 없이도 결과지가 성립하도록 **나 혼자 판**으로 계속 간다. 상대 명식 하나 때문에
 * 결제한 손님의 결과지를 못 내보내는 게 훨씬 나쁜 일이다.
 */
async function fetchReunionFacts(chart: Chart, input: SajuInputRow): Promise<ReunionFacts | null> {
  if (!chart.rawAnalysis) return null;
  const analysis = chart.rawAnalysis as SajuAnalysisResponse;
  const reunionInput = parseReunionTags(input.concerns);
  const { partnerSex } = parseProfileTags(input.concerns);

  let partnerAnalysis: SajuAnalysisResponse | null = null;
  if (hasPartnerChart(reunionInput)) {
    const bi = partnerBirthInfo(reunionInput, input.gender);
    if (bi) {
      try {
        partnerAnalysis = await fetchSajuAnalysis(bi, [], { source: "confirm" });
        if (!partnerAnalysis.ganji) partnerAnalysis = null; // 비정상 바디는 없는 것으로 친다
      } catch (e) {
        console.warn("[generate] 상대 명식 실패 — 나 혼자 판으로 간다:", e instanceof Error ? e.message : e);
        partnerAnalysis = null;
      }
    }
  }

  try {
    return computeReunionFacts(analysis, input.gender, reunionInput, { partnerAnalysis, partnerSex });
  } catch {
    return null; // 확정값이 없어도 결과지는 나가야 한다(예전 방식으로 쓴다)
  }
}

/** 상품별 확정값 주입 — 챕터들이 병렬이라 서로 못 보는 값을 여기서 떠먹여 준다. */
function keyFactsFor(
  slug: string,
  chart: Chart,
  input: SajuInputRow,
  /** 재회 확정값 — 비동기(상대 만세력)라 호출자가 미리 받아 넘긴다 */
  reunionFacts?: ReunionFacts | null,
  /** 귀신사주 ★ 해 기준 시각 = 주문 결제 시각(orders.paid_at). 복구·추가질문으로 나중에 다시 만들어도 같은 해가 나오게(W55) */
  paidAt?: string | null,
  /** 명과학 권의 계산값(myeonggwa-facts) — 호출자가 한 번 만들어 장별 확정값과 같이 쓴다 */
  mgFacts?: { keyFacts: string } | null,
): string | undefined {
  const base = chart.baseKeyFacts;
  if (!base || !chart.rawAnalysis) return base;
  const analysis = chart.rawAnalysis as SajuAnalysisResponse;
  // 결제 전에 받아둔 인연 방향 — 배우자 십성이 "내 성별"이 아니라 "상대 성별"로 갈린다.
  // 안 물었거나 "아직 모르겠다"면 undefined → 이성 인연으로 계산(예전 동작).
  const { partnerSex } = parseProfileTags(input.concerns);
  const extra: string[] = [];
  if (slug === "guisin-saju") {
    try {
      const view = buildResultView({ myeongsik: chart.myeongsik, rawAnalysis: analysis,
        name: input.name, birthDate: input.birth_date, birthTime: input.birth_time,
        timeUnknown: input.time_unknown, gender: input.gender, calendar: input.calendar,
        concerns: input.concerns, showScores: false });
      const reading = buildGuisinReading({ analysis, view, name: input.name, gender: input.gender,
        calendar: input.calendar, birthDate: input.birth_date,
        relationship: parseProfileTags(input.concerns).relationship ?? null, at: paidAt });
      extra.push(buildGuisinFactsBlock(reading, analysis, paidAt)); // W55: 무료 화면이 가린 답(돈·사람·때)을 같은 값으로
    } catch { console.warn("[generate] 귀신사주 확정값 조립 실패"); }
    // 할매 말 표 · 할매 달력(W18) — 사주 용어 대신 쓸 생활 말과, 편끼리 같은 해·달을 말하게 하는 달력
    try { extra.push(buildGuisinPlainBlock(analysis, paidAt)); } catch { console.warn("[generate] 귀신사주 말 표 조립 실패"); }
  }
  // "돈 들어오는 달": 점수·좋은/나쁜 달을 확정값으로 주입(챕터 간 모순 방지)
  if (slug === "wealth-saju") extra.push(buildWealthFactsBlock(analysis));
  // "인연 들어오는 달": 점수·달·해·나이대 확정값 주입
  // ⚠ 결혼사주도 **같은 계산**을 쓴다(크게 바뀌는 해=결혼하는 해, TOP3=서두를 달, shaky=피해야 할 시기).
  //    여기서 빠뜨렸더니 1장·4장이 통째로 사라지고, 모델이 「확정값을 보내주세요」라는
  //    안내문을 본문에 그대로 뱉었다(2026-08-21 샘플 실측). 상품의 핵심 장이 날아가는 자리다.
  if (slug === "inyeon-saju" || slug === "marriage-saju") {
    // 점수 줄 이름을 상품 화법에 맞춘다 — 지시문과 블록의 **글자가 같아야** 모델이 값을 찾는다.
    extra.push(
      buildInyeonFactsBlock(analysis, input.gender, partnerSex, slug === "marriage-saju" ? "결혼 그릇 점수" : "인연 그릇 점수"),
    );
  }
  // "견우의 재회예보": **인연 확정값을 얹지 않는다.** 같은 열두 달을 두 이름으로 주면
  //   모델이 「인연이 들어오는 달」과 「다리가 놓이는 달」을 다른 달로 착각해 둘 다 쓴다.
  //   9장이 쓸 새 인연 값(짝의 결·나이대·얼굴 카드·크게 바뀌는 해)은 재회 블록이 이미 들고 있다.
  if (slug === REUNION_SLUG && reunionFacts) extra.push(buildReunionFactsBlock(reunionFacts));
  // "박수무당 사주"(포괄 확장): 재물+인연 확정값을 함께 — 총운인데 달·해까지 확언하는 차별화
  if (slug === "sangun-sinjeom") {
    extra.push(buildWealthFactsBlock(analysis), buildInyeonFactsBlock(analysis, input.gender, partnerSex));
  }
  // 명과학 권: 이 권의 바탕(점수·판정, 달·해 없음)만 — 해·달은 장마다 따로(buildAndSaveOne chapterFacts)
  if (mgFacts?.keyFacts) extra.push(mgFacts.keyFacts);
  return [base, ...extra].filter(Boolean).join("\n\n");
}

// paid 주문 1건의 결과지를 생성/저장(멱등). 호출자는 결제 승인 책임만 진다.
// allowPartial: 기본 false → 챕터의 80% 이상 성공해야 저장(부분 결과는 보류 후 재시도).
//   복구 크론이 여러 번 실패한 주문(attempts↑)엔 true 로 호출해, 끝내 부분 결과라도 제공한다.
// deferAddons(W63): 넘기면 같이 산 풀이(등급 묶음의 재물운)는 지금 만들지 않고 이 함수에 「뒤에서 할 일」로 넘긴다.
//   대표(등급)가 저장되는 즉시 답을 돌려줘 대기 화면이 등급을 먼저 연다. 결제 승인·자가복구 라우트가 next/server after() 로 받는다.
//   뒤 일이 서버와 함께 끊기면 복구 크론이 빈 쪽만 채운다(재물운 저장은 order_id+product_slug 로 덮어써 두 줄이 안 생긴다).
export async function generateResultForOrder(
  orderUuid: string,
  opts?: { service?: SupabaseClient; allowPartial?: boolean; deferAddons?: (task: () => Promise<void>) => void },
): Promise<GenerateOutcome> {
  const service = opts?.service ?? createServiceClient();

  // 1. 주문 — paid 만 생성
  const { data: order } = await service
    .from("orders")
    .select("id, status, product_id, guest_email, user_id, paid_at")
    .eq("id", orderUuid)
    .maybeSingle();
  if (!order) return { ok: false, reason: "no_order" };
  if (order.status !== "paid") return { ok: false, reason: "not_paid" };

  const { data: product } = await service
    .from("products")
    .select("slug, name, bundle_slugs")
    .eq("id", order.product_id)
    .maybeSingle();
  if (!product) return { ok: false, reason: "no_input" };

  // 추가질문권은 결과지를 새로 만들지 않는다 — 원 결과지에 답변 한 장을 붙이고
  // 그 원 결과지로 돌려보낸다(손님은 결제 후 자기 결과지로 돌아가 답을 본다).
  if (product.slug === EXTRA_QUESTION_SLUG) {
    return answerExtraQuestion(service, orderUuid);
  }

  // 명과학 묶음은 고른 권이 주문 입력(concerns)에 있다 — 입력을 먼저 읽어야 무엇을 쓸지 안다. 길이 따로다.
  if (isMgPack(product.slug)) {
    return generateMyeonggwaOrder(service, order as MgOrderRow, product as { slug: string; name: string }, opts);
  }

  const { data: input } = await service
    .from("saju_inputs")
    .select("name, birth_date, birth_time, time_unknown, gender, calendar, concerns")
    .eq("order_id", orderUuid)
    .maybeSingle();

  // 패키지면 구성품 수만큼, 단품이면 자기 하나. targets[0] 이 대표(결제 후 이동할 결과지).
  // W63 등급 묶음 주문(결제 화면에서 「재물운 같이」 체크)은 등급 → 재물운. 표시는 서버가 주문 때 concerns 에 남긴다.
  const productRow = product as { slug: string; bundle_slugs?: string[] | null };
  const concerns = (input as { concerns?: string[] | null } | null)?.concerns ?? null;
  const targets = orderResultSlugs(productRow, concerns);
  const addons = new Set(addonResultSlugs(productRow, concerns));
  const alsoOf = (ids: Map<string, string>) =>
    targets.slice(1).filter((s) => addons.has(s) && ids.has(s)).map((s) => ({ slug: s, resultId: ids.get(s)! }));

  // 2. 멱등 — 이미 완성된 구성품은 건너뛴다(한쪽만 실패한 패키지는 실패분만 다시 만든다).
  const { data: existingRows } = await service
    .from("saju_results")
    .select("id, product_slug, interpretation_md")
    .eq("order_id", orderUuid);
  const done = new Map<string, string>();
  for (const r of existingRows ?? []) {
    if (!hasRealInterpretation(r.interpretation_md)) continue;
    // 자리표시가 남은 판은 **완성이 아니다** — done 에 넣지 않아 아래에서 다시 만든다.
    // 여기서 완성으로 세면 그 장은 영영 안 채워진다(본문 길이만 보던 옛 판정의 구멍:
    // 1장짜리 부분 저장도 '있음'으로 잡혀 복구 큐에서 빠졌다).
    if (countPendingChapters(r.interpretation_md)) continue;
    done.set(r.product_slug, r.id);
  }
  if (targets.every((s) => done.has(s))) {
    const also = alsoOf(done);
    return { ok: true, resultId: done.get(targets[0])!, reused: true, ...(also.length ? { also } : {}) };
  }
  if (!input) return { ok: false, reason: "no_input" };

  // 3. 명식 — luckyloveme(정확)만. 부정확한 mock 폴백은 쓰지 않는다.
  //    패키지여도 여기서 한 번만 받아 구성품이 나눠 쓴다.
  if (!isSajuApiConfigured()) return { ok: false, reason: "saju_api_unconfigured" };
  const chart = await fetchChart(input as SajuInputRow);
  if ("error" in chart) return { ok: false, reason: "manseryeok", detail: chart.error };

  // 구성품 이름(프롬프트 제목용) — 번들 상품 이름이 아니라 각 구성품 이름을 쓴다.
  const { data: targetProducts } = await service.from("products").select("id, slug, name").in("slug", targets);
  const nameBySlug = new Map((targetProducts ?? []).map((p) => [p.slug, p.name]));

  // 상품 빌더(0011)로 만든 상품은 목차·말투가 DB 에 있다. 만들기 직전에 얹는다 —
  // 없으면(마이그레이션 전이거나 코드로 만든 상품이면) 조용히 기존 코드 표를 쓴다.
  try {
    const ids = (targetProducts ?? []).map((p) => p.id as string);
    if (ids.length) {
      const { data: styles } = await service
        .from("product_styles")
        .select("product_id, style")
        .in("product_id", ids);
      const slugById = new Map((targetProducts ?? []).map((p) => [p.id as string, p.slug as string]));
      for (const row of styles ?? []) {
        const slug = slugById.get(row.product_id as string);
        if (slug) registerDbStyle(slug, row.style);
      }
    }
  } catch {
    /* product_styles 가 아직 없다 — 코드 표로 간다 */
  }

  // 4. 구성품별 생성 — **순차**.
  //    예전엔 병렬이었다(결제 후 폴링 창 64초를 아끼려고). 그런데 구성품 하나가 이미 챕터를
  //    나눠 던지는 마당에 구성품까지 겹치면 순간 토큰이 그만큼 배가 되어, 429 로 **둘 다** 죽는다.
  //    confirm 은 300초까지 동기로 기다리고 대기 화면이 그 시간을 받아 준다(폴링은 폴백일 뿐).
  //    번들은 드물고, 늦게 받는 것보다 못 받는 게 나쁘다.
  type Outcome = { slug: string; ok: boolean; resultId?: string; reason?: GenerateReason; detail?: string; pending?: number };
  const runTargets = async (slugs: string[]): Promise<Outcome[]> => {
    const out: Outcome[] = [];
    for (const slug of slugs) {
      if (done.has(slug)) {
        out.push({ slug, ok: true, resultId: done.get(slug)! });
        continue;
      }
      const r = await buildAndSaveOne({
        service,
        orderUuid,
        slug,
        productName: nameBySlug.get(slug) ?? product.name,
        input: input as SajuInputRow,
        chart,
        allowPartial: opts?.allowPartial,
        paidAt: (order as { paid_at?: string | null }).paid_at ?? null,
      });
      out.push({ slug, ...r });
    }
    return out;
  };

  // W63 — 등급 묶음 주문의 재물운(addons)만 실패했으면 등급 풀이는 먼저 내보낸다(손님은 대표 풀이부터 받는다).
  //   못 만든 재물운은 pending 에 한 장으로 세어 「미완」으로 남긴다 → 복구(recover-results)가 다시 잡아 채우고, 메일은 둘 다 된 뒤 간다.
  //   DB 묶음 상품(bundle_slugs)은 예전 그대로 — 하나라도 실패하면 주문 전체를 보류한다.
  //   waiting = 뒤로 미룬(deferAddons) 풀이 수. 아직 안 만들었으니 미완으로 세고 메일도 보내지 않는다.
  const settle = async (outcomes: Outcome[], waiting: number): Promise<GenerateOutcome> => {
    const failed = outcomes.find((o) => !o.ok && !addons.has(o.slug));
    if (failed && !failed.ok) {
      return { ok: false, reason: failed.reason ?? "llm", detail: `${failed.slug}: ${failed.detail ?? ""}` };
    }
    const addonFailed = outcomes.filter((o) => !o.ok);
    for (const o of addonFailed) console.error("[generate] 같이 산 풀이 보류(등급은 먼저 나감):", orderUuid, o.slug, o.reason ?? "", o.detail ?? "");

    const primary = outcomes.find((o) => o.slug === targets[0]);
    if (!primary || !primary.ok || !primary.resultId) return { ok: false, reason: "save", detail: "primary missing" };
    // 구성품 중 하나라도 미완이면 주문 전체가 미완이다 — 크론이 계속 잡아야 한다.
    const pending = outcomes.reduce((n, o) => n + (o.pending ?? 0), 0) + addonFailed.length + waiting;
    const also = alsoOf(new Map(outcomes.filter((o) => o.ok && o.resultId).map((o) => [o.slug, o.resultId!])));

    // 결과 링크를 이메일로 발송(베스트 에포트 — 실패해도 결과는 이미 저장됨).
    // 비회원은 적은 이메일, 회원은 적은 이메일이 있으면 그 주소·없으면 계정 주소(12/23 형님 — 회원도 메일을 받는다).
    // 패키지는 대표 결과지 링크 하나만 보낸다 — 그 화면에서 나머지 장부로 넘어갈 수 있다.
    // 아직 채우는 중인 장이 있으면 **부르지 않는다** — 「결과지가 나왔어요」 메일을 받고 들어와
    // 「준비 중」 자리표시를 보면 그게 첫인상이 된다. 다 채워진 뒤 크론이 같은 자리에서 보낸다.
    if (!pending) {
      try {
        // 이메일은 풀이를 만드는 동안 들어온다(결제 뒤 대기 화면) — 처음 읽은 주문이 아니라 지금 값을 다시 읽는다.
        const { data: now } = await service.from("orders").select("user_id, guest_email").eq("id", orderUuid).maybeSingle();
        const target = await resultMailTarget(service, (now ?? order) as { user_id?: string | null; guest_email?: string | null });
        // W63 묶음 주문은 대표(등급) 단추 아래 재물운 단추를 하나 더 싣는다(이 자리는 둘 다 다 된 뒤에만 온다).
        if (target) await deliverResultMail(service, { ...target, order: orderUuid, resultId: primary.resultId, productName: product.name, from: "generate", ...(also.length ? { also } : {}) });
      } catch {
        /* 발송 실패는 무시 — 결과 생성은 성공 */
      }
    }

    return { ok: true, resultId: primary.resultId, reused: false, pending, ...(also.length ? { also } : {}) };
  };

  // W63 — 뒤로 미룰 풀이: 호출자가 deferAddons 를 줬을 때, 아직 없는 같이 산 풀이(재물운)만.
  //   대표(등급)를 먼저 만들어 답하고, 재물운은 같은 명식으로 뒤에서 만든 뒤 둘 다 됐으면 메일 한 통(위 settle 이 같은 자리에서).
  //   등급이 실패해도 재물운은 뒤에서 만들어 둔다 — 복구 크론은 빈 등급만 채운다(예전 순차 흐름과 같은 결과).
  const later = opts?.deferAddons ? targets.filter((s) => addons.has(s) && !done.has(s)) : [];
  const outcomes = await runTargets(targets.filter((s) => !later.includes(s)));
  const outcome = await settle(outcomes, later.length);
  if (later.length) {
    opts!.deferAddons!(async () => {
      try {
        const rest = await runTargets(later);
        await settle([...outcomes, ...rest], 0);
      } catch (e) {
        console.error("[generate] 같이 산 풀이 뒤 작업 실패(복구가 채움):", orderUuid, e instanceof Error ? e.message : e);
      }
    });
  }
  return outcome;
}

/** 구성품 1개 몫의 결과지를 만들어 저장한다. 명식은 호출자가 한 번 받아 넘긴다. */
async function buildAndSaveOne(args: {
  service: SupabaseClient;
  orderUuid: string;
  slug: string;
  productName: string;
  input: SajuInputRow;
  chart: Chart;
  /** 명과학: 이 주문에서 산 권 전부 — 달력 아래 「다른 권과 다른 달」을 산 권끼리만 견준다(12/29 고침4) */
  mgBought?: readonly string[];
  allowPartial?: boolean;
  /** 주문 결제 시각 — 귀신사주 ★ 해 기준(keyFactsFor) */
  paidAt?: string | null;
}): Promise<
  { ok: true; resultId: string; pending?: number } | { ok: false; reason: GenerateReason; detail?: string }
> {
  const { service, orderUuid, slug, productName, input, chart } = args;
  // 사주 등급(15장 웹툰형)은 결과 구조가 달라(JSON + 계산 카드) 자기 생성기를 쓴다 — 저장 키·토큰·복구 표시는 같다.
  if (slug === GRADE_PAID_SLUG) return buildAndSaveGradePaid({ service, orderUuid, input, chart, allowPartial: args.allowPartial });
  // 재물운 사주는 규칙 기반 8부 — LLM 없이 바로 조립·저장한다(wealth-result.ts).
  if (slug === WEALTH_RESULT_SLUG) {
    // 12/26 세트(가족 풀이 + 내 재물운) — 이 주문의 생일은 가족 것이다. 재물운은 산 손님의 등급 주문 사주로 푼다.
    const own = ownWealthOrder(input.concerns);
    if (!own) return saveWealthResult({ service, orderUuid, input, chart });
    const [{ data: ownInput }, { data: ownResult }] = await Promise.all([
      service.from("saju_inputs").select("name, birth_date, birth_time, time_unknown, gender, calendar, concerns").eq("order_id", own).maybeSingle(),
      service.from("saju_results").select("myeongsik, raw_analysis").eq("order_id", own).eq("product_slug", GRADE_PAID_SLUG).maybeSingle(),
    ]);
    if (!ownInput) return { ok: false, reason: "no_input", detail: "own wealth: 산 손님의 등급 주문을 못 찾음" };
    const ownChart = ownResult?.raw_analysis
      ? { myeongsik: ownResult.myeongsik as unknown as Chart["myeongsik"], rawAnalysis: ownResult.raw_analysis }
      : await fetchChart(ownInput as SajuInputRow);
    if ("error" in ownChart) return { ok: false, reason: "manseryeok", detail: String(ownChart.error) };
    return saveWealthResult({ service, orderUuid, input: ownInput as SajuInputRow, chart: ownChart });
  }
  // 재회만 확정값이 비동기다(상대 명식 만세력 1콜). 다른 상품은 여기서 아무 일도 안 한다.
  const reunionFacts = slug === REUNION_SLUG ? await fetchReunionFacts(chart, input) : null;
  // 명과학 권: 지나온 해·2027년 열두 달·움직일/멈출 달을 계산값으로(모델이 지어내지 않게). 실패하면 쓰지 않는다 —
  // 약속한 두 장(지나온 해·달)을 근거 없이 쓰게 두느니 이 권을 미루는 게 낫다(크론이 다시 잡는다).
  let mgFacts: ReturnType<typeof buildMgVolumeFacts> = null;
  if (isMgVolumeSlug(slug)) {
    try {
      mgFacts = chart.rawAnalysis ? buildMgVolumeFacts(slug, chart.rawAnalysis as SajuAnalysisResponse, { gender: input.gender, partnerSex: parseProfileTags(input.concerns).partnerSex }, { bought: args.mgBought ?? [slug] }) : null;
    } catch (e) {
      console.warn(`[generate] 명과학 계산 실패(${slug}):`, e instanceof Error ? e.message : e);
    }
    if (!mgFacts) return { ok: false, reason: "manseryeok", detail: `${slug}: 명과학 계산값 없음` };
  }
  const keyFacts = keyFactsFor(slug, chart, input, reunionFacts, args.paidAt, mgFacts);

  // 장부 설계도 + 달 배정표 — 챕터들이 병렬이라 서로 못 보는 걸 여기서 조율한다.
  // 산군·인연·결혼·재회만 태운다(확정값이 여러 장에 걸치는 상품). 설계도 실패는 결과지를 막지 않는다.
  const plan = await buildChapterPlan(slug, chart.rawAnalysis, input, keyFacts, reunionFacts);

  const { title, chapters } = buildChapterPrompts({
    productSlug: slug,
    productName,
    name: input.name,
    myeongsik: chart.myeongsik,
    manseryeokText: chart.manseryeokText,
    birthDate: input.birth_date,
    birthTime: input.birth_time,
    timeUnknown: input.time_unknown,
    gender: input.gender,
    concerns: input.concerns,
    keyFacts,
    blueprint: plan.blueprint,
    monthPlan: mgFacts?.monthPlan ?? plan.monthPlan,
    pastBlock: plan.pastBlock,
    prescriptionBlock: plan.prescriptionBlock,
    chapterFacts: mgFacts?.chapterFacts ?? null,
  });
  // 귀신사주(W18): 편마다 검사기(사주 용어·표준어 끝맺음·굳은 말·긴 문장·머리 줄)를 돌려 걸린 편만 한 번 다시 쓴다.
  const llm = await generateByChapters(
    title,
    chapters,
    slug === "guisin-saju"
      ? // 다시 쓰기 고를 때도 끝맺음 끊기(breakEndingRuns)를 거친 글로 본다 — 세 자리를 기계로 못 고치는 문제에 쓴다(W32)
        { revise: (text, i) => guisinChapterRetryNote(breakEndingRuns(text).text, i + 1), maxRevise: Number(process.env.GUISIN_MAX_REVISE ?? 3), warmFirst: true }
      : mgFacts
        ? {
            // 명과학 권: 결론 먼저 · 본문 용어 · 근거 줄 · 양쪽 말 · 맡지 않은 달에 걸린 장만 한 번 다시 쓴다(12/28 대장 의견)
            revise: mgReviser(slug, mgFacts, input.name),
            maxRevise: Number(process.env.MG_MAX_REVISE ?? 3),
            // 자녀가 주제인 권 — 가족 게이트를 「있다·없다·몇 명」 단정만 보게(넓은 판정은 문장 절반을 지운다)
            familyTopic: slug === "mg-child",
          }
        : undefined,
  );
  if (slug === "guisin-saju") {
    // 잠금 해제 표기는 모델이 생략해도 사라지면 안 되는 고정 메타데이터다.
    // 본문 앞 도입 블록이므로 소제목/장수/출고 게이트에는 영향을 주지 않는다.
    llm.text = llm.text.replace(/^(###\s+(\d+)\.[^\n]*\n)/gm, (heading, _whole: string, no: string) => {
      const label = GUISIN_BRANCH_LABELS[Number(no)];
      return label ? `${heading}\n${label}\n` : heading;
    });
  }

  // 기계적으로 정답이 하나인 위반(문어 명령형·괄호 한자·내부 판정값·2인칭 호칭)은 후처리로 못 박는다.
  // 프롬프트로 부탁해서는 안 지켜진다는 걸 실측으로 확인했다(normalize-voice.ts 주석 참고).
  const norm = normalizeResultVoice(llm.text, { banmal: slug === "sangun-sinjeom", dialect: slug === "guisin-saju", name: input.name });
  if (norm.fixed.length) {
    console.info(`[generate] 문체 교정(${slug}):`, norm.fixed.map((f) => `${f.rule} ${f.before}건`).join(" · "));
  }
  llm.text = norm.text;
  if (mgFacts) {
    // 「자리」는 이 상품 새 문구에 안 쓴다(형님 규칙) — 흔한 꼴만 기계로 바꾼다.
    const j = stripJari(llm.text);
    if (j.fixed) console.info(`[generate] 「자리」 바꿈(${slug}) ${j.fixed}곳`);
    llm.text = j.text;
  }
  if (slug === "guisin-saju") {
    // 같은 끝맺음 세 문장 연달아(주로 시키는 말 「~라」)는 가운데 문장만 뜻 같은 사투리로 돌린다(W32, 비용 0).
    // 나이 뒤에 붙는 셈법 이름표(「59세(세는나이)」「59세 세는나이로」)는 할매 말이 아니다 — 나이만 남긴다(12/23 견본 3권에서 2~6번).
    llm.text = llm.text.replace(/\s*\(세는나이\)/g, "").replace(/(세|살) 세는나이(?=[로인답의에 ])/g, "$1");
    const kai = fixStemKai(llm.text); // 「있카이」→「있다 카이」
    const runs = breakEndingRuns(kai.text);
    if (runs.fixed || kai.fixed) console.info(`[generate] 끝맺음 끊기(${slug}): ${runs.fixed}문장 · 「~카이」 붙임 ${kai.fixed}곳`);
    llm.text = runs.text;
  }

  // 완성도 검증 — 빈/부분 결과지를 저장하면 멱등 재시도/복구 큐에서 영구 제외되어
  // 유료 고객이 잘린 풀이를 받는다.
  //
  // 하한이 둘이다:
  //  ① **장 수** — 기본 80%. 최후 상황(allowPartial)에서도 70% 는 지킨다.
  //     ⚠ 2026-08-29 이전에는 allowPartial 이 minOk=1 이었다. 6회 실패한 주문은
  //       **1장짜리 결과지도 저장·출고**됐고, 저장되는 순간 크론 대상에서 빠져 영구히 그 상태였다.
  //  ② **핵심 장** — 티저가 판 장(★·물음)이 비면 장 수를 채워도 안 나간다. 다른 물건이 된다.
  const total = llm.totalCount ?? 1;
  const pendingIdx = llm.pendingIdx ?? [];
  const realSuccess = llm.successCount ?? (llm.provider ? 1 : 0);
  const minOk = Math.ceil(total * (args.allowPartial ? 0.7 : 0.8));
  const coreMissing = coreChapterIndexes(slug).filter((i) => pendingIdx.includes(i));
  if (pendingIdx.length) {
    console.warn(`[generate] 미완 장 ${pendingIdx.length}개(${slug}) — ${pendingIdx.map((i) => i + 1).join(",")}`);
  }
  if (!llm.provider || !hasRealInterpretation(llm.text) || realSuccess < minOk || coreMissing.length) {
    const why = coreMissing.length ? ` (핵심 장 ${coreMissing.map((i) => i + 1).join(",")} 미완)` : "";
    return { ok: false, reason: "llm", detail: `완성도 ${realSuccess}/${total}${why}` };
  }

  // 재생성이 이전 판보다 나빠지지 않게 — 이번에 못 채운 장은 **저장돼 있던 좋은 판**을 남긴다.
  // (미완 장이 없으면 이 함수는 본문을 손대지 않고 그대로 돌려준다)
  if (pendingIdx.length) {
    const { data: prev } = await service
      .from("saju_results")
      .select("interpretation_md")
      .eq("order_id", orderUuid)
      .eq("product_slug", slug)
      .maybeSingle();
    llm.text = mergeCompletedChapters(prev?.interpretation_md as string | null, llm.text);
  }
  // 명과학: 본문 다듬기(이분 → 이름+님 · 뜻이 하나인 용어 → 쉬운 말) → 2027년 열두 달 표는 코드가 그린다(결론 아래) → 근거 줄 맞추기. 전부 멱등.
  if (mgFacts) llm.text = ensureBasisLines(insertCalendar(polishMgText(llm.text, input.name).text, slug, mgFacts.calendarMd), slug, mgFacts);
  const stillPending = countPendingChapters(llm.text);

  // 저장(멱등 upsert — 미완성 행이 있었다면 덮어쓴다).
  // 충돌 키가 (order_id, product_slug) 라 패키지 주문 한 건에 구성품별 행이 나란히 선다.
  const { data: result, error: saveErr } = await service
    .from("saju_results")
    .upsert(
      {
        order_id: orderUuid,
        product_slug: slug,
        myeongsik: chart.myeongsik as never,
        interpretation_md: llm.text,
        llm_provider: llm.provider,
        llm_model: llm.model,
        raw_analysis: chart.rawAnalysis as never,
      },
      { onConflict: "order_id,product_slug" },
    )
    .select("id")
    .single();

  if (saveErr || !result) return { ok: false, reason: "save", detail: saveErr?.message };

  // 토큰 기록 — 손익 표(/admin/pnl)가 LLM 원가를 사실로 잡는 자리.
  //
  // ⚠ **위 upsert 에 합치지 않는다.** 0013 마이그레이션이 아직 안 돌아간 서버에서는 그 컬럼들이
  //   없어 upsert 전체가 실패한다 = 돈 낸 손님의 결과지가 저장되지 않는다. 원가 집계 하나 때문에
  //   결제 경로를 걸 수는 없다. 결과지를 먼저 확정하고, 토큰은 실패해도 그만인 별도 update 로.
  if (llm.usage && (llm.usage.prompt > 0 || llm.usage.completion > 0)) {
    try {
      await service
        .from("saju_results")
        .update({
          prompt_tokens: llm.usage.prompt,
          cached_tokens: llm.usage.cached,
          completion_tokens: llm.usage.completion,
        })
        .eq("id", result.id);
    } catch {
      /* 컬럼이 없거나 일시 장애 — 손익 표는 상품별 상수로 추정한다(config/pnl.ts) */
    }
  }

  return { ok: true, resultId: result.id, pending: stillPending };
}

/** 추가질문권 — 원 결과지의 명식으로 물어온 것 하나에만 답하고, 원 결과지 id 를 돌려준다. */
async function answerExtraQuestion(service: SupabaseClient, orderUuid: string): Promise<GenerateOutcome> {
  const { data: q } = await service
    .from("extra_questions")
    .select("id")
    .eq("order_id", orderUuid)
    .maybeSingle();
  if (!q) return { ok: false, reason: "no_question" };
  return answerExtraQuestionById(service, q.id as string);
}

/**
 * 질문 한 장에 답한다 — **결제 주문이 아니라 질문 행 id 로** 찾는다.
 *
 * 왜 id 로 가르나: 후기 보상 질문(`source='review_reward'`)은 결제가 없어서 `order_id` 가 null 이다.
 * 유료 질문만 주문에서 거슬러 올 수 있으므로, 공통 몸통은 질문 행을 직접 받는다.
 * 답변 내용·말투·멱등 처리는 유료와 무료가 **완전히 같다** — 다른 건 값을 냈느냐뿐이다.
 */
export async function answerExtraQuestionById(
  service: SupabaseClient,
  extraQuestionId: string,
): Promise<GenerateOutcome> {
  const { data: q } = await service
    .from("extra_questions")
    .select("id, parent_order_id, question, answer_md, status")
    .eq("id", extraQuestionId)
    .maybeSingle();
  if (!q || !q.question) return { ok: false, reason: "no_question" };

  // 원 결과지(대표 1장) — 답변을 붙여 보여줄 화면이자, 결제 후 돌아갈 곳.
  const { data: parentResults } = await service
    .from("saju_results")
    .select("id, product_slug")
    .eq("order_id", q.parent_order_id);
  const parent = parentResults?.[0];
  if (!parent) return { ok: false, reason: "no_parent" };

  // 이미 답했으면 그대로(멱등)
  if (q.status === "answered" && hasRealInterpretation(q.answer_md)) {
    return { ok: true, resultId: parent.id, reused: true };
  }

  const { data: input } = await service
    .from("saju_inputs")
    .select("name, birth_date, birth_time, time_unknown, gender, calendar, concerns")
    .eq("order_id", q.parent_order_id)
    .maybeSingle();
  if (!input) return { ok: false, reason: "no_input" };
  if (!isSajuApiConfigured()) return { ok: false, reason: "saju_api_unconfigured" };

  // 같은 생일이라 만세력 캐시에 이미 있다 — 대개 API 0콜.
  const chart = await fetchChart(input as SajuInputRow);
  if ("error" in chart) return { ok: false, reason: "manseryeok", detail: chart.error };

  // 원 결과지를 만든 기준(원 주문 결제 시각) — 귀신사주 ★ 해가 원 결과지와 같은 해로 답하게(W55)
  let parentPaidAt: string | null = null;
  if (parent.product_slug === "guisin-saju") {
    try {
      const { data: po } = await service.from("orders").select("paid_at").eq("id", q.parent_order_id).maybeSingle();
      parentPaidAt = (po as { paid_at?: string | null } | null)?.paid_at ?? null;
    } catch { /* 못 읽으면 지금 기준 — 답변은 나간다 */ }
  }

  const prompt = buildExtraQuestionPrompt({
    parentSlug: parent.product_slug, // 말투는 원 결과지 상품을 따른다(산군에게 물었으면 산군이 답한다)
    question: q.question,
    name: input.name,
    myeongsik: chart.myeongsik,
    manseryeokText: chart.manseryeokText,
    birthDate: input.birth_date,
    birthTime: input.birth_time,
    timeUnknown: input.time_unknown,
    gender: input.gender,
    // 재회 결과지에 물어온 질문이면 재회 확정값도 같이 준다 — 안 주면 답변이 「연락의 달」을
    // 모르는 채로 나가서, 방금 그 달을 산 손님에게 다른 달을 말하게 된다.
    keyFacts: keyFactsFor(
      parent.product_slug,
      chart,
      input as SajuInputRow,
      parent.product_slug === REUNION_SLUG ? await fetchReunionFacts(chart, input as SajuInputRow) : null,
      parentPaidAt,
    ),
  });

  let text = "";
  try {
    const llm = await generateInterpretation(prompt);
    text = llm.text;
  } catch (e) {
    return { ok: false, reason: "llm", detail: e instanceof Error ? e.message : String(e) };
  }
  if (!hasRealInterpretation(text)) return { ok: false, reason: "llm", detail: "빈 답변" };

  const norm = normalizeResultVoice(text, {
    banmal: parent.product_slug === "sangun-sinjeom",
    dialect: parent.product_slug === "guisin-saju",
    name: input.name,
  });

  const { error: saveErr } = await service
    .from("extra_questions")
    .update({ answer_md: norm.text, status: "answered", answered_at: new Date().toISOString() })
    .eq("id", q.id);
  if (saveErr) return { ok: false, reason: "save", detail: saveErr.message };

  return { ok: true, resultId: parent.id, reused: false };
}

// =====================================================
// 명과학 묶음(mg-pack-*) — 고른 권만큼 한 권씩 쓴다
// =====================================================
// 다른 상품과 길을 나눈 까닭:
//   ① 무엇을 쓸지가 상품 행(bundle_slugs)이 아니라 **주문 입력**(concerns 「[권] 평생운,액운」)에 있다 → 입력을 먼저 읽는다.
//   ② 열 권이면 한 번(300초)에 다 못 쓴다 → 정해 둔 시간이 넘으면 새 권을 시작하지 않고, 다 쓴 권부터 연다.
//      나머지는 같은 함수를 다시 부르면 이어서 쓴다(결과지 화면의 「이어 쓰기」 · 복구 크론 — 둘 다 같은 길).
//   ③ 결제 확인·자가복구 폴링·결과지 화면이 같은 주문을 동시에 부를 수 있다 → 짧은 깃발(analytics_events)로 한 곳만 쓴다.
type MgOrderRow = { id: string; status: string; guest_email?: string | null; user_id?: string | null; paid_at?: string | null };

export const MG_LEASE_EVENT = "mg_write";
/** 한 번 부를 때 새 권을 **시작**해도 되는 시간 — 한 권이 1~2분이라 이 뒤에 시작하면 300초를 넘긴다 */
const MG_TIME_BUDGET_MS = Number(process.env.MG_TIME_BUDGET_MS ?? 150_000);
/** 깃발 유효 시간 — 함수 최대 시간(300초)보다 조금 길게. 그 뒤엔 죽은 깃발로 본다 */
const MG_LEASE_MS = 330_000;
/** 함께 쓰는 권 수 — 한 묶음이 1~2분이라 예산(150초) 직전에 시작해도 300초 안에 끝난다 */
const MG_BOOK_CONCURRENCY = Math.max(1, Number(process.env.MG_BOOK_CONCURRENCY ?? 2));

async function generateMyeonggwaOrder(
  service: SupabaseClient,
  order: MgOrderRow,
  product: { slug: string; name: string },
  opts?: { allowPartial?: boolean },
): Promise<GenerateOutcome> {
  const orderUuid = order.id;
  const { data: input } = await service
    .from("saju_inputs")
    .select("name, birth_date, birth_time, time_unknown, gender, calendar, concerns")
    .eq("order_id", orderUuid)
    .maybeSingle();
  if (!input) return { ok: false, reason: "no_input" };

  const targets = mgPickedSlugs(product.slug, (input as SajuInputRow).concerns);
  if (!targets) return { ok: false, reason: "bad_pick", detail: `${product.slug}: 고른 권 꼬리표가 묶음과 맞지 않음` };

  const doneMap = async () => {
    const { data: rows } = await service.from("saju_results").select("id, product_slug, interpretation_md").eq("order_id", orderUuid);
    const m = new Map<string, string>();
    for (const r of rows ?? []) {
      if (!hasRealInterpretation(r.interpretation_md) || countPendingChapters(r.interpretation_md)) continue;
      m.set(r.product_slug, r.id);
    }
    return m;
  };
  const done = await doneMap();
  const firstDone = () => targets.find((s) => done.has(s));
  if (targets.every((s) => done.has(s))) return { ok: true, resultId: done.get(targets[0])!, reused: true };

  // 깃발 — 먼저 꽂은 쪽만 쓴다. 꽂지 못하면(표 장애) 그냥 쓴다: 돈 낸 손님의 풀이를 깃발 때문에 막지 않는다.
  let leaseId: number | null = null;
  try {
    const { data: mine } = await service.from("analytics_events")
      .insert({ event: MG_LEASE_EVENT, path: "/mg", props: { order: orderUuid } as never }).select("id").single();
    leaseId = (mine?.id as number | undefined) ?? null;
    if (leaseId != null) {
      const { data: rivals } = await service.from("analytics_events").select("id").eq("event", MG_LEASE_EVENT)
        .filter("props->>order", "eq", orderUuid).gte("created_at", new Date(Date.now() - MG_LEASE_MS).toISOString())
        .lt("id", leaseId).limit(1);
      if (rivals?.length) {
        await service.from("analytics_events").delete().eq("id", leaseId);
        const first = firstDone();
        // 다른 곳이 쓰는 중 — 다 쓴 권이 있으면 그 권을 보여 주고(남은 권 = pending), 없으면 「쓰는 중」
        return first
          ? { ok: true, resultId: done.get(first)!, reused: true, pending: targets.filter((s) => !done.has(s)).length, busy: true }
          : { ok: false, reason: "busy" };
      }
    }
  } catch {
    leaseId = null;
  }

  try {
    if (!isSajuApiConfigured()) return { ok: false, reason: "saju_api_unconfigured" };
    const chart = await fetchChart(input as SajuInputRow);
    if ("error" in chart) return { ok: false, reason: "manseryeok", detail: chart.error };

    const { data: targetProducts } = await service.from("products").select("slug, name").in("slug", targets);
    const nameBySlug = new Map((targetProducts ?? []).map((p) => [p.slug as string, p.name as string]));

    const started = Date.now();
    let lastFail: { reason: GenerateReason; detail?: string } | null = null;
    let placeholders = 0;
    // 권 두 개씩 함께 쓴다(12/29 실측: 한 권씩이면 열 권에 약 8분) — 권마다 장 6개가 병렬이라 동시 호출은 최대 12.
    const todo = targets.filter((s) => !done.has(s));
    for (let k = 0; k < todo.length; k += MG_BOOK_CONCURRENCY) {
      // 시간이 넘었으면 새 권을 시작하지 않는다 — 다 쓴 권이 하나라도 있을 때만(하나도 없으면 첫 묶음은 끝까지 쓴다)
      if (Date.now() - started > MG_TIME_BUDGET_MS && done.size > 0) break;
      const batch = todo.slice(k, k + MG_BOOK_CONCURRENCY);
      const results = await Promise.all(batch.map((slug) => buildAndSaveOne({
        service,
        orderUuid,
        slug,
        productName: nameBySlug.get(slug) ?? slug,
        input: input as SajuInputRow,
        chart,
        allowPartial: opts?.allowPartial,
        paidAt: order.paid_at ?? null,
        mgBought: targets,
      }).catch((e): { ok: false; reason: GenerateReason; detail?: string } => ({ ok: false, reason: "llm", detail: e instanceof Error ? e.message : String(e) }))));
      for (const [j, slug] of batch.entries()) {
        const r = results[j];
        if (r.ok) {
          if (r.pending) placeholders += r.pending;
          else done.set(slug, r.resultId);
          // 자리표시가 남은 권도 화면엔 연다(남은 장은 크론이 채운다) — 대표 결과지로 쓸 수 있게 기억해 둔다
          if (!done.has(slug)) done.set(`~${slug}`, r.resultId);
        } else {
          lastFail = { reason: r.reason, detail: `${slug}: ${r.detail ?? ""}` };
        }
      }
    }

    const finished = targets.filter((s) => done.has(s));
    const shown = targets.find((s) => done.has(s) || done.has(`~${s}`));
    if (!shown) return { ok: false, reason: lastFail?.reason ?? "llm", detail: lastFail?.detail ?? "명과학: 저장된 권 없음" };
    const resultId = done.get(shown) ?? done.get(`~${shown}`)!;
    // 남은 것 = 아직 안 쓴 권 + 쓰다 만 장. 0 이 아니면 끝난 게 아니다(크론·이어 쓰기가 계속 잡는다).
    const pending = targets.length - finished.length + placeholders;

    if (!pending) {
      // 메일은 **고른 권이 다 됐을 때** 한 번 — 몇 권만 된 채로 「결과지가 나왔어요」를 보내지 않는다
      try {
        const { data: now } = await service.from("orders").select("user_id, guest_email").eq("id", orderUuid).maybeSingle();
        const target = await resultMailTarget(service, (now ?? order) as { user_id?: string | null; guest_email?: string | null });
        if (target) await deliverResultMail(service, { ...target, order: orderUuid, resultId, productName: product.name, from: "generate" });
      } catch {
        /* 발송 실패는 무시 — 결과는 이미 저장됨 */
      }
    }
    return { ok: true, resultId, reused: false, pending };
  } finally {
    if (leaseId != null) {
      try {
        await service.from("analytics_events").delete().eq("id", leaseId);
      } catch {
        /* 못 지우면 330초 뒤 저절로 풀린다 */
      }
    }
  }
}
