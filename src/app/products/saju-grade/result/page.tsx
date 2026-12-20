"use client";
import Link from "next/link";
import { useEffect, useState, type ComponentProps } from "react";
import { SajuGradeUnlockEntry } from "@/components/products/SajuGradeUnlockEntry";

export default function SavedGradeResultPage() {
  const [saved, setSaved] = useState<ComponentProps<typeof SajuGradeUnlockEntry> | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const id = window.location.hash.slice(1) || localStorage.getItem("saju-grade-latest");
      const raw = id && localStorage.getItem(`saju-grade-result:${id}`);
      if (raw) setSaved(JSON.parse(raw));
    } catch { /* 잘못된/차단된 저장소에서 재입력 안내 */ }
    setReady(true);
  }, []);
  return saved ? <SajuGradeUnlockEntry {...saved} /> : <div className="p-8 text-[#F7F2E7]">
    <p>{ready ? "이 브라우저에 저장된 무료 결과가 없어요. 주문 확인 주소는 계속 사용할 수 있습니다." : "무료 결과를 불러오고 있어요…"}</p>
    <Link className="mt-6 block underline" href="/products/saju-grade/unlock">주문 확인으로 돌아가기</Link>
    <Link className="mt-6 block underline" href="/products/saju-grade">새로 사주 등급 확인하기</Link>
  </div>;
}
