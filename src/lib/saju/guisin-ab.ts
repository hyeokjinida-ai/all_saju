// =====================================================
// 귀신사주 무료 결과 끝 A/B (W24, 2026-12-22 형님 「ab 테스트 해보자」)
// =====================================================
// A = 원조식: 「그 정체가 뭐냐면—」 + 손님 귀신 그림을 어둡게 깔고 가운데 큰 「?」. 이름·한 줄·버릇 안 보임.
// B = 천기문식: 장면 넷(곁 기운 → 길목 → 한 줄 + 흐린 그림 → 이름 모자이크). 2차에서 만든다.
//
// · 판은 결과마다 정한다. 무료 결과는 저장 id 가 없어서, 결과를 정하는 입력(생일·시·성별·양음력)을 묶은
//   「결과 열쇠」의 md5 첫 바이트가 짝수면 A, 홀수면 B. 같은 결과는 늘 같은 판이고 저장 칸이 따로 필요 없다.
//   주문(saju_inputs)에 같은 입력이 남으므로 SQL 로도 판을 다시 셀 수 있다(D:\saju_paid_1222\guisin_ab_셈.sql).
// · 확인용 덮어쓰기: 주소에 ?gv=a / ?gv=b — 그 판으로 고정(기록에는 gvf=1 이 붙어 셈에서 뺀다).
// · 판 끄기: 아래 GUISIN_GV_MODE 한 줄(env 아님).
// · 손님 눈에는 「A/B」 「실험」이 어디에도 안 보인다.

export type GuisinGv = "a" | "b";

/** 판 끄기 — "split"(결과마다 50:50) · "a"(전부 원조식) · "b"(전부 천기문식). 1차(12/22)는 B 화면이 없어 전부 A. */
export const GUISIN_GV_MODE: "split" | "a" | "b" = "a";

/** 화면이 준비된 판. B(천기문식)는 2차에서 끼운다 — 준비 안 된 판은 ?gv= 로도 안 열리고 A로 내려앉는다. */
export const GUISIN_GV_READY: readonly GuisinGv[] = ["a"];

export type GuisinKeyInput = {
  birthDate: string;
  birthTime?: string | null;
  timeUnknown?: boolean | null;
  gender?: string | null;
  calendar?: string | null;
};

/** 결과 열쇠 — 「1994-06-01||female|solar」. SQL 은 saju_inputs 로 같은 문자열을 만든다(시각은 HH:MM, 모르면 빈칸). */
export function guisinResultKey(i: GuisinKeyInput): string {
  const time = i.timeUnknown || !i.birthTime ? "" : String(i.birthTime).slice(0, 5);
  return [i.birthDate, time, i.gender ?? "", i.calendar ?? "solar"].join("|");
}

/** md5 16진 문자열 → 판(첫 바이트 짝수 A · 홀수 B). SQL: get_byte(decode(md5(열쇠),'hex'),0) % 2 */
export function guisinGvFromMd5Hex(hex: string): GuisinGv {
  const b = parseInt(hex.slice(0, 2), 16);
  return Number.isFinite(b) && b % 2 === 1 ? "b" : "a";
}

const ready = (gv: GuisinGv): GuisinGv => (GUISIN_GV_READY.includes(gv) ? gv : "a");

/** 열쇠로 나온 판(hashGv)에 판 끄기 상수를 씌운다 */
export function assignGuisinGv(hashGv: GuisinGv): GuisinGv {
  return ready(GUISIN_GV_MODE === "split" ? hashGv : GUISIN_GV_MODE);
}

/** 주소 ?gv=a|b — 준비된 판만 받는다 */
export function readGuisinGvOverride(search: string | null | undefined): GuisinGv | null {
  try {
    const v = new URLSearchParams(search ?? "").get("gv")?.trim().toLowerCase();
    return v === "a" || v === "b" ? (GUISIN_GV_READY.includes(v) ? v : null) : null;
  } catch {
    return null;
  }
}

/** 화면에 쓸 판 — 덮어쓰기가 있으면 그것(forced) */
export function finalGuisinGv(assigned: GuisinGv | null | undefined, override: GuisinGv | null): { gv: GuisinGv; forced: boolean } {
  if (override) return { gv: override, forced: true };
  return { gv: ready(assigned ?? "a"), forced: false };
}
