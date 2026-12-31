"use client";

import Image from "next/image";
import { useEffect, useRef, type CSSProperties } from "react";
import { track } from "@/lib/analytics";
import { isKeptView } from "@/lib/saju-grade/free-keep";
import { MANGA_W, type MangaEl, type MangaEpisode, type MangaText } from "@/lib/saju/grade-manga/layout";
import { MANGA_SFX, sfxKey } from "@/lib/saju/grade-manga/sfx-manifest";
import wt from "./SajuGrade.module.css";
import styles from "./SajuGradeManga.module.css";
import { WtBubbleTail } from "./SajuGradeWtBubbleTail";

// 사주 등급 마음 구간 만화 한 편을 그린다(W41). 데이터는 lib/saju/grade-manga — manga2.py 와 같은 폭 360 기준 좌표다.
//  · 바탕 #0F0F12, 말풍선은 운영 웹툰 wtBubble(꼬리 WtBubbleTail), 여백 글은 wtGapCapsule — 운영 클래스를 그대로 쓴다.
//    그래서 풍선·캡슐 글자 크기는 운영 웹툰과 같다(--wt-u = 폭/390). 자리(위·왼쪽·오른쪽)만 만화 좌표(--mg-u = 폭/360).
//  · 칸은 기울기만(테두리 없음). 높이를 미리 잡아 그림이 늦게 와도 화면이 안 밀린다. 첫 칸만 바로 받고 나머지는 늦게(lazy).
//  · 효과음은 글자선 SVG(이미지, 상아색 + 어두운 테두리) — 새 글꼴을 안 받고, 화면 낭독에서 숨긴다.
//    풍선·여백 글은 진짜 글자, 읽는 순서 = 그리는 순서.
//  · 첫 칸을 본 때와 끝까지 본 때를 자체 기록(grade_manga_view · at=first|end)으로 남긴다. 메타로는 안 나간다(analytics.ts 매핑 없음).

const u = (v: number) => `calc(var(--mg-u) * ${+v.toFixed(3)})`;

function devLog(event: string, p: Record<string, unknown>) {
  if (typeof window !== "undefined" && (location.pathname.startsWith("/dev/") || ["localhost", "127.0.0.1"].includes(location.hostname))) {
    console.info(`[grade-manga] ${event}`, JSON.stringify(p)); // 로컬에선 track() 이 안 나간다 — 화면 검사용
  }
}

export function SajuGradeManga({ episode, ground }: { episode: MangaEpisode; ground: string }) {
  const firstRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const sent = new Set<string>();
    const fire = (at: "first" | "end") => {
      if (sent.has(at)) return;
      sent.add(at);
      if (isKeptView()) return; // 12/31 ① 다시 그린 무료 결과는 다시 세지 않는다
      const p = { slug: "saju-grade", ep: episode.key, at };
      devLog("grade_manga_view", p);
      track("grade_manga_view", p);
    };
    const observers: IntersectionObserver[] = [];
    const watch = (el: Element | null, at: "first" | "end", threshold: number) => {
      if (!el) return;
      const io = new IntersectionObserver(([e]) => {
        // 빨리 넘겨 지나친 경우(이미 화면 위로 올라감)도 본 것으로 센다
        const seen = threshold > 0 ? e.intersectionRatio >= threshold : e.isIntersecting;
        if (seen || e.boundingClientRect.bottom < 0) { fire(at); io.disconnect(); }
      }, { threshold });
      io.observe(el);
      observers.push(io);
    };
    watch(firstRef.current, "first", 0.5);
    watch(endRef.current, "end", 0);
    return () => observers.forEach(o => o.disconnect());
  }, [episode.key]);

  const firstCut = episode.els.findIndex(e => e.k === "cut");
  const text = (t: MangaText) => (typeof t === "string" ? t : ground);

  const render = (el: MangaEl, i: number) => {
    switch (el.k) {
      case "cut": {
        const [tl, tr, br, bl] = el.poly;
        const first = i === firstCut;
        const vw = Math.ceil((el.img.w / MANGA_W) * 100);
        return (
          <div key={i} ref={first ? firstRef : undefined} className={styles.cut} data-manga-cut={el.name} {...(first ? { "data-manga-first": "" } : {})}
            style={{ top: u(el.top), left: u(el.left), width: u(el.w), height: u(el.h),
              clipPath: `polygon(0 ${u(tl)}, 100% ${u(tr)}, 100% ${u(br)}, 0 ${u(bl)})` }}>
            <div className={styles.cutImg} style={{ left: u(el.img.left), top: u(el.img.top), width: u(el.img.w), height: u(el.img.h) }}>
              <Image src={el.src} alt="" fill sizes={`(max-width: 560px) ${vw}vw, ${Math.ceil(vw * 5.6)}px`}
                loading={first ? "eager" : "lazy"} style={el.filter ? { filter: el.filter } : undefined} />
            </div>
          </div>
        );
      }
      case "bub": {
        const tail = el.tail === "b" ? wt.wtBubbleTop : el.tail === "t" ? wt.wtBubbleBottom : "";
        const side = el.th === "r" ? wt.wtTailRight : wt.wtTailLeft;
        const pos: CSSProperties = el.l !== undefined ? { left: u(el.l) } : { right: u(el.r ?? 0) };
        return (
          <div key={i} className={`${wt.wtBubble} ${tail} ${el.tail ? side : ""}`} data-manga-bubble style={{ top: u(el.top), ...pos, zIndex: 5 }}>
            <p className={wt.wtBubbleText}>{el.lines.join("\n")}</p>
            {el.tail && <WtBubbleTail />}
          </div>
        );
      }
      case "sfx": {
        const art = MANGA_SFX[sfxKey(episode.key, el.text, el.fs)];
        if (!art) return null;
        return (
          // eslint-disable-next-line @next/next/no-img-element -- 글자선 SVG 는 이미지 최적화가 필요 없다
          <img key={i} className={styles.sfx} src={art.src} alt="" aria-hidden="true" loading="lazy" decoding="async" data-manga-sfx={el.text}
            style={{ top: u(el.top - art.py), left: u(el.left - art.px), width: u(art.w + 2 * art.px), height: u(art.h + 2 * art.py),
              transform: `rotate(${el.rot}deg)`, ...(el.op !== 1 ? { opacity: el.op } : {}) }} />
        );
      }
      case "caps":
        return (
          <div key={i} className={`${wt.wtGap} ${styles.caps}`} style={{ top: u(el.top), height: u(el.h) }}>
            {el.lines.map((t, j) => <p key={j} className={wt.wtGapCapsule} data-manga-caps>{text(t)}</p>)}
          </div>
        );
      case "focus":
        return (
          <i key={i} className={styles.focus} aria-hidden="true"
            style={{ top: u(el.top), height: u(el.h), opacity: el.o, ["--x" as string]: `${el.x}%` }} />
        );
    }
  };

  return (
    <div className={styles.mg} style={{ height: u(episode.height) }} data-grade-manga={episode.key}>
      {episode.els.map(render)}
      <div ref={endRef} className={styles.end} data-manga-end aria-hidden="true" />
    </div>
  );
}
