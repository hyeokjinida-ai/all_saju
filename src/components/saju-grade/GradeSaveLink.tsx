"use client";

// 결과지 맨 끝 「내 결과 저장해 두기」 — 지금 보고 있는 결과 주소를 복사한다.
// 비회원은 이 주소가 평생 다시 여는 열쇠다(메일이 안 갔거나 지웠을 때의 마지막 길).
import { useState } from "react";

export function GradeSaveLink() {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(window.location.href.split("#")[0]);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // 클립보드가 막힌 환경 — 주소창 주소를 그대로 쓰면 된다
        }
      }}
      style={{
        marginTop: 12, padding: "11px 26px", borderRadius: 999, border: "1.5px solid #D4A037",
        background: "transparent", color: "#F5C76B", fontWeight: 700, fontSize: 14,
      }}
    >
      {copied ? "주소를 복사했어요" : "내 결과 주소 복사해 두기"}
    </button>
  );
}
