import Image from "next/image";
import Link from "next/link";
import { SajuGradeLadder } from "./SajuGradeLadder";
import { SajuGradeStickyCta } from "./SajuGradeStickyCta";
import styles from "./SajuGrade.module.css";

const FAQ = [
  ["태어난 시각을 몰라도 되나요?", "네, ‘시각 모름’을 선택해 주세요. 확인할 수 있는 년·월·일 기둥으로 계산해요. 시각을 알면 시주까지 살핀 판정을 받을 수 있어요."],
  ["음력 생일만 알아요", "생년월일을 입력할 때 음력을 선택하시면 돼요. 만세력에서 변환한 원국을 바탕으로 계산해요."],
  ["등급은 어떻게 정해지나요?", "만세력의 일간 강약, 십성, 오행, 실제 성립한 신살과 합·충을 함께 살펴요. 같은 원국에는 같은 등급이 나와요. 등급과 상위 %는 서비스의 점수 구간을 나타내며 실제 인구 통계가 아니에요."],
  ["결과는 언제 받나요?", "입력을 마치면 무료 등급과 잠재력, 기질 풀이를 바로 확인해요. 유료 풀이를 구매하면 결제 완료 후 결과지를 만들고, 마이페이지에서 다시 볼 수 있어요."],
  ["낮은 등급이면 나쁜 사주인가요?", "등급은 기운의 균형과 보완점을 읽는 출발점이에요. 사람의 가치나 삶의 성패를 정하지 않아요. 각 등급의 강점과 채울 자리를 함께 살펴보세요."],
  ["마음에 안 들면요?", "결과지가 제대로 만들어지지 않으면 전액 돌려드려요. 결과지를 열기 전이면 구매 후 7일 안에 취소할 수 있어요. 자세한 조건은 환불 안내에서 확인해 주세요."],
];

function StartLink({ children = "내 사주 등급 확인하기" }: { children?: React.ReactNode }) {
  return <a href="#start" className={styles.cta}>{children}<span aria-hidden="true">→</span></a>;
}

export function SajuGradeLanding({ priceLabel, compareLabel, children }: {
  priceLabel: string; compareLabel?: string; children: React.ReactNode;
}) {
  return (
    <div className={`world-sangun mx-auto max-w-[560px] ${styles.page}`}>
      <header id="grade-hero" className={styles.hero}>
        <Image src="/products/saju-grade/hero.webp" alt="달빛 아래 검은 도포를 입고 부채를 든 젊은 도사"
          fill priority sizes="(max-width: 560px) 100vw, 560px" className={styles.heroMedia} />
        <div>
          <p className="font-myeongjo text-[15px] tracking-[.35em]">명운록</p>
          <h1 className={`font-myeongjo ${styles.heroTitle}`}>정통 사주</h1>
          <p className="mt-3 text-[13px] tracking-[.03em] text-[#e3d8c6]">여덟 글자에 새겨진 당신의 자리</p>
        </div>
        <div className={styles.heroSpace} aria-hidden="true" />
        <div>
          <h2 className={`font-myeongjo ${styles.heroHook}`}>나는 몇 등급일까?</h2>
          <p className="mt-2 text-[14px] text-[#e5dccb]">당신의 사주 등급을 알려드립니다.</p>
          <p className={styles.heroPill}>같은 날 태어나도 사주 등급은 다릅니다<br /><strong>1등급은 상위 4.2%</strong></p>
        </div>
        <div className="mt-6" data-grade-hero-cta>
          <StartLink>무료로 사주등급 확인하기</StartLink>
          <p className={styles.caption}>30초만 투자하면 나만의 사주 분석 완료</p>
        </div>
      </header>

      <section className={`${styles.section} ${styles.rarity}`} aria-labelledby="grade-rarity">
        <Image src="/products/saju-grade/rarity.webp" alt="" aria-hidden="true" fill sizes="(max-width: 560px) 100vw, 560px" className={styles.rarityMedia} />
        <p className={`font-myeongjo ${styles.eyebrow}`}>— 天 命 —</p>
        <h2 id="grade-rarity" className={`font-myeongjo ${styles.heading}`}>하늘이 내린<br />사주를 찾습니다.</h2>
        <p className={`mt-3 ${styles.body}`}>당신의 사주는 얼마나 희소할까요?</p>
        <div className={styles.gauge} aria-label="흔한 사주 0%에서 희귀 사주 100%까지, 상위 4.2% 위치 표시">
          <span className={styles.gaugeMarker}>상위 4.2%</span>
          <div className={styles.gaugeTrack} />
          <div className={styles.gaugeLabels}><span>0% · 흔한 사주</span><span>희귀 사주 · 100%</span></div>
        </div>
        <p className="my-7 text-[14px] leading-[1.9]">전체 표본에서<br /><strong className="text-[24px] text-gold-bright">상위 4.2%</strong>의 사주가 있습니다.</p>
        <StartLink />
        <p className={`mt-4 ${styles.note}`}>상위 %는 본 서비스의 등급 산식에 따른 구간 지표입니다.<br />실제 인구 통계를 의미하지 않습니다.</p>
      </section>

      <section className={styles.section} aria-labelledby="grade-ladder-title">
        <p className={styles.eyebrow}>七 等 級 · 일곱 개의 자리</p>
        <h2 id="grade-ladder-title" className={`font-myeongjo ${styles.heading}`}>같은 날 태어나도<br />사주 등급은 다릅니다</h2>
        <SajuGradeLadder />
        <p className={`mt-6 ${styles.body}`}><strong className="text-gold-bright">1등급은 상위 4.2%.</strong><br />같은 생일이어도 등급이 갈리는 이유는<br />태어난 시간과 여덟 글자의 짜임입니다.</p>
        <p className="font-myeongjo mb-5 mt-6 text-center text-[23px] text-bone">나는 몇 칸일까?</p>
        <StartLink />
      </section>

      <section aria-labelledby="grade-comic-title" className="border-b border-gold-pale">
        <div className="px-6 pb-6 pt-10">
          <p className={styles.eyebrow}>예시 · 가상의 사주</p>
          <h2 id="grade-comic-title" className={`font-myeongjo ${styles.heading}`}>같은 생일, 다른 등급?</h2>
        </div>
        <div className={styles.comic}>
          <Image src="/products/saju-grade/comic.webp" alt="같은 생일인데 1등급 금룡과 5등급 잉어로 갈린 두 친구" width={1200} height={900} sizes="(max-width: 448px) 100vw, 448px" className={styles.comicImage} />
          <p className={`font-myeongjo absolute left-5 top-5 ${styles.bubble}`}>나 1992년 8월 14일생.<br /><strong className="text-[#976b22]">1등급 용</strong> 나왔어!</p>
          <p className={`font-myeongjo absolute bottom-8 right-5 ${styles.bubble} ${styles.bubbleRight}`}>뭐? 나도 같은 날인데<br />왜 <strong className="text-[#53697d]">5등급 잉어</strong>야?!</p>
        </div>
        <div className={`${styles.comic} mt-1`} style={{ aspectRatio: "4 / 5", minHeight: 0 }}>
          <Image src="/products/saju-grade/judge.webp" alt="별빛이 피어나는 사주 두루마리에 금빛 인장을 내리는 젊은 도사" width={800} height={1000} sizes="(max-width: 448px) 100vw, 448px" className={styles.comicImage} />
          <p className={`font-myeongjo absolute left-5 top-6 ${styles.bubble}`}>태어난 시간이 달라서요.<br />같은 날이어도,<br /><strong>여덟 글자는 다르니까요.</strong></p>
        </div>
        <p className={`px-6 py-4 ${styles.note}`}>등급 차이를 설명하기 위한 가상의 대화입니다. 실제 판정은 입력한 생년월일과 시각으로 확인합니다.</p>
      </section>

      <section className={styles.section} aria-labelledby="grade-how">
        <p className={styles.eyebrow}>등급을 읽는 순서</p>
        <h2 id="grade-how" className={`font-myeongjo ${styles.heading}`}>등급은 이렇게 매깁니다</h2>
        <ol className={styles.steps}>
          {[["一", "만세력으로 여덟 글자", "생년월일과 태어난 시각으로 원국을 세웁니다."], ["二", "기운의 짜임을 살피고", "오행·십성·일간 강약·신살을 함께 읽습니다."], ["三", "1~7등급으로 확인", "내 기운의 강점과 채울 자리를 알려드립니다."]].map(([no, title, body]) => (
            <li key={no}><span className={`font-brush ${styles.stepNo}`} aria-hidden="true">{no}</span><div><h3 className="text-[16px] font-bold text-bone">{title}</h3><p className="mt-2 text-[12px] leading-[1.8] text-[#bfb29b]">{body}</p></div></li>
          ))}
        </ol>
      </section>

      <section className={styles.section} aria-labelledby="grade-open">
        <p className={styles.eyebrow}>먼저 확인한 뒤, 더 깊이</p>
        <h2 id="grade-open" className={`font-myeongjo ${styles.heading}`}>등급은 무료로.<br />그다음 이야기는 선택으로.</h2>
        <div className="mt-7 grid grid-cols-2 divide-x divide-gold-line">
          <div className="pr-4"><h3 className="font-myeongjo text-[18px] text-bone">무료로 보는 것</h3><ul className="mt-4 space-y-3 text-[12px] leading-relaxed text-[#bfb29b]">{["내 등급 · 상위 %", "판정 근거 · 기질 풀이", "잠재력 8가지 지표", "사주 원국 · 실제 신살"].map(t => <li key={t}>✓ {t}</li>)}</ul></div>
          <div className="pl-4"><h3 className="font-myeongjo text-[18px] text-gold-bright">유료로 여는 것</h3><ul className="mt-4 space-y-3 text-[12px] leading-relaxed text-[#d7c8a9]">{["돈이 열리는 시기", "직업 · 연애 풀이", "흉살에 대처하는 법", "앞으로의 10년 로드맵"].map(t => <li key={t}>↗ {t}</li>)}</ul></div>
        </div>
        <p className="mt-8 border-t border-gold-pale pt-5 text-center text-[12px]">전체 풀이 {compareLabel && <del className="mx-2 text-gold-soft">{compareLabel}</del>}<strong className="ml-2 text-[25px] text-gold-bright">{priceLabel}</strong></p>
      </section>

      <section className={styles.section} aria-labelledby="grade-example">
        <p id="grade-example" className={`mb-5 text-center ${styles.eyebrow}`}>예시 · 가상의 사주</p>
        <div className={styles.example}>
          <p className="font-myeongjo text-[13px] text-gold-soft">당신의 사주 원본 분석</p>
          <p className="font-brush mt-3 text-[65px] leading-none text-gold-bright" aria-hidden="true">虎</p>
          <p className="font-myeongjo mt-4 text-[42px] font-bold leading-none text-gold-bright">3등급 <span className="text-[22px]">호랑이</span></p>
          <p className="mt-4 text-[17px] text-gold-bright">상위 18%</p>
          <p className="font-myeongjo mt-5 text-[15px] leading-relaxed">자기 자리를 단단히 넓혀가는 기운</p>
          <div className={styles.miniBars}>{[["통찰력", 85], ["추진력", 91], ["재물감각", 78]].map(([label, value]) => <div key={label}><div className="mb-2 flex justify-between"><span>{label}</span><span className="text-gold-bright">{value}</span></div><div className={styles.bar}><div className={styles.barFill} style={{ width: `${value}%` }} /></div></div>)}</div>
        </div>
        <p className={`mt-4 text-center ${styles.note}`}>등급·점수 모두 화면을 설명하기 위한 가상의 예시입니다.<br />나의 실제 결과는 입력 후 확인할 수 있습니다.</p>
        <div className="mt-6"><StartLink>내 결과도 무료로 확인하기</StartLink></div>
      </section>

      <section className={styles.section} aria-labelledby="grade-faq">
        <p className={styles.eyebrow}>자주 묻는 이야기</p>
        <h2 id="grade-faq" className={`font-myeongjo ${styles.heading}`}>궁금한 점이 있으신가요?</h2>
        <div className={`mb-5 mt-5 ${styles.faq}`}>{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p className={`pb-5 ${styles.body}`}>{a}</p></details>)}</div>
        <Link href="/legal/refund-policy" className="text-[12px] text-gold-soft underline underline-offset-4">환불 안내 자세히 →</Link>
      </section>
      <div className="px-5 pb-12 pt-10">{children}</div>
      <SajuGradeStickyCta />
    </div>
  );
}
