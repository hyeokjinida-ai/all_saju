// 산 뒤 첫 화면 — 결제 화면에서 가려 둔 「내 팔자」를 맨 먼저 연다(12/24 형님 「최소한 3등급」 + 뮤즈 안: 이름을 크게, 숫자는 아래 작은 줄).
// 자리·까닭은 무료 쪽 값을 다시 돌린 것(free-side.ts), 해는 유료 4장 큰돈 해. 해가 없으면 그 줄을 뺀다(지어내지 않는다).
import { GRADE_TIER_SAY, GRADE_TIER_SAY_MINOR, SAJU_GRADE_ANIMALS } from "@/config/saju-grade-tier";
import { josa } from "@/lib/saju-grade/family-voice";

const SERIF = "'Noto Serif KR', 'Nanum Myeongjo', serif";

/** family — W70 가족 풀이만. 자식 카드가 약속한 셋(등급 · 큰돈 오는 해 · 조심할 해)을 맨 앞에 바로 답으로 연다.
 *  W70 2차: 「언제 트이는지」 줄은 늘 둔다 — turn = 큰돈 오는 해(big) 또는 가장 좋은 흐름이 시작되는 해(「트이는 해」, money-year.ts gradeTurnYear).
 *  minor = 풀이 주인이 미성년이면 첫 두 줄을 앞날 물음(GRADE_TIER_SAY_MINOR)으로. */
export function GradeTierOpen({ name, tier, why, moneyYear, family }: { name: string; tier: number; why: string; moneyYear: number | null;
  family?: { self: string; topic: string; leakYear: number | null; turn: { year: number; big: boolean } | null; minor?: boolean } }) {
  const base = GRADE_TIER_SAY[tier - 1], animal = SAJU_GRADE_ANIMALS[tier - 1];
  if (!base || !animal) return null;
  // 가족 풀이도 「자리」 대신 「팔자」(W70 · 본인 글은 12/29 5c19a5d 부터 이미 「팔자」).
  const say = family?.minor ? GRADE_TIER_SAY_MINOR[tier - 1] ?? base : family ? base.map((x) => x.replace(/자리/g, "팔자")) : base;
  const rows: [string, string, boolean?][] = family ? [
    [family.topic === "이 사람" ? "등급" : `${family.topic} 등급`, `${tier}등급`],
    ...(family.turn ? [[family.turn.big ? "큰돈 오는 해" : "트이는 해", `${family.turn.year}년`, true] as [string, string, boolean]] : []),
    ...(family.leakYear ? [["조심할 해", `${family.leakYear}년`, true] as [string, string, boolean]] : []),
    ["막힌 데", why],
  ] : [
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
      <p style={{ margin: "12px 0 2px", fontSize: 15, color: "#D8CDB5" }}>{family ? `${josa(family.self, "이")} 타고난 팔자` : `${name}님이 타고난 팔자`}</p>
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
