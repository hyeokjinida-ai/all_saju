"use client";

// 명운록 · 명과학 운명 기록 상품 페이지(12/28) — v1.6 상품 페이지 그림 그대로.
// 위쪽(대표 그림 → 상품명 → 체크 줄 → 몇 권 → 어떤 운 → 「명운록 받기」)과 값 카드·자주 묻는 질문은 코드, 긴 설명은 그림(mg-content.ts).
// 단추(위·아래 고정 띠·값 카드)를 누르면 주문서(MgOrderSheet) 한 화면 → 토스 결제창 → /checkout/success(기존 길).
// 자체 기록은 상품 이름 "myeonggwa"(funnel-points.ts MG_FUNNEL_SLUG) — 방문 · 단추 · 입력 · 결제 단계.

import { useCallback, useEffect, useRef, useState } from "react";
import { MG_PACKS, MG_VOLUMES, mgListPrice, mgPack, type MgPackSlug, type MgVolumeKey } from "@/config/myeonggwa";
import { MG_FUNNEL_SLUG } from "@/lib/funnel-points";
import { fromAdClick, funnel, loadTiming } from "@/lib/funnel-track";
import { ProductViewBeacon } from "@/components/analytics/ProductViewBeacon";
import { readPaidReturn } from "@/lib/paid-return";
import { MG_CHECKS, MG_DEFAULT_PICKS, MG_HERO, MG_SLICES_BEFORE, MG_SLICE_END, type MgSlice } from "./mg-content";
import { MgPackSections, MgFaq } from "./MgPackSections";
import { MgOrderSheet } from "./MgOrderSheet";
import { MgSample } from "./MgSample";
import styles from "./MgProductPage.module.css";

export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
/** 한 권에 드는 값(작업서: 16,633원처럼 원 아래는 버림) */
export const perVolume = (price: number, count: number) => Math.floor(price / count);

export type StartAt = "top" | "bar" | "pack";

/** startOne — 결과지 카드(「한 권 30,000원부터」)에서 온 손님은 한 권이 골라진 채로 연다. 본 값과 첫 화면 값이 같아야 한다. */
export function MgProductPage({ packIds, directPay, startOne = false }: { packIds: Record<string, string>; directPay: boolean; startOne?: boolean }) {
  const [packSlug, setPackSlug] = useState<MgPackSlug>(startOne ? "mg-pack-1" : "mg-pack-2");
  const [picks, setPicks] = useState<MgVolumeKey[]>(startOne ? MG_DEFAULT_PICKS.slice(0, 1) : MG_DEFAULT_PICKS);
  const [pickMsg, setPickMsg] = useState("");
  const [sheet, setSheet] = useState(false);
  const pickRef = useRef<HTMLElement | null>(null);
  const packsRef = useRef<HTMLElement | null>(null);
  const pack = mgPack(packSlug)!;
  const needPick = pack.count < MG_VOLUMES.length;
  const chosen: MgVolumeKey[] = needPick ? picks : MG_VOLUMES.map((v) => v.key);

  // 방문 한 건(자체 DB 만 — 메타·Clarity 로는 안 나간다)
  useEffect(() => { funnel("funnel_land", MG_FUNNEL_SLUG, { fb: fromAdClick(), ...loadTiming() }); }, []);
  // 이 휴대폰으로 받은 명운록이 있으면 맨 위 한 줄(결제 뒤 화면이 묶음 slug 로 남겨 둔 길 — PaidReturnBar 와 같은 저장소)
  const [paidHref, setPaidHref] = useState<string | null>(null);
  useEffect(() => { setPaidHref(MG_PACKS.map((p) => readPaidReturn(p.slug)).find(Boolean) ?? null); }, []);

  const choosePack = useCallback((slug: MgPackSlug) => {
    const next = mgPack(slug)!;
    setPackSlug(slug);
    setPickMsg("");
    // 권수만큼만: 줄이면 앞에서부터 남기고, 2권으로 돌아오면 비어 있을 때만 기본(평생운+액운)
    setPicks((cur) => {
      if (next.count >= MG_VOLUMES.length) return cur;
      const kept = cur.slice(0, next.count);
      if (!kept.length) return MG_DEFAULT_PICKS.slice(0, next.count);
      return kept;
    });
  }, []);

  function togglePick(key: MgVolumeKey) {
    setPickMsg("");
    setPicks((cur) => {
      if (cur.includes(key)) return cur.filter((k) => k !== key);
      if (pack.count === 1) return [key]; // 한 권은 바꿔 고르기
      if (cur.length >= pack.count) {
        setPickMsg(`이미 ${pack.count}가지를 고르셨어요. 하나를 빼고 고르세요.`);
        return cur;
      }
      return [...cur, key];
    });
  }

  function start(at: StartAt) {
    funnel("funnel_start", MG_FUNNEL_SLUG, { at, n: pack.count });
    if (needPick && picks.length !== pack.count) {
      const left = pack.count - picks.length;
      setPickMsg(`받을 운을 ${left}가지 더 골라 주세요.`);
      funnel("funnel_block", MG_FUNNEL_SLUG, { field: "pick", code: "short", n: pack.count });
      pickRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    setSheet(true);
    funnel("funnel_step", MG_FUNNEL_SLUG, { n: 1, name: "form", t: 0 });
  }

  /** 값 카드에서 묶음을 누름 — 10권은 바로 주문서, 나머지는 위 「어떤 운」으로 올라가 고르게 한다 */
  function pickFromCard(slug: MgPackSlug) {
    choosePack(slug);
    const next = mgPack(slug)!;
    if (next.count >= MG_VOLUMES.length) {
      funnel("funnel_start", MG_FUNNEL_SLUG, { at: "pack", n: next.count });
      setSheet(true);
      funnel("funnel_step", MG_FUNNEL_SLUG, { n: 1, name: "form", t: 0 });
      return;
    }
    window.setTimeout(() => (pickRef.current ?? packsRef.current)?.scrollIntoView({ block: "start", behavior: "smooth" }), 30);
  }

  const summary = needPick ? chosen.join(", ") : "열 가지 운 모두";

  return (
    <div className={styles.page} data-mg-page>
      {/* 게이트 없는 화면이라 페이지 열림 = 상품 열람(메타 ViewContent · 자체 기록 product_view) */}
      <ProductViewBeacon slug={MG_FUNNEL_SLUG} />
      {paidHref && <a href={paidHref} className={styles.paidReturn} data-paid-return>받으신 명운록이 있어요 · 이어서 보기 →</a>}
      <Slice slice={MG_HERO} eager />

      {/* 지나온 해 맞혀 보기 — 실제 풀이 견본(12/29) */}
      <MgSample />

      {/* 상품명 · 체크 줄 */}
      <section className={styles.info} aria-labelledby="mg-title">
        <h1 id="mg-title" className={`font-serif-kr ${styles.title}`}>명운록 · 명과학 운명 기록</h1>
        <ul className={styles.checks}>
          {MG_CHECKS.map(([a, b, c]) => (
            <li key={b}><span className={styles.tick} aria-hidden>✓</span><span>{a}<b>{b}</b>{c}</span></li>
          ))}
        </ul>
        <div className={styles.advice}>
          <p>그릇(녹명)을 모르고는 길흉과 때를 바로 읽을 수 없습니다.<br />어떤 운을 고르시든,</p>
          <p className={styles.adviceStrong}>「평생운」과 「액운」을 함께 넣어 두시길 권합니다.</p>
        </div>
      </section>

      {/* 몇 권 */}
      <section ref={packsRef} className={styles.packs} aria-labelledby="mg-packs" data-mg-packs>
        <h2 id="mg-packs" className={`font-serif-kr ${styles.h2}`}>몇 권을 받으시겠어요?</h2>
        <p className={styles.sub}>한 권은 운 한 가지를 풀어 쓴 글입니다. 책이 배송되지 않고 휴대폰으로 봅니다.</p>
        <div role="radiogroup" aria-labelledby="mg-packs" className={styles.packList}>
          {MG_PACKS.map((p) => {
            const on = p.slug === packSlug;
            const list = mgListPrice(p.count);
            return (
              <button key={p.slug} type="button" role="radio" aria-checked={on} data-mg-pack={p.slug}
                className={`${styles.packCard} ${on ? styles.packOn : ""}`} onClick={() => choosePack(p.slug)}>
                <span className={`font-serif-kr ${styles.packName}`}>
                  {p.best && <span className={styles.bestTag}>대표</span>}{p.name}
                </span>
                <span className={styles.packPriceRow}>
                  <span className={`font-serif-kr ${styles.packPrice}`}>{won(p.price)}</span>
                  {p.count > 1 && <s className={styles.packList_}>{won(list)}</s>}
                </span>
                <span className={styles.packPer}>{p.count > 1 ? `한 권에 ${won(perVolume(p.price, p.count))}` : "운 한 가지"}</span>
                {on && <span className={styles.packCheck} aria-hidden>✓</span>}
              </button>
            );
          })}
        </div>
      </section>

      {/* 어떤 운 — 10권이면 안 보인다 */}
      {needPick && (
        <section ref={pickRef} className={styles.pick} aria-labelledby="mg-pick" data-mg-pick>
          <h2 id="mg-pick" className={`font-serif-kr ${styles.h2}`}>
            어떤 운을 받으시겠어요? <span className={styles.pickCount}>({pack.count}가지 고르기)</span>
          </h2>
          <p className={styles.pickHint}>받고 싶은 운 {pack.count}가지를 고르세요.</p>
          <div className={styles.pickGrid} role="group" aria-label={`받을 운 ${pack.count}가지`}>
            {MG_VOLUMES.map((v) => {
              const on = picks.includes(v.key);
              return (
                <button key={v.key} type="button" aria-pressed={on} data-mg-vol={v.key}
                  className={`${styles.pickBtn} ${on ? styles.pickOn : ""}`} onClick={() => togglePick(v.key)}>
                  <span className={styles.box} aria-hidden>{on ? "✓" : ""}</span>{v.key}
                </button>
              );
            })}
          </div>
          {pickMsg && <p role="alert" className={styles.pickMsg} data-mg-pick-msg>{pickMsg}</p>}
        </section>
      )}

      <section className={styles.total} aria-label="고른 구성">
        <div className={styles.totalRow}>
          <span>{pack.name}{needPick && chosen.length ? ` · ${summary}` : !needPick ? ` · ${summary}` : ""}</span>
          <b className="font-serif-kr">= {won(pack.price)}</b>
        </div>
        <p className={styles.note}>※ 생년월일은 다음 화면에서 적습니다.</p>
        <button type="button" className={`font-serif-kr ${styles.cta}`} onClick={() => start("top")} data-mg-cta="top">명운록 받기</button>
      </section>

      <div className={styles.slices}>
        {MG_SLICES_BEFORE.map((s) => <Slice key={s.src} slice={s} />)}
      </div>

      <MgPackSections onPick={pickFromCard} />
      <MgFaq />
      <div className={styles.slices}><Slice slice={MG_SLICE_END} /></div>
      <div className={styles.barSpace} aria-hidden />

      {/* 아래 고정 띠 — 같은 단추 */}
      {!sheet && (
        <div className={styles.bar} data-mg-bar>
          <span className={`font-serif-kr ${styles.barSeal}`} aria-hidden>命</span>
          <span className={styles.barText}>
            <span className={styles.barName}>{pack.name}</span>
            <span className={`font-serif-kr ${styles.barPrice}`}>{won(pack.price)}</span>
          </span>
          <button type="button" className={`font-serif-kr ${styles.barBtn}`} onClick={() => start("bar")} data-mg-cta="bar">명운록 받기</button>
        </div>
      )}

      {sheet && (
        <MgOrderSheet
          pack={pack}
          chosen={chosen}
          packId={packIds[pack.slug] ?? null}
          directPay={directPay}
          onClose={(how) => { setSheet(false); funnel("funnel_close", MG_FUNNEL_SLUG, { n: 1, how }); }}
          onChangePack={() => { setSheet(false); funnel("funnel_close", MG_FUNNEL_SLUG, { n: 1, how: "change" }); window.setTimeout(() => packsRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }), 30); }}
        />
      )}
    </div>
  );
}

/** 긴 설명 그림 한 장 — 폭 100% · 높이는 원래 비율. 첫 그림만 바로, 나머지는 화면 가까이 오면 받는다. */
function Slice({ slice, eager = false }: { slice: MgSlice; eager?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 폭 1000 webp 를 그대로(잘라 만든 그림 · 이어 붙인 티 없게 block)
    <img className={styles.slice} src={slice.src} width={slice.w} height={slice.h} alt={slice.alt}
      loading={eager ? "eager" : "lazy"} decoding={eager ? "sync" : "async"} {...(eager ? { fetchPriority: "high" as const } : {})} />
  );
}
