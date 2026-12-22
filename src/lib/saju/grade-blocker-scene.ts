// W50 무료 장면 「네 앞을 막은 사람」 + 잠긴 네 가지 카드의 글·자리·세 벌(가·나·다) 설정.
// 작업서: D:\saju_paid_1222\작업서_W50_원래그림_막은사람.md · 시안 pick52-1.html 오른쪽 「고친 것」.
// 원래 컷 52(안개 속 그림자를 돌아보는 도사) · 컷 61(삿갓 도사)을 그대로 쓴다. 밧줄 그림(S1~S5c·L1)은 쓰지 않는다(public/…/binder 파일은 남겨 둠).
// ★ 이 파일엔 답이 없다 — 화면(클라이언트)이 import 한다. 손님 말버릇 앞 토막(binderFront)만 서버가 grade 값으로 넘긴다.
//   답(말버릇 나머지·어디 사람·어떤 사람·비켜서게 하는 법)은 grade-binder.ts(서버 전용)와 유료 10장에만 있다.

/** 유료 10장 · 덧칸 제목과 푸는 법 이름(줄·밧줄 비유는 쓰지 않는다) */
export const GRADE_BLOCKER_TITLE = "네 앞을 막은 사람";
export const GRADE_BLOCKER_FIX = "비켜서게 하는 법";

/** 일간 비유(장면 첫 줄) — 일간 한글 한 글자 또는 한자로 찾는다. 임(壬)은 천기문 글과 여섯 글자가 겹쳐 「손을 만나야」로 바꿨다(W50). */
export const ILGAN_SIMILE: Record<string, string> = {
  갑: "큰 나무도 옆에서 잡아 줘야 태풍을 넘기잖아.",
  을: "덩굴은 뭘 타고 오르느냐로 높이가 정해지잖아.",
  병: "해가 떠도 앞에 구름이 서면 아무도 몰라보잖아.",
  정: "촛불은 바람 막아 주는 손 하나로 밤을 새우잖아.",
  무: "큰 산도 길 내는 사람이 와야 넘어 다니잖아.",
  기: "좋은 밭도 누가 와서 심느냐로 농사가 갈리잖아.",
  경: "무쇠도 두드려 줄 사람을 만나야 칼이 되잖아.",
  신: "보석도 닦아 주는 손을 만나야 빛이 나잖아.",
  임: "큰 물도 물길 터 주는 손을 만나야 바다로 가잖아.",
  계: "빗물도 받아 주는 데가 있어야 샘이 되잖아.",
};
const HANJA_KO: Record<string, string> = { 甲: "갑", 乙: "을", 丙: "병", 丁: "정", 戊: "무", 己: "기", 庚: "경", 辛: "신", 壬: "임", 癸: "계" };
/** 일간(한글 또는 한자 첫 글자) → 비유 줄. 모르면 ""(비유 줄만 빠진다) */
export function ilganSimile(stem: string | null | undefined): string {
  const c = (stem ?? "").trim().charAt(0);
  return ILGAN_SIMILE[HANJA_KO[c] ?? c] ?? "";
}

/** 장면 글(작업서 1번 그대로). \n 은 줄바꿈 */
export const BLOCKER_SCENE = {
  so: "그래서 넌 누굴 만나느냐가 커.",
  block: "근데 네 앞을\n누가 막고 서 있네.",
  see: "저기, 보여?",
  know: "너도 아는 사람이야.",
  sayLead: "이 말을 자주 해.",
  recall: "누군지 떠오르지?",
  who: "그게 누군지는…",
} as const;
/** 4번 칸 큰 글자 가림 폭(em) — 답 글자 수와 상관없는 고정 폭 */
export const BLOCKER_SAY_MASK = 4.1;

/** 컷 52·61 풍선 자리(390×585 기준, 웹툰 CUT_GEOM 과 같은 꼴). m·f 도사 그림 모두 왼쪽 위는 머리·비녀 위 빈 하늘, 그림자는 오른쪽 가운데라 같은 자리를 쓴다. */
export const BLOCKER_BUBBLES = {
  52: [
    { x: 19.5, y: 34, w: 112, h: 48, horiz: "left", vert: "top", tailh: "right" },
    { x: 178, y: 505, w: 192, h: 56, horiz: "right", vert: "bottom", tailh: "left" },
  ],
  61: [{ x: 222, y: 27, w: 148, h: 48, horiz: "right", vert: "top", tailh: "left" }],
} as const;

// ── 세 벌 ─────────────────────────────────────────────────────────────────────
// 형님이 셋 중 하나를 고르면 GRADE_W50_SET 한 줄만 바꾼다. 개발 미리보기(/dev/saju-grade-free?set=a|b|c)만 덮어쓸 수 있다.
// 고르지 않은 벌의 그림은 화면에 그리지 않으니 손님 브라우저가 내려받지 않는다.
//   가(a): 작업서 W50 그대로 — 4번 칸은 어두운 여백에 큰 글자, 잠긴 네 가지는 한지 P1(매듭 카드와 같은 paper/knot.webp).
//   나(b): 4번 칸 바탕 N1(얼굴 없는 머리·어깨) · 잠긴 네 가지 바탕 L3b 펼친 두루마리(자물쇠 달린 말이 아래).
//   다(c): 4번 칸 바탕 N2b(창호지 너머 그림자) · 잠긴 네 가지 바탕 L4 밀랍으로 봉한 편지 넷.
// 그림(마음컷_W51)은 조정자가 통과시킨 것만 webp(폭 780)로 넣고 src 를 채운다. src 가 null 이면 같은 자리에 바탕색만 깐다.
export type GradeW50Set = "a" | "b" | "c";
export const GRADE_W50_SET: GradeW50Set = "b"; // 12/23 조정자 「기본값은 나 벌로」

/** 그림 원본 픽셀 좌표 상자(위·아래) — 화면에서는 그림 높이에 대한 % 로 바꿔 얹는다 */
export type W50Box = { top: number; bottom: number };
/** 4번 칸 바탕. text = 「이 말을 자주 해.」가 시작하는 자리부터 큰 글자까지(위에서부터 채운다) · font = 큰 글자 크기(390 기준 px) · gapBefore = 컷 52 와 사이 여백
 *  crop = 위에서부터 보여 줄 높이(그림 픽셀, 아래 빈 어둠을 자른다 — 없으면 그림 전체). 위아래 48px 는 바탕색으로 스며든다(.wtBlockerSayImg) */
export type W50SayArt = { src: string | null; w: number; h: number; text: W50Box; font: number; gapBefore: number; crop?: number };
/** 잠긴 네 가지 바탕. rows = 칸 넷(가로 가운데) · no = 머리 말(하나·둘·셋·넷)을 칸 위에 붙이고 위에서부터, 없으면 본문만 세로 가운데
 *  title/button 이 없으면 그림 위(제목)·바로 아래(버튼)에 따로 둔다 · font = 390 기준 px(머리 말·본문·제목) · side = 칸 글 좌우 여백(390 기준 px) */
export type W50LockArt = {
  src: string | null; w: number; h: number; rows: [W50Box, W50Box, W50Box, W50Box]; no: boolean; title?: W50Box; button?: W50Box;
  font: { head: number; body: number; title?: number }; color: { head: string; body: string; title?: string }; side: number;
};
/** 그림 높이 비율(0~1) 상자 넷 → 픽셀 상자 */
const pct = (h: number, r: [number, number][]) => r.map(([a, b]) => ({ top: Math.round(a * h), bottom: Math.round(b * h) })) as [W50Box, W50Box, W50Box, W50Box];

export const W50_SETS: Record<GradeW50Set, { say: W50SayArt | null; lock: W50LockArt | null }> = {
  a: { say: null, lock: null },
  b: {
    // N1 통과(12/23, 1024×1536 갓 없는 판 → webp 폭 780). 얼굴 없는 머리·어깨(위 50%)엔 아무것도 안 얹고, 「이 말을 자주 해.」는 높이 56%부터.
    // 글자 끝(390 기준 약 512px) 아래 빈 어둠은 40px 만 남기고 자른다(조정자 12/23) → 보이는 높이 1106/1170
    say: { src: "/products/saju-grade/webtoon/w51/N1.webp", w: 780, h: 1170, text: { top: 655, bottom: 1106 }, font: 52, gapBefore: 80, crop: 1106 },
    // L3b 통과(12/23, 1024×2389 → webp 780×1820). 접힌 자국 26·44·62%, 자물쇠 80~93% — 머리 말은 10·30·48·66%에서 시작, 칸은 다음 접힌 자국·자물쇠 위까지.
    // 제목은 그림 위 여백에 크게, 버튼은 자물쇠를 가리지 않게 그림 바로 아래에 따로.
    lock: { src: "/products/saju-grade/webtoon/w51/L3b.webp", w: 780, h: 1820, rows: pct(1820, [[0.10, 0.26], [0.30, 0.44], [0.48, 0.62], [0.66, 0.80]]),
      no: true, font: { head: 16, body: 26 }, color: { head: "#7a1216", body: "#20130b" }, side: 38 },
  },
  c: {
    // N2b 통과(12/23, 손 내린 판 1024×1536 → webp 780×1170). 창호지 그림자(위 48%)엔 아무것도 안 얹고, 「이 말을 자주 해.」는 54%부터 · 큰 글자와 가림은 88% 안에서 끝난다.
    say: { src: "/products/saju-grade/webtoon/w51/N2b.webp", w: 780, h: 1170, text: { top: 632, bottom: 1030 }, font: 52, gapBefore: 80 },
    // L4 통과(12/23, 1024×2389 → webp 780×1820). 편지 위쪽 종이 12~22.5·32.5~42.5·52.5~62.5·72~82.5%에 본문 두 줄만 세로 가운데(하나·둘 표시 없음),
    // 접힌 종이·밀랍은 비운다. 제목은 위 0~11% 어두운 자리에 밝게(컷 62 와 약 60px 떨어지게 6~11%), 버튼은 92%부터.
    lock: { src: "/products/saju-grade/webtoon/w51/L4.webp", w: 780, h: 1820, rows: pct(1820, [[0.12, 0.225], [0.325, 0.425], [0.525, 0.625], [0.72, 0.825]]),
      no: false, title: pct(1820, [[0.062, 0.112], [0, 0], [0, 0], [0, 0]])[0], button: pct(1820, [[0.92, 1], [0, 0], [0, 0], [0, 0]])[0],
      font: { head: 16, body: 26, title: 28 }, color: { head: "#7a1216", body: "#20130b", title: "#F3EAD8" }, side: 34 },
  },
};
