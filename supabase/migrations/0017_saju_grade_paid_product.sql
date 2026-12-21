-- 미적용: 운영 DB에 실행하지 않음. 형님 컨펌 뒤 실행한다(W10, 2026-12-22).
-- 사주 등급 결제를 공용 주문(orders → /api/orders/confirm → saju_results)으로 받기 위한 상품 행.
-- 결과 저장은 기존 saju_results(interpretation_md) 그대로라 테이블·컬럼 변경은 없다.
--
-- is_active=false: 홈 상품 목록에 띄우지 않는다(사주 등급은 /products/saju-grade 웹툰에서만 판다).
--   주문·승인·결과 생성·구매 신호·손익 표는 is_active 를 보지 않는다.
-- price=34900 은 표시·기록용이다. 실제 결제 금액은 /api/saju-grade/order 가 쿠폰 토큰을 검증해
--   24,900(쿠폰) 또는 34,900(정가)으로 정하고 orders.amount 에 남긴다.
-- on conflict do nothing: 이미 같은 slug 행이 있으면 건드리지 않는다(있다면 값만 눈으로 확인할 것).
insert into public.products (slug, name, description, price, display_order, is_active)
values ('saju-grade', '사주 등급 전체 풀이', '사주 등급 5부 15장 · 잠긴 풀이 4종 · 도사의 편지(웹툰형)', 34900, 91, false)
on conflict (slug) do nothing;

-- 실행 뒤 확인:
--   select id, slug, price, is_active from public.products where slug = 'saju-grade';
