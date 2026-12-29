// 사주 등급 두 길 시험(12/29 형님 「ㄱㄱ 이 방식으로 가자」) — 광고를 눌러 온 손님을 지금 길(old)과 짧은 길(two)로 나눈다.
// 나누는 곳은 middleware 하나. 주소(/products/saju-grade)는 그대로 두고 화면만 /products/saju-grade/two 로 바꿔 그린다.
// 한 번 정해진 길은 이 기기에서 30일 그대로다(쿠키 — old·two 두 글자뿐, 손님 정보 없음).
export type GradeWay = "old" | "two";

/** 짧은 길로 보내는 비율(%). 0 = 아무도 안 보낸다 — 이미 짧은 길로 정해진 손님도 지금 길로 돌아온다(끄는 스위치). */
export const GRADE_TWO_SHARE: number = 50;

export const WAY_COOKIE = "mr_way";
export const WAY_MAX_AGE = 30 * 24 * 60 * 60;
export const GRADE_TWO_PATH = "/products/saju-grade/two";

/** 미리보기·가족 카드·심사 로봇은 나누지 않는다. 광고 클릭 = 주소에 fbclid(funnel_land.fb 와 같은 기준). */
const SKIP = ["demo", "view", "for", "from", "cold"];
const ROBOT = /bot|crawl|spider|facebookexternalhit|facebookcatalog|preview|headless|lighthouse/i;

export function pickGradeWay({ params, cookie, ua, share = GRADE_TWO_SHARE, roll = Math.random }: {
  params: URLSearchParams; cookie?: string; ua: string; share?: number; roll?: () => number;
}): { way: GradeWay | null; fresh: boolean } {
  const none = { way: null, fresh: false } as const;
  if (share <= 0 || SKIP.some(k => params.has(k)) || ROBOT.test(ua)) return none;
  if (cookie === "old" || cookie === "two") return { way: cookie, fresh: false };
  if (!params.has("fbclid")) return none;
  return { way: roll() * 100 < share ? "two" : "old", fresh: true };
}

/** 지금 길로 정해진 손님인지(기록용) — 시험 밖 손님은 빈 값 */
export function readGradeWay(): GradeWay | undefined {
  try {
    const v = document.cookie.match(/(?:^|; )mr_way=(old|two)(?:;|$)/)?.[1];
    return v as GradeWay | undefined;
  } catch { return undefined; }
}
