# 사주 등급 패키지 미리보기

현재 재물운 사주는 플레이스홀더이며 구매할 수 없다. 단품의 주문·결제·저장 경로는 기존 그대로다.

- 기본: `NEXT_PUBLIC_SAJU_GRADE_UPSELL` 미설정 또는 `0` → control.
- A/B: 빌드 환경에서 `NEXT_PUBLIC_SAJU_GRADE_UPSELL=1` → 방문자 쿠키 `myr_grade_upsell_unit_v1`을 기준으로 결정론적 50:50 배정. 재빌드 필요.
- QA: 환경변수를 `1`로 설정해 빌드한 경우에만 `/products/saju-grade?demo=1&upsell=variant` 또는 `upsell=control`로 그룹을 지정할 수 있다. 결제 잠금은 해제하지 않는다.
- 중지: 환경변수를 `0`으로 바꾸고 재빌드. 미설정 또는 `1`이 아닌 경우 QA 파라미터도 control로 고정한다. UI 플래그와 서버 구매 잠금은 별개다.
- 기본 단품 가격이 34,900원, 비교 가격이 54,600원일 때만 피커를 노출한다. 상품 가격이 달라지면 기존 화면으로 돌아간다.

공용 계산은 `src/lib/saju/grade-upsell.ts`를 사용한다.

| 항목 | 단품 | 패키지 미리보기 |
| --- | ---: | ---: |
| 정가 합계 | 54,600 | 69,500 |
| 기본 할인 | 19,700 | 19,700 |
| 패키지 추가 할인 | 0 | 5,000 |
| 모두 할인 | 19,700 (36%) | 24,700 (36%) |
| 최종가 | 34,900 | 44,800 |

패키지는 버튼 비활성화, PaySheet 진입과 주문 콜백 검사, API의 사전 SKU 검사로 차단한다. `/api/orders/create`는 예약 SKU `saju-grade-wealth-pack`·`saju-grade-wealth-placeholder` 또는 패키지 선택 표시를 받으면 인증·상품 조회·DB 접근 전에 `409 SAJU_GRADE_PACK_UNAVAILABLE`을 반환한다. 요청 금액을 조작해도 같은 결과다. 단품 요청 본문과 서버 금액 계산은 변경하지 않았다.

실제 재물운 상품 출시 시 카탈로그의 실제 SKU·가격, 결제 후 재물운 이용 권한과 주문내역 연결을 완성하고 서버 잠금을 함께 검토해야 한다. 노출 플래그를 켜거나 DB 상품만 추가해도 구매가 열리지는 않는다. 현재 상태에서 준비되지 않은 풀이를 판매하지 않도록 의도한 잠금이다.

실제 할인 종료 시각이 없어 샘플 카운트다운은 제거했다. 랜딩·입력폼의 `hero.mp4`는 유지했다.

검증:

```powershell
node node_modules/typescript/bin/tsc --noEmit
node --import tsx scripts/test-saju-grade.ts
node --import tsx scripts/test-saju-grade-upsell.ts
$env:NEXT_DIST_DIR = '.next-verify-upsell'
# Windows 개발용 페이지가 공용 TEMP 전체를 탐색하지 않도록 빌드용 임시 폴더를 격리한다.
New-Item -ItemType Directory -Path '.verify-temp-upsell' -Force | Out-Null
$env:TEMP = Join-Path (Get-Location).Path '.verify-temp-upsell'
$env:TMP = $env:TEMP
node node_modules/next/dist/bin/next build
# Next가 자동 수정한 tsconfig.json은 커밋 전에 복원한다.
git restore -- tsconfig.json
node node_modules/next/dist/bin/next start -p 3216 -H 0.0.0.0
```

서버 가드 테스트는 HTTP 주문 POST를 보내지 않고 핸들러를 메모리에서 직접 호출한다. 운영 DB·결제 자격증명 없이 실행한다.
