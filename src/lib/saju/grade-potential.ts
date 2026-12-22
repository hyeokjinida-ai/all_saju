// 표시용 재능 지표. 등급 산정용 원국 점수와 독립적으로 교정한다.
export const POTENTIAL_POOL = [
  { key: "insight", label: "통찰력", meaning: "겉에 드러난 일 너머의 흐름을 읽는 재능" },
  { key: "drive", label: "추진력", meaning: "생각을 움직임으로 옮겨 길을 여는 재능" },
  { key: "wealth", label: "재물감각", meaning: "시간과 노력을 현실의 결실로 바꾸는 재능" },
  { key: "responsibility", label: "책임감", meaning: "맡은 몫과 약속을 끝까지 지키는 재능" },
  { key: "expression", label: "표현력", meaning: "마음과 생각을 말과 결과물로 펼치는 재능" },
  { key: "relationship", label: "관계운", meaning: "인연의 흐름을 살피고 관계를 이어가는 바탕" },
  { key: "root", label: "뿌리내리는 힘", meaning: "낯선 자리에서도 내 기반을 차근차근 다지는 재능" },
  { key: "endure", label: "버티는 결", meaning: "긴 호흡으로 어려운 시간을 건너는 재능" },
  { key: "timing", label: "때를 읽는 눈", meaning: "나아갈 때와 기다릴 때를 가늠하는 재능" },
  { key: "gather", label: "뜻을 모으는 힘", meaning: "서로 다른 마음을 한 방향으로 잇는 재능" },
  { key: "renew", label: "새길 여는 감각", meaning: "익숙한 틀에서 새로운 쓰임을 찾는 재능" },
  { key: "recover", label: "다시 서는 힘", meaning: "흔들린 뒤 스스로 중심을 되찾는 재능" },
  { key: "finish", label: "매듭짓는 힘", meaning: "흩어진 일을 끝맺음까지 이끄는 재능" },
  { key: "listen", label: "마음을 듣는 결", meaning: "말 사이에 담긴 마음을 헤아리는 재능" },
  { key: "learn", label: "배움을 품는 힘", meaning: "새로 익힌 것을 자기 것으로 쌓는 재능" },
  { key: "balance", label: "균형 잡는 감각", meaning: "서로 다른 요구 사이에서 알맞은 자리를 찾는 재능" },
  { key: "protect", label: "살림 지키는 힘", meaning: "이미 이룬 일과 생활의 바탕을 돌보는 재능" },
  { key: "detail", label: "빈틈 살피는 눈", meaning: "작은 어긋남을 미리 알아차리는 재능" },
  { key: "focus", label: "깊이 파는 힘", meaning: "한 가지 물음에 오래 몰입하는 재능" },
  { key: "connect", label: "물길 잇는 감각", meaning: "떨어져 보이는 일에서 이어질 자리를 찾는 재능" },
] as const;

export type Potential = { key: string; label: string; score: number; percent: number | null };

// 비보안 용도 FNV-1a + avalanche: 고정 버전·라벨별 독립 salt, 난수/시계/이름 없음.
export function potentialHash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export function potentialPercent(score: number): number | null {
  return score >= 95 ? 1 : score >= 90 ? 3 : score >= 85 ? 8 : null;
}

export const POTENTIAL_CALIBRATION = { oldMean: 67.0786, center: 88.688296, scale: 0.36 } as const;
const roundClamp = (value: number) => Math.round(Math.max(73, Math.min(99, value)));

export function buildGradePotential(seed: string, legacy: Record<string, number>): Potential[] {
  const selected = [...POTENTIAL_POOL].sort((a, b) =>
    potentialHash(`${seed}|select|${a.key}`) - potentialHash(`${seed}|select|${b.key}`)
    || a.key.localeCompare(b.key)).slice(0, 8);
  const values = selected.map(item => {
    const raw = legacy[item.key] ?? (30 + potentialHash(`${seed}|score|${item.key}`) % 70);
    const score = roundClamp(POTENTIAL_CALIBRATION.center + POTENTIAL_CALIBRATION.scale * (raw - POTENTIAL_CALIBRATION.oldMean));
    return { key: item.key, label: item.label, score, percent: potentialPercent(score) };
  });
  // 관측된 결과지마다 있는 보완할 자리 하나를 보장한다. 가장 낮은 지표만 조정.
  if (values.every(p => p.score >= 80)) {
    const lowest = values.reduce((a, b) => a.score <= b.score ? a : b);
    lowest.score = 73 + potentialHash(`${seed}|low|${lowest.key}`) % 7;
    lowest.percent = null;
  }
  return values;
}

/** 무료 「총 잠재력」(W17 천기문판) — 잠재력 상위 넷 평균을 90~98로. 유료 결과지 첫 카드도 이 함수로 센다(W26: 같은 결과면 같은 숫자). */
export function gradeTotalPotential(potential: readonly Pick<Potential, "score">[]): number | undefined {
  const top4 = [...potential].sort((a, b) => b.score - a.score).slice(0, 4);
  if (!top4.length) return undefined;
  const avg = top4.reduce((n, p) => n + p.score, 0) / top4.length;
  return Math.round(Math.max(90, Math.min(98, avg)));
}
