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

## W63 — 등급 결제 화면에서 「재물운 같이 보기」 (2026-12-24)

결제수단 바로 위 체크 한 줄(처음엔 안 체크). 체크하면 결제 단추 금액이 등급 값 + 9,900원으로 바뀐다. 쿠폰은 등급 값에만 걸린다.

| 등급 값 | 같이 안 봄 | 같이 봄 |
| --- | ---: | ---: |
| 정가 | 34,900 | 44,800 |
| 다시 옴 쿠폰 | 24,900 | 34,800 |
| 머뭇거림 쿠폰 | 19,900 | 29,800 |

- **스위치:** `GRADE_WEALTH_ADDON`(`src/config/saju-grade-checkout.ts`). false면 체크 줄을 안 그리고 서버도 묶음 주문을 409 `ADDON_OFF`로 거절한다. 이미 결제된 묶음 주문의 두 풀이·복구·메일은 스위치와 상관없이 나간다. 체크 줄 큰 글 후보 셋은 같은 파일의 `GRADE_WEALTH_ADDON_COPY`, 고르는 값은 `GRADE_WEALTH_ADDON_PICK`이다.
- **값:** `/api/saju-grade/order`가 정한다(`gradeWealthAddonQuote`). 화면은 `addon:"wealth"`와 보인 합계(`displayedAmount`)를 보낸다. 서버 합계와 다르면 주문 행을 만들지 않고 409 `PRICE_MISMATCH`와 새 값을 돌려준다.
- **상품 행을 쓰지 않는 이유(12/24 운영 DB 읽기):** `saju-grade-wealth-pack` 행은 꺼져 있고 `bundle_slugs`가 비어 있다. 그래서 주문 상품은 `saju-grade` 그대로 두고, 서버가 `saju_inputs.concerns`에 `[프로필] 같이 받는 풀이: 재물운`을 남긴다(`src/lib/saju/grade-wealth-addon.ts`). 표 변경과 운영 DB 쓰기는 없다. 공용 주문(`/api/orders/create`)은 손님이 보낸 concerns에서 이 표시를 지운다.
- **결과:** `generateResultForOrder`가 등급 → 재물운 순서로 두 장을 만든다(재물운은 규칙 기반이라 LLM을 쓰지 않는다). 재물운만 실패하면 등급은 먼저 나가고, 그 주문은 미완으로 남아 `recover-results`가 재물운만 채운다. 등급이 실패하면 재물운은 저장되고 복구가 등급만 채운다. 메일은 둘 다 된 뒤 한 통이 가고 단추가 둘이다.
- **화면:** 묶음 손님에게는 재물운 추가 판매 카드 대신 「재물운 보기」(`WealthOwnedCard`)를 보인다. 자리는 대기 화면, 결과지 5장 뒤, 결과지 끝이다. 재물운 결과지 맨 위에는 「사주 등급 전체 풀이로 돌아가기」가 붙는다. 마이페이지와 관리자 주문 목록은 등급을 대표로 열고 재물운 링크를 따로 단다.
- **돈:** 주문 한 건이 곧 결제액 한 번이다. 구매 장부, 메타 CAPI(content_ids `saju-grade`, value 44,800), 손익 모두 한 번만 센다.
- **기록(우리 DB만):** `funnel_pay` s=`addon_view`·`addon_on`·`addon_off`, 묶음 주문은 s=`order`에 `addon=1`을 붙인다. 이탈 화면(/admin/funnel) 결제칸 절에 「재물운 같이 담기 — 체크 줄 봄 · 체크 · 체크 풀기 · 묶음 구매」 한 줄로 보인다. 묶음 구매는 구매 장부 주문의 표시로 센다.
- **시험:** `node node_modules/tsx/dist/cli.mjs scripts/test-grade-wealth-bundle.ts`(가짜 DB·토스·CAPI·메일, 등급 생성기만 가짜). 이탈 화면 집계는 `scripts/test-funnel-aggregate.ts` ⑨에 있다.
