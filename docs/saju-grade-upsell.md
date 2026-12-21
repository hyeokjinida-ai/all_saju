# 사주 등급과 재물운 패키지

`NEXT_PUBLIC_SAJU_GRADE_UPSELL` 기본값은 off다. QA는 `/products/saju-grade?demo=1&upsell=variant`(`upsell=control` 대조군)을 사용한다. 강제 파라미터는 플래그가 꺼져 있어도 동작한다. 플래그를 `1`로 설정해 빌드하면 방문자 쿠키 `myr_grade_upsell_unit_v1` 기준 결정론적 50:50 배정을 한다.

| 구성 | 정가 | 오늘 할인 | 묶음 추가 할인 | 최종가 |
| --- | ---: | ---: | ---: | ---: |
| 사주 등급 | 54,600 | 19,700 | 0 | 34,900 |
| 재물운 사주 8부 | 14,900 | 0 | 0 | 14,900 |
| 사주 등급 + 재물운 | 69,500 | 19,700 | 5,000 | 44,800 |

패키지 버튼과 PaySheet 진입이 활성화되었다. 재물운 SKU는 `saju-grade-wealth`, 패키지는 `saju-grade-wealth-pack`이다. 과거 비활성 상품 `wealth-saju`는 변경하지 않는다. 공용 가격 계산은 `src/lib/saju/grade-upsell.ts`에서 수행한다.

Supabase가 placeholder인 프리뷰에서 PaySheet는 **미리보기 · 가상 결제(실제 결제 아님)**을 표시한다. 이메일·로그인·토스 SDK가 필요하지 않으며 `/checkout`으로 이동하지 않는다. 패키지 결제 후 `/mypage/orders?preview=1`에 주문 한 건과 두 이용 권한을 기록한다. [재물운 보기]는 같은 주문에 저장된 입력과 분석으로 8부를 연다.

`/api/orders/create`는 신규 SKU와 명시적인 사주 등급 SKU의 가격을 인증·DB 이전에 대조한다. 요청 금액이 없거나 다르면 `409 PRICE_MISMATCH`와 서버 quote를 반환한다. 기존 UUID 기반 사주 등급 단품의 실제 주문 계약과 Supabase 로직은 유지한다. 운영 환경의 신규 SKU는 운영 결제·권한 연동이 완료되기 전 `503 CHECKOUT_NOT_CONFIGURED`로 접수를 받지 않는다.

프리뷰 저장·권한·본문·검수는 [재물운 구현 문서](./saju-grade-wealth.md)를 따른다. 운영 상품 SQL은 미적용 상태로 제공하며 이 작업에서 DB 쓰기나 실결제를 실행하지 않는다.
