"use client";

import { useState } from "react";
import styles from "./WealthResult.module.css";

/** 결과 주소 복사 — 비회원은 이 주소가 다른 기기에서 다시 여는 유일한 열쇠다. */
export function WealthResultCopyLink() {
  const [copied, setCopied] = useState<"idle" | "done" | "fail">("idle");
  return (
    <>
      <button
        type="button"
        className={styles.copy}
        data-wealth-copy-link
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied("done");
          } catch {
            setCopied("fail");
          }
        }}
      >
        {copied === "done" ? "주소를 복사했어요" : "내 결과 주소 복사하기"}
      </button>
      <p className={styles.copyNote}>
        {copied === "fail"
          ? "복사가 막혀 있어요. 주소창의 주소를 직접 저장해 주세요."
          : "이 주소만 있으면 다른 휴대폰·PC에서도 그대로 열려요."}
      </p>
    </>
  );
}
