"use client";

// 사주 등급 결제 직후 대기 화면 — 도사가 15장 제목을 하나씩 써 내려가며 체크한다.
// 실제 생성은 6갈래 병렬이라 장이 순서대로 끝나지는 않는다. 화면의 체크는 「기다리는 동안 무엇을 받는지」
// 보여 주는 진행 표시다(시험 생성 실측 54~64초 → 장마다 4초, 마지막 장은 결과가 올 때까지 「쓰는 중」).
import { useEffect, useState } from "react";
import { CHAPTER_PLANS, PART_TITLES } from "@/lib/saju-grade/paid/outline";
import { artSrc, HERO_ART } from "@/lib/saju-grade/paid/art";
import { objectJosa } from "@/lib/josa";

const STEP_MS = 4000;

export function GradeAnalyzingScreen({ dosa = "m", name }: { dosa?: "m" | "f"; name?: string | null }) {
  const [done, setDone] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setDone((d) => Math.min(d + 1, CHAPTER_PLANS.length - 1)), STEP_MS);
    return () => clearInterval(t);
  }, []);
  const current = CHAPTER_PLANS[done];
  return (
    <div style={{ minHeight: "100vh", background: "#0F0F12", color: "#F6EDD9" }} data-grade-analyzing>
      <div style={{ maxWidth: 390, margin: "0 auto", paddingBottom: 40 }}>
        <div style={{ position: "relative" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={artSrc(HERO_ART, dosa)} alt="" width={390} height={488} style={{ width: "100%", height: "auto", display: "block" }} />
          <div style={{ position: "absolute", inset: "auto 0 0 0", height: 160, background: "linear-gradient(transparent, #0F0F12)" }} />
          <div style={{ position: "absolute", left: 24, right: 24, bottom: 28, background: "#FFFDF7", color: "#111", border: "1.5px solid #1A1410",
            borderRadius: 17, padding: "12px 16px", fontWeight: 700, fontSize: 15, lineHeight: "23px", textAlign: "center" }}>
            {name ? `${name}, ` : ""}잠깐만 기다려.<br />네 사주 15장을 지금 쓰고 있어.
          </div>
        </div>
        <p style={{ textAlign: "center", color: "#D4A037", fontSize: 11, letterSpacing: 2.4, marginTop: 18 }}>— 全 書 · 5 部 15 章 —</p>
        <p role="status" aria-live="polite" style={{ textAlign: "center", fontSize: 14, color: "#C9BFA9", marginTop: 8 }}>
          도사가 {current.no}장 「{current.title}」{objectJosa(current.title)} 쓰는 중…
        </p>
        <div style={{ height: 6, margin: "14px 24px 6px", background: "#241F1A", borderRadius: 3, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${Math.round(((done + 0.5) / CHAPTER_PLANS.length) * 100)}%`, background: "#D4A037", transition: "width .6s" }} />
        </div>
        <ol style={{ listStyle: "none", margin: "18px 20px 0", padding: 0 }}>
          {CHAPTER_PLANS.map((c, i) => (
            <li key={c.no} style={{ display: "flex", gap: 10, alignItems: "baseline", padding: "6px 0", borderTop: c.no % 3 === 1 ? "1px solid #241F1A" : "none",
              color: i < done ? "#F6EDD9" : i === done ? "#F5C76B" : "#8A7C66", fontSize: 13 }}>
              <span style={{ width: 18, flex: "none", color: i < done ? "#D4A037" : "#5c5246" }}>{i < done ? "✓" : i === done ? "…" : "·"}</span>
              <span style={{ width: 34, flex: "none", fontSize: 11, color: "#8A7C66" }}>{c.no % 3 === 1 ? `${c.part}부` : ""}</span>
              <span>{c.no}. {c.title}{c.star ? " ★" : ""}</span>
            </li>
          ))}
        </ol>
        <p style={{ textAlign: "center", fontSize: 12, color: "#8A7C66", marginTop: 18 }}>
          {PART_TITLES.join(" · ")}<br />창을 닫지 말고 잠시만 기다려 주세요(1분 안팎).
        </p>
      </div>
    </div>
  );
}
