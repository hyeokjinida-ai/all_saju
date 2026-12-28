// 명과학 상품 페이지 — 값 카드(한 권씩 · 여러 권 묶음 · 정본 10권 · 6권 · 2권 · 열 가지 운)와 자주 묻는 질문.
// v1.6 그림의 같은 자리를 코드로 다시 그린 것(값은 config/myeonggwa.ts). 궁합 · 전집 11권 · 「먼저 집필 받기」 · 한 권 더하기 값은 이번에 안 판다.

import { MG_PACKS, MG_VOLUMES, mgListPrice, mgPack, type MgPackSlug } from "@/config/myeonggwa";
import { MG_FAQ, MG_LATTICE, MG_PACK_COVER, mgCover } from "./mg-content";
import styles from "./MgProductPage.module.css";

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const per = (price: number, count: number) => Math.floor(price / count);
const off = (price: number, count: number) => Math.round((1 - price / mgListPrice(count)) * 100);

const PACK_DESC: Partial<Record<MgPackSlug, string>> = {
  "mg-pack-6": "열 가지 운 가운데 여섯 가지를 골라 받습니다",
  "mg-pack-2": "처음이라면 고른 두 가지 운으로 시작하세요",
};

function Lattice() {
  // eslint-disable-next-line @next/next/no-img-element -- v1.6 그림의 금빛 창살 띠 그대로
  return <img className={styles.lattice} src={MG_LATTICE.src} width={MG_LATTICE.w} height={MG_LATTICE.h} alt="" aria-hidden loading="lazy" decoding="async" />;
}

export function MgPackSections({ onPick }: { onPick: (slug: MgPackSlug) => void }) {
  const ten = mgPack("mg-pack-10")!;
  const one = mgPack("mg-pack-1")!;
  const rest = MG_PACKS.filter((p) => p.count > 1 && p.count < MG_VOLUMES.length);
  const fan = ["mg-love", "mg-life", "mg-money"];
  return (
    <section className={styles.dark} aria-label="구성과 값">
      {/* 한 권씩 받기 */}
      <div className={styles.darkHead}>
        <h2 className={`font-serif-kr ${styles.goldTitle}`}>한 권씩 받기</h2>
        <span className={styles.darkHeadSub}>한 권 = 운 한 가지</span>
      </div>
      <button type="button" className={`${styles.frame} ${styles.oneCard}`} onClick={() => onPick(one.slug)} data-mg-card={one.slug}>
        <span className={styles.fan} aria-hidden>
          {fan.map((s, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={s} src={mgCover(s)} alt="" width={600} height={600} loading="lazy" decoding="async" className={styles[`fan${i}` as "fan0"]} />
          ))}
        </span>
        <span className={styles.oneText}>
          <span className={styles.oneName}>운 한 가지</span>
          <span className={`font-serif-kr ${styles.goldPrice}`}>{won(one.price)}</span>
          <span className={styles.oneSub}>열 가지 운 중 하나를 한 권으로</span>
        </span>
      </button>

      {/* 여러 권을 묶어 받기 */}
      <h2 className={`font-serif-kr ${styles.goldTitle} ${styles.bundleTitle}`}>여러 권을 묶어 받기</h2>
      <Lattice />
      <p className={styles.bundleText}>
        그릇(녹명)을 모르고는 길흉과 때를 바로 읽을 수 없습니다.<br />어떤 운을 고르시든,<br />
        <b>「평생운」과 「액운」을 함께 넣어 두시길 권합니다.</b>
      </p>
      <Lattice />

      {/* 정본 10권 */}
      <div className={`${styles.frame} ${styles.tenCard}`}>
        <span className={styles.tenBadge}>대표 구성</span>
        <h3 className={`font-serif-kr ${styles.tenName}`}>{ten.name}</h3>
        <p className={styles.tenDesc}>열 가지 운을 한 질로 엮었습니다.<br />그릇·길흉·때를 서로 맞대어 보고<br />달마다 무엇을 할지까지 적습니다.</p>
        <div className={styles.tenGrid}>
          {MG_VOLUMES.map((v) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={v.slug} src={mgCover(v.slug)} alt={v.key} width={600} height={600} loading="lazy" decoding="async" />
          ))}
        </div>
        <div className={styles.tenPrice}>
          <span>한 권에</span>
          <b className="font-serif-kr">{won(per(ten.price, ten.count))}</b>
        </div>
        <div className={styles.tenPrice2}>
          <span>10권 묶음</span>
          <span><s>{won(mgListPrice(ten.count))}</s> <b className="font-serif-kr">{won(ten.price)}</b></span>
        </div>
        <button type="button" className={`font-serif-kr ${styles.tenBtn}`} onClick={() => onPick(ten.slug)} data-mg-card={ten.slug}>
          낱권보다 {won(mgListPrice(ten.count) - ten.price)} 덜 냅니다 · {off(ten.price, ten.count)}%↓
        </button>
      </div>

      {/* 핵심 6권 · 입문 2권 */}
      <div className={styles.rowList}>
        {rest.map((p) => (
          <button key={p.slug} type="button" className={`${styles.frame} ${styles.rowCard}`} onClick={() => onPick(p.slug)} data-mg-card={p.slug}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.rowCover} src={MG_PACK_COVER} alt="" width={320} height={320} loading="lazy" decoding="async" />
            <span className={styles.rowBody}>
              <span className={styles.rowTop}>
                <span className={`font-serif-kr ${styles.rowName}`}>{p.name}</span>
                <span className={styles.offTag}>{off(p.price, p.count)}%↓</span>
              </span>
              <span className={styles.rowDesc}>{PACK_DESC[p.slug]}</span>
              <span className={styles.rowPrice}>
                <span className={styles.rowPer}>한 권에 <b className="font-serif-kr">{won(per(p.price, p.count))}</b></span>
                <span className={styles.rowTotal}><s>{won(mgListPrice(p.count))}</s> <b className="font-serif-kr">{won(p.price)}</b></span>
              </span>
            </span>
          </button>
        ))}
      </div>

      {/* 열 가지 운 */}
      <div className={styles.darkHead}>
        <h2 className={`font-serif-kr ${styles.goldTitle}`}>열 가지 운</h2>
        <span className={styles.darkHeadSub}>한 권에 운 한 가지씩</span>
      </div>
      <ol className={styles.volList}>
        {MG_VOLUMES.map((v, i) => (
          <li key={v.slug}>
            <span className={styles.volNo}>{String(i + 1).padStart(2, "0")}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mgCover(v.slug)} alt="" width={600} height={600} loading="lazy" decoding="async" />
            <span className={styles.volText}><b className="font-serif-kr">{v.key}</b><span>{v.sub}</span></span>
            <span className={`font-serif-kr ${styles.volPrice}`}>{won(one.price)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function MgFaq() {
  return (
    <section className={styles.faq} aria-labelledby="mg-faq">
      <h2 id="mg-faq" className={`font-serif-kr ${styles.faqTitle}`}>자주 묻는 질문</h2>
      <dl className={styles.faqList}>
        {MG_FAQ.map((f) => (
          <div key={f.q} className={styles.faqItem}>
            <dt><span className={styles.faqQ}>Q.</span>{f.q}</dt>
            <dd><span className={styles.faqA}>A.</span>{f.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
