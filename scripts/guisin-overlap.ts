// 귀신사주 글 겹침 검사 도우미 (W32, 2026-12-22) — 원조(토속사주)·천기문 v280·나무위키 100문서와 6글자 겹침
//  · 원조·천기문: D:/saju_funnel_1222/귀신종류_레퍼런스_1222 아래 글 파일 + 토속사주닷컴 사이트 정리 글. 한글·한자만 남기고 이어 붙여 n글자 조각.
//  · 나무위키: 원문은 저장하지 않았다. 100문서 한글 6글자 조각의 sha1 앞 12자리만 있다(W31 → W32 다시 받아 만든 것).
//  · 우리 글은 줄마다 한글만 남겨 6글자 조각을 만든다(줄을 넘는 가짜 겹침을 막는다).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const OVERLAP_N = 6;
const REF_ROOT = "D:/saju_funnel_1222/귀신종류_레퍼런스_1222";
const SITE_MD = "D:/옛노트북/OneDrive/Desktop/biz/사주/04_경쟁사 자료/경쟁사레퍼런스/신규/귀신사주/사이트_토속사주닷컴.md";
const NAMU_HASH = "D:/saju_funnel_1222/귀신_사람결/_대조/namu100_6gram_sha1-12.txt";

/** 겹쳐도 그냥 쓰는 업계 낱말(귀신 이름·기도·축원·부적 …) — 이 낱말이 통째로 든 조각은 겹침으로 안 센다 */
export const INDUSTRY_WORDS = [
  "달걀귀신", "물귀신", "무주고혼", "상사귀", "장군귀", "야광귀", "독각귀", "처녀귀신", "몽달귀신",
  "귀신사주", "사주팔자", "부적", "축원", "기도", "할매", "봉화",
  "나무불흙쇠물", // 다섯 기운 이름 나열
];

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!e.name.startsWith("_")) walk(p, out);
    } else if (/\.(txt|json|js|md)$/i.test(e.name)) out.push(p);
  }
  return out;
}

const decode = (s: string) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
export const hangulOnly = (s: string) => s.replace(/[^가-힣]/g, "");

export type OverlapIndex = { origin: Map<string, string>; namu: Set<string>; originFiles: number };

export function loadOverlapIndex(n = OVERLAP_N): OverlapIndex {
  const origin = new Map<string, string>();
  const files = walk(REF_ROOT).filter((f) => !f.endsWith("정리.md"));
  if (fs.existsSync(SITE_MD)) files.push(SITE_MD);
  for (const f of files) {
    const t = decode(fs.readFileSync(f, "utf8")).replace(/[^가-힣一-鿿]/g, "");
    const name = path.basename(f);
    for (let i = 0; i + n <= t.length; i++) {
      const g = t.slice(i, i + n);
      if (!origin.has(g)) origin.set(g, name);
    }
  }
  const namu = new Set<string>();
  if (n === 6 && fs.existsSync(NAMU_HASH)) {
    for (const line of fs.readFileSync(NAMU_HASH, "utf8").split(/\r?\n/)) if (line) namu.add(line.trim());
  }
  return { origin, namu, originFiles: files.length };
}

const sha12 = (g: string) => crypto.createHash("sha1").update(g, "utf8").digest("hex").slice(0, 12);
const isIndustry = (g: string) => INDUSTRY_WORDS.some((w) => w.length >= 2 && (g.includes(w) || w.includes(g)));

export type OverlapHit = { gram: string; src: "원조" | "나무위키"; file?: string; line: string };

/** 글 하나(여러 줄)의 겹침 — 줄마다 한글만 남겨 n글자 조각을 맞춘다. 업계 낱말 조각은 뺀다. */
export function overlapHits(text: string, idx: OverlapIndex, n = OVERLAP_N): OverlapHit[] {
  const out: OverlapHit[] = [];
  const seen = new Set<string>();
  // 숫자·자리표시(○·${…})를 건너뛴 조각은 안 만든다 — 「○○세부터 ○○세까지」가 「세부터세까지」로 붙는 가짜 겹침
  for (const line of text.split(/\r?\n/).flatMap((l) => l.split(/[0-9○$]+/).map((seg) => ({ seg, l })))) {
    const t = hangulOnly(line.seg);
    for (let i = 0; i + n <= t.length; i++) {
      const g = t.slice(i, i + n);
      if (seen.has(g) || isIndustry(g)) continue;
      const file = idx.origin.get(g);
      if (file) {
        seen.add(g);
        out.push({ gram: g, src: "원조", file, line: line.l.trim().slice(0, 80) });
        continue;
      }
      if (idx.namu.size && idx.namu.has(sha12(g))) {
        seen.add(g);
        out.push({ gram: g, src: "나무위키", line: line.l.trim().slice(0, 80) });
      }
    }
  }
  return out;
}
