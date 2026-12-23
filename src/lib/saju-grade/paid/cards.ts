// 데이터 카드 — 전부 사실 묶음에서 코드가 그린다. AI는 카드에 글자 하나도 쓰지 않는다(v3).
import { ELEMENT_META } from "@/lib/saju/result-view";
import type { GradeFacts } from "./facts";
import type { CardKind } from "./outline";
import type { GradeCard } from "./types";

const ELEMENT_INK: Record<string, string> = { 목: "#2f6b4a", 화: "#9E3B2E", 토: "#85641c", 금: "#56606c", 수: "#36588f" };
const SIP_INK: Record<string, string> = { 비겁: "#85641c", 식상: "#2f6b4a", 재성: "#9E3B2E", 관성: "#56606c", 인성: "#36588f" };

const groupCount = (f: GradeFacts, label: string) => f.sipseong.groups.find((g) => g.label === label)?.count ?? 0;
const yearLabel = (y: { year: number; age: number | null }) => `${y.year}년${y.age != null ? ` · ${y.age}세` : ""}`;
const charsSub = (f: GradeFacts) => (f.person.timeUnknown ? `확인된 ${f.person.knownChars}글자 기준` : "사주팔자 8글자 기준");

/** 대운 유불리 → 그 시기에 할 일(고정 문구, 숫자 없음) */
const FAVOR_TODO: Record<string, string> = { 유리: "넓히고 벌리는 때", 보통: "다지고 쌓는 때", 조심: "속도를 늦추고 지키는 때", 무거움: "줄이고 버티는 때" };

export function cardFor(kind: CardKind, f: GradeFacts): GradeCard | null {
  switch (kind) {
    case "bars": {
      const rows = [...f.potential].sort((a, b) => b.score - a.score).slice(0, 5)
        .map((p) => [p.label, p.score, p.percent ? `상위 ${p.percent}%` : ""] as [string, number, string]);
      return { kind: "bars", title: "돈이 되는 재능 순위", sub: "100점 만점", rows, max: 100 };
    }
    case "distance": {
      const rel = f.sinsal.filter((s) => ["도화살", "홍염살", "천을귀인"].includes(s.name)).map((s) => s.name);
      return {
        kind: "facts", title: "사람 사이 거리 지표",
        rows: [["비겁 · 나와 같은 편", `${groupCount(f, "비겁")}개`], ["인성 · 받아 주는 힘", `${groupCount(f, "인성")}개`],
          ["신강도", f.ilgan.strength || "-"], ["관계의 별", rel.length ? rel.join(" · ") : "없음"]],
      };
    }
    case "stress":
      return {
        kind: "gauge", title: "기운의 세기", level: f.ilgan.level, max: 7, left: "신약", right: "신강", label: f.ilgan.strength || "-",
        tip: [f.strongest ? `가장 많은 기운 ${f.strongest.ko} ${f.strongest.count}개` : "", f.missing.length ? `없는 기운 ${f.missing.join("·")}` : "빠진 기운 없음"].filter(Boolean).join(" · "),
      };
    case "timeline": {
      const rows = f.daeun.rows.filter((r) => r.yearStart != null);
      const now = rows.findIndex((r) => r.when === "now");
      const pick = now >= 0 ? rows.slice(Math.max(0, now - 1), now + 3) : rows.slice(0, 4);
      if (!pick.length) return null;
      return {
        kind: "timeline", title: "대운 연표",
        items: pick.map((r) => ({ when: `${r.yearStart}`, label: `${r.range} · ${r.favor}`, state: r.when === "past" ? "past" : r.when === "now" ? "now" : "next" })),
        tip: f.wealth.best ? `가장 큰돈이 들어오는 해 · ${f.wealth.best.year}년` : undefined,
      };
    }
    case "years":
      if (!f.years.length) return null;
      return {
        kind: "years", title: "앞으로 5년, 돈의 흐름",
        // 4장이 「가장 큰돈이 들어오는 해」라 한 해에 여기서 「소흉」이 붙으면 앞뒤가 다르다(12/23 C 실측) — 돈 흐름 표라 돈 판정을 앞세운다
        items: f.years.map((y) => {
          const leak = f.wealth.leakYears.some((x) => x.year === y.year), top = f.wealth.topYears.some((x) => x.year === y.year);
          const money = f.wealth.best?.year === y.year ? "가장 큰돈" : top && !leak ? "돈이 붙는 해" : "";
          return { year: y.year, age: y.age, verdict: money || y.verdict, tone: money ? "up" as const : y.tone };
        }),
        tip: f.wealth.leakYears.length ? `조심할 해 · ${f.wealth.leakYears.map((y) => `${y.year}년`).join(", ")}` : "흉으로 판정된 해 없음 · 새는 습관만 막으면 돼",
      };
    case "months12": {
      if (!f.months.length) return null;
      const by = (c: string) => f.months.filter((m) => m.cls === c).map((m) => `${m.month}월`).join("·");
      return {
        kind: "months12", title: "좋은 달 · 피할 달",
        legend: [["추진", "#D4A037"], ["점검", "#E1D5BC"], ["피함", "#9E3B2E"]],
        items: f.months.map((m) => ({ label: m.label, cls: m.cls })),
        tip: [by("추진") && `추진 ${by("추진")}`, by("피함") && `피함 ${by("피함")}`].filter(Boolean).join(" · "),
      };
    }
    case "work": {
      const top = [...f.potential].sort((a, b) => b.score - a.score).slice(0, 2);
      const workStars = f.sinsal.filter((s) => ["화개살", "역마살", "장성살", "반안살", "지살"].includes(s.name)).map((s) => s.name);
      return {
        kind: "facts", title: "일의 결",
        rows: [["가장 많은 십성", f.sipseong.dominant ? `${f.sipseong.dominant.label} ${f.sipseong.dominant.count}개` : "고르게 퍼짐"],
          ...top.map((p, i) => [`재능 ${i + 1}위`, `${p.label} ${p.score}점`] as [string, string]),
          ["일의 별", workStars.length ? workStars.join(" · ") : "없음"]],
      };
    }
    case "versus":
      return {
        kind: "versus", title: "사업이냐 조직이냐",
        left: { label: "조직 쪽", score: f.workLean.org }, right: { label: "사업 쪽", score: f.workLean.biz },
        verdict: f.workLean.side, tip: f.workLean.reason,
      };
    case "sip5": {
      const max = Math.max(...f.sipseong.groups.map((g) => g.count));
      return {
        kind: "sip5", title: "십성으로 본 재물그릇", sub: charsSub(f).replace(" 8글자", ""),
        items: f.sipseong.groups.map((g) => [g.label, g.count, SIP_INK[g.label] ?? "#8A7E69", g.count === max && max > 0 ? "제일 많아" : g.count === 0 ? "비어 있음" : ""] as [string, number, string, string]),
        tip: `재물그릇 점수 ${f.wealth.score}점`,
      };
    }
    case "partner": {
      const love = f.sinsal.filter((s) => ["도화살", "홍염살"].includes(s.name)).map((s) => s.name);
      const partnerStar = f.person.gender === "female" ? ["관성 · 남자를 뜻하는 별", `${groupCount(f, "관성")}개`] : ["재성 · 여자를 뜻하는 별", `${groupCount(f, "재성")}개`];
      return {
        kind: "facts", title: "인연의 결",
        rows: [["짝의 결", f.inyeon.partnerKind || "-"], ...(f.inyeon.spouseSeat ? [["배우자 자리", f.inyeon.spouseSeat] as [string, string]] : []),
          partnerStar as [string, string], ["매력의 별", love.length ? love.join(" · ") : "없음"]],
      };
    }
    case "inyeonTimeline": {
      const items: { when: string; label: string; state: "past" | "now" | "next" }[] = [];
      if (f.daeun.current) items.push({ when: "지금", label: `${f.daeun.current.range} 대운 · ${f.daeun.current.favor}`, state: "now" });
      // topYears 는 점수순(가장 큰 해가 [0]) — 시간 줄은 해 오름차순으로 보여 준다(W26 「지금 2029 2028」 뒤집힘).
      for (const y of [...f.inyeon.topYears].sort((a, b) => a.year - b.year)) items.push({ when: `${y.year}`, label: "인연이 크게 움직이는 해", state: "next" });
      if (!items.length) return null;
      return { kind: "timeline", title: "인연이 움직이는 때", items,
        tip: f.inyeon.topMonths.length ? `들어오기 좋은 달 · ${f.inyeon.topMonths.join(", ")}` : undefined };
    }
    case "conflict":
      return {
        kind: "facts", title: "관계에서 되풀이되는 버릇",
        rows: [["판정", f.inyeon.pattern || "-"], ["신강도", f.ilgan.strength || "-"], ["비겁 · 내 고집의 뿌리", `${groupCount(f, "비겁")}개`]],
      };
    case "ohaeng5":
      return ohaengCard(f, "채워야 할 기운");
    case "sinsal":
      return sinsalCard(f, "네 사주에 붙은 별");
    case "roadmap3": {
      // 세 칸 = 기준 해 · 그다음 해를 덮는 대운 · 그 뒤 대운. 기간 이름은 대운 연도에서 코드가 만든다.
      const y = f.person.focusYear;
      const span = (r: { years: string }) => r.years.split("~").map(Number) as [number, number];
      const rows = f.daeun.rows.filter((r) => /^\d{4}~\d{4}$/.test(r.years));
      const i = rows.findIndex((r) => { const [a, b] = span(r); return a <= y + 1 && y + 1 <= b; });
      const second = i >= 0 ? rows[i] : null;
      const third = i >= 0 ? rows[i + 1] ?? null : null;
      const period = (a: number, b: number) => (a === b ? `${a}년` : `${a}~${b}년`);
      const label2 = second ? period(Math.max(y + 1, span(second)[0]), span(second)[1]) : period(y + 1, y + 3);
      const label3 = third ? period(span(third)[0], span(third)[1]) : period(y + 4, y + 9);
      const firstFuture = rows.find((r) => r.when === "future");
      const name = (r: typeof second) => (!r ? "대운" : r.when === "now" ? "지금 대운" : r === firstFuture ? "다음 대운" : "그다음 대운");
      return {
        kind: "roadmap3", title: "10년 로드맵",
        items: [
          [`${y}년`, "올해의 한 가지", f.yongsin ? `${f.yongsin.ko} 기운 채우기 · ${f.yongsin.color}` : "기본기 다지기"],
          [label2, second ? `${name(second)} · ${second.favor}` : "다음 흐름", second ? FAVOR_TODO[second.favor] ?? "흐름을 타는 때" : "흐름을 타는 때"],
          [label3, third ? `${name(third)} · ${third.favor}` : "그다음 흐름", third ? FAVOR_TODO[third.favor] ?? "흐름이 바뀌는 때" : "흐름이 바뀌는 때"],
        ],
        tip: f.wealth.best ? `가장 큰돈이 들어오는 해 · ${f.wealth.best.year}년` : undefined,
      };
    }
  }
}

/** 15장 둘째 카드 — 6장의 좋은 달·피할 달을 기준 해만 「○○○○년 달력」으로 한 번 더(W15). 새 계산 없음. */
export function calendarCard(f: GradeFacts): GradeCard | null {
  const y = f.person.focusYear;
  const ms = f.months.filter((m) => m.year === y);
  if (ms.length < 3) return null;
  const by = (c: string) => ms.filter((m) => m.cls === c).map((m) => `${m.month}월`).join("·");
  return {
    kind: "months12", title: `${y}년 달력`,
    legend: [["추진", "#D4A037"], ["점검", "#E1D5BC"], ["피함", "#9E3B2E"]],
    items: ms.map((m) => ({ label: `${m.month}월`, cls: m.cls })),
    tip: [by("추진") && `밀 달 ${by("추진")}`, by("피함") && `멈출 달 ${by("피함")}`].filter(Boolean).join(" · "),
  };
}

export function ohaengCard(f: GradeFacts, title: string): GradeCard {
  const own = f.ohaeng.find((o) => o.ko === f.yongsin?.ko)?.count;
  return {
    kind: "ohaeng5", title, sub: charsSub(f),
    items: f.ohaeng.map((o) => [ELEMENT_META[o.key].hanja, o.ko, o.count, ELEMENT_INK[o.ko] ?? "#8A7E69"] as [string, string, number, string]),
    // 개수가 있는데 「부족하다」고 하면 표와 글이 어긋나 보인다(12/23 B 실측: 금 2개) — 까닭을 표 밑에 적는다
    tip: f.yongsin ? `용신 ${f.yongsin.ko}(${f.yongsin.hanja}) · 색 ${f.yongsin.color} · 방향 ${f.yongsin.dir}${(own ?? 0) > 0 ? ` · ${own}개 있어도 네 사주엔 더 필요한 기운이야` : ""}` : undefined,
  };
}

export function sinsalCard(f: GradeFacts, title: string): GradeCard {
  return {
    kind: "sinsal", title,
    items: f.sinsal.map((s) => [s.kind, `${s.name}${s.count > 1 ? ` ${s.count}개` : ""}`, s.meaning] as [string, string, string]),
    tip: f.sinsal.length ? undefined : "원국에 붙은 신살 없음 · 대운과 만나는 해에만 움직여",
  };
}

export function sipCard(f: GradeFacts, title: string): GradeCard {
  return {
    kind: "sip5", title, sub: charsSub(f).replace(" 8글자", ""),
    items: f.sipseong.groups.map((g) => [g.label, g.count, SIP_INK[g.label] ?? "#8A7E69",
      f.sipseong.dominant && g.label === f.sipseong.dominant.label ? "제일 많아" : g.count === 0 ? "비어 있음" : ""] as [string, number, string, string]),
  };
}

export function ilganCard(f: GradeFacts): GradeCard {
  return { kind: "ilgan", title: "나를 뜻하는 글자", hanja: f.ilgan.hanja, ko: f.ilgan.ko, element: f.ilgan.elementKo, strength: f.ilgan.strength, line: f.ilgan.title };
}

/** 잠긴 풀이 4종의 작은 그림 */
export function secretCard(key: "ilgan" | "ohaeng" | "sinsal" | "sipseong", f: GradeFacts): GradeCard {
  if (key === "ilgan") return ilganCard(f);
  if (key === "ohaeng") return ohaengCard(f, "다섯 기운");
  if (key === "sinsal") return sinsalCard(f, "붙은 별");
  return sipCard(f, "십성의 흐름");
}

/** 로드맵 세 칸의 기간 이름 — 숫자는 코드가 정한다. */
export function roadmapLabels(f: GradeFacts): [string, string, string] {
  const y = f.person.focusYear;
  const next = f.daeun.nextStart;
  if (next && next > y + 1) return [`${y}년`, `${y + 1}~${next - 1}년`, `${next}년~`];
  return [`${y}년`, `${y + 1}~${y + 3}년`, `${y + 4}~${y + 9}년`];
}

export { yearLabel };
