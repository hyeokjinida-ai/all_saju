import type { SajuAnalysisResponse } from "../../src/lib/saju/saju-api";
import type { ResultView } from "../../src/lib/saju/result-view";
import { potentialHash } from "../../src/lib/saju/grade-potential";

// 외부 API/DB 없는 합성 회귀 표본. 실제 인구/만세력 표본으로 해석하지 않는다.
export function potentialSamples() {
  return Array.from({ length: 625 }, (_, i) => {
    const birthDate = `${1970 + Math.floor(i / 25)}-${String(i % 12 + 1).padStart(2, "0")}-${String(i % 25 + 1).padStart(2, "0")}`;
    const gender = i % 2 ? "male" as const : "female" as const;
    const keys = ["bigyeop", "siksang", "jaeseong", "gwanseong", "inseong"];
    const summary: Record<string, number> = Object.fromEntries(keys.map(k => [k, 0]));
    for (let j = 0; j < 8; j++) summary[keys[potentialHash(`${birthDate}|${j}`) % 5]]++;
    const analysis: SajuAnalysisResponse = { sipseong: { summary },
      sinStrength: { strength: ["신약", "태왕", "중화"][i % 3] },
      hwagae: { formed: i % 4 === 0 }, dohwa: { formed: i % 3 === 0 },
      guiin: { cheoneul: { formed: i % 5 === 0 } },
    };
    const view: ResultView = { brand: { title: "", sub: "" }, ilgan: { element: "earth", title: "", type: "" }, birthLine: "",
      pillars: [{ label: "태어난 날", isDay: true, gan: { char: "戊", read: "무", element: "earth" }, ji: { char: "午", read: "오", element: "fire" } }],
      ohaeng: [], categories: [] };
    // 현재 HEAD의 기존 8지표 공식으로 산출한 비교 수치.
    const s = summary;
    const legacy = [46 + s.inseong * 15 + (i % 4 === 0 ? 4 : 0), 46 + s.bigyeop * 13 + s.siksang * 6,
      46 + s.jaeseong * 16 + s.siksang * 4, 46 + s.gwanseong * 13 + s.inseong * 5,
      44 + s.siksang * 15 + (i % 3 === 0 ? 5 : 0),
      44 + s[gender === "male" ? "jaeseong" : "gwanseong"] * 12 + s.inseong * 3 + (i % 5 === 0 ? 5 : 0),
      44 + s.inseong * 10 + s.gwanseong * 7 + [4, 5, 8][i % 3],
      46 + s.gwanseong * 11 + s.inseong * 5 + 4].map(n => Math.round(Math.max(30, Math.min(99, n))));
    return { birthDate, gender, analysis, view, legacy };
  });
}

export function scoreStats(values: number[]) {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return { n: values.length, mean, sd: Math.sqrt(values.reduce((n, v) => n + (v - mean) ** 2, 0) / values.length),
    min: Math.min(...values), max: Math.max(...values), below80: values.filter(v => v < 80).length / values.length * 100 };
}
