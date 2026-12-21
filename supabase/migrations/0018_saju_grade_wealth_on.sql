-- 미적용: 운영 DB에 실행하지 않음. 형님 컨펌 뒤 Supabase SQL Editor 에서 한 번 실행.
-- 0018 재물운 사주(saju-grade-wealth) 단품 판매 켜기 — 사주 등급 결제 뒤 업셀(WealthUpsellCard)용.
--
-- 이 행이 켜져 있어야 /api/orders/create 가 재물운 주문을 받는다(꺼져 있으면 지금처럼 503).
-- 번호 0018: W10 브랜치(feat/saju-grade-15jang)가 0017_saju_grade_paid_product.sql 을 쓴다. 서로 다른 행이라 순서는 상관없다.
-- 0016 이 운영에 아직 없을 수 있어서 행을 통째로 upsert 한다(0016 과 같은 이름·설명·가격 + 켬).
--  · price 14,900 = 코드 견적(gradeRequestQuote)과 같은 값. 실제 청구액은 서버 견적이 정한다.
--  · is_addon = true: 홈·상품 목록·사이트맵·결과지 크로스셀에 안 뜬다(퍼널 안에서만 파는 상품).
--    전용 랜딩은 /products/saju-grade/wealth 가 따로 있다.
--  · 묶음(saju-grade-wealth-pack)은 켜지 않는다 — 사주 등급 본상품이 공용 주문 흐름에 올라간 뒤(W10) 따로.
-- 되돌리기: update public.products set is_active = false where slug = 'saju-grade-wealth';
insert into public.products (slug, name, description, price, display_order, is_active, is_addon)
values ('saju-grade-wealth', '재물운 사주', '사주 등급 라인의 결정론적 재물운 8부', 14900, 92, true, true)
on conflict (slug) do update
  set price = excluded.price,
      is_active = true,
      is_addon = true;

-- 확인: 한 줄, price 14900 · is_active true · is_addon true 여야 한다.
-- select slug, price, is_active, is_addon from public.products where slug = 'saju-grade-wealth';
