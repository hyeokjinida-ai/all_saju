-- 미적용: 운영 DB에 실행하지 않음. 형님 컨펌 뒤 Supabase SQL Editor 에서 한 번 실행.
-- 0020 명운록 명과학(12/28 형님 「그냥 저 명과학 팔게 세팅해줘」) — 권 10개 + 묶음 4개 상품 행.
--
-- 이름·값은 코드 표 src/config/myeonggwa.ts 와 같아야 한다(MG_VOLUMES · MG_PACKS). 실제 청구액은 서버가 그 표에서 정한다
-- (/api/orders/create — 묶음이면 회원 할인 없이 표 값 그대로).
--
-- 권 10개(mg-life … mg-child)
--  · 손님이 직접 사는 상품이 아니다 — 묶음이 고른 권을 이 이름으로 한 권씩 쓴다(saju_results.product_slug).
--  · is_addon = true: 홈·상품 목록·사이트맵·결과지 크로스셀에 안 뜬다.
--  · is_active = false: 권 하나만 따로 주문되지 않게 막는다(한 권은 mg-pack-1 로 판다). 풀이·결과지는 is_active 를 안 본다.
--
-- 묶음 4개(mg-pack-10 · mg-pack-6 · mg-pack-2 · mg-pack-1)
--  · 결제되는 상품. 고른 권은 주문 입력 concerns 의 「[권] 평생운,액운」 한 줄에 실린다(새 칸·새 표 없음).
--  · bundle_slugs 는 비워 둔다(null) — 무엇을 쓸지는 상품 행이 아니라 손님이 고른 권이다(generate-result 명과학 갈래).
--  · compare_at_price = 30,000원 × 권수(정가). 0010 의 check(compare_at_price >= price) 를 지킨다.
--  · is_addon = true: 홈 목록에 따로 안 뜨고, 명과학 상품 화면(/products/myeonggwa)에서만 판다.
--
-- 되돌리기:
--   update public.products set is_active = false
--    where slug in ('mg-pack-10','mg-pack-6','mg-pack-2','mg-pack-1');
--   -- 주문이 하나도 없을 때만 지운다(orders.product_id 가 걸려 있으면 지우지 말고 위처럼 끈다):
--   -- delete from public.products where slug like 'mg-%' and not exists (select 1 from public.orders o where o.product_id = products.id);

insert into public.products (slug, name, description, price, compare_at_price, display_order, is_active, is_addon, bundle_slugs)
values
  ('mg-life',     '명과학 평생운', '10년마다 바뀌는 큰 흐름 — 명과학 정밀분석 리포트 한 권', 30000, null, 201, false, true, null),
  ('mg-guard',    '명과학 액운',   '피해야 할 해와 달 — 명과학 정밀분석 리포트 한 권',       30000, null, 202, false, true, null),
  ('mg-money',    '명과학 재물운', '돈이 들어오는 달 · 나가는 달 — 명과학 정밀분석 리포트 한 권', 30000, null, 203, false, true, null),
  ('mg-love',     '명과학 연애운', '새 인연 · 다시 만날 때 — 명과학 정밀분석 리포트 한 권',  30000, null, 204, false, true, null),
  ('mg-marriage', '명과학 결혼운', '혼인의 때 — 명과학 정밀분석 리포트 한 권',             30000, null, 205, false, true, null),
  ('mg-career',   '명과학 진로운', '이직 · 창업 · 승진의 때 — 명과학 정밀분석 리포트 한 권', 30000, null, 206, false, true, null),
  ('mg-study',    '명과학 학업운', '시험 운이 오르는 달 — 명과학 정밀분석 리포트 한 권',     30000, null, 207, false, true, null),
  ('mg-people',   '명과학 관계운', '돕는 사람 · 막는 사람 — 명과학 정밀분석 리포트 한 권',   30000, null, 208, false, true, null),
  ('mg-health',   '명과학 건강운', '몸이 약해지는 시기 — 명과학 정밀분석 리포트 한 권',      30000, null, 209, false, true, null),
  ('mg-child',    '명과학 자녀운', '자녀와의 인연 — 명과학 정밀분석 리포트 한 권',          30000, null, 210, false, true, null),
  ('mg-pack-10',  '명운록 정본 10권', '명과학 정밀분석 리포트 열 권 전부',          149800, 300000, 191, true, true, null),
  ('mg-pack-6',   '핵심 6권',              '명과학 정밀분석 리포트 — 고른 여섯 권',       99800, 180000, 192, true, true, null),
  ('mg-pack-2',   '입문 2권',              '명과학 정밀분석 리포트 — 고른 두 권',         39800,  60000, 193, true, true, null),
  ('mg-pack-1',   '한 권',                 '명과학 정밀분석 리포트 — 고른 한 권',         30000,  30000, 194, true, true, null)
on conflict (slug) do update
  set name = excluded.name,
      description = excluded.description,
      price = excluded.price,
      compare_at_price = excluded.compare_at_price,
      is_active = excluded.is_active,
      is_addon = excluded.is_addon,
      bundle_slugs = excluded.bundle_slugs;

-- 확인: 14줄. 권 10줄은 30000 · is_active false · is_addon true, 묶음 4줄은 표 값 · is_active true · is_addon true.
-- select slug, name, price, compare_at_price, is_active, is_addon, bundle_slugs from public.products where slug like 'mg-%' order by display_order;
