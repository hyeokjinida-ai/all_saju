"use client";

import Image, { getImageProps } from "next/image";
import { Fragment, type CSSProperties, type ReactNode, type Ref } from "react";
import { preload } from "react-dom";
import { PillarChart } from "@/components/saju/PillarChart";
import { ELEMENT_META, type ElementKey, type ResultView } from "@/lib/saju/result-view";
import type { SajuGrade } from "@/lib/saju/grade";
import { gradeFillTarget, gradeFocusYear, gradeTocAsk, gradeTocHeadline } from "@/lib/saju/grade-paywall";
import { buildGradeKnots, chartSipseongCounts, KNOT_NO, knotLocked } from "@/lib/saju/grade-knots";
import { buildGradeMind } from "@/lib/saju/grade-mind";
import { pickGradeManga } from "@/lib/saju/grade-manga";
import { BLOCKER_BUBBLES, BLOCKER_SAY_MASK, BLOCKER_SCENE, GRADE_W50_SET, ilganSimile, W50_SETS, type GradeW50Set, type W50Box } from "@/lib/saju/grade-blocker-scene";
import { GRADE_LOCK_CTA, GRADE_LOCK_HEAD, gradeLockLines, type GradeLockLine } from "@/lib/saju/grade-lock-lines";
import { gradeTotalPotential } from "@/lib/saju/grade-potential";
import type { ChartRow } from "@/lib/saju/teaser";
import { SajuGradeManga } from "./SajuGradeManga";
import type { FunnelBuyAt } from "@/lib/funnel-points";
import { SajuGradeMoneyYear, SajuGradeMoneyYearSlot } from "./SajuGradeMoneyYear";
import { BrushMask, GradeLockText } from "./GradeLockText";
import { WtBubbleTail } from "./SajuGradeWtBubbleTail";
import { SAJU_GRADE_FREE_REVIEWS } from "./SajuGradeWebtoonReviews";
import { familyKnotLine, familyTocAsk, familyVoice, josa as fjosa, type FamilyRelation } from "@/lib/saju-grade/family-voice";
import styles from "./SajuGrade.module.css";

// 웹툰 말풍선형 무료 결과(v11 → v11.2 64컷) — 천기문 result-v9 구조를 참고해 명운록 톤으로 다시 쓴 판.
// 기본 v6 결과지(SajuGradeTeaser)는 그대로 두고, `?v=webtoon`·쿠키 `saju_grade_rv=webtoon`일 때만 이 본문이 선다.
// v11.2 배치 원칙(피그마 10_사주등급_v11_상페_디자인 v11.2 · 남 119:2 / 여 119:232 · /pay 146:2):
//  · 64컷 = 여자 도사 f01~f64(남성 손님) / 남자 도사 m01~m64(여성·미상 손님). 성별 반대 분기.
//  · 컷 비율: 01 = 4:5 · 03·10·11·15·17·25·29·34·41·44·48·57·58 = 3:2 가로 · 나머지 2:3 세로.
//  · 컷 안쪽 = 도사 쪽을 향한 꼬리 있는 흰 말풍선(16px Pretendard Bold, 인주 강조 #9E3B2E).
//  · 컷 사이 = 먹색(#0F0F12) 여백 위 꼬리 없는 캡슐 1~2개(15.5px).
//  · 8구간: ① 오프닝(1~6) ② 원국(7~14) ③ 일주·납음(15~22) ④ 돈그릇·재물(23~32)
//          ⑤ 귀인·신살(33~42) ⑥ 오행·용신(43~52) ⑦ 재능·잠재력(53~60) ⑧ 총평·마무리(61~64).
//  · 한지 데이터 카드: 01 原局(컷 7 뒤) → 02 十神(컷 25 뒤) → 03 貴人·神煞(컷 38 뒤) → 04 五行(컷 44 뒤)
//    → 05 用神(컷 49 뒤) → 06 才能(컷 55 뒤) → 총평 카드(컷 62 뒤) → 符 총점 → 5부·15장 목차 → 컷 63~64.
//  · 컷 63 하단 말풍선 · 컷63↔64 여백 캡슐 · 컷 64 하단 금빛 발광 CTA("네 사주 전체 풀이, 열어봐.") → 이용후기(W23: 미지근한 9건 빼고 결제한 분 말 먼저).
//  · W23 결제 직전 칸(천기문 그대로): 무료 화면엔 금액이 없다(금액은 /pay 에서 처음) · 총평 끝에 다리 글 한 단락 →
//    잠긴 넷 = 웹툰 미끼(돈 터지는 때 · 그 사람 · 남은 매듭 · 기운 채우는 법)를 받는 말, 전부 유료 15장에 실제로 있는 장만 약속.
//  · 자리표시자는 전부 grade.ts·chartRows 계산값에 바인딩하고, 값이 없으면 자연스러운 대체 문장으로 분기한다.
//  · 컷 1~2만 eager(1컷은 priority + 로딩 화면 동안 미리 받기), 나머지는 lazy.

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

/** 컷 이미지 주소 — 남성 손님은 여자 도사(f), 여성·미상 손님은 남자 도사(m). */
function cutSrc(gender: string | null | undefined, no: number): string {
  return `/products/saju-grade/webtoon/v11/${gender === "male" ? "f" : "m"}${String(no).padStart(2, "0")}.webp`;
}

/** 1컷을 로딩 화면(최소 3.2초) 동안 미리 받아 둔다.
 *  결과가 뜨는 순간 글꼴 조각(약 2.3MB)이 최우선으로 한꺼번에 요청돼, 그때서야 1컷을 부르면
 *  Slow 4G에서 17초 넘게 밀렸다(W11b 실측). <Image>와 같은 srcset·sizes로 받아 두면 결과가 뜰 때 그대로 재사용한다. */
export function preloadGradeWebtoonFirstCut(gender: string | null | undefined): void {
  try {
    const { props } = getImageProps({ src: cutSrc(gender, 1), alt: "", fill: true, sizes: CUT_SIZES });
    preload(props.src, { as: "image", imageSrcSet: props.srcSet, imageSizes: props.sizes, fetchPriority: "high" });
  } catch { /* 미리 받기는 덤 — 실패해도 결과 화면은 그대로 뜬다 */ }
}

// 일간 오행 → 납음 구간(17~18컷) 문장. 천기문 예시(불)처럼 오행마다 두 줄씩.
const ELEMENT_LORE: Record<ElementKey, { flame: string; glow: string }> = {
  wood: { flame: "위로 쭉 뻗어 오르는 나무.\n오행은 목이야.", glow: "밖으로 뻗어 나가는 기운." },
  fire: { flame: "한낮의 해처럼 타오르는 불.\n오행은 화야.", glow: "사방을 환하게 비추는 기운." },
  earth: { flame: "무엇이든 다 품어 안는 흙.\n오행은 토야.", glow: "무겁게 받아 주는 기운." },
  metal: { flame: "벼려서 단단해진 쇠.\n오행은 금이야.", glow: "끝을 딱 맺어 주는 기운." },
  water: { flame: "스며들어 채우는 물.\n오행은 수야.", glow: "빈 곳을 조용히 채우는 기운." },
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

// W17 천기문판 符 「팔자에 걸린 매듭」 여섯 줄은 grade-knots.ts(유료 결과지 「잠겨 있던 네 가지」 ③과 같이 쓴다).
/** 세 / 네 / 다섯 — 「편인 세 글자」 */
function countKo(n: number) {
  return ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟"][n] ?? String(n);
}
/** 천 명 중 N명 — 「두 명꼴」 */
function peopleKo(n: number) {
  return ["", "한", "두", "세", "네", "다섯", "여섯", "일곱"][n] ?? String(n);
}

/** 피그마 v11.2 컷별 말풍선/캡슐 배치 실측(390px 기준 px) — tree_119_2_v5.json · tree_119_232_v5.json. */
type WtBubbleGeom = { x: number; y: number; w: number; h: number; horiz: "left" | "right" | "center"; vert: "top" | "bottom"; tailh: "left" | "right" | "center" | "cut64" };
type WtGapGeom = { h: number; caps: { x: number; w: number; h: number }[] };
type WtCutGeom = { aspect: "45" | "32" | "23"; bubbles: WtBubbleGeom[]; gap?: WtGapGeom };

const CUT_GEOM: Record<number, WtCutGeom> = {
  1: { aspect: "45", bubbles: [{ x: 18, y: 108, w: 117, h: 56, horiz: "left", vert: "top", tailh: "right" }, { x: 211, y: 374, w: 159, h: 80, horiz: "right", vert: "bottom", tailh: "left" }] },
  2: { aspect: "23", bubbles: [{ x: 22, y: 439, w: 191, h: 80, horiz: "left", vert: "bottom", tailh: "right" }] },
  3: { aspect: "32", bubbles: [], gap: { h: 120, caps: [{ x: 108, w: 174, h: 40 }, { x: 132, w: 126, h: 40 }] } },
  4: { aspect: "23", bubbles: [], gap: { h: 168, caps: [{ x: 111.5, w: 167, h: 40 }, { x: 64, w: 262, h: 40 }] } },
  5: { aspect: "23", bubbles: [{ x: 203, y: 42, w: 169, h: 56, horiz: "right", vert: "top", tailh: "left" }, { x: 20, y: 467, w: 211, h: 58, horiz: "left", vert: "bottom", tailh: "right" }] },
  6: { aspect: "23", bubbles: [], gap: { h: 108, caps: [{ x: 109.5, w: 171, h: 61 }] } },
  7: { aspect: "23", bubbles: [{ x: 22, y: 81, w: 119, h: 56, horiz: "left", vert: "top", tailh: "right" }, { x: 160, y: 467, w: 206, h: 80, horiz: "right", vert: "bottom", tailh: "left" }] },
  8: { aspect: "23", bubbles: [{ x: 262, y: 76, w: 111, h: 56, horiz: "right", vert: "top", tailh: "left" }], gap: { h: 93, caps: [{ x: 116.5, w: 157, h: 61 }] } },
  9: { aspect: "23", bubbles: [{ x: 19, y: 100, w: 96, h: 56, horiz: "left", vert: "top", tailh: "right" }, { x: 166, y: 429, w: 203, h: 80, horiz: "right", vert: "bottom", tailh: "left" }] },
  10: { aspect: "32", bubbles: [], gap: { h: 93, caps: [{ x: 111.5, w: 167, h: 61 }] } },
  11: { aspect: "32", bubbles: [], gap: { h: 168, caps: [{ x: 136, w: 118, h: 40 }, { x: 93.5, w: 203, h: 40 }] } },
  12: { aspect: "23", bubbles: [{ x: 23, y: 470, w: 174, h: 80, horiz: "left", vert: "bottom", tailh: "right" }] },
  13: { aspect: "23", bubbles: [{ x: 246, y: 83, w: 127, h: 56, horiz: "right", vert: "top", tailh: "left" }, { x: 19, y: 441, w: 159, h: 80, horiz: "left", vert: "bottom", tailh: "right" }] },
  14: { aspect: "23", bubbles: [], gap: { h: 108, caps: [{ x: 71.5, w: 247, h: 40 }] } },
  15: { aspect: "32", bubbles: [{ x: 19, y: 187, w: 203, h: 58, horiz: "left", vert: "bottom", tailh: "right" }] },
  16: { aspect: "23", bubbles: [], gap: { h: 168, caps: [{ x: 127.5, w: 135, h: 40 }, { x: 92, w: 206, h: 40 }] } },
  17: { aspect: "32", bubbles: [], gap: { h: 93, caps: [{ x: 100.5, w: 189, h: 61 }] } },
  18: { aspect: "23", bubbles: [{ x: 196, y: 38, w: 174, h: 56, horiz: "right", vert: "top", tailh: "left" }, { x: 22, y: 481, w: 182, h: 58, horiz: "left", vert: "bottom", tailh: "right" }] },
  19: { aspect: "23", bubbles: [], gap: { h: 108, caps: [{ x: 99, w: 192, h: 40 }] } },
  20: { aspect: "23", bubbles: [], gap: { h: 93, caps: [{ x: 69.5, w: 251, h: 61 }] } },
  21: { aspect: "23", bubbles: [{ x: 16, y: 88, w: 137, h: 56, horiz: "left", vert: "top", tailh: "right" }, { x: 252, y: 478, w: 120, h: 58, horiz: "right", vert: "bottom", tailh: "left" }] },
  22: { aspect: "23", bubbles: [], gap: { h: 108, caps: [{ x: 115.5, w: 159, h: 61 }] } },
  23: { aspect: "23", bubbles: [{ x: 20, y: 56, w: 198, h: 56, horiz: "left", vert: "top", tailh: "right" }] },
  24: { aspect: "23", bubbles: [{ x: 168, y: 51, w: 203, h: 56, horiz: "right", vert: "top", tailh: "left" }, { x: 21, y: 489, w: 171, h: 58, horiz: "left", vert: "bottom", tailh: "right" }] },
  25: { aspect: "32", bubbles: [{ x: 17, y: 14, w: 90, h: 56, horiz: "left", vert: "top", tailh: "right" }, { x: 226, y: 167, w: 145, h: 80, horiz: "right", vert: "bottom", tailh: "left" }] },
  26: { aspect: "23", bubbles: [], gap: { h: 168, caps: [{ x: 92, w: 206, h: 40 }, { x: 65.5, w: 259, h: 40 }] } },
  27: { aspect: "23", bubbles: [{ x: 20, y: 53, w: 137, h: 56, horiz: "left", vert: "top", tailh: "right" }, { x: 226, y: 445, w: 142, h: 80, horiz: "right", vert: "bottom", tailh: "left" }] },
  28: { aspect: "23", bubbles: [{ x: 200, y: 55, w: 169, h: 56, horiz: "right", vert: "top", tailh: "left" }, { x: 23, y: 468, w: 209, h: 58, horiz: "left", vert: "bottom", tailh: "right" }] },
  29: { aspect: "32", bubbles: [], gap: { h: 141, caps: [{ x: 120.5, w: 149, h: 40 }, { x: 118, w: 154, h: 61 }] } },
  30: { aspect: "23", bubbles: [{ x: 19, y: 55, w: 180, h: 56, horiz: "left", vert: "top", tailh: "right" }, { x: 210, y: 450, w: 159, h: 80, horiz: "right", vert: "bottom", tailh: "left" }] },
  31: { aspect: "23", bubbles: [], gap: { h: 108, caps: [{ x: 104.5, w: 181, h: 61 }] } },
  32: { aspect: "23", bubbles: [{ x: 18, y: 49, w: 174, h: 56, horiz: "left", vert: "top", tailh: "right" }, { x: 189, y: 443, w: 181, h: 80, horiz: "right", vert: "bottom", tailh: "left" }] },
  33: { aspect: "23", bubbles: [{ x: 219, y: 51, w: 152, h: 56, horiz: "right", vert: "top", tailh: "left" }, { x: 21, y: 480, w: 127, h: 58, horiz: "left", vert: "bottom", tailh: "right" }] },
  34: { aspect: "32", bubbles: [], gap: { h: 168, caps: [{ x: 90.5, w: 209, h: 40 }, { x: 104, w: 182, h: 40 }] } },
  35: { aspect: "23", bubbles: [{ x: 20, y: 101, w: 63, h: 56, horiz: "left", vert: "top", tailh: "right" }, { x: 199, y: 443, w: 169, h: 80, horiz: "right", vert: "bottom", tailh: "left" }] },
  36: { aspect: "23", bubbles: [{ x: 141, y: 461, w: 230, h: 58, horiz: "right", vert: "bottom", tailh: "left" }] },
  37: { aspect: "23", bubbles: [{ x: 260, y: 48, w: 109, h: 56, horiz: "right", vert: "top", tailh: "left" }, { x: 23, y: 453, w: 90, h: 58, horiz: "left", vert: "bottom", tailh: "right" }] },
  38: { aspect: "23", bubbles: [{ x: 182, y: 462, w: 192, h: 80, horiz: "right", vert: "bottom", tailh: "left" }] },
  39: { aspect: "23", bubbles: [], gap: { h: 108, caps: [{ x: 86.5, w: 217, h: 40 }] } },
  40: { aspect: "23", bubbles: [{ x: 17, y: 459, w: 212, h: 80, horiz: "left", vert: "bottom", tailh: "right" }] },
  41: { aspect: "32", bubbles: [], gap: { h: 93, caps: [{ x: 97.5, w: 195, h: 61 }] } },
  42: { aspect: "23", bubbles: [{ x: 222, y: 67, w: 151, h: 56, horiz: "right", vert: "top", tailh: "left" }, { x: 19, y: 450, w: 183, h: 80, horiz: "left", vert: "bottom", tailh: "right" }] },
  43: { aspect: "23", bubbles: [], gap: { h: 168, caps: [{ x: 104.5, w: 181, h: 40 }, { x: 105, w: 180, h: 40 }] } },
  44: { aspect: "32", bubbles: [], gap: { h: 120, caps: [{ x: 135.5, w: 119, h: 40 }, { x: 77.5, w: 235, h: 40 }] } },
  45: { aspect: "23", bubbles: [{ x: 21, y: 71, w: 148, h: 56, horiz: "left", vert: "top", tailh: "right" }, { x: 164, y: 451, w: 203, h: 80, horiz: "right", vert: "bottom", tailh: "left" }] },
  46: { aspect: "23", bubbles: [{ x: 237, y: 76, w: 135, h: 56, horiz: "right", vert: "top", tailh: "left" }, { x: 20, y: 447, w: 155, h: 80, horiz: "left", vert: "bottom", tailh: "right" }] },
  47: { aspect: "23", bubbles: [], gap: { h: 108, caps: [{ x: 118, w: 154, h: 40 }] } },
  48: { aspect: "32", bubbles: [], gap: { h: 72, caps: [{ x: 87, w: 216, h: 40 }] } },
  49: { aspect: "23", bubbles: [{ x: 234, y: 43, w: 138, h: 78, horiz: "right", vert: "top", tailh: "left" }] },
  50: { aspect: "23", bubbles: [{ x: 20, y: 31, w: 133, h: 78, horiz: "left", vert: "top", tailh: "right" }], gap: { h: 72, caps: [{ x: 95.5, w: 199, h: 40 }] } },
  51: { aspect: "23", bubbles: [], gap: { h: 168, caps: [{ x: 134.5, w: 121, h: 40 }, { x: 71, w: 248, h: 40 }] } },
  52: { aspect: "23", bubbles: [{ x: 18, y: 82, w: 122, h: 56, horiz: "left", vert: "top", tailh: "right" }, { x: 171, y: 472, w: 199, h: 58, horiz: "right", vert: "bottom", tailh: "left" }] },
  53: { aspect: "23", bubbles: [], gap: { h: 168, caps: [{ x: 127, w: 136, h: 40 }, { x: 109.5, w: 171, h: 40 }] } },
  54: { aspect: "23", bubbles: [{ x: 191, y: 40, w: 183, h: 56, horiz: "right", vert: "top", tailh: "left" }, { x: 18, y: 448, w: 142, h: 80, horiz: "left", vert: "bottom", tailh: "right" }] },
  55: { aspect: "23", bubbles: [{ x: 22, y: 68, w: 140, h: 56, horiz: "left", vert: "top", tailh: "right" }, { x: 173, y: 478, w: 193, h: 58, horiz: "right", vert: "bottom", tailh: "left" }] },
  56: { aspect: "23", bubbles: [{ x: 160, y: 37, w: 212, h: 56, horiz: "right", vert: "top", tailh: "left" }, { x: 20, y: 473, w: 221, h: 58, horiz: "left", vert: "bottom", tailh: "right" }] },
  57: { aspect: "32", bubbles: [], gap: { h: 120, caps: [{ x: 134.5, w: 121, h: 40 }, { x: 102.5, w: 185, h: 40 }] } },
  58: { aspect: "32", bubbles: [], gap: { h: 168, caps: [{ x: 113.5, w: 163, h: 40 }, { x: 81.5, w: 227, h: 40 }] } },
  59: { aspect: "23", bubbles: [{ x: 20, y: 65, w: 166, h: 56, horiz: "left", vert: "top", tailh: "right" }, { x: 209, y: 465, w: 159, h: 80, horiz: "right", vert: "bottom", tailh: "left" }] },
  60: { aspect: "23", bubbles: [], gap: { h: 108, caps: [{ x: 106.5, w: 177, h: 61 }] } },
  61: { aspect: "23", bubbles: [], gap: { h: 168, caps: [{ x: 120, w: 150, h: 40 }, { x: 114.5, w: 161, h: 40 }] } },
  62: { aspect: "23", bubbles: [{ x: 138, y: 32, w: 235, h: 56, horiz: "right", vert: "top", tailh: "left" }, { x: 19, y: 462, w: 235, h: 58, horiz: "left", vert: "bottom", tailh: "right" }] },
  // 컷 63~64 — 컷63 상단 말풍선 · 컷63↔64 사이 꼬리 없는 캡슐 · 컷64 상단 말풍선(꼬리 좌/우 분기) + 컷64 안쪽 하단 금빛 발광 CTA
  63: { aspect: "23", bubbles: [{ x: 88, y: 21, w: 214, h: 52, horiz: "center", vert: "top", tailh: "center" }], gap: { h: 96, caps: [{ x: 74, w: 242, h: 52 }] } },
  64: { aspect: "23", bubbles: [{ x: 101, y: 20, w: 188, h: 72, horiz: "center", vert: "top", tailh: "cut64" }] },
};

// 금빛 발광 CTA(157:56/157:105) 빛 입자 32개 — 프레임(390×114) 기준 상대좌표.
const GOLD_CTA_PARTICLES: { x: number; y: number; s: number; c: string; o: number; star?: boolean }[] = [
  { x: 18.2, y: 54.2, s: 1.5, c: "#FFE8A3", o: 0.48 }, { x: 23.4, y: 63.4, s: 3.2, c: "#F5C76B", o: 0.55 },
  { x: 29.6, y: 46.6, s: 2.9, c: "#D4A037", o: 0.62 }, { x: 35, y: 36, s: 4, c: "#FFF7DC", o: 0.98, star: true },
  { x: 21.9, y: 76.9, s: 2.3, c: "#FFE8A3", o: 0.76 }, { x: 34, y: 89, s: 2, c: "#F5C76B", o: 0.83 },
  { x: 44.1, y: 99.1, s: 1.7, c: "#FFE8A3", o: 0.9 }, { x: 51.3, y: 25.3, s: 3.4, c: "#D4A037", o: 0.49 },
  { x: 59.4, y: 28.4, s: 3.1, c: "#F5C76B", o: 0.56 }, { x: 75.6, y: 21.6, s: 2.8, c: "#FFE8A3", o: 0.63 },
  { x: 91, y: 16, s: 4, c: "#FFE8A3", o: 0.98, star: true }, { x: 103.9, y: 25.9, s: 2.2, c: "#F5C76B", o: 0.77 },
  { x: 127.1, y: 22.1, s: 1.9, c: "#D4A037", o: 0.84 }, { x: 147.2, y: 18.2, s: 1.6, c: "#FFE8A3", o: 0.91 },
  { x: 175.4, y: 16.4, s: 3.3, c: "#F5C76B", o: 0.5 }, { x: 194, y: 25, s: 4, c: "#FFF7DC", o: 0.98, star: true },
  { x: 211.6, y: 16.6, s: 2.7, c: "#FFE8A3", o: 0.64 }, { x: 237.8, y: 21.8, s: 2.4, c: "#D4A037", o: 0.71 },
  { x: 259.9, y: 19.9, s: 2.1, c: "#F5C76B", o: 0.78 }, { x: 282.1, y: 25.1, s: 1.8, c: "#FFE8A3", o: 0.85 },
  { x: 297, y: 17, s: 4, c: "#FFE8A3", o: 0.98, star: true }, { x: 314.4, y: 22.4, s: 3.2, c: "#F5C76B", o: 0.51 },
  { x: 335.6, y: 28.6, s: 2.9, c: "#D4A037", o: 0.58 }, { x: 348.7, y: 39.7, s: 2.6, c: "#FFE8A3", o: 0.65 },
  { x: 362.9, y: 47.9, s: 2.3, c: "#F5C76B", o: 0.72 }, { x: 369, y: 60, s: 4, c: "#FFF7DC", o: 0.98, star: true },
  { x: 356.1, y: 74.1, s: 1.7, c: "#FFE8A3", o: 0.86 }, { x: 365.3, y: 84.3, s: 3.4, c: "#D4A037", o: 0.93 },
  { x: 339.4, y: 100.4, s: 3.1, c: "#F5C76B", o: 0.52 }, { x: 284.6, y: 102.6, s: 2.8, c: "#FFE8A3", o: 0.59 },
  { x: 196.8, y: 104.8, s: 2.5, c: "#F5C76B", o: 0.66 }, { x: 107.9, y: 101.9, s: 2.2, c: "#FFE8A3", o: 0.73 },
];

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
/** 두 자리 / 세 자리 — 붙은 별 개수(컷 38). */
function countPlaces(n: number) {
  if (n === 1) return "한 자리";
  if (n === 2) return "두 자리";
  if (n === 3) return "세 자리";
  if (n === 4) return "네 자리";
  return `${n}자리`;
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

/** 꼬리 있는 최종 말풍선(컷 63·64)용 — stroke #29232B 65% · 흰색(#FFFFFF) */
function WtFinalTail({ cut64 }: { cut64?: boolean }) {
  return (
    <svg className={`${styles.wtBubbleTail} ${styles.wtFinalTail} ${cut64 ? styles.wtFinalTail64 : ""}`} viewBox="0 0 24 14" aria-hidden="true" focusable="false">
      <path d="M2 0 C7 1.5 10 7 12 13 C14 7 17 1.8 22 0 Z" fill="#FFFFFF" />
      <path d="M2 0 C7 1.5 10 7 12 13 C14 7 17 1.8 22 0" fill="none" stroke="#29232B" strokeOpacity="0.65" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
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
  /** at — 누른 단추 자리(W53 이탈 기록: money·lock4·score·end) */
  onBuyClick: (at?: FunnelBuyAt) => void;
  ctaLabel: string;
  /** W23 — 무료 화면엔 금액을 그리지 않는다(천기문처럼 /pay 에서 처음 본다). 부르는 쪽 호환으로만 남긴다. */
  offerPrice?: number;
  offerRegular?: number | null;
  offerDiscount?: number;
  /** W41 — 「돈이 크게 붙는 해」 장면을 켜고 끄기(없으면 MONEY_SCENE_ON). 개발 미리보기용 */
  moneyScene?: boolean;
  /** W50 — 「네 앞을 막은 사람」 장면을 켜고 끄기(없으면 BINDER_SCENE_ON). 개발 미리보기용 */
  binderScene?: boolean;
  /** W50 세 벌(가·나·다) — 개발 미리보기(?set=)만 넘긴다. 배포판은 GRADE_W50_SET 상수 하나로 정해진다 */
  w50Set?: GradeW50Set;
  /** W70 — 가족 카드에서 온 풀이(for=family)만. 있으면 도사가 부모(식구)에게 「네 아이」「이 아이」로 말한다. 없으면 본인 글 그대로. */
  family?: { relation: FamilyRelation | null } | null;
};

/** W50 「네 앞을 막은 사람」 장면(컷 60 뒤 · 컷 62 앞) — 원래 컷 52·61 그림 그대로, 글로 궁금하게. 여자·남자 손님, m·f 도사 모두 같은 장면.
 *  끄면(개발 미리보기 ?binder=0) 예전 컷 50~52 · 56~62 그대로. */
export const BINDER_SCENE_ON = true;

/** W41 「돈이 크게 붙는 해」 장면 — 형님 확정(12/23)으로 켬. 끄려면 false(개발 미리보기는 ?money=0|1 로 덮어쓴다) */
export const MONEY_SCENE_ON = true;

/** 그림 픽셀 상자 → 그림 높이에 대한 % 자리 */
const boxStyle = (b: W50Box, h: number): CSSProperties => ({ top: `${(b.top / h) * 100}%`, height: `${((b.bottom - b.top) / h) * 100}%` });

/** W50 4번 칸 — 「이 말을 자주 해.」 + 큰 글자 “앞 토막 ██”(풍선 없이). 가: 어두운 여백 · 나·다: 바탕 그림(N1·N2) 글자 자리에 얹는다 */
function BlockerSay({ front, art }: { front: string; art: (typeof W50_SETS)[GradeW50Set]["say"] }) {
  const text = (
    <>
      <p className={styles.wtBlockerSayLead}>{BLOCKER_SCENE.sayLead}</p>
      <p className={styles.wtBlockerSayBig} style={art ? { fontSize: `calc(var(--wt-u) * ${art.font})` } : undefined}>
        <span style={{ whiteSpace: "nowrap" }}>“{front}</span><br /><span style={{ whiteSpace: "nowrap" }}><BrushMask em={BLOCKER_SAY_MASK} size="long" />”</span>
      </p>
    </>
  );
  if (!art) return <div className={styles.wtBlockerSay} data-wt-blocker="say">{text}</div>;
  return (
    <div className={styles.wtBlockerSayArtWrap} style={{ paddingTop: `calc(var(--wt-u) * ${art.gapBefore})` }} data-wt-blocker="say" data-wt-set-art={art.src ? "img" : "slot"}>
      <div className={`${styles.wtBlockerSay} ${styles.wtBlockerSayArt}`} style={{ aspectRatio: `${art.w} / ${art.crop ?? art.h}` }}>
        {art.src && <Image src={art.src} alt="" fill sizes={CUT_SIZES} className={`${styles.wtCutImageCover} ${styles.wtBlockerSayImg}`} style={{ objectPosition: "50% 0" }} />}
        <div className={styles.wtBlockerSayText} style={boxStyle(art.text, art.crop ?? art.h)}>{text}</div>
      </div>
    </div>
  );
}

/** W50 아직 안 푼 네 가지 — 가: 한지 P1(매듭 카드 종이) · 나: 펼친 두루마리 L3 · 다: 봉한 편지 넷 L4(칸마다 한 줄씩 얹는다) */
function BlockerLockCard({ lines, art, onBuyClick }: { lines: GradeLockLine[]; art: (typeof W50_SETS)[GradeW50Set]["lock"]; onBuyClick: (at?: FunnelBuyAt) => void }) {
  const cta = <button type="button" onClick={() => onBuyClick("lock4")} className={styles.wtLockCta} data-webtoon-buy="lock4">{GRADE_LOCK_CTA}</button>;
  if (!art) {
    return (
      <section className={`${styles.wtSection} ${styles.wtPaperSection} ${styles.wtLockSection}`} data-wt-card="lock4" aria-labelledby="wt-lock4">
        <div className={`${styles.wtCard} ${styles.wtPaper} ${styles.wtPaperKnot} ${styles.wtLockPaper}`}>
          <h3 id="wt-lock4" className={styles.wtLockHead}>{GRADE_LOCK_HEAD}</h3>
          <ol className={styles.wtLockRows}>
            {lines.map((line, i) => <li key={line.no} data-wt-lock-line={i + 1}><GradeLockText line={line} breaks /></li>)}
          </ol>
        </div>
        <div className={styles.wtLockCtaWrap}>{cta}</div>
      </section>
    );
  }
  const u = (n: number) => `calc(var(--wt-u) * ${n})`;
  const side = { left: u(art.side), right: u(art.side) };
  return (
    <section className={styles.wtLockArtSection} data-wt-card="lock4" aria-labelledby="wt-lock4" data-wt-set-art={art.src ? "img" : "slot"}>
      {!art.title && <h3 id="wt-lock4" className={styles.wtLockArtTitleOut}>{GRADE_LOCK_HEAD}</h3>}
      <div className={`${styles.wtLockArt} ${art.src ? "" : styles.wtLockArtSlot}`} style={{ aspectRatio: `${art.w} / ${art.h}` }}>
        {art.src && <Image src={art.src} alt="" fill sizes={CUT_SIZES} className={styles.wtCutImageCover} />}
        {art.title && (
          <h3 id="wt-lock4" className={`${styles.wtLockHead} ${styles.wtLockArtBox}`}
            style={{ ...boxStyle(art.title, art.h), ...side, color: art.color.title, fontSize: art.font.title ? u(art.font.title) : undefined }}><span>{GRADE_LOCK_HEAD}</span></h3>
        )}
        {lines.map((line, i) => (
          <div key={line.no} className={`${styles.wtLockArtRow} ${styles.wtLockArtBox}`} data-wt-lock-line={i + 1}
            style={{ ...boxStyle(art.rows[i], art.h), ...side, color: art.color.body, fontSize: u(art.font.body), alignContent: art.no ? "start" : "center" }}>
            {art.no && <span className={styles.wtLockArtNo} style={{ color: art.color.head, fontSize: u(art.font.head) }}>{line.no}</span>}
            <span><GradeLockText line={line} breaks /></span>
          </div>
        ))}
        {art.button && <div className={`${styles.wtLockArtBox} ${styles.wtLockArtCta}`} style={boxStyle(art.button, art.h)}>{cta}</div>}
      </div>
      {!art.button && <div className={styles.wtLockCtaWrap}>{cta}</div>}
    </section>
  );
}

export function SajuGradeWebtoon({
  grade, name, birthDate, gender, pillars, chartRows, heroRef,
  onBuyClick, moneyScene, binderScene, w50Set, family,
}: SajuGradeWebtoonProps) {
  const dosaPrefix = gender === "male" ? "f" : "m";
  // W70 가족 풀이 — 부르는 말(네 아이·이 아이 / 네 남편·이 사람). 미성년이면 「앞을 막은 사람」 장면은 끈다(부모가 자기 얘기로 읽지 않게).
  const fam = family ? familyVoice({ relation: family.relation, birthDate }) : null;
  const binderOn = (binderScene ?? BINDER_SCENE_ON) && !fam?.minor;
  // 배포판은 상수 하나로만 정한다 — 개발 미리보기만 ?set= 으로 덮어쓴다(고르지 않은 벌의 그림은 그리지 않으니 내려받지 않는다)
  const set = W50_SETS[process.env.NODE_ENV !== "production" && w50Set ? w50Set : GRADE_W50_SET];
  const allPillars = (pillars ?? []).slice().reverse();
  const shown = allPillars.filter(p => p.gan.char !== "?");
  const knownCount = shown.length * 2;
  const day = shown.find(p => p.isDay);
  const dayElement = day?.gan?.element as ElementKey | undefined;
  const dayElementKo = dayElement ? ELEMENT_META[dayElement]?.ko ?? "" : "";
  const ilganHanja = grade.ilgan?.hanja || day?.gan?.char || "";
  const ilganText = `${ilganHanja}${dayElementKo}`;
  const binderSimile = ilganSimile(ilganHanja); // W50 장면 첫 줄 — 일간을 모르면 ""(비유 줄만 빠진다)
  const binderFront = (grade.binderFront ?? "").trim(); // 서버가 유형 표에서 고른 말버릇 앞 토막만 온다(나머지는 유료 10장)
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
  const sinsalLine = (s: string) => (s ? <><strong className={styles.wtKey}>{s}</strong>은 {SINSAL_DESC[s] ?? "네 원국에서 작동하는 살이야"}</> : "");
  const potential = grade.potential ?? [];
  const topPotential = potential.reduce<(typeof potential)[number] | null>((a, b) => (!a || b.score > a.score ? b : a), null);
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
  const sipseongCounts = chartSipseongCounts(chartRows);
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

  // W17 천기문판 — 천 명 중 N명 · 유형 카드 · 符 매듭 · 총 잠재력(등급·상위 %는 총 잠재력 카드에만, 12/23)
  const rarity = grade.rarity ?? null;
  const rarityDots = new Set(rarity?.dots ?? []);
  const topFour = [...potential].sort((a, b) => b.score - a.score).slice(0, 4);
  const totalPotential = grade.totalPotential ?? gradeTotalPotential(potential) ?? 90; // 유료 결과지 첫 카드와 같은 함수
  const dayFortune = chartRows?.find(r => r.ganSip === "나 자신")?.fortune ?? "";
  const knotRows = buildGradeKnots({ grade, dayElement, ilganText, sipseongCounts, birthDate, dayFortune });
  // W36 마음 구간 갈래·「겉 다르고 속 다른 세 가지」 카드 — 원국 값으로만 고른다(grade-mind.ts).
  // W41: 글 캡슐(근거·속마음·버릇·어릴 때·아이·자주 듣는 말)은 아무에게도 안 그린다. 마음 구간은 만화(lib/saju/grade-manga) —
  //   여자 손님(남자 도사)이면서 식상 갈래일 때만 카드 → 만화 → 符. 그 밖의 손님은 지금 운영 흐름(돌아서는 말 세 줄 → 符).
  const hourPillar = (pillars ?? []).find(p => p.label === "태어난 시" && p.gan.char !== "?");
  const mind = buildGradeMind({
    rarity, topSip: topSip && topSip.count > 0 ? topSip : null, strength, sinsal,
    dayStem: grade.ilgan?.hanja || day?.gan?.char || "", dayElement, hourStemElement: hourPillar?.gan.element ?? null,
  });
  const manga = fam ? null : pickGradeManga({ gender, group: mind.group, groundMember: mind.ground.member, chartRows, rarity });
  const br = (t: string) => t.split("\n").map((piece, i) => <Fragment key={i}>{i > 0 && <br />}{piece}</Fragment>);

  const strongestJosa = strongest ? josa(strongest.ko, "은", "는") : "는";
  const missingJosa = missingLast ? josa(missingLast, "은", "는") : "는";

  // W23 결제 직전 칸 — 다리 글 · 잠긴 넷. 잠긴 넷은 웹툰에 심어 둔 미끼를 그대로 받고(머리 줄은 /pay 표와 같은 말 — grade-paywall.ts),
  // 약속은 전부 유료 15장(src/lib/saju-grade/paid/outline.ts)에 실제로 있는 장만 한다(아래 장 번호).
  const focusYear = gradeFocusYear();
  const iljuKo = /^([가-힣]{2})\(/.exec(dayPillar)?.[1] ?? "";
  const iljuLabel = iljuKo ? `${iljuKo}일주` : "";
  const fill = gradeFillTarget(grade, dayElement);
  const fillTarget = fill.target;
  const bridgeWho = [grade.typeName, iljuLabel].filter(Boolean).join(" ");
  // W50 아직 안 푼 네 가지 — 앞은 읽히고 핵심만 가린다. 답은 화면에 없다(가림은 고정 폭).
  // W41 「돈이 크게 붙는 해」 장면(형님 확정 12/23) — 컷 32 「그게 언제 터지는지는… 아직 안 봤지.」를 받는다. 유료 4장에 그 해가 서는 손님(grade.moneyAhead)에게만,
  // 나머지 손님은 자리 기록만(비율 재기). W50부터 컷 61 「그게 누군지는…」 → 돈 장면 → 컷 62 → 아직 안 푼 네 가지(조정자 12/23). 장면을 끄면 예전대로 컷 62 뒤.
  const moneyEl = (moneyScene ?? MONEY_SCENE_ON)
    ? grade.moneyAhead ? <SajuGradeMoneyYear onBuyClick={() => onBuyClick("money")} /> : <SajuGradeMoneyYearSlot money={grade.moneyAhead === false ? 0 : "na"} />
    : null;
  const lockLines = gradeLockLines({ focusYear, fillTarget, ...(fam ? { who: { topic: fam.topic, minor: fam.minor } } : {}) });


  // ── v11.2 64컷 대사 — 피그마 tree_119_2_v5(남자 도사)·tree_119_232_v5(여자 도사) 정본.
  //    컷 안 말풍선(bubble) · 컷 사이 캡슐(gap)을 나눠 담고, 동적 자리표시자는 위 계산값으로 채운다.
  const bubbleText: Record<number, ReactNode[]> = {
    // ① 오프닝 — 01~06
    1: [
      nameVoc ? <>왔어, <strong className={styles.wtKey}>{nameVoc}</strong>?</> : "잘 왔어.",
      "복을 쥐고\n태어난 팔자야.",
    ],
    2: [dateKo ? <><strong className={styles.wtKey}>{dateKo}</strong>생 맞지?{"\n"}하나도 안 빼고 다 봤어.</> : "네 사주 하나도 안 빼고 다 봤어."],
    5: ["차 마시다 말고 보니까", "대충 훑어봐도\n잘 받은 사주야."],
    // ② 원국 — 07~14
    7: [shown.length === 4 ? "해·달·날·시." : "해·달·날.", "네 기둥부터 하나씩 펴 볼게.\n같이 보자."],
    8: [ilganText ? <>가운데 <strong className={styles.wtKey}>{ilganText}</strong>.</> : "가운데 이 글자."],
    9: [
      ilganText ? <>너는 <strong className={styles.wtKey}>{ilganText}</strong>.</> : "타고난 기운부터 볼게.",
      strengthKind === "strong"
        ? <><strong className={styles.wtKey}>{strength}</strong> 기운이구나?{"\n"}미는 힘 하나는 끝내주겠어.</>
        : strengthKind === "balanced"
          ? <><strong className={styles.wtKey}>{strength}</strong> 기운이네?{"\n"}어느 쪽으로도 안 치우쳤어.</>
          : strengthKind === "weak"
            ? <><strong className={styles.wtKey}>{strength}</strong> 기운이구나.{"\n"}받쳐 주는 사람 만나면 터져.</>
            : "기운의 세기까지 보면 더 정확할 텐데.",
    ],
    12: ["여기 이 칸이\n널 떠받치는 기둥이야."],
    13: ["이 칸은 뿌리야.", "네가 휘청해도\n이게 있으면 다시 서."],
    // ③ 일주·납음 — 15~22
    15: [ilju ? <>네 일주는 <strong className={styles.wtKey}>{ilju}</strong>구나?</> : "네 일주는 하늘의 한 글자."],
    18: [dayElement ? ELEMENT_LORE[dayElement].glow : "두루 비추는 기운.", "그게 네 결이야. 알겠지?"],
    // W36 C — 천기문 문장과 뜻·말이 가깝던 컷 글(21·27·28·30·34·51~53·56~59·61·63·64, 갭 4·8)을 새로 썼다. 줄 수·길이는 원래 말풍선 안.
    21: ["이렇게 짜인 사주,\n자주 못 봐.", "몇이나 되는지\n세어 볼까?"],
    // ④ 돈그릇·재물 — 23~32
    23: ["그럼 이제 돈 얘기 해 볼까?"],
    24: ["돈 글자가 어디 있나…", "돋보기 들고 찾아볼게."],
    25: jaeseongCount != null
      ? [<>재성 <strong className={styles.wtKey}>{jaeseongCount}개</strong>.</>,
         jaeseongCount === 0
           ? (dosaPrefix === "m" ? "흠… 돈 글자가\n하나도 안 보이네?" : "어라? 돈 글자가\n하나도 안 보이네?")
           : "네 사주 안에 돈 글자가\n제대로 들어 있구나?"]
      : ["네 사주에서", "돈 글자부터 세어 볼게."],
    27: ["솔직히 말하면 너", "재밌는 일 얘기엔\n눈빛부터 달라져."],
    28: ["배우는 데 쓰는 돈은", "아깝단 생각이 잘 안 들지?"],
    30: ["일한 만큼 받는 게 편하고", "남이 공짜로\n얹혀가는 건 못 참아."],
    32: ["돈은 네 손끝에서 나와.", "그게 언제 터지는지는…\n아직 안 봤지."],
    // ⑤ 귀인·신살 — 33~42
    33: ["다음은 뭐가 있나…", "귀인 있나 보자."],
    35: [hasSinsal ? (dosaPrefix === "m" ? "오호." : "어라?") : "어라?", hasSinsal ? "네 사주에 복 되는 기운이\n꽤 많이 모였는데?" : "붙은 별이 하나도 없네? 깨끗하구나."],
    36: [hasSinsal
      ? <><strong className={styles.wtKey}>{sinsalNames}</strong>{sinsalMany ? "가" : "이"} 다 붙어 있네?</>
      : "붙은 살 없이 깨끗한 사주야. 이런 팔자도 드물지."],
    37: ["하나 둘 셋…", hasSinsal ? <><strong className={styles.wtKey}>{sinsal.length}자리</strong>네?</> : "하나도 없네. 빈 자리구나."],
    38: [hasSinsal
      ? <>별이 <strong className={styles.wtKey}>{countPlaces(sinsal.length)}</strong>나 붙었어.{"\n"}사람 복이야.</>
      : "별빛이 머리 위로 내려앉는 팔자야."],
    40: [sinsal1 ? sinsalLine(sinsal1) : "굳이 나쁘게 볼 살이 없어."],
    42: ["이만큼 붙어 있으면", "이 정도면 복 많다는 소리\n들어도 되지?"],
    // ⑥ 오행·용신 — 43~52
    45: ["한쪽으로 쏠렸다고", "나쁜 게 아니야.\n한쪽이 그만큼 세다는 거지."],
    46: ["그런데 말이야…",
      missing.length === 0
        ? "더 채워 주면 좋은 기운이\n있거든."
        : missing.length === 1
          ? "딱 비어 있는 기운이\n하나 있거든."
          : <>딱 비어 있는 기운이{"\n"}<strong className={styles.wtKey}>{countWord(missing.length)}</strong> 있거든.</>],
    49: [colorDir ? <>색은 <strong className={styles.wtKey}>{colorDir.color}</strong>이 좋고{"\n"}방향은 <strong className={styles.wtKey}>{colorDir.dir}</strong>이야.</> : "색이랑 방향은 아직 못 짚었어."],
    50: [yongsinMeta
      ? <><strong className={styles.wtKey}>{yongsinName}</strong> 기운을{"\n"}어떻게 채우는지</>
      : "이 기운을 어떻게 채우는지"],
    52: ["사람 하나 잘 붙으면", "몇 해 걸릴 일이 한 해에 끝나."],
    // ⑦ 재능·잠재력 — 53~60
    54: ["네 재능이 얼마나 되는지", "숫자로 뽑아 봤어.\n한번 볼래?"],
    55: ["제일 길게 솟은 게", topPotential
      ? <><strong className={styles.wtKey}>{topPotential.label} {topPotential.score}점</strong>이야.</>
      : "아직 못 뽑았어."],
    56: ["설명 듣는 것보다", "직접 해 봐야 알아듣는 편이지?"],
    59: ["한번 꽂히면", "새벽까지 그것만\n붙잡고 있잖아."],
    // ⑧ 총평 직전 & 마무리 — 61~64
    62: ["여기까지가 네 사주 첫 부분이야.", "나머지는 이 자물쇠 안에 있거든."],
    63: ["할 말이 아직 많은 사주야."],
    64: ["좋은 말만 골라서\n해 줄 생각 없어."],
  };

  const gapText: Record<number, ReactNode[]> = {
    3: ["가운데 이 글자 보이지?", "이게 바로 너야."],
    4: ["옆 글자들이 이걸", "밀어주는지 깎는지 볼 거야."],
    6: ["좋은 데는 이유가 있어.\n하나씩 다 풀어 줄게."],
    8: [ilganText ? "이 글자 하나에\n네 성미가 반은 들었어." : "네 성미가 반은 이 글자에 들었어."],
    10: ["이제 기운이 센 편인지\n약한 편인지 보자."],
    11: ["월주랑 년주가", "널 얼마나 받쳐 주는지 볼게."],
    14: ["받쳐 주는 게 이만큼이면 든든하지?"],
    16: ["일주 글자 하나에", "네 하늘 결이 다 들어 있거든."],
    17: [dayElement ? ELEMENT_LORE[dayElement].flame : "하늘에 오른 기운."],
    19: ["그래서 한마디로 뭐냐면…"],
    20: [hook || "네 사주를 한 줄로 말하면…"],
    22: [grade.typeLine && plain(grade.typeLine) !== hook
      ? <>{plain(grade.typeLine)}.{"\n"}그게 딱 너야.</>
      : "겉으론 티가 안 나도\n속은 그 이름 그대로야."],
    26: jaeseongCount === 0
      ? ["없다고 돈 못 버는 거 아니야.", "오히려 다른 길로 들어오는 팔자잖아."]
      : jaeseongCount != null
        ? ["돈 글자가 있어도", "가만히 있으면 안 굴러와."]
        : ["돈 글자가 있든 없든", "그걸로 팔자가 갈리진 않아."],
    29: ["네가 손으로 만들면", "그대로 돈이 돼.\n이게 네 돈그릇이야."],
    31: ["네가 알고 나서 움직이면\n실수는 없어. 진짜야."],
    34: ["귀인 없이 사는 사람도 많은데", hasSinsal ? "너는 좀 다르네? 이거 봐." : "네 사주엔 아직 안 보이네."],
    39: [hasSinsal ? "어떤 살인지 하나씩 짚어 줄게." : "딱히 조심할 살이 없는 사주야."],
    41: [sinsal2 ? sinsalLine(sinsal2) : sinsal1 ? "이 별 하나만 있어도 든든하지?" : "흔들림 없이 제 갈 길 가는 사주야."],
    43: strongest
      ? ["다섯 기운을 세어 보니까", <><strong className={styles.wtKey}>{strongest.ko}</strong>{strongestJosa} <strong className={styles.wtKey}>{strongest.count}글자</strong>로 제일 많아.</>]
      : ["다섯 기운을 세어 보니까", "아직 기운을 다 못 읽었어."],
    44: missing.length
      ? ["근데 말이야…", <><strong className={styles.wtKey}>{missingText}</strong>{missingJosa} 한 글자도 없어.</>]
      : total > 0 ? ["근데 놀라운 게", "다섯 기운이 하나도 안 빠지고 다 있어."] : ["근데 말이야…", "빈 기운은 아직 확인을 못 했어."],
    47: [yongsinIsExplicit ? "그게 바로 용신이야." : "그게 널 도와주는 기운이야."],
    48: [yongsinMeta
      ? (yongsinIsExplicit
          ? <>네 사주가 찾는 기운은 <strong className={styles.wtKey}>{yongsinName}</strong>.</>
          : <>채워 두면 좋은 기운은 <strong className={styles.wtKey}>{yongsinName}</strong>.</>)
      : "채워야 할 기운은 아직 못 짚었어."],
    50: ["그게 사실 제일 중요하거든."],
    51: ["혼자 끌어안고 있으면", "될 일도 늘어지기만 해."],
    53: ["네 재능 말이지…", "지금 쓰는 건 맛보기야."],
    57: ["한번 손에 익으면", "남보다 두 배는 빨라."],
    58: ["단톡방에선 조용해도", "따로 묻는 연락은 너한테 와."],
    60: ["남들이 지나친 자리에서\n네 재주가 빛나."],
    61: ["그 사람 얼굴은…", "아직 안 보여 줄 거야."],
    63: ["여기서 덮으면 반만 본 거야."],
  };

  // W70 가족판 — 위 두 표에서 「너·네」로 말하던 칸만 덮어쓴다(계산값·컷 수는 그대로). 미성년이면 돈·일 칸을 어른이 된 뒤 이야기로.
  if (fam) {
    const W = fam.ne, S = fam.self;
    const Se = fjosa(S, "은"), Si = fjosa(S, "이"), So = fjosa(S, "을");
    const Sya = `${S}${hasBatchim(S) ? "이야" : "야"}`;
    const kid = fam.minor;
    Object.assign(bubbleText, {
      1: [`왔어? ${W} 사주 들고 왔구나.`, "복을 쥐고\n태어난 팔자야."],
      2: [dateKo ? <><strong className={styles.wtKey}>{dateKo}</strong>생 맞지?{"\n"}하나도 안 빼고 다 봤어.</> : `${W} 사주 하나도 안 빼고 다 봤어.`],
      9: [ilganText ? <>{Se} <strong className={styles.wtKey}>{ilganText}</strong>.</> : bubbleText[9][0], bubbleText[9][1]],
      12: [`여기 이 칸이\n${So} 떠받치는 기둥이야.`],
      13: ["이 칸은 뿌리야.", `${Si} 휘청해도\n이게 있으면 다시 서.`],
      15: [ilju ? <>{W} 일주는 <strong className={styles.wtKey}>{ilju}</strong>구나?</> : `${W} 일주는 하늘의 한 글자.`],
      18: [bubbleText[18][0], `그게 ${S}의 결이야. 알겠지?`],
      23: [kid ? "커서 벌 돈 얘기 해 볼까?" : "그럼 이제 돈 얘기 해 볼까?"],
      25: jaeseongCount != null && jaeseongCount !== 0
        ? [bubbleText[25][0], `${W} 사주 안에 돈 글자가\n제대로 들어 있구나?`]
        : jaeseongCount == null ? [`${W} 사주에서`, "돈 글자부터 세어 볼게."] : bubbleText[25],
      27: [`솔직히 말하면 ${S}`, "재밌는 일 얘기엔\n눈빛부터 달라져."],
      28: [`${Se}`, "배우는 데 드는 돈은\n아까워 안 하지?"],
      30: kid ? ["커서 일을 하면", "일한 만큼 받는 게\n제일 편한 사람이야."] : bubbleText[30],
      32: [kid ? `커서 돈은 ${S} 손끝에서 나와.` : `돈은 ${S} 손끝에서 나와.`, "그게 언제 터지는지는…\n아직 안 봤지."],
      35: [bubbleText[35][0], hasSinsal ? `${W} 사주에 복 되는 기운이\n꽤 많이 모였는데?` : bubbleText[35][1]],
      54: [`${W} 재능이 얼마나 되는지`, "숫자로 뽑아 봤어.\n한번 볼래?"],
      59: kid ? ["한번 꽂히면", "그것만 붙잡고\n안 놓는 아이야."] : bubbleText[59],
      62: [`여기까지가 ${W} 사주 첫 부분이야.`, "나머지는 이 자물쇠 안에 있거든."],
    } satisfies Record<number, ReactNode[]>);
    Object.assign(gapText, {
      3: ["가운데 이 글자 보이지?", `이게 바로 ${Sya}.`],
      8: [ilganText ? `이 글자 하나에\n${W} 성미가 반은 들었어.` : `${W} 성미가 반은 이 글자에 들었어.`],
      11: ["월주랑 년주가", `${So} 얼마나 받쳐 주는지 볼게.`],
      16: ["일주 글자 하나에", `${W} 하늘 결이 다 들어 있거든.`],
      22: [grade.typeLine && plain(grade.typeLine) !== hook
        ? <>{plain(grade.typeLine)}.{"\n"}그게 딱 {Sya}.</>
        : gapText[22][0]],
      29: kid ? ["커서 손으로 만드는 게", `그대로 돈이 돼.\n이게 ${S}의 돈그릇이야.`] : [`${Si} 손으로 만들면`, `그대로 돈이 돼.\n이게 ${S}의 돈그릇이야.`],
      31: [`${Si} 알고 나서 움직이면\n실수는 없어. 진짜야.`],
      34: ["귀인 없이 사는 사람도 많은데", hasSinsal ? `${Se} 좀 다르네? 이거 봐.` : `${W} 사주엔 아직 안 보이네.`],
      47: [yongsinIsExplicit ? "그게 바로 용신이야." : `그게 ${So} 도와주는 기운이야.`],
      48: [yongsinMeta && yongsinIsExplicit
        ? <>{W} 사주가 찾는 기운은 <strong className={styles.wtKey}>{yongsinName}</strong>.</>
        : gapText[48][0]],
      53: [`${W} 재능 말이지…`, "지금 쓰는 건 맛보기야."],
      58: kid ? ["반에선 조용해도", `친구들이 따로 찾는 건 ${Sya}.`] : ["단톡방에선 조용해도", `따로 묻는 연락은 ${S}한테 와.`],
      60: [`남들이 지나친 자리에서\n${S}의 재주가 빛나.`],
    } satisfies Record<number, ReactNode[]>);
  }

  const u = (v: number) => `calc(var(--wt-u) * ${v})`;
  const bubblePos = (b: WtBubbleGeom, cutH: number): CSSProperties => {
    const style: CSSProperties = {};
    if (b.horiz === "left") style.left = u(b.x);
    else if (b.horiz === "right") style.right = u(390 - b.x - b.w);
    else { style.left = "50%"; style.transform = "translateX(-50%)"; style.minWidth = u(b.w); }
    if (b.vert === "top") style.top = u(b.y);
    else style.bottom = u(cutH - b.y - b.h);
    return style;
  };

  /** over — W50 장면처럼 같은 컷 그림에 다른 풍선을 얹을 때(그 컷의 여백 글은 뺀다) */
  const cutEl = (no: number, over?: { bubbles: readonly WtBubbleGeom[]; text: string[] }) => {
    const g = CUT_GEOM[no];
    if (!g) return null;
    const sec = sectionOf(no);
    const src = cutSrc(gender, no);
    const geo = over?.bubbles ?? g.bubbles;
    const bubbles = over?.text ?? bubbleText[no] ?? [];
    const gaps = over ? [] : gapText[no] ?? [];
    const cutH = g.aspect === "45" ? 488 : g.aspect === "32" ? 260 : 585;
    const aspectClass = g.aspect === "45" ? styles.wtCut45 : g.aspect === "32" ? styles.wtCut32 : styles.wtCut23;
    const isFinal = no >= 63;
    return (
      <Fragment key={no}>
        <section className={styles.wtScene} data-wt-cut={String(no).padStart(2, "0")} data-wt-sec={sec}>
          <div className={`${styles.wtCut} ${aspectClass}`} data-wt-aspect={g.aspect}>
            <Image src={src} alt={`명운록 판정관 — ${SECTION_KO[sec]} ${no}컷`} fill sizes={CUT_SIZES}
              className={styles.wtCutImageCover}
              priority={no === 1} loading={no <= 2 ? "eager" : "lazy"} />
            {geo.map((b, i) => {
              const content = bubbles[i];
              if (!content) return null;
              const tailCls = b.tailh === "cut64" ? styles.wtTailCut64 : b.tailh === "left" ? styles.wtTailLeft : b.tailh === "right" ? styles.wtTailRight : styles.wtTailCenter;
              return (
                <div key={i}
                  className={`${styles.wtBubble} ${b.vert === "bottom" ? styles.wtBubbleBottom : styles.wtBubbleTop} ${tailCls} ${isFinal ? styles.wtBubbleFinal : ""}`}
                  style={bubblePos(b, cutH)}>
                  <p className={styles.wtBubbleText}>{content}</p>
                  {isFinal ? <WtFinalTail cut64={no === 64} /> : <WtBubbleTail />}
                </div>
              );
            })}
            {no === 64 && (
              <div className={styles.wtGoldCtaWrap}>
                <div className={styles.wtGoldCtaParticles} aria-hidden="true">
                  {GOLD_CTA_PARTICLES.map((p, i) => (
                    p.star
                      ? <i key={i} className={styles.wtGoldStar} style={{ left: u(p.x), top: u(p.y), width: u(p.s), height: u(p.s), background: p.c, opacity: p.o }} />
                      : <i key={i} className={styles.wtGoldDot} style={{ left: u(p.x), top: u(p.y), width: u(p.s), height: u(p.s), background: p.c, opacity: p.o }} />
                  ))}
                </div>
                <span className={styles.wtGoldCtaGlow} aria-hidden="true" />
                <button type="button" onClick={() => onBuyClick("end")} className={styles.wtGoldCta} data-webtoon-buy data-webtoon-gold-cta>
                  <span className={styles.wtGoldCtaCore}>{fam ? fam.ne : "네"} 사주 전체 풀이, 열어봐.</span>
                </button>
              </div>
            )}
          </div>
        </section>
        {g.gap && gaps.length > 0 && (
          <div className={styles.wtGap} style={{ minHeight: u(g.gap.h) }} data-wt-gap={String(no).padStart(2, "0")}>
            {gaps.map((t, i) => (
              <p key={i} className={`${styles.wtGapCapsule} ${isFinal ? styles.wtGapCapsuleFinal : ""}`}>{t}</p>
            ))}
          </div>
        )}
      </Fragment>
    );
  };
  const cutRange = (from: number, to: number) => {
    const out: ReactNode[] = [];
    for (let n = from; n <= to; n++) out.push(cutEl(n));
    return out;
  };

  return (
    <div className={`${styles.wt} ${dosaPrefix === "m" ? styles.wtDosaM : styles.wtDosaF}`} data-grade-webtoon="v11.2" data-wt-cuts="64">
      {/* ① 오프닝 — 컷 1~6 (1컷은 header · sticky 기준점) */}
      <header ref={heroRef} className={styles.wtOpening}>{cutEl(1)}</header>
      {cutRange(2, 6)}

      {/* ② 원국 — 컷 7 → 한지 카드 01 原局 → 컷 8~14 */}
      {cutEl(7)}
      <section className={styles.wtSection} aria-labelledby="wt-chart">
        <div className={styles.wtCard} data-wt-card="chart">
          <p className={styles.wtCardEyebrow}>— 01 · 原 局 —</p>
          <h3 id="wt-chart" className={`font-myeongjo ${styles.wtCardTitle}`}>
            {name ? `${name}님의 사주팔자` : fam ? `${fam.ne} 사주팔자` : "네 사주팔자"}
          </h3>
          <div className={styles.wtBadges}>
            <span className={`${styles.wtBadge} ${styles.wtBadgePrimary}`}>{grade.typeName}</span>
            {dayPillar && <span className={styles.wtBadge}>{dayPillar}</span>}
          </div>
          <p className={styles.wtCardLead}>
            {shown.length
              ? shown.length === 4
                ? `여덟 글자 · 해·달·날·시. ${fam ? fam.ne : "네"} 사주가 이렇게 생겼어.`
                : `${knownCount === 6 ? "여섯 글자" : `${knownCount}글자`} · 태어난 시각은 몰라서 시주를 뺐어. ${fam ? fam.ne : "네"} 사주가 이렇게 생겼어.`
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

      {/* ③ 일주·납음 — 컷 15~21 → 천 명 중 N명(점 1,000개) → 유형 카드 → 컷 22 (W17 천기문판) */}
      {cutRange(15, 21)}
      {rarity && (
        <section className={styles.wtSection} aria-labelledby="wt-rarity">
          <div className={styles.wtCaps}>
            <p className={styles.wtCapsule}>일주랑 제일 많은 십성, 그 짝으로 세어 봤어.</p>
            <p className={styles.wtCapsule}>천 명 가운데 {peopleKo(rarity.perThousand)} 명꼴, 그게 {fam ? fam.ne : "네"} 조합이야.</p>
          </div>
          <div className={`${styles.wtCard} ${styles.wtRareCard}`} data-wt-card="rarity">
            <p className={styles.wtRareKicker}>{fam ? fjosa(fam.self, "과") : "너와"} 같은 조합으로 태어난 사람</p>
            <h3 id="wt-rarity" className={`font-myeongjo ${styles.wtRareNum}`}>천 명 중 {rarity.perThousand}명</h3>
            <div className={styles.wtRareGrid} role="img" aria-label={`점 1,000개 가운데 ${rarity.perThousand}개만 붉은 점`}>
              {[...rarityDots].map(d => (
                <i key={d} className={styles.wtRareDot} style={{ left: `${((d % 40) + 0.5) * 2.5}%`, top: `${(Math.floor(d / 40) + 0.5) * 4}%` }} />
              ))}
            </div>
            <p className={styles.wtRareNote}>점 하나가 한 사람 · 일주와 제일 많은 십성 무리로 셈</p>
          </div>
        </section>
      )}
      {rarity && (
        <section className={styles.wtSection} aria-labelledby="wt-type">
          <div className={styles.wtCaps}>
            <p className={styles.wtCapsule}>{rarity.ilju} 일주, 거기에 {rarity.sipseong} {countKo(rarity.sipseongCount)} 글자.</p>
            <p className={styles.wtCapsule}>이런 팔자를 난 <strong className={styles.wtKey}>{grade.typeName}</strong>이라 불러.</p>
          </div>
          <div className={`${styles.wtCard} ${styles.wtTypeCard}`} data-wt-card="type">
            <p className={styles.wtTypeCombo}>{rarity.ilju} 일주 × {rarity.sipseong} {rarity.sipseongCount}</p>
            <h3 id="wt-type" className={`font-myeongjo ${styles.wtTypeName}`}>{grade.typeName}</h3>
            {rarity.tags.length > 0 && (
              <ul className={styles.wtChips} aria-label="유형 특징">
                {rarity.tags.map(t => <li key={t} className={styles.wtChip}>{t}</li>)}
              </ul>
            )}
          </div>
        </section>
      )}
      {cutEl(22)}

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
            {sipseongTotal > 0 ? `일간을 뺀 ${sipseongTotal}글자 기준이야. ` : ""}재성은 돈을 보는 글자야. 식상은 꺼내 쓰는 재주지.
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
          <p className={styles.wtCardLead}>{fam ? fam.ne : "네"} 사주에 붙은 별과 기운이야.</p>
          {sinsal.length > 0 ? (
            <ul className={styles.wtChips} aria-label="귀인과 신살 목록">
              {sinsal.map(s => <li key={s} className={styles.wtChip}>{s}</li>)}
            </ul>
          ) : (
            <p className={styles.wtCardNote}>이 사주에 붙은 신살은 없어.</p>
          )}
          <h4 className={`font-myeongjo ${styles.wtSubTitle}`}>{fam ? `${fam.ne} 유형은 여기서 갈렸어` : "네 팔자를 가른 이유"}</h4>
          <ol className={styles.wtReasons}>
            {grade.reasons.map((reason, i) => (
              <li key={reason} className={styles.wtReason}>
                <span className={`font-myeongjo ${styles.wtReasonNo}`}>0{i + 1}</span>
                <p>{reason}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      {cutRange(39, 42)}

      {/* W41 마음 구간 — 칭찬(컷 42) 다음. 만화가 나오는 손님(여자 손님 · 식상 갈래)은 「겉 다르고 속 다른 세 가지」 카드 → 만화
          「웃고 온 날」(끝 칸이 형님 말 세 줄) → 바로 符. 그 밖의 손님은 돌아서는 말 세 줄 → 符(W35·W36 E, 형님 문장 그대로). */}
      {manga ? (
        <>
          <section className={styles.wtSection} data-wt-face aria-labelledby="wt-mind">
            <div className={styles.wtCard} data-wt-card="mind">
              <p className={styles.wtCardEyebrow}>— 겉 · 속 —</p>
              <h3 id="wt-mind" className={`font-myeongjo ${styles.wtCardTitle}`}>{mind.card.title}</h3>
              <ol className={styles.wtReasons}>
                {mind.card.rows.map(([outer, inner], i) => (
                  <li key={outer} className={styles.wtReason}>
                    <span className={`font-myeongjo ${styles.wtReasonNo}`}>0{i + 1}</span>
                    <p>{outer}<br /><strong className={styles.wtKey}>{inner}</strong></p>
                  </li>
                ))}
              </ol>
            </div>
          </section>
          <SajuGradeManga episode={manga.episode} ground={manga.ground} />
        </>
      ) : (
        <section className={styles.wtSection} data-wt-turn>
          <div className={styles.wtCaps}>
            {fam ? fam.minor ? <>
              <p className={styles.wtCapsule}>근데 이렇게 타고났는데<br />왜 마음만큼 안 풀리는 것 같지?</p>
              <p className={styles.wtCapsule}>남의 집 아이는 척척 하는데<br />{fjosa(fam.self, "은")} 늘 한 박자 늦고.</p>
              <p className={styles.wtCapsule}>꽉 막힌 데가 있어서야. 이거 봐.</p>
            </> : <>
              <p className={styles.wtCapsule}>근데 이렇게 타고났는데<br />왜 {fjosa(fam.self, "은")} 늘 제자리 같지?</p>
              <p className={styles.wtCapsule}>남들은 하나씩 이뤄 가는데<br />{fjosa(fam.self, "은")} 작년이랑 똑같고.</p>
              <p className={styles.wtCapsule}>꽉 막힌 데가 있어서야. 이거 봐.</p>
            </> : <>
            <p className={styles.wtCapsule}>근데 이렇게 타고났는데<br />왜 남들보다 뒤처지는 것 같지?</p>
            <p className={styles.wtCapsule}>누구는 집 샀다는데<br />넌 작년이랑 똑같고.</p>
            <p className={styles.wtCapsule}>꽉 막힌 데가 있어서야. 이거 봐.</p>
            </>}
          </div>
        </section>
      )}

      {/* 符 「팔자에 걸린 매듭」 — 천기문판: 여섯 줄 중 셋만 보이고 넷째 줄부터 흐림. W41: 생활 말(line)을 위에 크게, 사주 말(title)을 아래 작게 */}
      <section className={`${styles.wtSection} ${styles.wtPaperSection}`} aria-labelledby="wt-knot">
        <div className={`${styles.wtCard} ${styles.wtScoreCard} ${styles.wtPaper} ${styles.wtPaperKnot} ${styles.wtKnotCard}`} data-wt-card="knot">
          <h3 id="wt-knot" className={styles.wtKnotTitle}>{name ? `${name}님` : fam ? fam.ne : "네"} 팔자에 걸린 매듭</h3>
          <ol className={styles.wtKnotList}>
            {knotRows.slice(0, KNOT_NO.length).map((row, i) => {
              const fillerNo = knotRows.slice(0, i).filter(r => r.filler).length;
              // W41 — 一~三 은 생활 말 위 · 사주 말 아래. 四~六 은 앞 토막 + ██(가린 원문은 싣지 않는다), 채움 줄 자리는 유료 목차 질문.
              const lock = i >= 3 || row.filler ? knotLocked(row, i - 3, fillerNo, focusYear) : null;
              return (
                <li key={i} className={`${styles.wtKnotRow} ${i >= 3 ? styles.wtKnotRowLocked : ""}`} {...(i >= 3 ? { "data-wt-knot-locked": KNOT_NO[i] } : {})}>
                  <span className={styles.wtKnotNo}>{KNOT_NO[i]}</span>
                  <div className={styles.wtKnotBody}>
                    {!lock ? (
                      <>
                        <p className={styles.wtKnotLife}>{fam ? familyKnotLine(row.line, fam) : row.line}</p>
                        <p className={styles.wtKnotSaju}>{row.title}</p>
                      </>
                    ) : "ask" in lock ? (
                      <p className={styles.wtKnotLife} data-wt-knot-ask>{lock.ask}</p>
                    ) : (
                      <p className={styles.wtKnotLife}>{fam ? familyKnotLine(lock.peek, fam) : lock.peek} <b className={styles.wtKnotMask} role="img" aria-label="가린 글자">{lock.mask}</b>{lock.after}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
          <p className={styles.wtKnotFoot}>남은 매듭은 전체 풀이에서 푼다</p>
        </div>
      </section>
      {/* W36 A2 — 一~三 을 한 줄씩 장면으로 푼다(대운 줄은 지난 나이만 말하고 다음 나이는 ██). */}
      <section className={styles.wtSection} data-wt-knot-talk>
        <div className={styles.wtCaps}>
          <p className={styles.wtCapsule}>맨 윗줄부터 풀어 줄게.</p>
          {/* W70 가족판 — 장면 말(talk)은 본인에게 하는 말이라 한 줄로 바꾼다. 미성년이면 어른이 된 뒤 드러날 매듭으로 */}
          {fam ? (
            <p className={styles.wtCapsule} data-wt-knot-talk-family>{fam.minor
              ? <>아직 어려서 다 드러나진 않았어.<br />어른이 되면 이렇게 나타나는 매듭이야.</>
              : <>곁에서 봤으면 알 거야.<br />{fam.self}한테 이런 모습 있었지?</>}</p>
          ) : knotRows.slice(0, 3).map((row, i) => (row.talk && !row.filler ? (
            <p key={i} className={styles.wtCapsule} data-wt-knot-talk-no={KNOT_NO[i]}>
              <strong className={`font-myeongjo ${styles.wtKey}`}>{KNOT_NO[i]}</strong> {br(row.talk)}
            </p>
          ) : null))}
        </div>
      </section>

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
                {yongsinIsExplicit ? `${fam ? fam.ne : "네"} 사주가 필요로 하는 기운이야. ` : "일간을 도와주는 오행이야. "}생활에서 어떻게 채우는지가 진짜 중요해.
              </p>
            </>
          ) : (
            <p className={styles.wtCardNote}>용신 오행을 아직 못 불러왔어. 전체 풀이에서 짚어 줄게.</p>
          )}
        </div>
      </section>
      {/* W50 — 「네 앞을 막은 사람」 장면이 컷 52 그림을 쓰니 여기선 컷 51·52(「혼자 끌어안고」「사람 하나 잘 붙으면」)를 뺀다(두 번 나오지 않게) */}
      {binderOn ? cutEl(50) : cutRange(50, 52)}

      {/* ⑦ 재능·잠재력 — 컷 53~55 → 한지 카드 06 才能 → 컷 56~60 */}
      {cutRange(53, 55)}
      <section className={styles.wtSection} aria-labelledby="wt-potential">
        <div className={styles.wtCard} data-wt-card="potential">
          <p className={styles.wtCardEyebrow}>— 06 · 才 能 —</p>
          <h3 id="wt-potential" className={`font-myeongjo ${styles.wtCardTitle}`}>타고난 잠재력</h3>
          {hook && (
            <p className={styles.wtHook}>
              <span>{fam ? fam.ne : "네"} 사주를 한 문장으로 읽으면</span>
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
                    {isTop && <em className={styles.wtTopTag}>최고</em>}
                  </div>
                  <div className={styles.wtBar}>
                    <div style={{ width: `${p.score}%`, background: "var(--progress-gradient)" }} />
                  </div>
                </div>
              );
            })}
          </div>
          <p className={styles.wtCardNote}>점수는 원국 기운으로 본 성향 지표야. 실제 통계나 성공 확률은 아니야.</p>
        </div>
      </section>
      {/* W50 「네 앞을 막은 사람」 장면 — 컷 60 다음 · 돈 장면 → 컷 62(자물쇠 두루마리) 앞. 원래 컷 52·61 그림에 글만 바꿔 얹는다.
          비유 → 「근데 네 앞을 누가 막고 서 있네」 → 컷 52(「저기, 보여?」「너도 아는 사람이야.」, 그림자는 안 가림) → 큰 글자 「이 말을 자주 해. “앞 토막 ██”」
          → 「누군지 떠오르지?」 → 컷 61(「그게 누군지는…」) → 컷 62. 앞 토막이 없으면 큰 글자 칸과 「누군지 떠오르지?」를 뺀다. 「여기까지.」는 없다. */}
      {binderOn ? (
        <>
          {cutRange(56, 60)}
          <div data-wt-blocker-scene>
            <div className={`${styles.wtGap} ${styles.wtBlockerGap}`} data-wt-blocker="so">
              {binderSimile && <p className={styles.wtGapCapsule}>{binderSimile}</p>}
              <p className={styles.wtGapCapsule}>{fam ? `그래서 ${fjosa(fam.self, "은")} 누굴 곁에 두느냐가 커.` : BLOCKER_SCENE.so}</p>
            </div>
            <div className={`${styles.wtGap} ${styles.wtBlockerGap}`} data-wt-blocker="block">
              <p className={styles.wtGapCapsule}>{br(fam ? `근데 ${fam.ne} 앞을\n누가 막고 서 있네.` : BLOCKER_SCENE.block)}</p>
            </div>
            {cutEl(52, { bubbles: BLOCKER_BUBBLES[52], text: [BLOCKER_SCENE.see, BLOCKER_SCENE.know] })}
            {binderFront && (
              <>
                <BlockerSay front={binderFront} art={set.say} />
                <div className={`${styles.wtGap} ${styles.wtBlockerGap}`} data-wt-blocker="recall">
                  <p className={styles.wtGapCapsule}>{BLOCKER_SCENE.recall}</p>
                </div>
              </>
            )}
            {cutEl(61, { bubbles: BLOCKER_BUBBLES[61], text: [BLOCKER_SCENE.who] })}
          </div>
          {moneyEl}
          {cutEl(62)}
        </>
      ) : <>{cutRange(56, 62)}{moneyEl}</>}

      {/* W50 아직 안 푼 네 가지 — 컷 62(도사가 든 자물쇠 두루마리) 바로 다음에 펼친다(조정자 12/23 「순서 바꾸기」). 그다음 총평 → 등급·총 잠재력 */}
      <BlockerLockCard lines={lockLines} art={set.lock} onBuyClick={onBuyClick} />

      {/* ⑧ 총평 카드 — 한지 카드 · 유형/총평 · 잠재력 4지표(2×2) · 흐린 4비밀 · 남색 잠금 바 */}
      <section className={styles.wtSection} aria-labelledby="wt-summary">
        {/* W49 — 「이제 한 장으로 묶어 줄게.」는 돈 장면(「그해를 열어 본다」) 뒤에서 긴장을 풀어 뺐다(작업서 3번 끝) */}
        <div className={`${styles.wtCard} ${styles.wtSummary}`} data-wt-card="summary">
          <p className={styles.wtCardEyebrow}>— 總 評 —</p>
          <h3 id="wt-summary" className={`font-myeongjo ${styles.wtSummaryType}`}>{grade.typeName}</h3>
          <p className={styles.wtSummaryLine}>{grade.typeLine}</p>
          {topFour.length > 0 && (
            <p className={styles.wtSummaryVerdict} data-wt-summary-potential>
              그러니까 {fam ? fjosa(fam.self, "은") : "넌"} 잠재력을 남보다 훨씬 크게 타고났어.{"\n"}
              {topFour.map((p, i) => (
                <Fragment key={p.key}>
                  {i === topFour.length - 1 && topFour.length > 1 ? "그리고 " : ""}
                  <strong className={styles.wtKey}>{p.label}({p.score}점)</strong>
                  {i < topFour.length - 1 ? ",\n" : "."}
                </Fragment>
              ))}
              {"\n"}이 넷이 한 명식 안에 같이 들어 있어.
            </p>
          )}
          {/* W23 다리 글 — 천기문 자리 그대로(지금까지 본 것 → 전체 풀이에서 여는 것), 말투는 도사 반말 */}
          <p className={styles.wtSummaryBridge} data-wt-bridge>
            {bridgeWho ? <><strong className={styles.wtKey}>{bridgeWho}</strong>, </> : ""}여기까진 {fam ? fjosa(fam.self, "이") : "네가"} 뭘 쥐고 태어났는지 본 거야.
            {" "}그걸 언제 꺼내 쓰고, 누구 옆에서 써야 크게 남는지는 아직 안 봤지.
            {" "}전체 풀이에선 <strong className={styles.wtKey}>{focusYear}년</strong>부터 다섯 해를 해마다 짚고,
            {" "}{fillTarget ? `${fillTarget} 기운` : "부족한 기운"} 채우는 법까지 하나씩 일러 줄게.
          </p>
        </div>
      </section>

      {/* W50 아직 안 푼 네 가지 — 무료 총평 바로 뒤. 앞은 읽히고 핵심만 가린다(답은 화면에 없다).
          가: 한지 P1(매듭 카드와 같은 종이) · 나: 펼친 두루마리 L3 · 다: 봉한 편지 넷 L4 — 그림 자리는 W50_SETS(grade-blocker-scene.ts) */}
      {/* 符 총 잠재력 카드(천기문판) — 잠재력 상위 넷 평균을 90~98로 + 메인 CTA. 등급·상위 %는 천기문처럼 무료에 안 보여 준다(형님 결정 12/22·12/23), 원국 지표·금액도 안 쓴다(W23: 금액은 /pay 에서 처음) */}
      <section className={`${styles.wtSection} ${styles.wtPaperSection}`} aria-labelledby="wt-score">
        <div className={`${styles.wtCard} ${styles.wtScoreCard} ${styles.wtPaper} ${styles.wtPaperPotential}`} data-wt-card="score">
          <p className={styles.wtScoreKicker}>{name ? `${name}님의` : fam ? fam.ne : "네"} 타고난 사주팔자</p>
          <h3 id="wt-score" className={styles.wtScoreTitle}>총 잠재력</h3>
          <p className={styles.wtScoreNum}><strong>{totalPotential}</strong><span>점</span></p>
          <button type="button" onClick={() => onBuyClick("score")} className={`${styles.cta} ${styles.wtScoreCta}`} data-webtoon-buy>
            {fam ? `${fam.topic} 사주 전체 풀이 보기` : "내 사주 전체 풀이 보기"} <span aria-hidden="true">→</span>
          </button>
          <p className={styles.wtScoreNote}>1회 결제 · 결제 확인 후 전체 열람</p>
        </div>
      </section>

      {/* 목차 아코디언 — 밝은 카드 + 아바타. W23: 머리글은 장 수 대신 「네 사주로 답해 주는 열다섯 가지」, 장 제목은 손님 질문 꼴(표시만),
          천기문이 돈 부를 펼쳐 두듯 2부(돈이 오르는 해 · 조심할 해)를 기본으로 펼친다. 잠긴 장 제목도 읽히게 둔다(답만 가린다). */}
      <section className={styles.wtSection} aria-labelledby="wt-toc">
        <div className={`${styles.wtCard} ${styles.wtTocCard}`} data-wt-card="toc">
          <div className={styles.wtTocHead}>
            <span className={`font-myeongjo ${styles.wtTocAvatar}`} aria-hidden="true">命</span>
            <div className={styles.wtTocHeadText}>
              <p className={styles.wtCardEyebrow}>— 深 層 報 告 —</p>
              <h3 id="wt-toc" className={`font-myeongjo ${styles.wtTocTitle} ${styles.wtTocTitleAsk}`}>{(fam ? gradeTocHeadline(totalItems).replace(/^네 /, `${fam.ne} `) : gradeTocHeadline(totalItems)).replace(/ (\S+ 가지)$/, "\n$1")}</h3>
            </div>
          </div>
          <p className={styles.wtTocHint}>궁금한 부부터 펼쳐 봐. 5부 {totalItems}장에 나눠 담았어.</p>
          <div className={styles.wtAccordion}>
            {reportParts.map((part, i) => (
              <details key={part.no} className={styles.wtTocPart} open={i === 1}>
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
                          <span>{(fam && familyTocAsk(line, fam, focusYear)) || gradeTocAsk(line, focusYear)}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className={styles.wtTocLockedLine}>{fam ? part.locked.replace(/^나를 /, `${fjosa(fam.self, "을")} `) : part.locked}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ⑧ 마무리 — 컷 63 · 여백 캡슐 · 컷 64(금빛 발광 CTA 내장) → 이용후기(W23 순서·뺀 목록은 SajuGradeWebtoonReviews.ts) */}
      {cutEl(63)}
      {cutEl(64)}

      <section className={styles.wtReviews} aria-labelledby="wt-reviews">
        <p className={styles.wtRevEyebrow}>— 利 用 後 記 —</p>
        <h3 id="wt-reviews" className={`font-myeongjo ${styles.wtRevTitle}`}>이용 후기</h3>
        <p className={styles.wtRevLead}>
          명운록 사주 등급을 먼저 받아 본 분들이 남긴 글이에요.<br />
          좋은 말 늘어놓기보다 &apos;딱 내 얘기&apos;라는 말이 먼저 나와요.
        </p>
        <ul className={styles.wtRevList}>
          {SAJU_GRADE_FREE_REVIEWS.map(r => (
            <li key={r.no} className={styles.wtRevCard} data-wt-review={r.no}>
              <div className={styles.wtRevTop}>
                <span className={styles.wtRevEmail}>{r.email}</span>
                <span className={styles.wtRevRating}>★ {r.rating}</span>
              </div>
              <div className={styles.wtRevMeta}><span>{r.ilju}</span><span>{r.time}</span></div>
              <p className={styles.wtRevText}>{r.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
