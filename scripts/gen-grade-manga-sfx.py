# 사주 등급 마음 구간 만화(W41) — 효과음 글자를 Yeon Sung(BM 연성, SIL OFL 1.1) 글자선 SVG 로 뽑는다.
# 화면에서 새 글꼴을 불러오지 않으려고, 글자를 미리 선(path)으로 바꿔 public 에 둔다.
#
# 사용: python scripts/gen-grade-manga-sfx.py <YeonSung-Regular.ttf>
#   글꼴: https://github.com/google/fonts/tree/main/ofl/yeonsung (저장소에는 넣지 않는다)
#   episodes/*.ts 의 m.sfx("글자", x, y, s, r, o) 를 읽어(글자 크기 = s, manga2.py 와 같다. 기울기·투명도는 화면에서)
#   <편 폴더>/sfx-NN.svg 와 src/lib/saju/grade-manga/sfx-manifest.ts 를 다시 쓴다.
#
# manga2.py 의 효과음은 HTML 글자(line-height 1.2, 상아색 #F3E9D3, -webkit-text-stroke 5px rgba(12,12,20,.82), paint-order stroke fill)다.
# 같은 모양이 되도록: 상자 = 글자 폭 × 1.2em, 기준선 = Chrome 이 줄 상자 안에 두는 자리(어센트·디센트를 따로 반올림, 반 행간은 버림),
# 어두운 테두리 5px 를 바깥에 깔고 그 위에 글자를 채운다.
import math
import pathlib
import re
import sys

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
EP_DIR = ROOT / "src/lib/saju/grade-manga/episodes"
MANIFEST = ROOT / "src/lib/saju/grade-manga/sfx-manifest.ts"
STROKE = 5.0
LINE = 1.2
FILL = "#F3E9D3"
INK, INK_OPACITY = "#0C0C14", 0.82


def chrome_baseline(fs: int, asc: float, desc: float) -> float:
    a, d = round(asc * fs), round(desc * fs)  # Chrome 은 어센트·디센트를 따로 정수로
    return math.floor((LINE * fs - a - d) / 2) + a


def num(v: float) -> str:
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def main():
    font_path = sys.argv[1] if len(sys.argv) > 1 else None
    if not font_path:
        sys.exit("사용: python scripts/gen-grade-manga-sfx.py <YeonSung-Regular.ttf>")
    font = TTFont(font_path)
    upm = font["head"].unitsPerEm
    asc, desc = font["OS/2"].sTypoAscender / upm, -font["OS/2"].sTypoDescender / upm
    cmap, hmtx, glyphs = font.getBestCmap(), font["hmtx"], font.getGlyphSet()
    entries = []
    for ep in sorted(EP_DIR.glob("*.ts")):
        src = ep.read_text(encoding="utf-8")
        m_dir = re.search(r'_DIR\s*=\s*"([^"]+)"', src)
        if not m_dir:
            continue
        pub = ROOT / "public" / m_dir.group(1).lstrip("/")
        seen = []
        for m in re.finditer(r'\.sfx\(\s*"([^"]+)"\s*,\s*[^,]+,\s*[^,]+?(?:,\s*([0-9.]+))?(?:,\s*-?[0-9.]+)?(?:,\s*[0-9.]+)?\s*\)', src):
            text, s = m.group(1), float(m.group(2) or 44)
            fs = round(s)
            if (text, fs) not in seen:
                seen.append((text, fs))
        for f in pub.glob("sfx-*.svg"):
            f.unlink()
        for i, (text, fs) in enumerate(seen, 1):
            k = fs / upm
            base = chrome_baseline(fs, asc, desc)
            pen = SVGPathPen(glyphs, ntos=num)
            bounds = BoundsPen(glyphs)
            x = 0
            for ch in text:
                g = cmap.get(ord(ch))
                if g is None:
                    sys.exit(f"글꼴에 없는 글자: {ch!r} ({text})")
                t = (k, 0, 0, -k, x * k, base)
                glyphs[g].draw(TransformPen(pen, t))
                glyphs[g].draw(TransformPen(bounds, t))
                x += hmtx[g][0]
            w, h = x * k, LINE * fs
            x0, y0, x1, y1 = bounds.bounds
            half = STROKE / 2
            px = math.ceil(max(0, -x0, x1 - w) + half + 1)
            py = math.ceil(max(0, -y0, y1 - h) + half + 1)
            name = f"sfx-{i:02d}.svg"
            svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{num(-px)} {num(-py)} {num(w + 2 * px)} {num(h + 2 * py)}" '
                   f'width="{num(w + 2 * px)}" height="{num(h + 2 * py)}">'
                   f'<!-- {text} · Yeon Sung (BM YEONSUNG, SIL OFL 1.1) 글자선 -->'
                   f'<path d="{pen.getCommands()}" fill="{FILL}" stroke="{INK}" stroke-opacity="{num(INK_OPACITY)}" stroke-width="{num(STROKE)}" stroke-miterlimit="4" paint-order="stroke"/></svg>\n')
            (pub / name).write_text(svg, encoding="utf-8")
            entries.append((ep.stem, text, fs, f"{m_dir.group(1)}/{name}", w, h, px, py, len(svg)))
    lines = [
        "// 자동 생성 — python scripts/gen-grade-manga-sfx.py <YeonSung-Regular.ttf> (손으로 고치지 않는다)",
        "// 효과음 글자선 SVG 목록. 글꼴: Yeon Sung — Copyright 2018 The BM YEONSUNG Project Authors, SIL Open Font License 1.1.",
        "// w·h = 글자 상자(폭 360 기준 px, 높이 1.2em) · px·py = 테두리·삐침이 들어갈 둘레 여백(상자 가운데가 돌리는 축)",
        "export type MangaSfxArt = { src: string; w: number; h: number; px: number; py: number };",
        "export const MANGA_SFX: Record<string, MangaSfxArt> = {",
    ]
    for ep, text, fs, srcp, w, h, px, py, _ in entries:
        lines.append(f'  "{ep}:{text}@{fs}": {{ src: "{srcp}", w: {num(w)}, h: {num(h)}, px: {px}, py: {py} }},')
    lines.append("};")
    lines.append("")
    lines.append("export const sfxKey = (episode: string, text: string, fs: number) => `${episode}:${text}@${fs}`;")
    MANIFEST.write_text("\n".join(lines) + "\n", encoding="utf-8")
    sys.stdout.reconfigure(encoding="utf-8")
    for ep, text, fs, srcp, w, h, px, py, size in entries:
        print(f"{ep} {text} {fs}px → {srcp} {w:.1f}×{h:.1f} pad {px},{py} {size // 1024}KB")


if __name__ == "__main__":
    main()
