// W62 ② 사주 등급을 산 손님에게 귀신사주 권하기 — **화면 시안만**(결제 안 붙음, 값 빈칸).
//
// 자리: 유료 결과지 맨 끝(도사의 편지 → 재물운 카드 다음, 바닥글 앞).
//   대기 화면(결제 직후 ~60초)이 아닌 까닭 — 거기엔 이미 재물운 카드·이메일 칸·진행 목록이 있고,
//   15장 주소가 나오기 전에 떠나면 결과를 잃어서 재물운 단추도 그동안 막아 둔다(holdLabel).
//   다 읽은 끝은 산 풀이를 가리지도 늦추지도 않는 유일한 자리이고, 끝까지 읽은 사람이 제일 믿는다.
//   결과 화면은 이미 명식(생년월일·시·성별)을 들고 있어 생일을 다시 묻지 않는다(재물운 카드와 같은 값).
//
// 귀신사주 옷 그대로 — 낡은 장부 종이·먹·붉은 주묵, 할매 반말. 말풍선·매끈 카드·웹툰 컷 없음(사주 등급 옷과 섞지 않는다).
// 「떼 준다」는 말은 쓰지 않는다 — 이 상품이 주는 건 이름·언제부터(붙은 날)·쫓지 말고 부리는 법.
// 귀신 값은 서버가 guisinGhostPublic(원국, 성별)으로 만든 무료 공개 값만 받는다(이름 글자·버릇은 여기 안 온다).
import Image from "next/image";
import type { CSSProperties } from "react";
import type { GuisinGhostPublic } from "@/lib/saju/guisin-ghosts";
import s from "./GuisinCrossSellDraft.module.css";

/** 귀신사주 정가(상품 표). 등급 손님 값은 형님이 정한다 — 정하기 전에는 「○○,○○○원」 빈칸. */
export const GUISIN_XSELL_DRAFT = { regular: 39900, sale: null as number | null, chapters: 10, pages: 52 } as const;

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const lines = (t: string) => t.split("\n").map((l, i) => <span key={i} className={s.ln}>{l}</span>);

/** 붉은 종이 가림 — 글자는 없고 칸 수만(귀신 무료 화면과 같은 결). */
function Seal({ n, label, cut = 0 }: { n: number; label: string; cut?: number }) {
  return (
    <span role="img" aria-label={label} className={`${s.seal} ${[s.cutA, s.cutB, s.cutC][cut % 3]}`} style={{ "--n": Math.max(2, n) } as CSSProperties}>
      {"█".repeat(Math.max(2, n))}
    </span>
  );
}

function TornDefs() {
  const cut = (id: string, seed: number) => (
    <filter id={id} x="-6%" y="-25%" width="112%" height="150%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.035 0.42" numOctaves={3} seed={seed} result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale={7} xChannelSelector="R" yChannelSelector="G" />
    </filter>
  );
  return (
    <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute", width: 0, height: 0 }}>
      <defs>{cut("xsell-torn-a", 5)}{cut("xsell-torn-b", 13)}{cut("xsell-torn-c", 29)}</defs>
    </svg>
  );
}

export function GuisinCrossSellDraft({ ghost }: { ghost: GuisinGhostPublic | null }) {
  const { regular, sale, chapters, pages } = GUISIN_XSELL_DRAFT;
  return (
    <section className={s.root} data-guisin-xsell="draft" aria-label="같은 사주로 귀신사주 보기">
      <TornDefs />
      <p className={s.seam}><span className={s.mark} aria-hidden="true">鬼</span>같은 사주로 하나 더 · 귀신사주</p>

      <div className={s.scene} aria-hidden="true">
        <Image src="/products/guisin-saju/scene_name_ledger.webp" alt="" fill sizes="(max-width: 430px) 100vw, 430px" />
      </div>
      <p className={s.lead}>
        <span className={s.ln}>사주는 다 봤제.</span>
        {lines("니 앞에 떡하니\n버티고 선 놈이\n하나 있데이.")}
      </p>

      <div className={s.paper}>
        {ghost && (
          <div className={s.who}>
            <div className={s.photo} aria-hidden="true">
              <Image src={ghost.image} alt="" fill sizes="96px" style={{ objectPosition: ghost.frame.pos }} />
            </div>
            <div className={s.whoText}>
              <p className={s.name}>이놈 이름은 <Seal n={ghost.nameLength} label="가린 이름" /></p>
              <p className={s.mutter}>“{ghost.line}” 카는 놈이데이.</p>
            </div>
          </div>
        )}
        {ghost && <p className={s.sting} data-guisin-xsell-sting>{lines(ghost.sting)}</p>}

        <dl className={s.rows}>
          {ghost?.since?.scene && (
            <div className={s.row}>
              <dt>붙은 날</dt>
              <dd>{ghost.since.scene} {ghost.since.lead} <Seal n={5} label="가린 말" cut={1} /></dd>
            </div>
          )}
          <div className={s.row}>
            <dt>부리는 법</dt>
            <dd>쫓지 말고, 니 일에 부려 먹는 법</dd>
          </div>
        </dl>
      </div>

      <div className={s.offer}>
        <p className={s.noAsk}>생년월일은 다시 안 물어요.<br />방금 본 그 사주로 바로 봐요.</p>
        <p className={s.meta}>귀신사주 {chapters}편 · {pages}장 · 등급 보신 분만</p>
        <p className={s.price} data-guisin-xsell-price>
          <del>{won(regular)}</del>
          <span className={s.arrow} aria-hidden="true">→</span>
          <b>{sale != null ? won(sale) : "○○,○○○원"}</b>
        </p>
        {/* 시안 — 누르면 아무 일도 없다. 붙일 때 재물운 카드처럼 같은 명식으로 주문을 만들고 /checkout 으로 보낸다. */}
        <button type="button" className={s.buy} data-guisin-xsell-buy aria-disabled="true">
          이놈 이름 들어보기 <span aria-hidden="true">→</span>
        </button>
        <p className={s.note}>한 번만 결제돼요. 매달 빠져나가지 않습니다.</p>
      </div>
    </section>
  );
}
