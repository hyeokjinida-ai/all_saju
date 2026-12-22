"use client";

// 재물운 사주(saju-grade-wealth) 결제 뒤 대기 화면 — 도사가 재물운 8부 제목을 하나씩 체크한다(W28, 2026-12-22).
// 사주 등급 손님이 사는 추가 상품이라 사주 등급 대기 화면(GradeAnalyzingScreen)과 같은 결로 맞춘다:
// 먹빛 바닥 · 금 · 도사 컷 + 말풍선 · 가는 금색 진행 막대 · 부(部) 목록. 보라 공용 화면(AnalyzingScreen)은 쓰지 않는다.
// 「회원님」 대신 손님 이름, 이름이 없으면 「네」로 부른다(도사 반말).
// 재물운 본문은 규칙 기반이라(AI 호출 0회) 사주 등급보다 빨리 끝난다 — 부마다 2.5초, 마지막 부는 결과가 올 때까지 「쓰는 중」.
import { useEffect, useState } from "react";
import { WEALTH_TOC } from "@/lib/saju/wealth-toc";
import { artSrc } from "@/lib/saju-grade/paid/art";
import { objectJosa } from "@/lib/josa";

const STEP_MS = 2500;
/** 대기 화면 도사 컷 — 「도사가 장부의 빈 재(財) 칸을 손가락으로 짚는다」(새 컷 D19, 9장 돈 새는 습관 짝). */
const WEALTH_WAIT_ART = "new:D19";

export function WealthAnalyzingScreen({ dosa = "m", name }: { dosa?: "m" | "f"; name?: string | null }) {
  const [done, setDone] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setDone((d) => Math.min(d + 1, WEALTH_TOC.length - 1)), STEP_MS);
    return () => clearInterval(t);
  }, []);
  const who = name?.trim() || null;
  const title = WEALTH_TOC[done];
  return (
    <div style={{ minHeight: "100vh", background: "#0F0F12", color: "#F6EDD9" }} data-wealth-analyzing>
      <div style={{ maxWidth: 390, margin: "0 auto", paddingBottom: 40 }}>
        <div style={{ position: "relative" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={artSrc(WEALTH_WAIT_ART, dosa)} alt="" width={390} height={400} style={{ width: "100%", height: "auto", display: "block" }} />
          <div style={{ position: "absolute", inset: "auto 0 0 0", height: 160, background: "linear-gradient(transparent, #0F0F12)" }} />
          <div style={{ position: "absolute", left: 24, right: 24, bottom: 28, background: "#FFFDF7", color: "#111", border: "1.5px solid #1A1410",
            borderRadius: 17, padding: "12px 16px", fontWeight: 700, fontSize: 15, lineHeight: "23px", textAlign: "center" }} data-wealth-wait-say>
            {who ? `${who}, ` : ""}잠깐만 기다려.<br />네 재물운 8부를 지금 쓰고 있어.
          </div>
        </div>
        <p style={{ textAlign: "center", color: "#D4A037", fontSize: 11, letterSpacing: 2.4, marginTop: 18 }}>— 財 運 · 8 部 —</p>
        <p role="status" aria-live="polite" style={{ textAlign: "center", fontSize: 14, color: "#C9BFA9", marginTop: 8, padding: "0 16px", wordBreak: "keep-all" }}>
          도사가 {done + 1}부 「{title}」{objectJosa(title)} 쓰는 중…
        </p>
        <div style={{ height: 6, margin: "14px 24px 6px", background: "#241F1A", borderRadius: 3, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${Math.round(((done + 0.5) / WEALTH_TOC.length) * 100)}%`, background: "#D4A037", transition: "width .6s" }} />
        </div>
        <ol style={{ listStyle: "none", margin: "18px 20px 0", padding: 0, borderBottom: "1px solid #241F1A" }}>
          {WEALTH_TOC.map((t, i) => (
            <li key={t} style={{ display: "flex", gap: 10, alignItems: "baseline", padding: "7px 0", borderTop: "1px solid #241F1A",
              color: i < done ? "#F6EDD9" : i === done ? "#F5C76B" : "#8A7C66", fontSize: 13 }} data-wealth-wait-step={i < done ? "d" : i === done ? "c" : "todo"}>
              <span style={{ width: 18, flex: "none", color: i < done ? "#D4A037" : "#5c5246" }}>{i < done ? "✓" : i === done ? "…" : "·"}</span>
              <span style={{ width: 34, flex: "none", fontSize: 11, color: "#8A7C66" }}>{i + 1}부</span>
              <span>{t}</span>
            </li>
          ))}
        </ol>
        <p style={{ textAlign: "center", fontSize: 12, color: "#8A7C66", marginTop: 18 }}>
          창을 닫지 말고 잠시만 기다려 주세요.
        </p>
      </div>
    </div>
  );
}
