// 12/31 형님 「고쳐」 ① — 무료 결과가 사라지지 않게.
// 결과가 뜬 기기에 짧게(6시간) 두고, 새로고침·앱 갔다 오기·결제 화면에서 뒤로 나오면 보던 무료 결과를 다시 그린다.
// 입력 중 새로고침은 이 탭(sessionStorage)에 적던 값을 30분 둔다.
//
// ⚠ 저장 이름을 일부러 따로 둔다. saju-grade-latest · saju-grade-result:<id> 는 「결제 단추를 누른 손님」 표시라
//   랜딩 선물 바의 「결제」(그 결과의 /pay 로)·/pay·/result 가 그 둘로 길을 고른다. 여기서 그 이름을 쓰면
//   결제 단추를 안 누른 손님도 그 길을 탄다. 이 파일은 그 둘을 읽지도 쓰지도 않는다(시험: test-grade-free-keep.mts).
//   할인(다시 온 손님 선물·나가기 쿠폰·가족 쿠폰)은 이 파일과 상관없이 지금 규칙 그대로 정해진다.
// ⚠ 가족 카드로 들어온 풀이(for=family)·데모는 두지도 꺼내지도 않는다.
// ⚠ 다시 그린 결과는 「무료 결과 봄」 같은 기록·픽셀을 다시 보내지 않는다(isKeptView).

import { isFamilyVisit } from "./family-visit";

export const FREE_KEEP_KEY = "saju-grade-free-keep";
export const FREE_DRAFT_KEY = "saju-grade-free-draft";
/** 하루 안쪽 — 같은 폰을 다른 사람이 집어 들었을 때 남의 결과가 오래 보이지 않게 */
export const FREE_KEEP_MS = 6 * 60 * 60 * 1000;
export const FREE_DRAFT_MS = 30 * 60 * 1000;

export type FreeForm = {
  name: string; birthDate: string; birthTime: string; timeUnknown: boolean;
  gender: "male" | "female" | ""; calendar: "solar" | "lunar" | "";
};
/** y = 마지막으로 보던 자리(화면을 떠날 때 적는다) — 다시 열면 거기서 이어 본다 */
export type FreeKeep = { v: 1; at: number; form: FreeForm; grade: unknown; pillars: unknown; chartRows: unknown; y?: number };
export type FreeDraft = { v: 1; at: number; form: FreeForm };

const keepOn = () => typeof window !== "undefined" && !isFamilyVisit();

function cleanForm(raw: unknown): FreeForm | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const birthDate = str(f.birthDate, 10);
  const birthTime = str(f.birthTime, 5);
  return {
    name: str(f.name, 40),
    birthDate: /^\d{4}-\d{2}-\d{2}$/.test(birthDate) ? birthDate : "",
    birthTime: /^\d{2}:\d{2}$/.test(birthTime) ? birthTime : "",
    timeUnknown: f.timeUnknown === true,
    gender: f.gender === "male" || f.gender === "female" ? f.gender : "",
    calendar: f.calendar === "solar" || f.calendar === "lunar" ? f.calendar : "",
  };
}

function readJson(store: Storage, key: string, maxAge: number, now: number): { at: number; o: Record<string, unknown> } | null {
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    const o = JSON.parse(raw) as Record<string, unknown>;
    const at = Number(o?.at);
    if (o?.v !== 1 || !Number.isFinite(at) || now - at > maxAge || at - now > 60_000) { store.removeItem(key); return null; }
    return { at, o };
  } catch {
    try { store.removeItem(key); } catch { /* noop */ }
    return null;
  }
}

/** 무료 결과가 뜨면 한 번 — 다시 그릴 값만(이름·생일·성별·달력 + 등급·명식·표). */
export function saveFreeKeep(k: { form: FreeForm; grade: unknown; pillars: unknown; chartRows: unknown }, now = Date.now()) {
  if (!keepOn() || !k.grade) return;
  const form = cleanForm(k.form);
  if (!form?.birthDate || !form.gender || !form.calendar) return;
  try {
    localStorage.setItem(FREE_KEEP_KEY, JSON.stringify({ v: 1, at: now, form, grade: k.grade, pillars: k.pillars ?? null, chartRows: k.chartRows ?? [] } satisfies FreeKeep));
    sessionStorage.removeItem(FREE_DRAFT_KEY);
  } catch { /* 저장소가 막히면 예전처럼 다시 입력 */ }
}

export function readFreeKeep(now = Date.now()): FreeKeep | null {
  if (!keepOn()) return null;
  const got = readJson(localStorage, FREE_KEEP_KEY, FREE_KEEP_MS, now);
  if (!got) return null;
  const form = cleanForm(got.o.form);
  if (!form?.birthDate || !form.gender || !form.calendar || !got.o.grade || typeof got.o.grade !== "object") {
    try { localStorage.removeItem(FREE_KEEP_KEY); } catch { /* noop */ }
    return null;
  }
  const y = Number(got.o.y);
  return { v: 1, at: got.at, form, grade: got.o.grade, pillars: got.o.pillars ?? null, chartRows: Array.isArray(got.o.chartRows) ? got.o.chartRows : [], y: Number.isFinite(y) && y > 0 ? Math.round(y) : 0 };
}

/** 결과를 보다 화면을 떠날 때(앱 전환·결제 화면으로) 보던 자리만 고쳐 적는다. 남겨 둔 시각(at)은 그대로 — 6시간이 늘지 않는다. */
export function markFreeKeepY(y: number) {
  if (!keepOn()) return;
  try {
    const raw = localStorage.getItem(FREE_KEEP_KEY);
    if (!raw) return;
    const o = JSON.parse(raw) as Record<string, unknown>;
    if (o?.v !== 1) return;
    localStorage.setItem(FREE_KEEP_KEY, JSON.stringify({ ...o, y: Math.max(0, Math.round(y)) }));
  } catch { /* noop */ }
}

/** 입력 창이 열려 있는 동안 — 적던 값(이 탭에만) */
export function saveFreeDraft(form: FreeForm, now = Date.now()) {
  if (!keepOn()) return;
  const f = cleanForm(form);
  if (!f || (!f.gender && !f.birthDate && !f.name)) return;
  try { sessionStorage.setItem(FREE_DRAFT_KEY, JSON.stringify({ v: 1, at: now, form: f } satisfies FreeDraft)); } catch { /* noop */ }
}

export function readFreeDraft(now = Date.now()): FreeDraft | null {
  if (!keepOn()) return null;
  const got = readJson(sessionStorage, FREE_DRAFT_KEY, FREE_DRAFT_MS, now);
  const form = got && cleanForm(got.o.form);
  return got && form ? { v: 1, at: got.at, form } : null;
}

export function clearFreeDraft() {
  try { sessionStorage.removeItem(FREE_DRAFT_KEY); } catch { /* noop */ }
}

/** 처음 열 때 무엇을 다시 그릴지 — 더 나중에 적던 입력이 있으면 입력 창, 아니면 결과, 둘 다 없으면 랜딩. */
export function pickFreeRestore(now = Date.now()): { kind: "result"; keep: FreeKeep } | { kind: "draft"; draft: FreeDraft } | null {
  const keep = readFreeKeep(now);
  const draft = readFreeDraft(now);
  if (draft && (!keep || draft.at > keep.at)) return { kind: "draft", draft };
  return keep ? { kind: "result", keep } : null;
}

/** 이어서 연 입력 창의 첫 칸 — 채운 데까지 건너뛴다(성별 → 생일 → 시간 → 이름). */
export function draftStartStep(f: FreeForm): number {
  if (!f.gender) return 1;
  if (!f.birthDate || !f.calendar) return 2;
  if (!f.timeUnknown && !f.birthTime) return 3;
  return 4;
}

// 다시 그린 결과인가 — 이 화면 수명 동안만. 결과 화면 안의 기록(무료 결과 봄·지점 닿음·웹툰 칸 봄)이 이것을 보고 다시 안 보낸다.
let keptView = false;
export const isKeptView = () => keptView;
export function setKeptView(on: boolean) { keptView = on; }
