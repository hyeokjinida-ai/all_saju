// 사주 등급 15장 — 「손님 말 표」(W15, 2026-12-22 형님 「사람 말투로 했어??」).
// 사주 용어(재성·비겁·대운 …)는 계산 카드와 잠긴 풀이 4종에만 둔다. 말풍선·본문·직언에는 이 표의 손님 말을 쓴다.
// 모델이 그때그때 뜻을 지어내지 않게, 십성·신강도·오행·용신·대운·해마다 쓸 말을 코드가 미리 정해 사실 묶음 끝에 붙인다.
// 숫자는 사실 묶음에 이미 있는 값(나이·연도)만 쓴다 — 검사기가 같은 글에서 허용 숫자를 뽑는다.
import type { GradeFacts } from "./facts";

type Bucket = 0 | 1 | 2 | 3; // 0개 · 1개 · 2개 · 3개 이상
const bucket = (n: number): Bucket => (n <= 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : 3);

/** 십성 묶음 → 손님 말(개수 구간별 2~3개). 이름은 표에만 — 글에는 오른쪽 말만 쓴다. */
const SIP_PLAIN: Record<string, { name: string; by: Record<Bucket, string[]> }> = {
  비겁: {
    name: "내 편·경쟁자",
    by: {
      0: ["같이 가는 사람이 있어야 힘이 나는 사람", "내 편을 일부러 만들어야 하는 사람"],
      1: ["내 뜻은 지킬 줄 아는 사람", "필요할 땐 혼자서도 밀고 가는 사람"],
      2: ["내 뜻이 분명하고 지는 걸 싫어하는 사람", "같이 하자는 사람이 곁에 꼭 있는 사람"],
      3: ["내 편도 많고 손 벌리는 사람도 많은 사주", "내 뜻대로 해야 직성이 풀리는 고집", "같이 하자는 사람이 몰리는 사주"],
    },
  },
  식상: {
    name: "말재주·손재주",
    by: {
      0: ["결과물을 내밀어 보여 주는 사람", "속으로 삭이는 편"],
      1: ["할 말은 골라서 하는 사람", "손으로 만들어 보여 주는 재주"],
      2: ["말과 손으로 사람을 움직이는 사람", "만든 걸 보여 줄 때 돈이 되는 사람"],
      3: ["말재주·손재주로 먹고사는 사람", "하고 싶은 말을 참으면 탈 나는 사람"],
    },
  },
  재성: {
    name: "돈 들어오는 문",
    by: {
      0: ["돈 들어오는 문이 따로 없어서 남의 판에서 버는 사주", "월급처럼 정해진 돈이 맞는 사람"],
      1: ["돈 들어오는 문이 하나뿐인 사주", "한 군데서 꾸준히 받는 돈이 맞는 사람"],
      2: ["돈 들어오는 문이 둘인 사주", "본업 하나에 부업 하나가 맞는 사람"],
      3: ["돈 들어올 데가 여럿이라 새기도 쉬운 사주", "버는 건 되는데 관리가 숙제인 사람"],
    },
  },
  관성: {
    name: "규칙·직장·자리",
    by: {
      0: ["누가 정해 준 규칙에 묶이면 답답한 사람", "윗사람 눈치 안 보고 내 기준대로 가는 사람"],
      1: ["자리와 책임을 맡기면 힘이 나는 사람", "기준이 있으면 오래 버티는 사람"],
      2: ["직함과 규칙이 있을 때 빛나는 사람", "회사가 키워 주는 사람"],
      3: ["규칙과 직함이 있어야 편한 사람", "남의 평가에 마음을 많이 쓰는 사람"],
    },
  },
  인성: {
    name: "배움·도와주는 어른",
    by: {
      0: ["기댈 어른 없이 혼자 배워 익힌 사람", "현장에서 부딪히며 크는 사람"],
      1: ["배운 걸 내 것으로 만드는 사람", "믿는 사람 한 명이 큰 힘이 되는 사람"],
      2: ["공부한 만큼 자리가 생기는 사람", "도와주는 어른이 곁에 있는 사람"],
      3: ["공부와 자격이 밑천인 사람", "생각이 많아 시작이 늦는 사람"],
    },
  },
};

/** 오행 — 가장 많을 때 / 없을 때 */
const OH_MOST: Record<string, string[]> = {
  목: ["새로 벌이는 힘이 넘치는 사람", "가만있으면 답답한 사람"],
  화: ["드러내고 알리는 힘이 큰 사람", "사람 앞에서 빛나는 사람"],
  토: ["한번 정하면 잘 안 움직이는 무게", "가진 걸 지키고 쌓는 힘"],
  금: ["끊고 맺는 게 분명한 사람", "싫은 건 그 자리에서 싫다고 하는 사람"],
  수: ["생각이 깊고 눈치가 빠른 사람", "정보와 사람을 모으는 사람"],
};
const OH_MISSING: Record<string, string[]> = {
  목: ["새로 시작하는 첫발이 늦다", "하던 일이 제일 편하다"],
  화: ["나를 알리는 데 서툴다", "잘해 놓고도 티를 못 낸다"],
  토: ["한곳에 오래 붙어 있기 힘들다", "모은 돈이 오래 안 머문다"],
  금: ["끊어야 할 때 못 끊는다", "싫은 소리를 못 한다"],
  수: ["쉬어 가는 법을 잘 모른다", "생각을 정리할 틈이 없다"],
};
/** 채우면 좋은 기운(용신) → 생활에서 하는 일 */
const YONG_ACT: Record<string, string> = {
  목: "새 일 하나 배우기 · 아침에 걷기 · 초록 소품",
  화: "낮에 햇볕 쬐며 걷기 · 먼저 인사하고 먼저 말 걸기 · 붉은 소품",
  토: "같은 시간에 밥 먹고 자기 · 흙길 걷기 · 노란 소품",
  금: "싫은 건 그 자리에서 싫다고 말하기 · 안 쓰는 물건 하나씩 버리기 · 흰 컵·흰 옷 같은 흰색 소품",
  수: "일찍 눕기 · 물가 걷기 · 검은 소품",
};
const FAVOR_PLAIN: Record<string, string> = { 유리: "밀어도 되는 때", 보통: "다지고 쌓는 때", 조심: "속도를 늦추고 지키는 때", 무거움: "줄이고 버티는 때" };
const TONE_PLAIN = { up: "밀어붙이는 해", flat: "다지는 해", down: "지키는 해 — 새 일을 벌이지 않는다" } as const;

/** 만 나이대에 맞는 생활 낱말 — 이 사람 나이에 안 맞는 말(퇴직·노후를 서른에)은 주지 않는다.
 *  W59: 통장·카드값·계약서 도장을 기본으로 주니 장마다 서류 이야기가 됐다(전 A 238문장 중 77). 겪었을 자리·순간으로 바꾸고, 돈 낱말은 돈 장(4·5·6·9·15)에만 따로 준다. 직업도 모른다 — 팀장·회식을 기본으로 주지 않는다. */
export function lifeWords(ageMan: number | null): string[] {
  const base = ["혼자 있는 밤", "집에 오는 길", "단체 카톡방", "모임 자리", "먼저 온 전화", "남의 부탁", "새해 다짐", "잠이 안 오는 새벽"];
  if (ageMan == null) return base;
  if (ageMan < 30) return [...base, "첫 일터", "친구 자취방", "동기들 소식", "소개팅", "퇴근길 버스"];
  if (ageMan < 45) return [...base, "또래 친구의 좋은 소식", "주말 약속", "일요일 저녁", "옮길까 말까 하던 일터", "오래된 친구"];
  if (ageMan < 60) return [...base, "동창 모임", "또래의 자랑", "장 보고 오는 길", "오래 해 온 일", "남 챙기느라 미룬 내 일", "부쩍 빨리 간 몇 해"];
  return [...base, "동네 모임", "오래된 친구", "새벽에 깬 시간", "남 챙기느라 미룬 내 일"];
}

const endAge = (range: string) => Number((range.match(/~(\d+)/) ?? [])[1]) || null;
const startAge = (range: string) => Number((range.match(/(\d+)~/) ?? [])[1]) || null;
const endYear = (years: string) => Number((years.match(/~(\d{4})/) ?? [])[1]) || null;

/** 용신과 가장 많은 기운이 같을 때(A: 토 5개에 용신 토) — 「많아서 굳는다」와 「더 채워라」가 부딪히지 않게 한 뜻으로만 쓴다. */
export const yongsinIsStrongest = (f: GradeFacts) => !!f.yongsin && !!f.strongest && f.yongsin.ko === f.strongest.ko;

/** 이 손님에게 표에 올라간 말들 — 결과지에 글자 그대로 몇 번 나왔는지 세는 데 쓴다(12/22 A 실측 「내 편도 많고 손 벌리는」 6번). */
export function plainPhrases(f: GradeFacts): string[] {
  const out: string[] = [];
  for (const g of f.sipseong.groups) out.push(...(SIP_PLAIN[g.label]?.by[bucket(g.count)] ?? []));
  if (f.strongest) out.push(...(OH_MOST[f.strongest.ko] ?? []));
  for (const m of f.missing) out.push(...(OH_MISSING[m] ?? []));
  return out.filter((t) => t.replace(/\s+/g, "").length >= 9);
}

/** 표 말이 글에 글자 그대로 나온 횟수 — 첫 글자(내/네 같은 말투 차이)는 빼고 공백 없이 8글자로 맞춘다. */
export function plainCopies(texts: string[], phrases: string[]): { phrase: string; n: number }[] {
  const body = texts.join(" ").replace(/\s+/g, "");
  return phrases
    .map((phrase) => {
      const key = phrase.replace(/\s+/g, "").slice(1, 9);
      return { phrase, n: key.length < 8 ? 0 : body.split(key).length - 1 };
    })
    .filter((x) => x.n > 0);
}

/** 사실 묶음 끝에 붙는 「손님 말 표」 */
export function plainBlock(f: GradeFacts): string {
  const L: string[] = [];
  L.push(`[손님 말 표 — 말풍선·한 줄 결론·직언·자세히 보기·그래서 이렇게·바쁘면 여기만·편지에는 사주 용어 대신 이 말을 쓴다. 뜻을 새로 지어내지 말고 여기서 고른다. 단 표 말 하나를 글자 그대로 쓰는 건 결과지 전체에서 두 번까지 — 나머지 장은 그 장 장면으로 풀어 쓴다(예: 「친구가 급하다며 카드를 빌려 달라고 해요」)]`);
  for (const g of f.sipseong.groups) {
    const t = SIP_PLAIN[g.label];
    if (t) L.push(`- ${g.label} ${g.count}개(${t.name}) → 「${t.by[bucket(g.count)].join("」 「")}」`);
  }
  const lv = f.ilgan.level;
  const strong = lv != null ? lv >= 6 : /태왕|극왕|신강/.test(f.ilgan.strength);
  const weak = lv != null ? lv <= 3 : /신약|극약/.test(f.ilgan.strength);
  L.push(`- 신강도 ${f.ilgan.strength || "-"} → ${strong ? "「고집이 세고 혼자 밀어붙이는 힘이 큰 사람」 「누가 뭐라 해도 내 판단이 먼저 서는 사람」" : weak ? "「도와주는 사람이 곁에 있을 때 잘 풀리는 사람」 「무리하면 금방 지치는 사람」" : "「치우치지 않고 상황 따라 맞추는 사람」 「한쪽으로 몰리지 않는 사람」"}`);
  if (f.strongest) L.push(`- 가장 많은 기운 ${f.strongest.ko} ${f.strongest.count}개 → 「${(OH_MOST[f.strongest.ko] ?? []).join("」 「")}」`);
  for (const m of f.missing) L.push(`- 없는 기운 ${m} → 「${(OH_MISSING[m] ?? []).join("」 「")}」`);
  if (f.yongsin) {
    if (yongsinIsStrongest(f)) {
      L.push(`- 채우면 좋은 기운(용신) ${f.yongsin.ko} = 가장 많은 기운과 같다 → 「타고난 큰 힘을 그대로 쓰는 쪽이 맞는 사주」로만 쓴다. 「너무 많아 굳는다」와 「더 채워라」를 한 장에 같이 쓰지 않는다. 생활: ${YONG_ACT[f.yongsin.ko] ?? ""}`);
    } else {
      L.push(`- 채우면 좋은 기운(용신) ${f.yongsin.ko} → 생활: ${YONG_ACT[f.yongsin.ko] ?? ""}`);
    }
  }
  const cur = f.daeun.current;
  if (cur) {
    const ea = endAge(cur.range);
    const ey = endYear(cur.years);
    L.push(`- 지금 시기(대운 ${cur.range}) → 「${ea ? `${ea}세까지` : "지금은"}${ey ? `(${ey}년까지)` : ""} ${FAVOR_PLAIN[cur.favor] ?? "흐름을 타는 때"}」`);
  }
  const next = f.daeun.rows.find((r) => r.when === "future");
  if (next) {
    const sa = startAge(next.range);
    L.push(`- 다음 시기(대운 ${next.range}) → 「${next.yearStart ? `${next.yearStart}년` : ""}${sa ? `(${sa}세)` : ""}부터는 ${FAVOR_PLAIN[next.favor] ?? "흐름이 바뀌는 때"}」`);
  }
  const top = new Set(f.wealth.topYears.map((t) => t.year));
  const best = f.wealth.best?.year;
  const leak = new Set(f.wealth.leakYears.map((t) => t.year));
  for (const y of f.years) {
    const tag = top.has(y.year)
      ? y.year === best
        ? `가장 큰돈이 들어오는 해${y.tone === "down" ? " · 들어온 돈을 바로 지키는 해" : ""}`
        : `${y.year < (best ?? 0) ? "맛보기로 먼저 돈이 붙는 해" : "이어서 한 번 더 돈이 붙는 해"}${y.tone === "down" ? " · 들어온 돈을 바로 지키는 해" : ""}`
      : leak.has(y.year) ? "돈이 새기 쉬운 해 — 보증·빌려주기·큰 계약을 멈추는 해" : TONE_PLAIN[y.tone];
    L.push(`- ${y.year}년${y.age != null ? `(${y.age}세)` : ""} ${y.verdict} → 「${tag}」`);
  }
  const side = f.workLean.side === "사업" ? "내 이름을 걸고 하는 일이 맞는 사람" : f.workLean.side === "조직" ? "할 일이 분명하게 정해진 데서 크게 되는 사람" : "큰 곳에 들어가 있되 내 이름으로 남는 일이 하나는 있어야 하는 사람";
  L.push(`- 사업이냐 조직이냐 ${f.workLean.side} → 「${side}」`);
  L.push(`- 바꿔 쓰기 예(모양만): 「재성 1개라」 → 「돈 들어오는 문이 하나뿐이라」 또는 「한 군데서 꾸준히 받는 돈이 맞아서」 · 「비겁 4개」 → 장마다 다르게 「부탁하는 사람이 자꾸 생겨요」 「같이 하자는 말을 자주 들어요」 「내 뜻대로 해야 속이 편해요」 · 「지금 대운이 유리」 → 「지금 시기」 칸의 말`);
  L.push(`- 이 손님 나이에 맞는 생활 낱말: ${lifeWords(f.person.ageMan).join(" · ")} (직업·가족은 모른다 — 회사에 다닌다, 결혼했다고 정해 놓고 쓰지 않는다)`);
  return L.join("\n");
}
