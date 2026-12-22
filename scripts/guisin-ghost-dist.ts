// 귀신사주 귀신 고르기 규칙 — 가짜 생일 500명 분포 + 같은 생일 10번 + 실측 명식 대조 (AI·API 호출 없음)
//   npx tsx scripts/guisin-ghost-dist.ts [--write]   (--write: docs/guisin-ghost-rule.md 의 분포 칸을 갈아 끼운다)
//
// 사주 API(누적 한도 6,000회)를 500번 부르지 않으려고, 이 스크립트 안에서만 여덟 글자를 근사로 세운다:
//  · 날 기둥: 율리우스일로 정확히 · 해 기둥: 입춘(2월 4일) 기준 · 달 기둥: 절기 들어오는 날을 해마다 같은 날로 근사(±1일)
//  · 시 기둥: 우리나라 표준시가 해 시각보다 30분 빠른 것을 빼고 두 시간 단위(23:30 넘으면 그날 자시로 본다)
// 근사가 맞는지는 천기문 실측 15명(만세력 응답의 여덟 글자)과 견본 손님 1명에 대 본다.
import fs from "node:fs";
import path from "node:path";
import { GHOST_OFFSET, GHOST_ORDER, ghostFeatures, ghostRaw, pickGhostFromPillars, pillarsFromAnalysisGanji, type GhostId, type GhostPillars } from "../src/lib/saju/guisin-ghost-rule";
import { GUISIN_GHOSTS } from "../src/lib/saju/guisin-ghosts";

const GAN = "갑을병정무기경신임계";
const JI = "자축인묘진사오미신유술해";
const GAN_H = "甲乙丙丁戊己庚辛壬癸";
const JI_H = "子丑寅卯辰巳午未申酉戌亥";

function jdn(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}
// 절기 들어오는 날(근사): [달, 날, 그 달 지지 번호]
const TERMS: [number, number, number][] = [[1, 6, 1], [2, 4, 2], [3, 6, 3], [4, 5, 4], [5, 6, 5], [6, 6, 6], [7, 7, 7], [8, 8, 8], [9, 8, 9], [10, 8, 10], [11, 7, 11], [12, 7, 0]];

export function localPillars(y: number, m: number, d: number, hour: number | null, minute = 0): GhostPillars {
  const yearAdj = m < 2 || (m === 2 && d < 4) ? y - 1 : y;
  const ys = (((yearAdj - 4) % 10) + 10) % 10;
  const yb = (((yearAdj - 4) % 12) + 12) % 12;
  let mb = 0; // 1월 6일 전이면 지난해 대설 → 자월
  for (const [tm, td, b] of TERMS) if (m > tm || (m === tm && d >= td)) mb = b;
  const inStem = ((ys % 5) * 2 + 2) % 10;
  const ms = (inStem + ((mb - 2 + 12) % 12)) % 10;
  const dayIdx = (((jdn(y, m, d) - 11) % 60) + 60) % 60;
  const ds = dayIdx % 10;
  const db = dayIdx % 12;
  const p: GhostPillars = {
    year: { gan: GAN[ys], ji: JI[yb] },
    month: { gan: GAN[ms], ji: JI[mb] },
    day: { gan: GAN[ds], ji: JI[db] },
  };
  if (hour != null) {
    const t = hour * 60 + minute - 30;
    const hb = Math.floor((((t + 60) % 1440) + 1440) % 1440 / 120) % 12;
    const hs = ((ds % 5) * 2 + hb) % 10;
    p.hour = { gan: GAN[hs], ji: JI[hb] };
  }
  return p;
}

// 고정 씨앗 난수 — 돌릴 때마다 같은 500명
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ROOT = path.resolve(__dirname, "..");
const REF = "D:/saju_funnel_1222/귀신종류_레퍼런스_1222/천기문_v280/귀신수집/_표.json";
const SAMPLE = "D:/saju_paid_1222/guisin/v2_견본/analysis.json";

function hanjaToKo(s: string): { gan: string; ji: string } {
  return { gan: GAN[GAN_H.indexOf(s[0])], ji: JI[JI_H.indexOf(s[1])] };
}

/** 열두 귀신이 고르게 나오도록 보정값을 맞춘다(다른 씨앗 2만 명). 결과를 GHOST_OFFSET 에 붙여 넣는다. */
function tune() {
  const rand = rng(7);
  const rows: { raw: Record<GhostId, number | null> }[] = [];
  for (let i = 0; i < 20000; i++) {
    const y = 1955 + Math.floor(rand() * 55);
    const m = 1 + Math.floor(rand() * 12);
    const d = 1 + Math.floor(rand() * new Date(Date.UTC(y, m, 0)).getUTCDate());
    const hour = rand() < 0.3 ? null : Math.floor(rand() * 24);
    const minute = Math.floor(rand() * 60);
    const f = ghostFeatures(localPillars(y, m, d, hour, minute))!;
    rows.push({ raw: ghostRaw(f, rand() < 0.5 ? "female" : "male") });
  }
  const off: Record<GhostId, number> = { ...GHOST_OFFSET };
  const target = 1 / GHOST_ORDER.length;
  let share: Record<string, number> = {};
  for (let it = 0; it < 400; it++) {
    const cnt = new Map<GhostId, number>(GHOST_ORDER.map((id) => [id, 0]));
    for (const r of rows) {
      let best: GhostId | null = null;
      let bs = -Infinity;
      for (const id of GHOST_ORDER) {
        const v = r.raw[id];
        if (v == null) continue;
        const sc = v + off[id];
        if (sc > bs) { bs = sc; best = id; }
      }
      cnt.set(best!, (cnt.get(best!) ?? 0) + 1);
    }
    share = Object.fromEntries(GHOST_ORDER.map((id) => [id, (cnt.get(id) ?? 0) / rows.length]));
    const lr = it < 200 ? 0.4 : 0.1;
    for (const id of GHOST_ORDER) off[id] += lr * (target - share[id]) / target * 0.25;
  }
  console.log("tuned share:", GHOST_ORDER.map((id) => `${id} ${(share[id] * 100).toFixed(1)}%`).join(" · "));
  console.log("export const GHOST_OFFSET: Record<GhostId, number> = {\n  " + GHOST_ORDER.map((id) => `${id}: ${off[id].toFixed(2)}`).join(", ") + ",\n};");
}

function main() {
  if (process.argv.includes("--tune")) return tune();
  const out: string[] = [];
  const log = (s = "") => { out.push(s); console.log(s); };

  // ① 근사 만세력 대조
  let ok = 0;
  let total = 0;
  const miss: string[] = [];
  if (fs.existsSync(REF)) {
    const rows = JSON.parse(fs.readFileSync(REF, "utf8")) as { tag: string; input: { y: string; m: string; d: string; ap?: string; hh?: string; mi?: string }; pillars: Record<string, string> }[];
    for (const r of rows) {
      const want = ["year", "month", "day", "time"].map((k) => r.pillars[k]).filter((v) => typeof v === "string" && v.length === 2 && GAN_H.includes(v[0]) && JI_H.includes(v[1])).map(hanjaToKo);
      // 시 모름이면 실측도 여섯 글자다
      const h = r.input.hh && want.length === 4 ? (Number(r.input.hh) % 12) + (r.input.ap === "pm" ? 12 : 0) : null;
      const p = localPillars(Number(r.input.y), Number(r.input.m), Number(r.input.d), h, Number(r.input.mi ?? 0));
      const got = [p.year, p.month, p.day, p.hour].filter(Boolean) as { gan: string; ji: string }[];
      total++;
      const same = want.length === got.length && want.every((w, i) => w.gan === got[i].gan && w.ji === got[i].ji);
      if (same) ok++;
      else miss.push(`${r.tag} 실측 ${want.map((w) => w.gan + w.ji).join(" ")} / 근사 ${got.map((g) => g.gan + g.ji).join(" ")}`);
    }
  }
  if (fs.existsSync(SAMPLE)) {
    const { input, analysis } = JSON.parse(fs.readFileSync(SAMPLE, "utf8"));
    const [y, m, d] = String(input.birthDate).split("-").map(Number);
    const p = localPillars(y, m, d, null);
    const real = pillarsFromAnalysisGanji(analysis.ganji)!;
    total++;
    const same = ["year", "month", "day"].every((k) => (p as never)[k]["gan"] === (real as never)[k]["gan"] && (p as never)[k]["ji"] === (real as never)[k]["ji"]);
    if (same) ok++;
    else miss.push(`견본 실측 ${real.year.gan}${real.year.ji} ${real.month.gan}${real.month.ji} ${real.day.gan}${real.day.ji}`);
  }
  log(`근사 만세력 대조: ${ok}/${total} 일치${miss.length ? ` — 다른 것: ${miss.join(" | ")}` : ""}`);

  // ② 같은 생일 10번
  const same10 = new Set<string>();
  if (fs.existsSync(SAMPLE)) {
    const { input, analysis } = JSON.parse(fs.readFileSync(SAMPLE, "utf8"));
    const p = pillarsFromAnalysisGanji(analysis.ganji)!;
    for (let i = 0; i < 10; i++) same10.add(pickGhostFromPillars(JSON.parse(JSON.stringify(p)), input.gender)!.id);
    log(`같은 생일 10번(견본 ${input.birthDate} ${input.gender}): ${[...same10].map((id) => GUISIN_GHOSTS[id as GhostId].name).join(", ")} — ${same10.size === 1 ? "늘 같음" : "달라짐!"}`);
  }

  // ③ 가짜 생일 500명
  const rand = rng(20261222);
  const N = 500;
  const tally = new Map<GhostId, number>(GHOST_ORDER.map((id) => [id, 0]));
  const tallyKnown = new Map<GhostId, number>(GHOST_ORDER.map((id) => [id, 0]));
  const tallyUnknown = new Map<GhostId, number>(GHOST_ORDER.map((id) => [id, 0]));
  let unknown = 0;
  for (let i = 0; i < N; i++) {
    const y = 1960 + Math.floor(rand() * 46);
    const m = 1 + Math.floor(rand() * 12);
    const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const d = 1 + Math.floor(rand() * dim);
    const timeUnknown = rand() < 0.3;
    const hour = timeUnknown ? null : Math.floor(rand() * 24);
    const minute = Math.floor(rand() * 60);
    const gender = rand() < 0.5 ? "female" : "male";
    const pick = pickGhostFromPillars(localPillars(y, m, d, hour, minute), gender)!;
    tally.set(pick.id, (tally.get(pick.id) ?? 0) + 1);
    if (timeUnknown) { unknown++; tallyUnknown.set(pick.id, (tallyUnknown.get(pick.id) ?? 0) + 1); }
    else tallyKnown.set(pick.id, (tallyKnown.get(pick.id) ?? 0) + 1);
  }
  log();
  log(`가짜 생일 ${N}명(1960~2005년생, 시 모름 ${unknown}명, 남녀 반반, 씨앗 20261222)`);
  log();
  log("| 귀신 | 명 | 비율 | 시 앎 | 시 모름 | 판정 |");
  log("|---|---:|---:|---:|---:|---|");
  let bad = 0;
  for (const id of GHOST_ORDER) {
    const n = tally.get(id) ?? 0;
    const r = n / N;
    const flag = r > 0.25 ? "25% 넘음" : r < 0.02 ? "2% 밑" : "통과";
    if (flag !== "통과") bad++;
    log(`| ${GUISIN_GHOSTS[id].name} ${GUISIN_GHOSTS[id].hanja} | ${n} | ${(r * 100).toFixed(1)}% | ${tallyKnown.get(id)} | ${tallyUnknown.get(id)} | ${flag} |`);
  }
  log();
  log(bad ? `__DIST_FAIL__ ${bad}종이 2~25% 밖` : "__DIST_OK__ 12종 모두 2~25% 안");

  if (process.argv.includes("--write")) {
    const doc = path.join(ROOT, "docs", "guisin-ghost-rule.md");
    const s = fs.readFileSync(doc, "utf8");
    const a = s.indexOf("<!--DIST-->");
    const b = s.indexOf("<!--/DIST-->");
    if (a >= 0 && b > a) {
      fs.writeFileSync(doc, Buffer.from(s.slice(0, a + "<!--DIST-->".length) + "\n" + out.join("\n") + "\n" + s.slice(b), "utf8"));
      console.log(`→ ${doc} 분포 칸 갱신`);
    }
  }
  if (bad || same10.size > 1) process.exitCode = 1;
}

main();
