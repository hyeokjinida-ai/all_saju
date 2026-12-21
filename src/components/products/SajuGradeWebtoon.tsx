"use client";

import Image from "next/image";
import type { ReactNode, Ref } from "react";
import { PillarChart } from "@/components/saju/PillarChart";
import { ELEMENT_META, type ElementKey, type ResultView } from "@/lib/saju/result-view";
import type { SajuGrade } from "@/lib/saju/grade";
import type { ChartRow } from "@/lib/saju/teaser";
import { formatKRW } from "@/lib/utils";
import styles from "./SajuGrade.module.css";

// 웹툰 말풍선형 무료 결과(v9 → v10 → v11 64컷) — 천기문 result-v9 구조를 참고해 명운록 톤으로 다시 쓴 판.
// 기본 v6 결과지(SajuGradeTeaser)는 그대로 두고, `?v=webtoon`·쿠키 `saju_grade_rv=webtoon`일 때만 이 본문이 선다.
// v11 배치 원칙(full64_storyboard.md 8구간 64컷 + 대사 v3 · 청월당 말투):
//  · 64컷 = 여자 도사 f01~f64(male 손님) / 남자 도사 m01~m64(female·미상 손님), 세로 2:3(780×1170 webp).
//  · 컷마다 HTML 캡슐 말풍선을 이미지 위에 얹는다 — 첫 캡슐은 상단 8% 어두운 여백, 둘째 캡슐은 하단.
//  · 8구간: ① 오프닝(1~6) ② 원국(7~14) ③ 일주·납음(15~22) ④ 돈그릇·재물(23~32)
//          ⑤ 귀인·신살(33~42) ⑥ 오행·용신(43~52) ⑦ 재능·잠재력(53~60) ⑧ 총평 직전·마무리(61~64).
//  · 한지 데이터 카드: 01 原局(컷 7 뒤) → 02 十神(컷 25 뒤) → 03 貴人·神煞(컷 38 뒤) → 04 五行(컷 44 뒤)
//    → 05 用神(컷 49 뒤) → 06 才能(컷 55 뒤) → 총평 카드(컷 62 뒤) → 符 총점 → 5부·15장 목차 → 컷 63~64 + 마무리 CTA.
//  · 자리표시자는 전부 grade.ts·chartRows 계산값에 바인딩하고, 값이 없으면 자연스러운 대체 문장으로 분기한다.
//  · 컷 1~3만 eager(1컷은 priority), 나머지는 lazy. 허위 사회적 증거(후기·동시접속·카운트다운)는 넣지 않는다.

/** 구간 번호(1~8) — 64컷 흐름. */
function sectionOf(no: number): number {
  if (no <= 6) return 1;
  if (no <= 14) return 2;
  if (no <= 22) return 3;
  if (no <= 32) return 4;
  if (no <= 42) return 5;
  if (no <= 52) return 6;
  if (no <= 60) return 7;
  return 8;
}

const SECTION_KO = ["", "오프닝", "원국", "일주·납음", "돈그릇·재물", "귀인·신살", "오행·용신", "재능·잠재력", "총평·마무리"] as const;

const PAPER_ELEMENT_TEXT: Record<ElementKey, string> = {
  wood: "#2f6b4a", fire: "#9E3B2E", earth: "#85641c", metal: "#56606c", water: "#36588f",
};

const REPORT_TOC = [
  ["나를 알아보기", "성격 · 기질 · 장단점"],
  ["타이밍의 기술", "돈이 열리는 시기"],
  ["재물과 직업", "맞는 일과 돈을 지키는 법"],
  ["관계와 연애", "끌리는 인연과 관계의 해법"],
  ["실천 전략", "흉살 대처 · 10년 로드맵"],
];

const CUT_SIZES = "(max-width: 560px) 100vw, 560px";

// 마무리 캡슐 3줄 — 대사 v3 (청월당 말투)
const CLOSING_CAPSULES = [
  "운도 흐르는 때가 있어. 그때를 알면 잡을 수 있지.",
  "언제 트이는지 어디서 막히는지… 전체 풀이에 하나씩 다 짚어 뒀어.",
  "궁금하면 지금 열어 봐. 네 얘기 다 해 줄게.",
];

// 일간 오행 → 납음 구간(17~18컷) 문장. 천기문 예시(불)처럼 오행마다 한 줄씩.
const ELEMENT_LORE: Record<ElementKey, { flame: string; glow: string }> = {
  wood: { flame: "위로 쭉 뻗어 오르는 나무. 오행은 목이야.", glow: "밖으로 뻗어 나가는 기운." },
  fire: { flame: "한낮의 해처럼 타오르는 불. 오행은 화야.", glow: "사방을 환하게 비추는 기운." },
  earth: { flame: "무엇이든 다 품어 안는 흙. 오행은 토야.", glow: "무겁게 받아 주는 기운." },
  metal: { flame: "벼려서 단단해진 쇠. 오행은 금이야.", glow: "끝을 딱 맺어 주는 기운." },
  water: { flame: "스며들어 채우는 물. 오행은 수야.", glow: "빈 곳을 조용히 채우는 기운." },
};

// 용신 오행 → 색·방향(49컷, 用神 카드).
const ELEMENT_COLOR_DIR: Record<ElementKey, { color: string; dir: string }> = {
  wood: { color: "초록", dir: "동쪽" },
  fire: { color: "붉은색", dir: "남쪽" },
  earth: { color: "노랑", dir: "중앙" },
  metal: { color: "흰색", dir: "서쪽" },
  water: { color: "검정", dir: "북쪽" },
};

// 일간을 돕는 오행(생조) — grade-reading.ts 의 SUPPORT 와 같은 표. 격국 용신이 비었을 때만 보조로 쓴다.
const SUPPORT: Record<ElementKey, ElementKey> = { wood: "water", fire: "wood", earth: "fire", metal: "earth", water: "metal" };

// 십성 다섯 갈래 — chartRows 의 ganSip/jiSip 문자열을 같은 갈래로 묶는다(일간 '나 자신'은 빠진다).
const SIPSEONG_GROUPS = [
  { key: "bigyeop", label: "비겁", names: ["비견", "겁재"] },
  { key: "siksang", label: "식상", names: ["식신", "상관"] },
  { key: "jaeseong", label: "재성", names: ["정재", "편재"] },
  { key: "gwanseong", label: "관성", names: ["정관", "편관"] },
  { key: "inseong", label: "인성", names: ["정인", "편인"] },
] as const;

// 귀인·신살 한 줄 풀이(40~41컷 {신살1설명}/{신살2설명}). grade.ts 의 sinReading 과 같은 결.
const SINSAL_DESC: Record<string, string> = {
  천을귀인: "막힐 때마다 누가 와서 손 잡아 주는 별이야",
  금여성: "먹고사는 데는 크게 안 흔들리는 복의 별이야",
  화개살: "혼자 깊이 파고들어 뭔가 만들어 내는 재주야",
  도화살: "가만있어도 사람 눈이 끌리는 매력이야",
  홍염살: "가까운 사이에서 제일 빛나는 매력이야",
  역마살: "가만있으면 답답해. 움직여야 풀리는 별이야",
  장성살: "앞에 세워지는 힘이야. 맡은 자리에서 제 몫을 해내",
  반안살: "기댈 곳이 생기면 자리가 확 잡히는 별이야",
  겁살: "조급해지면 일이 꼬이니까 천천히 하라는 살이야",
  재살: "계약이나 보증, 도장 찍기 전에 한 번 더 보라는 살이야",
  천살: "큰 결정일수록 근거부터 챙기라는 살이야",
  지살: "여기저기 움직임이 잦아지는 살이야",
  년살: "감정이 먼저 달려나가니까 속도 조절하라는 살이야",
  월살: "한 박자 쉬어 가면 오히려 잘 풀리는 살이야",
  망신살: "말이 먼저 튀어나가니까 입 꾹 닫으라는 살이야",
  육해살: "인연이든 건강이든 무리하지 말라는 살이야",
};

function plain(text: string) {
  return text.replace(/\*\*/g, "").replace(/███/g, "…");
}

/** 받침 유무 — 은/는, 이/가 조사를 데이터 값에 맞춘다. */
function hasBatchim(word: string) {
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}
function josa(word: string, withBatchim: string, withoutBatchim: string) {
  return hasBatchim(word) ? withBatchim : withoutBatchim;
}
/** 둘이나 / 셋이나 처럼 수를 사람 말로. */
function countWord(n: number) {
  if (n === 1) return "하나";
  if (n === 2) return "둘이나";
  if (n === 3) return "셋이나";
  if (n === 4) return "넷이나";
  return `${n}개나`;
}

/** 이름 호격 — 받침 있으면 '아', 없으면 '야' (혁진 → 혁진아, 지수 → 지수야). 빈 이름이면 "". */
function vocative(name: string) {
  const n = name.trim();
  if (!n) return "";
  return `${n}${hasBatchim(n) ? "아" : "야"}`;
}
/** 1994-06-01 → "1994년 6월 1일". 형식이 어긋나면 "". */
function koreanDateLabel(birthDate: string) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(birthDate ?? "");
  if (!m) return "";
  return `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일`;
}
/** 신강약 7단계 → 말끝 분기용 버킷. */
function strengthClass(strength: string): "strong" | "balanced" | "weak" | "" {
  if (!strength) return "";
  if (/강|왕/.test(strength)) return "strong";   // 태왕·신강·중강 (태왕은 '왕'으로 잡힘)
  if (/중화/.test(strength)) return "balanced";
  if (/약/.test(strength)) return "weak";        // 중약·신약·태약
  return "";
}

export type SajuGradeWebtoonProps = {
  grade: SajuGrade;
  name: string;
  birthDate: string;
  /** 사주 주인의 성별 — male 이면 여자 도사(f01~f64), female·미상이면 남자 도사(m01~m64) 컷을 쓴다. */
  gender?: "male" | "female" | "" | null;
  pillars?: ResultView["pillars"] | null;
  chartRows?: ChartRow[];
  heroRef?: Ref<HTMLElement>;
  person: string;
  onBuyClick: () => void;
  ctaLabel: string;
  offerPrice: number;
  offerRegular?: number | null;
  offerDiscount: number;
};

export function SajuGradeWebtoon({
  grade, name, birthDate, gender, pillars, chartRows, heroRef,
  onBuyClick, offerPrice, offerRegular, offerDiscount,
}: SajuGradeWebtoonProps) {
  const dosaPrefix = gender === "male" ? "f" : "m";
  const allPillars = (pillars ?? []).slice().reverse();
  const shown = allPillars.filter(p => p.gan.char !== "?");
  const knownCount = shown.length * 2;
  const day = shown.find(p => p.isDay);
  const dayElement = day?.gan?.element as ElementKey | undefined;
  const dayElementKo = dayElement ? ELEMENT_META[dayElement]?.ko ?? "" : "";
  const ilganHanja = grade.ilgan?.hanja || day?.gan?.char || "";
  const ilganText = `${ilganHanja}${dayElementKo}`;
  const strength = grade.ilgan?.strength || "";
  const dayPillar = grade.dayPillar || (day ? `${day.gan.read}${day.ji.read}(${day.gan.char}${day.ji.char}) 일주` : "");
  const ilju = dayPillar.replace(/\s*일주$/, "");
  const total = grade.ohaeng.reduce((n, o) => n + o.count, 0);
  const present = grade.ohaeng.filter(o => o.count > 0);
  const strongest = present.reduce<(typeof grade.ohaeng)[number] | null>((a, b) => (!a || b.count > a.count ? b : a), null);
  const missing = total > 0 ? grade.ohaeng.filter(o => o.count === 0) : [];
  const missingLabels = missing.map(o => `${o.ko}(${o.hanja})`);
  const missingText = missingLabels.join("·");
  const missingLast = missing.length ? missing[missing.length - 1].ko : "";
  const sinsal = grade.sinsal ?? [];
  const hasSinsal = sinsal.length > 0;
  const sinsalNames = sinsal.length > 5 ? `${sinsal.slice(0, 5).join("·")} 외 ${sinsal.length - 5}개` : sinsal.join("·");
  const sinsal1 = sinsal[0] ?? "";
  const sinsal2 = sinsal[1] ?? "";
  const sinsalLine = (s: string) => (s ? `${s}은 ${SINSAL_DESC[s] ?? "네 원국에서 작동하는 살이야"}.` : "");
  const potential = grade.potential ?? [];
  const topPotential = potential.reduce<(typeof potential)[number] | null>((a, b) => (!a || b.score > a.score ? b : a), null);
  const secrets = grade.secrets?.length ? grade.secrets : ["일간의 의미", "오행의 작용", "신살의 발현", "십성의 흐름"];
  const hook = plain(grade.freeReadings?.[0]?.hook ?? grade.typeLine ?? "");
  const nameVoc = vocative(name);
  const dateKo = koreanDateLabel(birthDate);
  const strengthKind = strengthClass(strength);
  const sinsalMany = sinsal.length > 5;
  const reportParts = grade.reportParts?.length ? grade.reportParts : REPORT_TOC.map(([title, body], no) => ({
    no, title, hook: "", solved: [body, grade.lockedToc[no]?.teaser ?? "기질에 맞는 선택과 방향", "생활에서 실천할 방법"],
    locked: grade.lockedToc[no]?.mask ?? "자세한 풀이와 실천 방법은 ███에 있어.",
  }));
  const totalItems = reportParts.reduce((sum, part) => sum + part.solved.length, 0);

  // 재성 수 — grade.ts 의 십성 요약값. 없으면 chartRows 에서 같은 갈래를 세어 보조로 쓴다.
  const sipEntries = (chartRows ?? []).flatMap(r => [r.ganSip, r.jiSip]).filter(Boolean);
  const sipseongCounts = SIPSEONG_GROUPS.map(g => ({
    ...g, count: sipEntries.filter(s => (g.names as readonly string[]).includes(s)).length,
  }));
  const sipseongTotal = sipseongCounts.reduce((n, g) => n + g.count, 0);
  const topSip = sipseongCounts.reduce<(typeof sipseongCounts)[number] | null>((a, b) => (!a || b.count > a.count ? b : a), null);
  const jaeseongCount = typeof grade.jaeseongCount === "number" ? grade.jaeseongCount
    : chartRows?.length ? sipseongCounts.find(g => g.key === "jaeseong")?.count ?? null : null;

  // 용신 — grade.ts 의 격국 용신(있으면). 비었으면 일간을 돕는 오행(생조)으로 보조하되 '용신'이라 단정하지 않는다.
  const yongsinFromChart = (grade.yongsinKey as ElementKey | null | undefined) ?? null;
  const yongsinKey: ElementKey | null = yongsinFromChart ?? (dayElement ? SUPPORT[dayElement] : null);
  const yongsinMeta = yongsinKey ? ELEMENT_META[yongsinKey] : null;
  const yongsinName = yongsinMeta ? `${yongsinMeta.ko}(${yongsinMeta.hanja})` : "";
  const yongsinIsExplicit = !!yongsinFromChart;
  const colorDir = yongsinKey ? ELEMENT_COLOR_DIR[yongsinKey] : null;

  const strongestName = strongest ? `${strongest.ko}(${strongest.hanja})` : "";
  const strongestJosa = strongest ? josa(strongest.ko, "이", "가") : "";
  const missingJosa = missingLast ? josa(missingLast, "은", "는") : "는";

  // ── 64컷 대사(대사 v3 · 청월당 말투) — 동적 자리표시자는 위 계산값으로 채우고, 값이 없으면 대체 분기 ──
  const cutCaps: ReactNode[][] = [
    // ① 오프닝 — 01~06
    [nameVoc ? `왔어, ${nameVoc}?` : "잘 왔어.", "어머… 이거 흔한 팔자가 아닌데?"], // 01
    [dateKo ? `${dateKo}생 맞지? 하나도 안 빼고 다 봤어.` : "네 사주 하나도 안 빼고 다 봤어."], // 02
    ["가운데 이 글자 보이지?", "이게 바로 너야."], // 03
    ["이 글자를 가운데 두고", "나머지가 어떻게 받쳐 주는지 볼 거야."], // 04
    ["차 마시다 말고 보니까", "좋은 팔자네? 이건 틀림없어."], // 05
    ["좋은 데는 이유가 있어. 하나씩 다 풀어 줄게."], // 06
    // ② 원국 — 07~14
    [shown.length === 4 ? "해·달·날·시." : "해·달·날.", "네 기둥부터 하나씩 펴 볼게. 같이 보자."], // 07
    [ilganText ? <>가운데 <strong className={styles.wtKey}>{ilganText}</strong>.</> : "가운데 이 글자.", "이 글자가 네 기질을 제일 잘 보여 주거든."], // 08
    ilganText && strength
      ? [<>너는 <strong className={styles.wtKey}>{ilganText}</strong>.</>,
         strengthKind === "strong"
           ? <><strong className={styles.wtKey}>{strength}</strong> 기운이구나? 미는 힘 하나는 끝내주겠어.</>
           : strengthKind === "balanced"
             ? <><strong className={styles.wtKey}>{strength}</strong> 기운이네? 어느 쪽으로도 안 치우쳤어.</>
             : strengthKind === "weak"
               ? <><strong className={styles.wtKey}>{strength}</strong> 기운이구나. 받쳐 주는 사람 만나면 터져.</>
               : "기운의 세기까지 보면 더 정확할 텐데."]
      : strength
        ? ["타고난 기운부터 볼게.", <>기운의 세기까지 보면 더 정확할 텐데.</>]
        : ["타고난 기운부터 볼게."], // 09
    ["이제 기운이 센 편인지 약한 편인지 보자."], // 10
    ["월주랑 년주가", "널 얼마나 받쳐 주는지 볼게."], // 11
    ["여기 이 칸이 널 받쳐 주는 기둥이야."], // 12
    ["이 칸은 뿌리야.", "네가 휘청해도 이게 있으면 다시 서."], // 13
    ["받쳐 주는 게 이만큼이면 든든하지?"], // 14
    // ③ 일주·납음 — 15~22
    [ilju ? <>네 일주는 <strong className={styles.wtKey}>{ilju}</strong>구나?</> : "네 일주는 하늘의 한 글자."], // 15
    ["일주 글자 하나에", "네 하늘 결이 다 들어 있거든."], // 16
    [dayElement ? ELEMENT_LORE[dayElement].flame : "하늘에 오른 기운."], // 17
    [dayElement ? ELEMENT_LORE[dayElement].glow : "두루 비추는 기운.", "그게 네 결이야. 알겠지?"], // 18
    ["그래서 한마디로 뭐냐면…"], // 19
    [grade.typeLine || "네 사주를 한 줄로 말하면…"], // 20
    ["그래서 네 사주는", <><strong className={styles.wtKey}>{grade.typeName}</strong>이야.</>], // 21
    [<>흔한 팔자가 아니야. 상위 <strong className={styles.wtKey}>{grade.rankPercent}%</strong> 안이거든.</>], // 22
    // ④ 돈그릇·재물 — 23~32
    ["그럼 이제 돈 얘기 해 볼까?"], // 23
    ["돈 맡은 자리가 어디 있나…", "돋보기 들고 찾아볼게."], // 24
    jaeseongCount != null
      ? [<>재성 <strong className={styles.wtKey}>{jaeseongCount}개</strong>.</>,
         jaeseongCount === 0 ? "어라? 돈 글자가 하나도 안 보이네?" : "네 사주 안에 돈 글자가 제대로 들어 있구나?"]
      : ["네 사주에서", "돈 글자부터 세어 볼게."], // 25
    jaeseongCount === 0
      ? ["없다고 돈 못 버는 거 아니야.", "오히려 다른 길로 들어오는 팔자잖아."]
      : jaeseongCount != null
        ? ["돈 글자가 있어도", "가만히 있으면 안 굴러와."]
        : ["돈 글자가 있든 없든", "그걸로 팔자가 갈리진 않아."], // 26
    ["솔직히 말하면 너", "하고 싶은 일이 돈보다 먼저 보여."], // 27
    ["하고 싶은 거 앞에서는", "통장이 뒤로 밀리는 거 알지?"], // 28
    ["네가 손으로 만들면", "그대로 돈이 돼. 이게 네 돈그릇이야."], // 29
    ["직함보다 실력부터 보고", "남이 공짜로 얹혀가는 건 못 참아."], // 30
    ["네가 알고 나서 움직이면 실수는 없어. 진짜야."], // 31
    ["돈은 네 손끝에서 나와.", "그게 언제 터지는지는… 아직 안 봤지."], // 32
    // ⑤ 귀인·신살 — 33~42
    ["다음은 뭐가 있나…", "귀인 있나 보자."], // 33
    ["보통은 하나 있으면 다행인데", hasSinsal ? "너는 좀 다르네? 이거 봐." : "네 사주엔 아직 안 보이네."], // 34
    ["어라?", hasSinsal ? "네 사주에 귀한 기운이 꽤 많이 붙었는데?" : "붙은 별이 하나도 없네? 깨끗하구나."], // 35
    [hasSinsal
      ? <><strong className={styles.wtKey}>{sinsalNames}</strong>{sinsalMany ? "가" : "이"} 다 붙어 있네?</>
      : "붙은 살 없이 깨끗한 사주야. 이런 팔자도 드물지."], // 36
    hasSinsal
      ? ["하나 둘 셋…", <><strong className={styles.wtKey}>{sinsal.length}자리</strong>네?</>]
      : ["하나도 없네. 빈 자리구나."], // 37
    [hasSinsal
      ? <>귀한 별이 <strong className={styles.wtKey}>{countWord(sinsal.length)}</strong> 붙었어. 사람 복이야.</>
      : "별빛이 머리 위로 내려앉는 팔자야."], // 38
    [hasSinsal ? "어떤 살인지 하나씩 짚어 줄게." : "딱히 조심할 살이 없는 사주야."], // 39
    [sinsal1 ? sinsalLine(sinsal1) : "굳이 나쁘게 볼 살이 없어."], // 40
    [sinsal2 ? sinsalLine(sinsal2) : sinsal1 ? "이 별 하나만 있어도 든든하지?" : "흔들림 없이 제 갈 길 가는 사주야."], // 41
    ["이만큼 붙어 있으면", "이 정도면 귀하다는 소리 들어도 되지?"], // 42
    // ⑥ 오행·용신 — 43~52
    strongest
      ? ["다섯 기운을 세어 보니까", <><strong className={styles.wtKey}>{strongestName}</strong>{strongestJosa} <strong className={styles.wtKey}>{strongest.count}글자</strong>로 제일 많아.</>]
      : ["다섯 기운을 세어 보니까", "아직 기운을 다 못 읽었어."], // 43
    missing.length
      ? [<>근데 말이야…</>, <><strong className={styles.wtKey}>{missingText}</strong>{missingJosa} 한 글자도 없어.</>]
      : total > 0 ? ["근데 놀라운 게", "다섯 기운이 하나도 안 빠지고 다 있어."] : ["근데 말이야…", "빈 기운은 아직 확인을 못 했어."], // 44
    ["한쪽으로 쏠렸다고", "나쁜 게 아니야. 한쪽이 그만큼 세다는 거지."], // 45
    ["그런데 말이야…", missing.length === 0 ? "더 채워 주면 좋은 기운이 있거든." : missing.length === 1 ? "딱 비어 있는 기운이 하나 있거든." : <>딱 비어 있는 기운이 <strong className={styles.wtKey}>{countWord(missing.length)}</strong> 있거든.</>], // 46
    [yongsinIsExplicit ? "그게 바로 용신이야." : "그게 널 도와주는 기운이야."], // 47
    yongsinMeta
      ? [yongsinIsExplicit
          ? <>네 사주가 찾는 기운은 <strong className={styles.wtKey}>{yongsinName}</strong>.</>
          : <>채워 두면 좋은 기운은 <strong className={styles.wtKey}>{yongsinName}</strong>.</>]
      : ["채워야 할 기운은 아직 못 짚었어."], // 48
    colorDir ? [`색은 ${colorDir.color}이 좋고 방향은 ${colorDir.dir}이야.`] : ["색이랑 방향은 아직 못 짚었어."], // 49
    [yongsinMeta ? <>{yongsinMeta.ko} 기운을 어떻게 채우는지</> : "이 기운을 어떻게 채우는지", "그게 사실 제일 중요하거든."], // 50
    ["씨를 잘 뿌려도", "물 주는 사람이 있어야 꽃이 피잖아."], // 51
    ["결국 네 팔자도", "누구를 만나느냐에 달렸어."], // 52
    // ⑦ 재능·잠재력 — 53~60
    ["네 재능 말이지…", "아직 절반도 안 썼잖아."], // 53
    ["네 재능이 얼마나 되는지", "숫자로 뽑아 봤어. 한번 볼래?"], // 54
    topPotential
      ? ["제일 길게 솟은 게", <><strong className={styles.wtKey}>{topPotential.label} {topPotential.score}점</strong>이야.</>]
      : ["제일 길게 솟은 게", "아직 못 뽑았어."], // 55
    ["남들은 그냥 넘기는 구석인데", "너는 거기가 자꾸 궁금한 거야."], // 56
    ["작은 틈 하나가", "이상하게 너 눈에만 밟혀."], // 57
    ["평소엔 말수도 적은데", "한번 던지면 다들 조용해지잖아."], // 58
    ["좋아하는 거 붙잡으면", "시간 가는 줄도 몰라. 너도 알잖아?"], // 59
    [hook || grade.typeLine || "네 사주, 한 줄로 이렇게 읽혀."], // 60
    // ⑧ 총평 직전 & 마무리 — 61~64
    ["그 사람이 누군지…", "그건 지금 말 안 할게."], // 61
    ["여기까지가 네 사주 첫 부분이야.", "나머지는 이 자물쇠 안에 있거든."], // 62
    ["여기부턴 진짜 네 얘기야."], // 63
    ["난 뻔한 소리 하려고", "여기 앉은 사람 아니야."], // 64
  ];

  const cutEl = (no: number) => {
    const caps = (cutCaps[no - 1] ?? []).filter(Boolean);
    const top = caps[0] ?? null;
    const bottom = caps.length > 1 ? caps[1] : null;
    const sec = sectionOf(no);
    const src = `/products/saju-grade/webtoon/v11/${dosaPrefix}${String(no).padStart(2, "0")}.webp`;
    return (
      <section key={no} className={styles.wtScene} data-wt-cut={String(no).padStart(2, "0")} data-wt-sec={sec}>
        <div className={`${styles.wtCut} ${styles.wtCut23}`}>
          <Image src={src} alt={`명운록 판정관 — ${SECTION_KO[sec]} ${no}컷`} fill sizes={CUT_SIZES}
            className={`${styles.wtCutImage} ${styles.wtCutImageCover}`}
            priority={no === 1} loading={no <= 3 ? "eager" : "lazy"} />
          {top && <div className={`${styles.wtCutPills} ${styles.wtCutPillsTop}`}><p className={styles.wtCapsule}>{top}</p></div>}
          {bottom && <div className={`${styles.wtCutPills} ${styles.wtCutPillsBottom}`}><p className={styles.wtCapsule}>{bottom}</p></div>}
        </div>
      </section>
    );
  };
  const cutRange = (from: number, to: number) => {
    const out: ReactNode[] = [];
    for (let n = from; n <= to; n++) out.push(cutEl(n));
    return out;
  };

  return (
    <div className={styles.wt} data-grade-webtoon="v11" data-wt-cuts="64">
      {/* ① 오프닝 — 컷 1~6 (1컷은 header · sticky 기준점) */}
      <header ref={heroRef} className={styles.wtOpening}>{cutEl(1)}</header>
      {cutRange(2, 6)}

      {/* ② 원국 — 컷 7 → 한지 카드 01 原局 → 컷 8~14 */}
      {cutEl(7)}
      <section className={styles.wtSection} aria-labelledby="wt-chart">
        <div className={styles.wtCard} data-wt-card="chart">
          <p className={styles.wtCardEyebrow}>— 01 · 原 局 —</p>
          <h3 id="wt-chart" className={`font-myeongjo ${styles.wtCardTitle}`}>
            {name ? `${name}님의 사주팔자` : "네 사주팔자"}
          </h3>
          <div className={styles.wtBadges}>
            <span className={`${styles.wtBadge} ${styles.wtBadgePrimary}`}>{grade.typeName}</span>
            <span className={styles.wtBadge}>상위 {grade.rankPercent}%</span>
            {dayPillar && <span className={styles.wtBadge}>{dayPillar}</span>}
          </div>
          <p className={styles.wtCardLead}>
            {shown.length
              ? shown.length === 4
                ? "여덟 글자 · 해·달·날·시. 네 사주가 이렇게 생겼어."
                : `${knownCount === 6 ? "여섯 글자" : `${knownCount}글자`} · 태어난 시각은 몰라서 시주를 뺐어. 네 사주가 이렇게 생겼어.`
              : "원국을 불러오지 못했어."}
          </p>
          {shown.length > 0 && (
            <div className={styles.wtChart}>
              <PillarChart shown={shown} rows={chartRows ?? []} />
            </div>
          )}
          <div className={styles.wtMetaRow}>
            {ilganText && <span className={styles.wtMetaChip}>일간 {ilganText}</span>}
            {strength && <span className={styles.wtMetaChip}>기운 {strength}</span>}
            {dayPillar && <span className={styles.wtMetaChip}>{dayPillar}</span>}
          </div>
          {shown.length > 0 && (
            <p className={styles.wtCardNote}>붉은 테두리 안 &apos;나&apos; 칸이 일주야. 글자마다 위아래로 십성하고 12운성이 같이 붙어 있어.</p>
          )}
        </div>
      </section>
      {cutRange(8, 14)}

      {/* ③ 일주·납음 — 컷 15~22 */}
      {cutRange(15, 22)}

      {/* ④ 돈그릇·재물 — 컷 23~25 → 한지 카드 02 十神 → 컷 26~32 */}
      {cutRange(23, 25)}
      <section className={styles.wtSection} aria-labelledby="wt-sipseong">
        <div className={styles.wtCard} data-wt-card="sipseong">
          <p className={styles.wtCardEyebrow}>— 02 · 十 神 —</p>
          <h3 id="wt-sipseong" className={`font-myeongjo ${styles.wtCardTitle}`}>십성의 분포</h3>
          <p className={styles.wtCardLead}>
            {jaeseongCount != null ? `재성 ${jaeseongCount}개. ` : ""}
            {sipseongTotal > 0 && topSip && topSip.count > 0
              ? `제일 많은 갈래는 ${topSip.label} ${topSip.count}개야.`
              : "아직 드러난 십성이 없어."}
          </p>
          {sipseongTotal > 0 ? (
            <div className={styles.wtSipseong} aria-label="십성 분포">
              {sipseongCounts.map(g => {
                const isTop = !!topSip && g.count > 0 && g.count === topSip.count;
                return (
                  <div key={g.key} className={`${styles.wtSipRow} ${isTop ? styles.wtSipRowTop : ""}`}>
                    <span className={styles.wtSipLabel}>{g.label}</span>
                    <div className={styles.wtBar}>
                      <div style={{ width: `${(g.count / topSip!.count) * 100}%`, background: "var(--progress-gradient)" }} />
                    </div>
                    <span className={styles.wtSipCount}>{g.count}개</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className={styles.wtCardNote}>십성 표를 불러오지 못했어.</p>
          )}
          <p className={styles.wtCardNote}>
            {sipseongTotal > 0 ? `일간을 뺀 ${sipseongTotal}글자 기준이야. ` : ""}재성은 돈 보는 자리야. 식상은 꺼내 쓰는 재주지.
          </p>
        </div>
      </section>
      {cutRange(26, 32)}

      {/* ⑤ 귀인·신살 — 컷 33~38 → 한지 카드 03 貴人·神煞 → 컷 39~42 */}
      {cutRange(33, 38)}
      <section className={styles.wtSection} aria-labelledby="wt-sinsal">
        <div className={styles.wtCard} data-wt-card="sinsal">
          <p className={styles.wtCardEyebrow}>— 03 · 貴 人 · 神 煞 —</p>
          <h3 id="wt-sinsal" className={`font-myeongjo ${styles.wtCardTitle}`}>귀인과 신살</h3>
          <p className={styles.wtCardLead}>네 사주에 붙은 별과 기운이야.</p>
          {sinsal.length > 0 ? (
            <ul className={styles.wtChips} aria-label="귀인과 신살 목록">
              {sinsal.map(s => <li key={s} className={styles.wtChip}>{s}</li>)}
            </ul>
          ) : (
            <p className={styles.wtCardNote}>이 사주에 붙은 신살은 없어.</p>
          )}
          <h4 className={`font-myeongjo ${styles.wtSubTitle}`}>네 유형을 가른 자리</h4>
          <ol className={styles.wtReasons}>
            {grade.reasons.map((reason, i) => (
              <li key={reason} className={styles.wtReason}>
                <span className={`font-myeongjo ${styles.wtReasonNo}`}>0{i + 1}</span>
                <p>{reason}</p>
              </li>
            ))}
          </ol>
          {grade.verdict && <p className={styles.wtVerdict}>{grade.verdict}</p>}
        </div>
      </section>
      {cutRange(39, 42)}

      {/* ⑥ 오행·용신 — 컷 43~44 → 한지 카드 04 五行 → 컷 45~49 → 한지 카드 05 用神 → 컷 50~52 */}
      {cutRange(43, 44)}
      <section className={styles.wtSection} aria-labelledby="wt-ohaeng">
        <div className={styles.wtCard} data-wt-card="ohaeng">
          <p className={styles.wtCardEyebrow}>— 04 · 五 行 —</p>
          <h3 id="wt-ohaeng" className={`font-myeongjo ${styles.wtCardTitle}`}>다섯 기운의 세기</h3>
          <div className={styles.wtOhaeng} aria-label="오행 분포">
            {grade.ohaeng.map(o => {
              const isTop = !!strongest && strongest.count > 0 && o.key === strongest.key;
              return (
                <div key={o.key} className={`${styles.wtOhaengCol} ${isTop ? styles.wtOhaengTop : ""}`}>
                  <p className={`font-myeongjo ${styles.wtOhaengHanja}`} style={{ color: PAPER_ELEMENT_TEXT[o.key as ElementKey] }}>{o.hanja}</p>
                  <p className={styles.wtOhaengKo}>{o.ko}</p>
                  <p className={styles.wtOhaengCount}>{o.count}<span>개</span></p>
                  <div className={styles.wtBar}>
                    <div style={{ width: `${total ? (o.count / total) * 100 : 0}%`, background: ELEMENT_META[o.key as ElementKey]?.bar }} />
                  </div>
                  {isTop && <p className={styles.wtOhaengTopTag}>제일 많아</p>}
                </div>
              );
            })}
          </div>
          <p className={styles.wtCardNote}>
            {total > 0 ? `확인된 ${total}글자 기준이야. ` : ""}넘치는 기운은 덜어내는 법이 있고 모자란 기운은 채우는 법이 있지.
          </p>
        </div>
      </section>
      {cutRange(45, 49)}
      <section className={styles.wtSection} aria-labelledby="wt-yongsin">
        <div className={styles.wtCard} data-wt-card="yongsin">
          <p className={styles.wtCardEyebrow}>— 05 · 用 神 —</p>
          <h3 id="wt-yongsin" className={`font-myeongjo ${styles.wtCardTitle}`}>
            {yongsinIsExplicit ? "채워야 할 기운 · 용신" : "채워 두면 좋은 기운"}
          </h3>
          {yongsinMeta && yongsinKey && colorDir ? (
            <>
              <div className={styles.wtYongsin}>
                <p className={`font-myeongjo ${styles.wtYongsinHanja}`} style={{ color: PAPER_ELEMENT_TEXT[yongsinKey] }}>{yongsinMeta.hanja}</p>
                <p className={styles.wtYongsinKo}>{yongsinMeta.ko} 기운</p>
              </div>
              <div className={styles.wtMetaRow}>
                <span className={styles.wtMetaChip}>색 · {colorDir.color}</span>
                <span className={styles.wtMetaChip}>방향 · {colorDir.dir}</span>
              </div>
              <p className={styles.wtCardNote}>
                {yongsinIsExplicit ? "네 사주가 필요로 하는 기운이야. " : "일간을 도와주는 오행이야. "}생활에서 어떻게 채우는지가 진짜 중요해.
              </p>
            </>
          ) : (
            <p className={styles.wtCardNote}>용신 오행을 아직 못 불러왔어. 전체 풀이에서 짚어 줄게.</p>
          )}
        </div>
      </section>
      {cutRange(50, 52)}

      {/* ⑦ 재능·잠재력 — 컷 53~55 → 한지 카드 06 才能 → 컷 56~60 */}
      {cutRange(53, 55)}
      <section className={styles.wtSection} aria-labelledby="wt-potential">
        <div className={styles.wtCard} data-wt-card="potential">
          <p className={styles.wtCardEyebrow}>— 06 · 才 能 —</p>
          <h3 id="wt-potential" className={`font-myeongjo ${styles.wtCardTitle}`}>타고난 잠재력</h3>
          {hook && (
            <p className={styles.wtHook}>
              <span>네 사주를 한 문장으로 읽으면</span>
              {hook}
            </p>
          )}
          <div className={styles.wtPotentials}>
            {potential.map(p => {
              const isTop = !!topPotential && p.key === topPotential.key;
              return (
                <div key={p.key} className={`${styles.wtPotential} ${isTop ? styles.wtPotentialTop : ""}`}>
                  <div className={styles.wtPotentialHead}>
                    <span>{p.label}</span>
                    <strong>{p.score}</strong>
                    {p.percent !== null && <em>상위 {p.percent}%</em>}
                    {isTop && <em className={styles.wtTopTag}>최고</em>}
                  </div>
                  <div className={styles.wtBar}>
                    <div style={{ width: `${p.score}%`, background: "var(--progress-gradient)" }} />
                  </div>
                </div>
              );
            })}
          </div>
          <p className={styles.wtCardNote}>점수와 상위 %는 원국 기운으로 본 성향 지표야. 실제 통계나 성공 확률은 아니야.</p>
        </div>
      </section>
      {cutRange(56, 62)}

      {/* ⑧ 총평 카드 — 천기문 v54~v55 구조: 한지 카드 · 유형/총평 · 잠재력 4지표 · 흐린 4비밀 · 남색 잠금 바 */}
      <section className={styles.wtSection} aria-labelledby="wt-summary">
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>이제 네 타고난 팔자 정리해 줄게.</p>
        </div>
        <div className={`${styles.wtCard} ${styles.wtSummary}`} data-wt-card="summary">
          <p className={styles.wtCardEyebrow}>— 總 評 —</p>
          <h3 id="wt-summary" className={`font-myeongjo ${styles.wtSummaryType}`}>{grade.typeName}</h3>
          <p className={styles.wtSummaryHeadline}>{grade.headline}</p>
          <p className={styles.wtSummaryLine}>{grade.typeLine}</p>
          {grade.verdict && <p className={styles.wtSummaryVerdict}>{grade.verdict}</p>}
          <div className={styles.wtSummaryMetrics} aria-label="타고난 잠재력 지표">
            {potential.slice(0, 4).map(p => {
              const isTop = !!topPotential && p.key === topPotential.key;
              return (
                <div key={p.key} className={`${styles.wtMetric} ${isTop ? styles.wtMetricTop : ""}`}>
                  <span className={styles.wtMetricLabel}>{p.label}</span>
                  <strong className={styles.wtMetricScore}>{p.score}</strong>
                  {p.percent !== null && <em className={styles.wtMetricPct}>상위 {p.percent}%</em>}
                </div>
              );
            })}
          </div>
          <ul className={styles.wtSummarySecrets} aria-label="잠긴 네 가지 비밀 미리보기">
            {secrets.slice(0, 4).map((secret, i) => (
              <li key={secret}>
                <span className={styles.wtSecretNo}>0{i + 1}</span>
                <span className={styles.wtSecretBlur} aria-hidden="true">{secret}</span>
                <span className={styles.wtSecretState}>잠금</span>
              </li>
            ))}
          </ul>
          <button type="button" onClick={onBuyClick} className={styles.wtLockBar} data-webtoon-buy>
            <span className={styles.wtLockBarLock} aria-hidden="true">🔒</span>
            <span className={styles.wtLockBarText}>
              <strong>정통사주 유료풀이 잠금</strong>
              <em>전체 풀이 열기 <span aria-hidden="true">→</span></em>
            </span>
          </button>
        </div>
      </section>

      {/* 符 스타일 총점 카드 — grade.score를 "원국 지표 ○○점"으로 정직하게 표기 + 메인 CTA */}
      <section className={styles.wtSection} aria-labelledby="wt-score">
        <div className={`${styles.wtCard} ${styles.wtScoreCard}`} data-wt-card="score">
          <div className={styles.wtScoreSealRow}>
            <span className={`font-myeongjo ${styles.wtScoreSeal}`} aria-hidden="true">符</span>
          </div>
          <p className={styles.wtScoreKicker}>{name ? `${name}님의` : "네"} 타고난 사주팔자</p>
          <h3 id="wt-score" className={`font-myeongjo ${styles.wtScoreTitle}`}>원국 지표 총점</h3>
          <p className={styles.wtScoreNum}><strong>{grade.score}</strong><span>점</span></p>
          <p className={styles.wtScoreLabel}>원국 지표 {grade.score}점 · {grade.typeName} · 상위 {grade.rankPercent}%</p>
          <p className={styles.wtScorePrice}>
            {offerRegular != null && offerRegular > offerPrice && <del>{formatKRW(offerRegular)}</del>}
            <strong>{formatKRW(offerPrice)}</strong>
            {offerDiscount > 0 && <em>{offerDiscount}%↓</em>}
          </p>
          <button type="button" onClick={onBuyClick} className={`${styles.cta} ${styles.wtScoreCta}`} data-webtoon-buy>
            내 사주 전체 풀이 보기 <span aria-hidden="true">→</span>
          </button>
          <p className={styles.wtScoreNote}>1회 결제 · 결제 확인 후 전체 열람</p>
        </div>
      </section>

      {/* 목차 "5부 · 15장" 아코디언 — 밝은 카드 + 아바타 + "궁금한 부부터 펼쳐 봐." + 1부만 기본 펼침 */}
      <section className={styles.wtSection} aria-labelledby="wt-toc">
        <div className={`${styles.wtCard} ${styles.wtTocCard}`} data-wt-card="toc">
          <div className={styles.wtTocHead}>
            <span className={`font-myeongjo ${styles.wtTocAvatar}`} aria-hidden="true">命</span>
            <div className={styles.wtTocHeadText}>
              <p className={styles.wtCardEyebrow}>— 深 層 報 告 —</p>
              <h3 id="wt-toc" className={`font-myeongjo ${styles.wtTocTitle}`}>5부 · {totalItems}장</h3>
            </div>
          </div>
          <p className={styles.wtTocHint}>궁금한 부부터 펼쳐 봐.</p>
          <div className={styles.wtAccordion}>
            {reportParts.map((part, i) => (
              <details key={part.no} className={styles.wtTocPart} open={i === 0}>
                <summary className={styles.wtTocSummary}>
                  <span className={`font-myeongjo ${styles.wtTocNo}`}>{i + 1}부</span>
                  <span className={styles.wtTocPartTitle}>{part.title}</span>
                  <span className={styles.wtTocCount}>{i === 0 ? 2 : 0} / {part.solved.length}</span>
                  <span className={styles.wtTocArrow} aria-hidden="true">▾</span>
                </summary>
                <div className={styles.wtTocBody}>
                  <ul>
                    {part.solved.map((line, j) => {
                      const open = i === 0 && j < 2;
                      return (
                        <li key={line} className={`${styles.wtTocItem} ${open ? styles.wtTocItemOpen : styles.wtTocItemLock}`}>
                          <span>{line}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className={styles.wtTocLockedLine}>{part.locked}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 마무리 구간 — 컷 63~64 (보랏빛 빛의 문 · 정면 클로즈업) + 하이라이트 pill CTA */}
      {cutEl(63)}
      {cutEl(64)}
      <section className={styles.wtScene} aria-label="마무리 인사">
        <div className={`${styles.wtCaps} ${styles.wtCapsClosing}`}>
          {CLOSING_CAPSULES.map(line => (
            <p key={line} className={styles.wtCapsule}>{line}</p>
          ))}
          <button type="button" onClick={onBuyClick} className={styles.wtClosingCta} data-webtoon-buy>
            전체 풀이 열기 <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>
    </div>
  );
}
