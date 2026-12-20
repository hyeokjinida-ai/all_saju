import Image from "next/image";
import Link from "next/link";

const ANIMALS = ["龍", "鳳", "虎", "龜", "鯉", "雀", "鯰"];
const FAQ = [
  ["태어난 시각을 몰라도 되나요?", "네, ‘시각 모름’을 선택해 주세요. 확인할 수 있는 년·월·일 기둥으로 계산해요. 시각을 알면 시주까지 반영한 더 정밀한 판정을 받을 수 있어요."],
  ["음력 생일만 알아요", "생년월일을 입력할 때 음력을 선택하시면 돼요. 만세력에서 변환한 원국을 바탕으로 계산해요."],
  ["등급은 어떻게 정해지나요?", "정통 만세력 응답의 일간 강약, 십성, 오행, 실제 성립한 신살과 합·충을 정해진 산식으로 계산해요. 같은 원국 데이터에는 같은 등급이 나와요. 등급과 상위 %는 서비스의 점수 구간을 표현하는 지표이며 실제 인구 통계가 아니에요."],
  ["결과는 언제 받나요?", "입력을 마치면 무료 등급과 잠재력 지표를 바로 확인해요. 유료 풀이를 구매하면 결제 완료 후 결과지를 만들고, 마이페이지에서 다시 볼 수 있어요."],
  ["낮은 등급이면 나쁜 사주인가요?", "등급은 기운의 균형과 보완점을 읽는 출발점이에요. 사람의 가치나 삶의 성패를 정하지 않아요. 각 등급의 강점과 채울 자리를 함께 살펴보세요."],
  ["마음에 안 들면요?", "결과지가 제대로 만들어지지 않으면 전액 돌려드려요. 결과지를 열기 전이면 구매 후 7일 안에 취소할 수 있어요. 자세한 조건은 환불 안내에서 확인해 주세요."],
];

export function SajuGradeLanding({ priceLabel, compareLabel, children }: {
  priceLabel: string; compareLabel?: string; children: React.ReactNode;
}) {
  return (
    <div className="world-sangun mx-auto max-w-[560px] bg-[var(--sangun-ink)] text-bone-soft">
      <header className="px-5 pt-7 text-center">
        <p className="text-[11px] tracking-[0.25em] text-gold-soft">명운록 · 정통 만세력</p>
        <p className="mt-5 text-[13px] text-gold-soft">여덟 글자에 새겨진 나의 자리</p>
        <h1 className="font-myeongjo mt-3 text-[38px] font-bold leading-[1.3] tracking-tight text-bone sm:text-[44px]">
          당신의 사주는<br /><span className="text-gold-bright">몇 등급일까요?</span>
        </h1>
        <p className="mt-4 text-[13px] leading-relaxed">같은 날 태어나도 사주 등급은 다릅니다.<br />생년월일만 넣으면 30초면 끝나요.</p>
        <a href="#start" className="mt-5 flex min-h-14 items-center justify-center rounded-md bg-gold-bright px-3 text-[15px] font-bold text-[var(--sangun-ink)] transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold-bright">
          30초 만에 내 등급 확인하기 →
        </a>
        <div className="relative mx-auto mt-5 max-w-[350px] overflow-hidden rounded-t-[90px] border-x border-t border-gold-pale">
          <Image src="/products/sangun/teaser-face.webp" alt="사주 장부를 읽는 얼굴 없는 박수무당" width={860} height={1448} sizes="(max-width: 390px) calc(100vw - 40px), 350px" priority className="h-[235px] w-full object-cover object-[center_65%] sm:h-[285px]" />
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[var(--sangun-ink)] to-transparent" />
          <p className="absolute inset-x-4 bottom-4 rounded-md border border-gold-line bg-[var(--sangun-ink)]/90 px-3 py-3 font-myeongjo text-[13px] leading-relaxed text-bone">“사주에도 등급이 있습니다.<br />같은 날 태어나도 여덟 글자는 다르니까요.”</p>
        </div>
        <div className="border-y border-gold-line py-4">
          <div className="flex items-end justify-between px-2" aria-label="1등급 용부터 7등급 메기까지">
            {ANIMALS.map((animal, i) => <div key={animal} style={{ paddingBottom: (6 - i) * 4 }} className="text-center"><span className="font-brush block text-[30px] text-gold-bright">{animal}</span><span className="text-[11px] text-gold-soft">{i + 1}등급</span></div>)}
          </div>
          <p className="mt-3 text-[11px] text-gold-soft">1등급 용 · 상위 3.9% → 7등급 메기 · 상위 92%</p>
          <p className="font-myeongjo mt-2 text-[17px] text-bone">나는 몇 칸일까?</p>
        </div>
      </header>

      <section className="px-5 py-12" aria-labelledby="grade-how">
        <p className="text-[11px] tracking-[0.2em] text-gold-soft">판정의 기준</p>
        <h2 id="grade-how" className="font-myeongjo mt-2 text-[28px] font-bold text-gold-bright">등급은 이렇게 매깁니다</h2>
        <ol className="mt-6 space-y-3">
          {[["一", "만세력으로 여덟 글자", "생년월일과 태어난 시각으로 원국을 세워요."], ["二", "기운의 균형을 계산", "오행·십성·일간 강약·신살을 함께 살펴요."], ["三", "1~7등급 판정", "같은 계산 기준으로 등급과 보완점을 알려드려요."]].map(([no, title, body]) => (
            <li key={no} className="flex items-center gap-4 rounded-md border border-gold-pale bg-white/[0.025] p-4"><span className="font-brush text-[34px] text-gold-bright">{no}</span><div><h3 className="text-[15px] font-semibold text-bone">{title}</h3><p className="mt-1 text-[13px] leading-relaxed">{body}</p></div></li>
          ))}
        </ol>
        <p className="mt-4 text-[11px] leading-relaxed text-gold-soft">상위 %는 점수 구간에 대응한 서비스 기준 지표예요. 실제 인구 분포나 미래의 성공 확률을 뜻하지 않아요.</p>
      </section>

      <section className="border-y border-gold-pale bg-white/[0.025] px-5 py-10" aria-labelledby="grade-open">
        <h2 id="grade-open" className="font-myeongjo text-[28px] font-bold text-gold-bright">먼저 보고, 더 깊이 열어요</h2>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-md border border-gold-pale p-4"><h3 className="font-myeongjo text-[17px] text-bone">무료로 보는 것</h3><ul className="mt-4 space-y-2 text-[13px]">{["내 등급 · 상위 %", "총평과 판정 근거", "잠재력 6가지 지표", "사주 원국 · 잠긴 목차"].map(t => <li key={t}>✓ {t}</li>)}</ul></div>
          <div className="rounded-md border border-gold-line p-4"><h3 className="font-myeongjo text-[17px] text-gold-bright">유료로 여는 것</h3><ul className="mt-4 space-y-2 text-[13px]">{["돈이 열리는 시기", "직업 · 연애 풀이", "흉살에 대처하는 법", "앞으로의 10년 로드맵"].map(t => <li key={t}>↗ {t}</li>)}</ul></div>
        </div>
        <p className="mt-5 text-center text-[13px]">전체 풀이 {compareLabel && <del className="mr-2 text-gold-soft">{compareLabel}</del>}<strong className="text-[23px] text-gold-bright">{priceLabel}</strong></p>
      </section>

      <section className="px-5 py-12" aria-labelledby="grade-example">
        <p id="grade-example" className="text-center text-[11px] tracking-widest text-gold-soft">예시 · 가상의 사주</p>
        <div className="relative mt-4 overflow-hidden rounded-md border border-gold-line p-6 text-center">
          <span aria-hidden="true" className="font-brush absolute -right-3 top-0 text-[180px] leading-none text-gold-bright opacity-[0.06]">虎</span>
          <p className="font-myeongjo text-[17px] text-gold-soft">굳건한 큰 산 · 재물형</p>
          <p className="font-myeongjo mt-3 text-[44px] font-bold text-gold-bright">3등급 <span className="text-[28px]">호랑이</span></p>
          <p className="mt-3 text-[17px] text-gold-bright">상위 18%</p>
          <p className="mt-5 text-[13px] leading-relaxed">산을 지키는 호랑이처럼,<br />자기 자리를 단단히 넓혀가는 기운이에요.</p>
        </div>
        <p className="mt-3 text-center text-[11px] text-gold-soft">화면을 설명하기 위한 예시예요. 내 결과는 입력 후 확인해요.</p>
      </section>

      <section className="px-5 pb-12" aria-labelledby="grade-faq">
        <h2 id="grade-faq" className="font-myeongjo text-[28px] font-bold text-gold-bright">궁금한 점이 있으신가요?</h2>
        <div className="mt-5 divide-y divide-[var(--gold-pale)]">{FAQ.map(([q, a]) => <details key={q} className="py-4"><summary className="cursor-pointer text-[15px] text-bone">{q}</summary><p className="mt-3 text-[13px] leading-[1.75]">{a}</p></details>)}</div>
        <Link href="/legal/refund-policy" className="text-[13px] text-gold-soft underline underline-offset-4">환불 안내 자세히 →</Link>
      </section>
      <div className="border-t border-gold-line px-5 pb-12 pt-10">{children}</div>
    </div>
  );
}
