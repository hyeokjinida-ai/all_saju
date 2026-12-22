import { DIRECT_PAY_LINE, EASY_PAY_LINE } from "@/lib/toss/easy-pay";

/**
 * 결제 버튼 바로 위 한 줄 — 「카카오페이·네이버페이·토스페이로 3초 결제」(W30).
 * 글은 꾸미지 않는다(표·카드·아이콘 없이 한 줄). 결만 화면 따라:
 *   grade     사주 등급 /pay(밝은 한지) — 도사 결: 명조 + 주홍 먹(#9E3B2E, 유료 결과지 도사 색)
 *   gradeDark 사주 등급 유료 결과 결제(/unlock, 어두운 바탕) — 명조 + 그 화면 금색(#E5C16C)
 *   ledger    귀신사주 결제(/checkout, 검정 바탕) — 장부 결: 명조 + 주묵 연한 빛(#E7A394, 귀신사주 --seal-light)
 */
const COLOR = { grade: "#9E3B2E", gradeDark: "#E5C16C", ledger: "#E7A394" } as const;

// 크기·색·아래 여백은 style 로 박는다 — 결제 바의 CSS 모듈(`.sticky p { font-size: 12px; color: … }` 등)이 이기지 않게.
// 위 여백은 놓아 둔다 — 귀신사주 결제(TossWidget)는 부모 space-y-4 가 위 16px 를 준다.
//
// W34 — mode="direct"(자체창): 「카카오페이·카드로 바로 결제」 + 카카오페이 공식 로고를 작게(PayMethods 와 같은 파일).
//   자체창에 실제로 뜨는 수단은 lib/toss/easy-pay.ts DIRECT_PAYS 주석 참고(운영 키로 확인 전이라 둘만).
export function EasyPayLine({ tone, gap = 8, mode = "widget" }: { tone: keyof typeof COLOR; gap?: number; mode?: "widget" | "direct" }) {
  return (
    <p
      data-pay-easyline={tone}
      data-pay-easyline-mode={mode}
      className="font-myeongjo"
      style={{ marginBottom: gap, color: COLOR[tone], fontSize: 14, fontWeight: 700, lineHeight: 1.4, letterSpacing: "-0.01em", textAlign: "center", wordBreak: "keep-all",
        ...(mode === "direct" ? { display: "flex", alignItems: "center", justifyContent: "center", gap: 6 } : {}) }}
    >
      {mode === "direct" && (
        // eslint-disable-next-line @next/next/no-img-element -- 3KB 공식 로고, 크기 고정
        <img src="/pay/kakaopay.png" alt="" width={39} height={16} style={{ display: "inline-block", flexShrink: 0 }} />
      )}
      {mode === "direct" ? DIRECT_PAY_LINE : EASY_PAY_LINE}
    </p>
  );
}
