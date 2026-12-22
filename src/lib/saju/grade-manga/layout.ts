// 사주 등급 무료 결과 — 마음 구간 만화 한 편의 조판(W41).
// 기준: D:\saju_paid_1222\마음컷_W43\_조판\manga2.py (조판 2 — 운영 웹툰 v11.2 와 같은 바탕·풍선·글꼴, 대장 12/23 「판 바뀜」).
// 좌표는 폭 360 기준 px이고, 화면에서는 폭에 맞춰 같은 비율로 커진다(SajuGradeManga.tsx 의 --mg-u).
// 함수 이름·인자·기본값·셈(반올림까지)이 manga2.py 와 같다.
//   cut 비스듬한 칸 · bub 말풍선(운영 wtBubble) · sfx 효과음 · caps 여백 글(운영 wtGapCapsule) · focus 집중선
// 한 편 = 이 펜으로 그린 데이터(episodes/*.ts) + 그리는 컴포넌트 하나(SajuGradeManga.tsx).
// 편을 고치거나 더한 뒤에는 효과음 글자선을 다시 뽑는다(python scripts/gen-grade-manga-sfx.py <YeonSung-Regular.ttf>).

export const MANGA_W = 360;

/** 여백 글 안 「네 사주엔 식신이 셋이야.」처럼 손님 사주값으로 채우는 자리. 문자열의 "\n" 은 줄바꿈 */
export type MangaText = string | { slot: "ground" };

export type MangaCut = {
  k: "cut"; name: string;
  /** 그림 주소(public 아래) — 편 폴더 또는 여러 편이 같이 쓰는 컷 폴더 */
  src: string;
  top: number; left: number; w: number; h: number;
  /** 칸 모양(비스듬한 네모)의 y값 — 왼쪽 위 · 오른쪽 위 · 오른쪽 아래 · 왼쪽 아래 */
  poly: [number, number, number, number];
  /** 그림 전체를 칸 안에 그린 자리(잘라 낸 위쪽만큼 위로 올라간다) */
  img: { left: number; top: number; w: number; h: number };
  /** CSS filter — 채도(sat) */
  filter?: string;
};
/** 운영 웹툰 말풍선(wtBubble) 그대로. 자리만 만화 좌표 — 위(top)와 왼쪽(l) 또는 오른쪽(r).
 *  tail: b = 아래로 꼬리(wtBubbleTop) · t = 위로 꼬리(wtBubbleBottom) · null = 꼬리 없음. th: 꼬리가 붙는 쪽(l·r) */
export type MangaBubble = {
  k: "bub"; top: number; l?: number; r?: number; lines: string[]; tail: "b" | "t" | null; th: "l" | "r";
};
export type MangaSfx = { k: "sfx"; text: string; top: number; left: number; fs: number; rot: number; op: number };
/** 여백 글(운영 wtGapCapsule) — 높이 h 의 어두운 띠 가운데에 캡슐을 세로로 쌓는다 */
export type MangaCaps = { k: "caps"; top: number; h: number; lines: MangaText[] };
/** 집중선 — 가운데(x %)가 빈 방사선. 위·높이·투명도 */
export type MangaFocus = { k: "focus"; top: number; h: number; x: number; o: number };
export type MangaEl = MangaCut | MangaBubble | MangaSfx | MangaCaps | MangaFocus;

export type MangaEpisode = {
  key: string;
  /** 이 편의 그림·효과음 폴더 — public 아래 주소 */
  dir: string;
  height: number;
  els: MangaEl[];
};

/** 원본 그림 픽셀 크기(가로×세로). 칸 높이는 manga2.py 처럼 원본을 잘라 낸 비율로 잰다.
 *  같은 크기로 다시 그린 그림은 파일만 같은 이름으로 갈아 끼우면 된다. 크기가 바뀌면 여기를 고친다. */
export type MangaImageSizes = Record<string, readonly [number, number]>;

/** 파이썬 round — 0.5 는 짝수 쪽으로(manga2.py 와 같은 칸 높이를 내려고) */
export function pyRound(v: number): number {
  const f = Math.floor(v), d = v - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}

export type CutOpts = { x?: number; w?: number; sl?: readonly [number, number];
  crop?: readonly [number, number, number, number]; sat?: number };
type BubOpts = { l?: number; r?: number; tail?: "b" | "t" | null; th?: "l" | "r" };

const breaks = (t: MangaText) => (typeof t === "string" ? t.split("\n").length - 1 : 0);

/** 여러 편이 같이 쓰는 컷(크기표와 폴더) */
export type MangaShared = { dir: string; sizes: MangaImageSizes };

export class MangaPen {
  Y = 0;
  private readonly els: MangaEl[] = [];
  /** sizes·dir = 이 편의 그림, shared = 같이 쓰는 컷(편 크기표에 없는 이름은 여기서 찾는다) */
  constructor(private readonly sizes: MangaImageSizes, private readonly dir: string, private readonly shared?: MangaShared) {}

  /** 비스듬한 칸. sl=(위 기울기, 아래 기울기) — 양수면 오른쪽이 내려가고 음수면 왼쪽이 내려간다. 칸 높이를 돌려준다. */
  cut(name: string, { x = 0, w = MANGA_W, sl = [0, 0], crop = [0, 0, 1, 1], sat = 1 }: CutOpts = {}): number {
    const own = this.sizes[name];
    const size = own ?? this.shared?.sizes[name];
    if (!size) throw new Error(`만화 그림 크기표에 ${name} 이 없다`);
    const src = `${own ? this.dir : this.shared!.dir}/${name}.webp`;
    const [W, H] = size;
    const cx0 = Math.trunc(crop[0] * W), cy0 = Math.trunc(crop[1] * H), cx1 = Math.trunc(crop[2] * W), cy1 = Math.trunc(crop[3] * H);
    const cw = cx1 - cx0, ch = cy1 - cy0;
    const h = pyRound(w * (ch / cw));
    const [a, b] = sl;
    const tl = Math.max(a, 0), tr = Math.max(-a, 0), bl = h - Math.max(b, 0), brr = h - Math.max(-b, 0);
    const s = w / cw;
    this.els.push({ k: "cut", name, src, top: this.Y, left: x, w, h, poly: [tl, tr, brr, bl],
      img: { left: -cx0 * s, top: -cy0 * s, w: W * s, h: H * s }, filter: sat !== 1 ? `saturate(${sat})` : undefined });
    return h;
  }

  /** 말풍선 — 지금 Y 에서 y 만큼 아래, 왼쪽 l 또는 오른쪽 r 에 붙인다. 줄은 배열 한 칸씩 */
  bub(lines: string[], y: number, { l, r, tail = "b", th = "l" }: BubOpts = {}) {
    this.els.push({ k: "bub", top: this.Y + y, ...(l !== undefined ? { l } : { r: r ?? 0 }), lines, tail, th });
  }

  /** 효과음 — s 는 글자 크기(px), r 은 기울기(도), o 는 투명도 */
  sfx(text: string, x: number, y: number, s = 44, r = -10, o = 1) {
    this.els.push({ k: "sfx", text, top: this.Y + y, left: x, fs: s, rot: r, op: o });
  }

  /** 여백 글 — 줄 수로 어림한 높이(manga2.py 의 셈)가 h 보다 크면 늘린다. Y 를 그만큼 내린다 */
  caps(lines: MangaText[], h = 0) {
    const hh = Math.max(h, 24 + lines.reduce((s, t) => s + 34 + 22 * breaks(t) + 8, 0));
    this.els.push({ k: "caps", top: this.Y, h: hh, lines });
    this.Y += hh;
  }

  /** 집중선 — 지금 Y 에서 y 만큼 아래, 높이 h, 가운데 x(%), 투명도 o */
  focus(y: number, h: number, x = 50, o = 0.5) {
    this.els.push({ k: "focus", top: this.Y + y, h, x, o });
  }

  done(key: string): MangaEpisode {
    return { key, dir: this.dir, height: this.Y, els: [...this.els] };
  }
}
