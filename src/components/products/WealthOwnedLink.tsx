"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "./WealthUpsellCard.module.css";

// W63 — 같이 산 재물운 카드의 단추 자리. 등급 풀이가 먼저 열리고 재물운은 뒤에서 이어서 만든다.
// 재물운 id 가 아직 없으면 「지금 이어서 풀고 있어」를 보이고, 몇 초마다 /api/results/<등급>/also 에 물어
// 다 되면 그 자리에서 「재물운 보기」로 바뀐다. 2분이 지나도 없으면 「다시 열면 생겨」(복구 크론이 채운다).
const FIRST_MS = 1000;
const EVERY_MS = 2500;
const GIVE_UP_MS = 120_000;

export function WealthOwnedLink({ resultId, gradeResultId, waiting = false }: {
  /** 이미 아는 재물운 결과지 id */
  resultId?: string | null;
  /** 같은 주문의 등급 결과지 id — 있으면 재물운이 생길 때까지 묻는다 */
  gradeResultId?: string | null;
  /** 등급 풀이가 아직 안 나온 대기 화면 */
  waiting?: boolean;
}) {
  const [found, setFound] = useState<string | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const id = resultId ?? found;

  useEffect(() => {
    if (id || waiting || !gradeResultId) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const started = Date.now();
    const tick = async () => {
      try {
        const r = await fetch(`/api/results/${gradeResultId}/also`, { cache: "no-store" });
        if (r.ok) {
          const j = (await r.json()) as { wealthId?: unknown };
          if (!stop && typeof j.wealthId === "string") return setFound(j.wealthId);
        }
      } catch {
        /* 잠깐 끊김 — 다음 차례에 다시 묻는다 */
      }
      if (stop) return;
      if (Date.now() - started >= GIVE_UP_MS) return setGaveUp(true);
      timer = setTimeout(tick, EVERY_MS);
    };
    timer = setTimeout(tick, FIRST_MS);
    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
    };
  }, [id, waiting, gradeResultId]);

  if (id) {
    return (
      <Link href={`/results/${id}`} className={styles.cta} data-wealth-open style={{ textDecoration: "none" }}>
        재물운 보기 →
      </Link>
    );
  }
  const live = !waiting && !!gradeResultId && !gaveUp;
  return (
    <p className={styles.star} data-wealth-making={waiting ? "wait" : live ? "live" : "later"} aria-live="polite">
      {waiting
        ? "등급 풀이가 나오면 바로 이어서 열려."
        : live
          ? "지금 이어서 풀고 있어. 다 되면 여기에 [재물운 보기]가 생겨."
          : "재물운 8부를 마무리하는 중이야. 조금 뒤 이 화면을 다시 열면 [재물운 보기]가 생겨."}
    </p>
  );
}
