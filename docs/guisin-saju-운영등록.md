# 귀신사주 운영 상품 등록 준비

아직 실행하지 않았다. 아래는 운영 반영 시 담당자가 사용할 절차이며, 현재 작업에는 등록·배포·머지가 포함되지 않는다.

권장 명령(귀신사주 한 행만, 기존 행은 보존):

```powershell
node_modules\.bin\tsx.cmd scripts/seed-guixin-product.ts
```

대신 Supabase SQL Editor에서 실행할 SQL:

```sql
insert into public.products (slug, name, description, price, compare_at_price, display_order, is_active)
select 'guisin-saju', '귀신사주',
  '봉화 산골 안도순 할매의 생전 사주 풀이 — 니 앞을 막은 액운의 정체부터 돈, 인연, 인생의 황금기까지 열 편 쉰 두 장',
  39900, 500000, 25, true
where not exists (select 1 from public.products where slug = 'guisin-saju')
on conflict (slug) do nothing;
select id, slug, name, price, is_active from public.products where slug = 'guisin-saju';
```

되돌리기는 우선 비활성화를 권장한다. 주문과 연결된 행을 삭제하면 참조 제약으로 실패할 수 있다. 아래 두 방법 중 상황에 맞는 하나만 사용한다.

```sql
update public.products set is_active = false where slug = 'guisin-saju';
-- 주문 등 참조가 없고 이번에 신규 등록한 행임을 확인한 경우에만 삭제:
-- delete from public.products where slug = 'guisin-saju';
```

`pnpm seed:products`는 사용하지 않는다. 브리프의 2026-12-21 운영 조회 기록은 products 16행이며 guisin-saju와 saju-grade는 없었다. 전체 시드는 saju-grade까지 함께 추가한다. 이번에는 guisin-saju만 등록한다.

등록 후 확인: `/products/guisin-saju`가 DB 상품 행으로 표시되고, 주문 생성이 해당 상품 UUID를 찾는지 검수한다. 실제 결제 승인과 운영 쓰기는 별도 운영 반영 단계에서 다룬다.
