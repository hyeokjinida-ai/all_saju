"use client";

// 사주 등급 유료 결과지 맨 끝 — 명운록 명과학으로 가는 카드 하나(12/29).
// 재물운 카드(WealthUpsellCard) 다음, 바닥글 앞(GradePaidResult 의 crossSell 칸). 재물운 카드의 값·글·동작은 건드리지 않는다.
// 누르면 /products/myeonggwa 로만 간다 — 생일·성별·이름은 주소에 싣지 않는다(상품 화면 주문서에서 다시 적는다).
// 세는 법: 재물운 카드와 같은 track() — 카드가 화면에 들어온 손님 mg_upsell_view · 누른 손님 mg_upsell_click (slug myeonggwa).
//   두 이름은 메타 표준 이벤트 표(META_STANDARD)에 없어 메타로는 안 나가고 자체 기록(analytics_events)·Clarity 에만 남는다.
// 값은 config/myeonggwa.ts 표 그대로(입문 2권). 할인·마감·남은 수량 말은 넣지 않는다.

import Link from "next/link";
import { useEffect, useRef } from "react";
import { mgPack } from "@/config/myeonggwa";
import { track } from "@/lib/analytics";

const C = { ink: "#0F0F12", card: "#F6EDD9", text: "#2A2219", desc: "#64543E", gold: "#D4A037", goldHi: "#F5C76B", seal: "#9E3B2E", line: "#D5AC91" };
const SERIF = "var(--font-serif-kr), 'Noto Serif KR', serif";

/** 문구 초안 세 개 — 화면에는 첫째를 쓴다(바꾸려면 MG_CARD_COPY_PICK). 「자리」 낱말은 쓰지 않는다. */
export const MG_CARD_COPY = [
  { head: ["지나온 해가 맞으면,", "앞으로 올 달도 보입니다"], body: "명과학은 지나온 해부터 맞혀 보고, 2027년 움직일 달과 멈출 달을 짚어 드립니다." },
  { head: ["올해는", "언제 움직이면 좋을까요?"], body: "사주 등급이 타고난 힘을 봤다면, 명과학은 그 힘이 열리는 달을 봅니다." },
  { head: ["돈 들어오는 달,", "사람 만나는 달은 따로 옵니다"], body: "명운록 명과학이 운마다 따로, 달까지 적어 드립니다." },
] as const;
const MG_CARD_COPY_PICK = 0;
const PACK = mgPack("mg-pack-2")!;
const COVERS = ["mg-life", "mg-guard"];

export function GradeMgCard({ placement = "grade-result-end" }: { placement?: string }) {
  const ref = useRef<HTMLElement | null>(null);
  const seen = useRef(false);
  const copy = MG_CARD_COPY[MG_CARD_COPY_PICK];
  const params = { slug: "myeonggwa", placement, value: PACK.price, currency: "KRW", copy: MG_CARD_COPY_PICK + 1 };

  // 본 사람 = 카드가 화면에 절반 넘게 들어온 때 한 번(결과지 맨 끝이라 열기만 하고 안 내려온 손님은 세지 않는다)
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      if (seen.current || !entries.some((e) => e.isIntersecting)) return;
      seen.current = true;
      track("mg_upsell_view", params);
      io.disconnect();
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 한 번만
  }, []);

  return (
    <section ref={ref} data-mg-upsell={placement} aria-label="명운록 명과학 보러 가기"
      style={{ margin: "26px 20px 0", background: C.card, borderRadius: 4, padding: 8, color: C.text }}>
      <div style={{ border: `1px solid ${C.gold}`, padding: "22px 18px 20px", textAlign: "center" }}>
        <p style={{ margin: 0, fontSize: 11, letterSpacing: 2, color: C.gold, fontFamily: SERIF }}>— 命 課 · 명과학 —</p>
        <h2 style={{ margin: "10px 0 0", fontFamily: SERIF, fontSize: 21, lineHeight: "31px", fontWeight: 700, wordBreak: "keep-all" }}>
          {copy.head[0]}<br />{copy.head[1]}
        </h2>
        <p style={{ margin: "10px 0 0", fontSize: 15, lineHeight: "24px", color: C.desc, wordBreak: "keep-all" }}>{copy.body}</p>
        <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 16 }}>
          {COVERS.map((s) => (
            // eslint-disable-next-line @next/next/no-img-element -- 상품 화면과 같은 권 표지
            <img key={s} src={`/products/myeonggwa/covers/${s}.webp`} alt="" width={88} height={88} loading="lazy" decoding="async"
              style={{ width: 88, height: 88, borderRadius: 2, boxShadow: "0 4px 10px rgba(0,0,0,.25)" }} />
          ))}
        </div>
        <p style={{ margin: "14px 0 0", fontSize: 14, color: C.desc }}>{PACK.name} · 평생운 + 액운</p>
        <p style={{ margin: "2px 0 0", fontFamily: SERIF, fontSize: 26, fontWeight: 700, color: C.seal }}>{PACK.price.toLocaleString("ko-KR")}원</p>
        <Link href="/products/myeonggwa" prefetch={false} data-mg-upsell-go onClick={() => track("mg_upsell_click", params)}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 52, marginTop: 14, background: C.seal, color: "#fff",
            borderRadius: 4, fontFamily: SERIF, fontSize: 17, fontWeight: 700, textDecoration: "none" }}>
          명운록 보러 가기 →
        </Link>
      </div>
    </section>
  );
}
