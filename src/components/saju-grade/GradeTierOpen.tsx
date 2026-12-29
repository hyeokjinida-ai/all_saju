// 산 뒤 첫 화면 — 결제 화면에서 가려 둔 「내 팔자」를 맨 먼저 연다(12/24 형님 「최소한 3등급」 + 뮤즈 안: 이름을 크게, 숫자는 아래 작은 줄).
// 자리·까닭은 무료 쪽 값을 다시 돌린 것(free-side.ts), 해는 유료 4장 큰돈 해. 해가 없으면 그 줄을 뺀다(지어내지 않는다).
import { GRADE_TIER_SAY, SAJU_GRADE_ANIMALS } from "@/config/saju-grade-tier";

const SERIF = "'Noto Serif KR', 'Nanum Myeongjo', serif";

export function GradeTierOpen({ name, tier, why, moneyYear }: { name: string; tier: number; why: string; moneyYear: number | null }) {
  const say = GRADE_TIER_SAY[tier - 1], animal = SAJU_GRADE_ANIMALS[tier - 1];
  if (!say || !animal) return null;
  const rows: [string, string, boolean?][] = [
    ["내 등급", `${tier}등급`],
    ["왜 그럴까", why],
    ...(moneyYear ? [["큰돈 오는 해", `${moneyYear}년`, true] as [string, string, boolean]] : []),
  ];
  return (
    <section data-tier-open={tier} aria-label={`${animal} 팔자`} style={{ marginTop: 18, padding: "16px 20px 6px", textAlign: "center", color: "#F6EDD9", wordBreak: "keep-all",
      background: "linear-gradient(180deg, #0F0F12 0, rgba(15,15,18,.35) 14%, rgba(15,15,18,.6) 45%, #0F0F12 74%), #0F0F12 url(/products/saju-grade/tier/bg.webp) center top / 100% auto no-repeat" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/products/saju-grade/tier/${tier}_l.webp`} alt={`${animal} 모양이 새겨진 나무패`} width={300} height={823}
        style={{ display: "block", width: 112, height: "auto", margin: "0 auto", filter: "drop-shadow(0 0 26px rgba(245,190,100,.4)) brightness(1.25)" }} />
      <p style={{ margin: "12px 0 2px", fontSize: 15, color: "#D8CDB5" }}>{name}님이 타고난 팔자</p>
      <h2 style={{ margin: 0, fontFamily: SERIF, fontWeight: 800, fontSize: 42, lineHeight: 1.28, letterSpacing: "-.02em" }}><span style={{ color: "#F5C76B" }}>{animal}</span> 팔자</h2>
      <p style={{ margin: "10px 0 16px", fontFamily: SERIF, fontWeight: 700, fontSize: 22, lineHeight: 1.5 }}>{say[0]}<br />{say[1]}</p>
      <dl style={{ margin: 0, padding: "3px 16px", borderRadius: 12, background: "#F6EDD9", color: "#2A2219", textAlign: "left" }}>
        {rows.map(([k, v, big], i) => (
          <div key={k} style={{ display: "grid", gridTemplateColumns: "82px 1fr", gap: 10, padding: "11px 0", borderTop: i ? "1px solid #DCC9A6" : 0 }}>
            <dt style={{ fontSize: 14, lineHeight: "26px", color: "#64543E" }}>{k}</dt>
            <dd style={{ margin: 0, fontSize: big ? 22 : 17, lineHeight: "26px", fontWeight: 700, color: big ? "#9E3B2E" : "#2A2219" }}>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
