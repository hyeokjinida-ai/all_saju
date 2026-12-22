// 유료 결과지 가운데 재물운 카드(W29) — 돈 이야기 장(4장 돈이 열리는 해 · 5장 조심할 해) 바로 뒤에 한 번 더 건다.
// 결과지 끝(편지 다음)에만 있으면 손님이 거기까지 안 읽는다(유료 결과지는 훑어 읽힌다).
//
// 결과 화면이 넘긴 끝 카드(upsell)를 그대로 복제해 자리 이름·크기만 바꾼다 — 명식·이메일·손님 값은 끝 카드와 같다.
// GradePaidResult 의 props 를 늘리지 않으려는 것(W26 이 같은 파일 머리를 고치는 중, 12/22).
import { cloneElement, isValidElement, type ReactNode } from "react";

/** 이 장 바로 뒤에 붙는다 — 2부(돈이 열리는 시기) 돈 장 4·5 다음. */
export const MID_UPSELL_AFTER_CHAPTER = 5;

export function GradeMidUpsell({ upsell }: { upsell?: ReactNode }) {
  if (!isValidElement<{ placement?: string; variant?: string }>(upsell)) return null;
  return (
    <div data-grade-upsell="mid" style={{ padding: "0 20px", background: "#0F0F12" }}>
      {cloneElement(upsell, { placement: "grade-result-mid", variant: "mid" })}
    </div>
  );
}
