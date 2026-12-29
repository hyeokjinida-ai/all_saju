"use client";

// 명운록 명과학으로 가는 길 세 가지(12/29).
//   GradeMgPastCard — 사주 등급 유료 결과지 맨 끝(재물운 카드 다음). 손님 본인의 지나온 해 두 줄을 먼저 맞혀 보고(mg-past-teaser), 2027년 달은 가린다.
//                 누르면 생년월일을 이 탭에만 옮겨 두어(mg-prefill) 주문서가 채워진 채 열린다. placement grade-result-past.
//   GradeMgLine — 지나온 해를 못 세는 옛 결과지(분석값 없음)에만 쓰는 작은 한 줄.
//                 재물운 카드와 겨루지 않게 값·표지 없이 글 한 줄만(누르는 높이 44px 이상). placement grade-result-line.
//   GradeMgCard — 재물운 결과지(WealthResultScreen) 맨 끝의 큰 카드. placement wealth-result-end.
// 누르면 /products/myeonggwa 로만 간다 — 생일·성별·이름은 주소에 싣지 않는다(상품 화면 주문서에서 다시 적는다).
// 세는 법: 재물운 카드와 같은 track() — 화면에 절반 넘게 들어온 손님 mg_upsell_view · 누른 손님 mg_upsell_click (slug myeonggwa, placement 로 갈래).
//   두 이름은 메타 표준 이벤트 표(META_STANDARD)에 없어 메타로는 안 나가고 자체 기록(analytics_events)·Clarity 에만 남는다.
//   관리자 퍼널(사주 등급) 「결제 뒤」 칸이 placement 별로 본 사람·누른 사람을 센다(funnel-aggregate).
// 값은 config/myeonggwa.ts 표 그대로(입문 2권). 할인·마감·남은 수량 말은 넣지 않는다.

import Link from "next/link";
import { useEffect, useRef } from "react";
import { mgPack } from "@/config/myeonggwa";
import { track } from "@/lib/analytics";
import { saveMgPrefill, type MgPrefill } from "@/lib/mg-prefill";
import type { MgPastTeaser } from "@/lib/saju/mg-past-teaser";

const C = { ink: "#0F0F12", card: "#F6EDD9", text: "#2A2219", desc: "#64543E", gold: "#D4A037", goldHi: "#F5C76B", seal: "#9E3B2E", line: "#D5AC91" };
const SERIF = "var(--font-serif-kr), 'Noto Serif KR', serif";

/** 큰 카드 문구 초안 세 개 — 화면에는 첫째를 쓴다(바꾸려면 MG_CARD_COPY_PICK). 「자리」 낱말은 쓰지 않는다.
 *  (2번 몸글은 등급 결과지에 둘 때 쓴 말이라, 재물운 결과지에서 고르면 손볼 것) */
export const MG_CARD_COPY = [
  { head: ["지나온 해가 맞으면,", "앞으로 올 달도 보입니다"], body: "명과학은 지나온 해부터 맞혀 보고, 2027년 움직일 달과 멈출 달을 짚어 드립니다." },
  { head: ["올해는", "언제 움직이면 좋을까요?"], body: "사주 등급이 타고난 힘을 봤다면, 명과학은 그 힘이 열리는 달을 봅니다." },
  { head: ["돈 들어오는 달,", "사람 만나는 달은 따로 옵니다"], body: "명운록 명과학이 운마다 따로, 달까지 적어 드립니다." },
] as const;
const MG_CARD_COPY_PICK = 0;
const PACK = mgPack("mg-pack-2")!;
const ONE = mgPack("mg-pack-1")!;
const COVERS = ["mg-life", "mg-guard"];

/** 한 줄 링크 글 — 등급 결과지 끝 */
export const MG_LINE_TEXT = "지나온 해부터 맞혀 보기 — 명운록 명과학 →";

/** 화면에 절반 넘게 들어온 때 한 번 mg_upsell_view(맨 끝이라 열기만 하고 안 내려온 손님은 세지 않는다) */
function useViewOnce<T extends HTMLElement>(params: Parameters<typeof track>[1]) {
  const ref = useRef<T | null>(null);
  const seen = useRef(false);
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
  return ref;
}

export function GradeMgLine({ placement = "grade-result-line" }: { placement?: string }) {
  const params = { slug: "myeonggwa", placement };
  const ref = useViewOnce<HTMLElement>(params);
  return (
    <nav ref={ref} data-mg-upsell={placement} aria-label="명운록 명과학 보러 가기" style={{ margin: "22px 20px 0" }}>
      <Link href="/products/myeonggwa?n=1" prefetch={false} data-mg-upsell-go onClick={() => track("mg_upsell_click", params)}
        style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 48, padding: "6px 4px",
          borderTop: "1px solid rgba(212,160,55,.28)", borderBottom: "1px solid rgba(212,160,55,.28)",
          color: C.goldHi, fontFamily: SERIF, fontSize: 15, fontWeight: 700, lineHeight: "22px", textAlign: "center",
          textDecoration: "none", wordBreak: "keep-all" }}>
        {MG_LINE_TEXT}
      </Link>
    </nav>
  );
}

/** 가린 달 — 진짜 값이 아니라 아무 글자다(손님 달은 화면에 내려보내지 않는다) */
const HIDDEN_MONTH = "●●월";

export function GradeMgPastCard({ past, input, placement = "grade-result-past" }: { past: MgPastTeaser; input: MgPrefill; placement?: string }) {
  const params = { slug: "myeonggwa", placement, value: ONE.price, currency: "KRW" };
  const ref = useViewOnce<HTMLElement>(params);
  return (
    <section ref={ref} data-mg-upsell={placement} aria-label="명운록 명과학 이어서 보기"
      style={{ margin: "40px 20px 0", paddingTop: 28, borderTop: "1px solid #241F1A", textAlign: "center", wordBreak: "keep-all" }}>
      <p style={{ margin: 0, fontSize: 12, letterSpacing: "0.2em", color: C.gold, fontFamily: SERIF }}>— 命 課 · 명 과 학 —</p>
      <p style={{ position: "relative", margin: "14px auto 18px", maxWidth: 330, padding: "13px 16px", border: "1.5px solid #1A1410", borderRadius: 17,
        background: "#FFFDF7", color: "#111", fontSize: 17, lineHeight: "26px", fontWeight: 700 }}>
        가기 전에 하나만 더 맞혀 볼게.<br />지나온 해야. 맞나 봐.
        <span aria-hidden style={{ position: "absolute", left: "50%", bottom: -9, width: 14, height: 14, transform: "translateX(-50%) rotate(45deg)",
          background: "#FFFDF7", borderRight: "1.5px solid #1A1410", borderBottom: "1.5px solid #1A1410" }} />
      </p>
      <div style={{ background: C.card, borderRadius: 4, padding: 8, color: C.text }}>
        <div style={{ border: `1px solid ${C.gold}`, padding: "20px 16px" }}>
          {past.map((p, i) => (
            <div key={p.year} data-mg-past={p.year} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 0", textAlign: "left",
              borderTop: i ? `1px solid ${C.line}` : 0 }}>
              <p style={{ margin: 0, flex: "0 0 74px", fontFamily: SERIF, fontSize: 29, lineHeight: "32px", fontWeight: 800, color: C.seal }}>
                {p.year}<span style={{ display: "block", fontSize: 13, lineHeight: "18px", fontWeight: 600, color: C.desc }}>{p.age}세</span>
              </p>
              <p style={{ margin: 0, flex: 1, fontSize: 18, lineHeight: "27px", fontWeight: 700 }}>{p.line}
                <span style={{ display: "block", marginTop: 4, fontSize: 14, lineHeight: "20px", fontWeight: 500, color: C.desc }}>{p.why}</span></p>
            </div>
          ))}
          <p style={{ margin: "16px 0 0", paddingTop: 20, borderTop: `1px solid ${C.gold}`, fontFamily: SERIF, fontSize: 22, lineHeight: "32px", fontWeight: 800 }}>
            이게 맞았으면<br />2027년도 봐야지.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 14 }}>
            {["움직일 달", "멈출 달"].map((t) => (
              <div key={t} style={{ padding: "12px 4px", background: C.text, borderRadius: 4, color: C.goldHi }}>
                <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#F6EDD9" }}>{t}</p>
                <p aria-hidden style={{ margin: "4px 0 0", fontSize: 24, lineHeight: "32px", fontWeight: 800, filter: "blur(.32em)", userSelect: "none" }}>{HIDDEN_MONTH}</p>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 20 }}>
            {COVERS.map((s) => (
              // eslint-disable-next-line @next/next/no-img-element -- 상품 화면과 같은 권 표지
              <img key={s} src={`/products/myeonggwa/covers/${s}.webp`} alt="" width={60} height={60} loading="lazy" decoding="async"
                style={{ width: 60, height: 60, borderRadius: 2, boxShadow: "0 4px 10px rgba(0,0,0,.25)" }} />
            ))}
            <p style={{ margin: "0 0 0 6px", textAlign: "left", fontSize: 15, lineHeight: "20px", color: C.desc }}>한 권
              <b style={{ display: "block", fontFamily: SERIF, fontSize: 24, lineHeight: "32px", color: C.text }}>{ONE.price.toLocaleString("ko-KR")}원<span style={{ fontSize: 16 }}>부터</span></b></p>
          </div>
          <Link href="/products/myeonggwa?n=1" prefetch={false} data-mg-upsell-go onClick={() => { saveMgPrefill(input); track("mg_upsell_click", params); }}
            style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 56, marginTop: 16, background: C.seal, color: "#fff",
              borderRadius: 4, fontFamily: SERIF, fontSize: 18, fontWeight: 700, textDecoration: "none" }}>
            2027년 내 달 보러 가기 →
          </Link>
          <p style={{ margin: "10px 0 0", fontSize: 13, lineHeight: "20px", color: C.desc }}>생년월일 다시 안 넣어 · 7일 안에 전액 환불</p>
        </div>
      </div>
    </section>
  );
}

export function GradeMgCard({ placement = "wealth-result-end", top = 26 }: { placement?: string; top?: number }) {
  const copy = MG_CARD_COPY[MG_CARD_COPY_PICK];
  const params = { slug: "myeonggwa", placement, value: PACK.price, currency: "KRW", copy: MG_CARD_COPY_PICK + 1 };
  const ref = useViewOnce<HTMLElement>(params);

  return (
    <section ref={ref} data-mg-upsell={placement} aria-label="명운록 명과학 보러 가기"
      style={{ margin: `${top}px 20px 0`, background: C.card, borderRadius: 4, padding: 8, color: C.text }}>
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
        <Link href="/products/myeonggwa?n=1" prefetch={false} data-mg-upsell-go onClick={() => track("mg_upsell_click", params)}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 52, marginTop: 14, background: C.seal, color: "#fff",
            borderRadius: 4, fontFamily: SERIF, fontSize: 17, fontWeight: 700, textDecoration: "none" }}>
          내 지나온 해 보러 가기 →
        </Link>
      </div>
    </section>
  );
}
