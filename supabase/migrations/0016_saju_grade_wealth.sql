-- 미적용: 운영 DB에 실행하지 않음. 결제·권한 운영 연동 검토 후 별도 적용.
-- 기존 wealth-saju는 그대로 두며 재활성화하지 않음.
insert into public.products (slug, name, description, price, display_order, is_active)
values
 ('saju-grade-wealth', '재물운 사주', '사주 등급 라인의 결정론적 재물운 8부', 14900, 92, false),
 ('saju-grade-wealth-pack', '사주 등급 + 재물운 사주', '동일 명식의 사주 등급과 재물운 8부 패키지', 44800, 93, false)
on conflict (slug) do update set price = excluded.price, description = excluded.description;
-- is_active=false: 운영 결제/결과 권한의 승인된 연동 전까지 노출하지 않음.
