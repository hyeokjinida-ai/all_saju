# 귀신사주 운영 상품 등록 준비

2026-12-22 기준 운영 DB에 `guisin-saju` 행이 등록되어 있다(`bbe3f7b3-fec3-46d9-a9d6-e7f24c66995c`, 39,900원, active). 아래 스크립트·SQL은 새 환경·재등록용 멱등 절차로 남겨 둔다.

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

## 2026-12-22 운영 검증 기록

- `origin/main`(`1ebdc1a`)을 Vercel 운영(`all-saju`·`all-saju_b`)에 배포한 상태에서 검수용 대기 주문(`ord_21c2IPtJ0mNgmpt7glLu`)을 paid로 바꾸고 `generateResultForOrder`를 실행 → 결과 `ok=true`, `pending=0`, 10편·52장.
- `/results/{id}` 운영 화면에서 제목·원국·다섯 갈래 앵커·10편 52장·고지까지 정상 렌더링을 확인했다(가로 넘침 없음).
- 검수 뒤 결과 행은 삭제하고 주문은 pending으로 되돌려 운영 데이터를 원상태로 복구했다.
- 2026-12-22 검증 기준 `scripts/test-guixin-result-flow.ts` 통과(`__FLOW_OK__`).
