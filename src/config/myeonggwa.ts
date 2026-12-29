// 명운록 명과학(12/28 형님 「명과학 팔게 세팅해줘」) — 권 이름·묶음·값의 한 자리. 화면·주문·풀이가 전부 이 표를 쓴다.
// 정가 = 한 권 값(30,000원) × 권수. 한 권도 실제로 30,000원에 판다.

export const MG_VOLUMES = [
  { key: "평생운", slug: "mg-life", sub: "10년마다 바뀌는 큰 흐름" },
  { key: "액운", slug: "mg-guard", sub: "피해야 할 해와 달" },
  { key: "재물운", slug: "mg-money", sub: "돈이 들어오는 달 · 나가는 달" },
  { key: "연애운", slug: "mg-love", sub: "새 인연 · 다시 만날 때" },
  { key: "결혼운", slug: "mg-marriage", sub: "혼인의 때" },
  { key: "진로운", slug: "mg-career", sub: "이직 · 창업 · 승진의 때" },
  { key: "학업운", slug: "mg-study", sub: "시험 운이 오르는 달" },
  { key: "관계운", slug: "mg-people", sub: "돕는 사람 · 막는 사람" },
  { key: "건강운", slug: "mg-health", sub: "몸이 약해지는 시기" },
  { key: "자녀운", slug: "mg-child", sub: "자녀와의 인연" },
] as const;
export type MgVolumeKey = (typeof MG_VOLUMES)[number]["key"];

export const MG_UNIT_PRICE = 30_000;
export const MG_PACKS = [
  { slug: "mg-pack-10", name: "명운록 정본 10권", count: 10, price: 149_800, best: true },
  { slug: "mg-pack-6", name: "핵심 6권", count: 6, price: 99_800, best: false },
  { slug: "mg-pack-2", name: "입문 2권", count: 2, price: 39_800, best: false },
  { slug: "mg-pack-1", name: "한 권", count: 1, price: 30_000, best: false },
] as const;
export type MgPackSlug = (typeof MG_PACKS)[number]["slug"];

export const isMgPack = (slug: string): slug is MgPackSlug => MG_PACKS.some((p) => p.slug === slug);
export const mgPack = (slug: string) => MG_PACKS.find((p) => p.slug === slug) ?? null;
export const mgListPrice = (count: number) => MG_UNIT_PRICE * count;

/** 고른 권은 주문 입력의 concerns 한 줄로 싣는다(새 칸·새 표 없이): "[권] 평생운,액운" */
export const MG_PICK_TAG = "[권] ";
export const mgPickTag = (keys: readonly MgVolumeKey[]) => MG_PICK_TAG + keys.join(",");

/** 묶음과 꼬리표가 맞을 때만 권 slug 목록을 돌려준다. 권수·이름이 틀리거나 겹치면 null(주문을 받지 않는다). */
export function mgPickedSlugs(packSlug: string, concerns: readonly string[] | null | undefined): string[] | null {
  const pack = mgPack(packSlug);
  if (!pack) return null;
  if (pack.count === MG_VOLUMES.length) return MG_VOLUMES.map((v) => v.slug);
  const raw = concerns?.find((c) => c.startsWith(MG_PICK_TAG))?.slice(MG_PICK_TAG.length).split(",").map((s) => s.trim()) ?? [];
  const slugs = MG_VOLUMES.filter((v) => (raw as string[]).includes(v.key)).map((v) => v.slug as string);
  return raw.length === pack.count && slugs.length === pack.count ? slugs : null;
}
