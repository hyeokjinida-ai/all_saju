// W49 무료 장면 「네 줄을 쥔 사람」 — 컷 51·52·61 자리를 이 장면으로 바꿔 컷 62·돈 장면 앞에 둔다.
// 글은 작업서(D:\saju_paid_1222\작업서_W49_줄쥔사람_잠금_유료답.md) 2번 그대로. 그림은 마음컷_W47 S1·S2d·S3·S4b·S5c(12/23 03시 확정).
//   0. 일간 비유 한 줄 → 「그래서 네 팔자는 / 누가 옆에 있느냐가 커.」   (일간을 모르면 비유 줄만 뺀다)
//   1. S1 상에 둘러앉음 → 그림 밖 풍선 「네 옆에 사람 없는 거 아니야.」 (가운데 도사 얼굴을 안 가린다)
//   2. 긴 여백 「근데 이 중에 하나가」 → S2d 상 아래 밧줄 「네 줄을 쥐고 있어.」(아래 마루 빈자리)
//   3. S3 → 「다들 웃고 있어서 / 넌 몰랐을 거야.」
//   4. S4b → 「정작 너 풀어 줄 사람은 / 저 밖에서 못 들어오고 있고.」
//   5. S5c 「그게 누군지는…」(위쪽 남색 벽) → 여백 → 「여기까지.」
// 답(누가 줄을 쥐었는지)은 유료 10장 「네 줄을 쥔 사람」(lib/saju/grade-binder.ts)이 준다.
import { MangaPen, type MangaEpisode, type MangaImageSizes } from "../layout";

/** 장면 그림 목록 — 형님이 세 안 가운데 고른 그림으로 바꿀 때 여기만 고친다(12/23 03시 지시: 그림·바탕 끼우기는 고른 안이 오면).
 *  파일 = public/products/saju-grade/webtoon/binder/<file>.webp(폭 780), size = 그 파일 픽셀 크기.
 *  지금 들어 있는 것은 03시 S안(마음컷_W47 S1·S2d·S3·S4b·S5c). 풍선 자리(아래 build)는 이 그림의 빈자리 기준 —
 *  rope 는 아래 마루, who 는 위 남색 벽. 다른 안으로 바꾸면 캡처로 다시 본다. */
export const BINDER_ART = {
  table: { file: "S1", size: [780, 520] },
  rope: { file: "S2d", size: [780, 975] },
  smiles: { file: "S3", size: [780, 347] },
  outside: { file: "S4b", size: [780, 520] },
  who: { file: "S5c", size: [780, 1170] },
} as const;
const A = BINDER_ART;
export const BINDER_SIZES: MangaImageSizes = Object.fromEntries(Object.values(A).map((a) => [a.file, a.size]));

/** 일간 비유(작업서 표 그대로) — 일간 한글 한 글자 또는 한자로 찾는다 */
export const ILGAN_SIMILE: Record<string, string> = {
  갑: "큰 나무도 옆에서 잡아 줘야 태풍을 넘기잖아.",
  을: "덩굴은 뭘 타고 오르느냐로 높이가 정해지잖아.",
  병: "해가 떠도 앞에 구름이 서면 아무도 몰라보잖아.",
  정: "촛불은 바람 막아 주는 손 하나로 밤을 새우잖아.",
  무: "큰 산도 길 내는 사람이 와야 넘어 다니잖아.",
  기: "좋은 밭도 누가 와서 심느냐로 농사가 갈리잖아.",
  경: "무쇠도 두드려 줄 사람을 만나야 칼이 되잖아.",
  신: "보석도 닦아 주는 손을 만나야 빛이 나잖아.",
  임: "큰 물도 물길 터 주는 사람이 있어야 바다로 가잖아.",
  계: "빗물도 받아 주는 데가 있어야 샘이 되잖아.",
};
const HANJA_KO: Record<string, string> = { 甲: "갑", 乙: "을", 丙: "병", 丁: "정", 戊: "무", 己: "기", 庚: "경", 辛: "신", 壬: "임", 癸: "계" };
/** 일간(한글 또는 한자 첫 글자) → 비유 줄. 모르면 "" */
export function ilganSimile(stem: string | null | undefined): string {
  const c = (stem ?? "").trim().charAt(0);
  return ILGAN_SIMILE[HANJA_KO[c] ?? c] ?? "";
}

function build(withSimile: boolean): MangaEpisode {
  const m = new MangaPen(BINDER_SIZES, "/products/saju-grade/webtoon/binder");
  let h = 0;
  // 0. 일간 비유 → 그래서
  m.Y += 16;
  if (withSimile) m.caps([{ slot: "ground" }], 92);
  m.caps(["그래서 네 팔자는", "누가 옆에 있느냐가 커."], 132);
  // 1. 상에 둘러앉음 — 풍선은 그림 밖(아래 여백). 꼬리만 그림 쪽으로
  m.Y += 8; h = m.cut(A.table.file, { sl: [0, 10] }); m.Y += h;
  m.bub(["네 옆에 사람 없는 거 아니야."], 22, { l: 96, tail: "t", th: "l" }); m.Y += 104;
  // 2. 긴 여백 → 상 아래 밧줄
  m.caps(["근데 이 중에 하나가"], 230);
  h = m.cut(A.rope.file, { sl: [-10, 0] });
  m.bub(["네 줄을 쥐고 있어."], h - 58, { r: 16, tail: null, th: "l" }); m.Y += h + 70;
  // 3. 웃는 입들
  h = m.cut(A.smiles.file); m.Y += h;
  m.caps(["다들 웃고 있어서", "넌 몰랐을 거야."], 140);
  // 4. 밖에서 못 들어오는 사람
  m.Y += 8; h = m.cut(A.outside.file, { sl: [0, 10] }); m.Y += h;
  m.caps(["정작 너 풀어 줄 사람은", "저 밖에서 못 들어오고 있고."], 140);
  // 5. 그게 누군지는… → 여백 → 여기까지.
  m.Y += 16; h = m.cut(A.who.file, { sl: [-10, 0] });
  m.bub(["그게 누군지는…"], 30, { l: 18, tail: "b", th: "r" }); m.Y += h;
  m.Y += 120;
  m.caps(["여기까지."], 110);
  return m.done(withSimile ? "binder" : "binder-nosimile");
}

const built = new Map<boolean, MangaEpisode>();
/** 장면 한 편 — 비유 줄이 있으면 여백 글 첫 칸(ground)이 그 줄이다 */
export function binderEpisode(withSimile: boolean): MangaEpisode {
  if (!built.has(withSimile)) built.set(withSimile, build(withSimile));
  return built.get(withSimile)!;
}
