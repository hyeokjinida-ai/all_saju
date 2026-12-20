# 재물운 사주 구현과 검수

목차는 `wealth-toc.ts`, 8부 문단 생성은 `wealth-reading.ts`에 있다. 이름과 현재 날짜를 쓰지 않고 생일·분 단위 시각 또는 모름·성별·달력과 같은 분석의 일간, 강약, 십성, 오행, 신살, 대운 연도를 읽는다. 기준 연도는 2026, 계획 기간은 2027~2031, 월별 기록은 2027년이다. 계획 일정은 수익률의 확정 예언으로 표시하지 않는다. 결측 십성은 미확인으로 표시한다.

## 경로

- `/products/saju-grade/wealth`: 인트로 → 생일·시각·성별·달력 입력 → 차트 분석 → 무료 조각과 목차 → PaySheet.
- `?demo=1` 또는 `?demo=YYYYMMDD.m|f`: 입력을 채워 분석 후 결제 전 화면.
- `/api/saju/chart`: 기존 `fetchSajuAnalysis`/`buildResultView` 경로를 재사용한다. 프리뷰에서는 성공한 분석을 입력별 로컬 스냅샷으로 저장한다.
- `/api/orders/create`: SKU와 가격 대조 → 입력 검증 → 같은 입력의 서버 스냅샷 조회 → 가상 결제 완료 주문 생성.
- `/mypage/orders?preview=1`: 해당 브라우저의 로컬 주문과 결과 링크. 운영에서는 기존 Supabase 경로.
- `/results/wealth/[resultId]`: HttpOnly 소유자 쿠키와 재물운 권한을 검사한 뒤에만 본문 생성. 권한이 없으면 본문이 없는 잠금 화면.

## 프리뷰 보관과 권한

`!isSupabaseConfigured()`일 때만 `.local-data/saju-grade-wealth/`를 읽고 쓴다. 데이터는 gitignore 대상이다. 주문 ID와 소유자 권한은 서버에서 독립적인 UUID로 발급한다. 쿠키는 HttpOnly, SameSite=Lax, HTTPS에서는 Secure이며 하루 동안 유지한다. 결과 URL만 공유해도 다른 브라우저에서 본문이 열리지 않는다. 주문 목록도 같은 소유자로 필터링한다. 입력은 결제 전 서버 스냅샷에 고정되어 결과 URL의 쿼리로 바꿀 수 없다. 직접 검증 함수도 다른 입력의 권한을 거부한다.

무료 화면은 별도의 짧은 조각만 렌더한다. 8부 문단은 결제 권한을 확인한 서버 결과 페이지에서 생성한다. 패키지의 사주 등급 링크는 같은 스냅샷으로 기존 등급 판정과 5장 내러티브를 보여주는 로컬 프리뷰다. 운영의 유료 상세 생성 파이프라인을 실행하지 않는다.

## 검증

```powershell
node node_modules/typescript/bin/tsc --noEmit
node --import tsx scripts/test-saju-grade.ts
node --import tsx scripts/test-saju-grade-upsell.ts
node --import tsx scripts/test-saju-grade-wealth.ts
python scripts/check-wealth-overlap.py
$env:NEXT_DIST_DIR = '.next-wealth-1221'
$env:TEMP = Join-Path (Get-Location).Path '.verify-temp-wealth1221'
$env:TMP = $env:TEMP
node --require ./.verify-temp-scores1221/font-loader-shim.cjs node_modules/next/dist/bin/next build
git restore -- tsconfig.json
# 실행 환경의 SAJU_API_URL은 QA fixture(127.0.0.1:13219)로 설정한다.
node node_modules/next/dist/bin/next start -p 3219 -H 0.0.0.0
node scripts/qa-saju-grade-wealth.cjs
```

가격 위조의 단위 검증은 NextRequest로 핸들러를 직접 호출한다. 네트워크 POST·DB·결제 서비스를 쓰지 않는다. QA 출력은 `C:\Users\pc\agents\out\wealth_1221`이다. 390×844 UI 검증은 브리프가 지정한 Playwright로 실행한다.

## 운영 후속 작업

`0016_saju_grade_wealth.sql`은 **미적용**이며 신규 SKU를 비활성으로 준비했다. 운영 결제 금액의 고정, 두 상품의 영속적 이용 권한, 인증된 주문내역, 실분석을 이용한 표본 확인을 별도로 연결해야 한다. 프리뷰 주문은 로컬에만 저장되며 기기 간 동기화나 영속 백업을 제공하지 않는다.
