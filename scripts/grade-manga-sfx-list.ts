// 만화 다섯 편(꺼진 편 포함)의 효과음 목록을 JSON 으로 — scripts/gen-grade-manga-sfx.py 가 부른다.
import { allMangaEpisodes } from "../src/lib/saju/grade-manga";

const out: { ep: string; dir: string; text: string; fs: number }[] = [];
for (const { episode } of allMangaEpisodes()) {
  for (const el of episode.els) {
    if (el.k !== "sfx" || out.some(o => o.ep === episode.key && o.text === el.text && o.fs === el.fs)) continue;
    out.push({ ep: episode.key, dir: episode.dir, text: el.text, fs: el.fs });
  }
}
process.stdout.write(JSON.stringify(out));
