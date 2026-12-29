// 사주 등급 결과지 → 명과학 주문서로 생년월일을 옮긴다(12/29). 주소에 싣지 않고 이 탭의 sessionStorage 에만 둔다(탭을 닫으면 사라진다).
export type MgPrefill = { name?: string | null; birthDate: string; birthTime?: string | null; timeUnknown: boolean; gender: "male" | "female"; calendar: "solar" | "lunar" };
const KEY = "mg_prefill";

export function saveMgPrefill(v: MgPrefill) {
  try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch { /* 저장이 막힌 브라우저 — 주문서에서 직접 적는다 */ }
}
export function readMgPrefill(): MgPrefill | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as MgPrefill | null;
    return v && /^\d{4}-\d{2}-\d{2}$/.test(v.birthDate) && (v.gender === "male" || v.gender === "female") ? v : null;
  } catch { return null; }
}
