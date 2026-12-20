# 사주 등급 로컬 결제 퍼널

이 브랜치는 로컬 검토용이다. 운영 DB 쓰기·푸시·배포를 하지 않는다. API는 loopback 호스트에서만 동작하며 Vercel에서는 저장을 거부한다.

## 사용 경로

- `/products/saju-grade`: 기존 입력·무료 결과. 목차 다섯 장과 구매 CTA가 결제 안내로 연결된다.
- `/products/saju-grade/unlock#<결과ID>`: 상품 안내 → 주문번호 발급 → 입금 안내 → 확인 요청 → 확인 대기 → 해금.
- `/products/saju-grade/result#<결과ID>`: 같은 브라우저에 저장한 무료 결과 복구.
- `/api/saju-grade`: 로컬 결과 저장·주문 생성·상태 조회. 확인 대기 중 유료 본문은 응답하지 않는다.

`src/config/saju-grade-checkout.ts`의 `SAJU_GRADE_PRICE`는 34,900원이며 무료 결과·서버 주문 생성에서 공통 사용한다. `CHECKOUT_MODE`는 현재 `manual`이다.

## 무통장 입금 설정

`.env.local`에 다음 **이름**의 값을 설정한다. 실제 계좌를 확인한 후 입력하며 값은 Git에 커밋하지 않는다.

```text
SAJU_GRADE_BANK_NAME
SAJU_GRADE_BANK_ACCOUNT
SAJU_GRADE_BANK_HOLDER
```

하나라도 비어 있으면 계좌 준비 중으로 표시하고 주문 생성을 서버에서도 차단한다. 테스트 계좌를 실계좌처럼 게시하지 않는다.

서버의 `.local-data/saju-grade/<결과ID>.json`이 주문 상태의 기준이다. 브라우저 `localStorage`에는 무료 결과·최근 결과 ID·주문 요약을 저장하지만 해금 권한으로 사용하지 않는다. 결과 ID는 접근 자격이므로 링크를 공개하지 않는다. URL fragment로 전달해 요청 URL과 일반 referrer에 실리지 않게 했다.

관리자는 실제 은행 거래내역에서 주문 금액과 입금자명을 확인한 뒤 아래 CLI를 사용한다. 목록·확인은 기존 Supabase 관리자 화면과 별개이며 OS 파일 접근 권한이 필요하다.

```powershell
npx tsx scripts/saju-grade-orders.ts list
npx tsx scripts/saju-grade-orders.ts confirm <결과ID> 34900 "실제 은행 거래 확인 기록"
```

‘입금했어요’는 `deposit_reported` 상태만 기록한다. `paid`로 바꾸지 않는다. 실제 입금 확인 CLI는 금액과 확인 기록을 요구하고, 중복 실행은 기존 확인 기록을 보존한다. 파일 쓰기는 잠금 디렉터리와 임시 파일 rename으로 직렬화한다. 프로세스가 비정상 종료돼 `.lock`이 남으면 실행 중인 기록 작업이 없는지 확인한 뒤 해당 잠금만 수동 정리한다.

해금 본문은 원국 지표를 바탕으로 한 규칙 기반 다섯 장이다. LLM으로 생성한 기존 종합 결과지가 아니다. 확인되지 않은 미래 수익·결혼 시점은 만들지 않는다. 실제 고객 후기·구매 수·마감 시간도 만들어 표시하지 않는다.

## 카드결제 준비

2026-12-21 토스 연결 점검: 이 worktree의 `.env.local`과 명운록 본 저장소(`D:\옛노트북\OneDrive\Desktop\all_saju\.env`), 관련 `all_saju-*` 저장소를 읽기 전용으로 확인했다. `NEXT_PUBLIC_TOSS_CLIENT_KEY` / `TOSS_SECRET_KEY`는 문서용 샘플이며, 이 worktree의 `NEXT_PUBLIC_TOSS_API_CLIENT_KEY` / `TOSS_API_SECRET_KEY`는 비어 있다. 사용 가능한 가맹점 키 쌍은 확인하지 못했다. Vercel CLI·인증 토큰도 없어 원격 환경변수 조회는 생략했다. 키 값은 기록하지 않는다.

따라서 `CHECKOUT_MODE = "manual"`을 유지한다. 토스 CDN·위젯/결제창과 `/products/saju-grade/unlock/success`, `/fail` 신규 경로는 연결하지 않았으며, 가상 성공 화면도 만들지 않았다. 실제 결제·승인 요청은 실행하지 않는다. 기존 비활성 카드 경로는 아래 설명처럼 후속 연결 전용이다.

연결에 필요한 환경변수는 결제위젯 방식이면 `NEXT_PUBLIC_TOSS_CLIENT_KEY`와 `TOSS_SECRET_KEY`, 결제창 방식이면 `NEXT_PUBLIC_TOSS_API_CLIENT_KEY`와 `TOSS_API_SECRET_KEY`다. 문서 샘플 대신 같은 상점·같은 환경의 실제 발급 키 쌍이 필요하다. 후속 구현에서는 상품명 `명운록 사주 등급 다섯 장`, 고정 금액 34,900원, 기존 로컬 주문 ID, 전용 success/fail 라우트, CDN(`js.tosspayments.com`), 서버 승인 전 금액 대조 및 승인 후 store의 `paid` 기록을 연결해야 한다. 키 설정만으로 현재 manual 모드가 토스로 전환되지는 않는다.

기존 `lib/toss/client.ts`의 `loadPayment`, `lib/toss/confirm.ts`의 `confirmTossPayment`를 재사용한다. 기존 `/api/orders/confirm`은 운영 DB를 쓰므로 호출하지 않는다. 현재 manual 모드에서는 카드승인 요청을 거부한다.

`live`로 바꾸려면 같은 상점의 API 개별 연동 키 `NEXT_PUBLIC_TOSS_API_CLIENT_KEY`, `TOSS_API_SECRET_KEY`가 필요하다. `live_ck_`와 `live_sk_` 형식의 쌍 및 기존 `directPayReady` 검사를 모두 통과해야 결제 진입을 허용한다. 공개 키는 Next 빌드에 포함되므로 설정 변경 후 새 빌드가 필요하다. SDK 성공 리다이렉트만으로 해금하지 않고 서버 주문번호·금액·토스 승인 응답의 `DONE` 상태와 paymentKey를 확인한다.

라이브 키와 실제 승인 검수는 이번 작업에서 수행하지 않았다. 공개 운영 전에는 전용 DB/인증, 주문·결과 보존 및 삭제 정책, 승인 후 기록 실패 복구, 환불/웹훅, 현금영수증 처리, 고객별 복구 수단을 연결해야 한다. 이 로컬 파일 저장 방식을 서버리스 운영에 사용하지 않는다. 기존 `site.ts`에는 사업자 정보가 더미라는 주석이 있으므로 실제 사업자등록증·통신판매업 신고와 대조해야 한다.

## 재검수

의존성은 `pnpm install --frozen-lockfile`로 설치한다. 브라우저 검수는 설치된 Chrome을 Playwright로 실행한다.

```powershell
npx tsc --noEmit
New-Item -ItemType Directory -Path '.qa\build-temp' -Force | Out-Null
$env:TEMP=(Resolve-Path '.qa\build-temp').Path
$env:TMP=$env:TEMP
$env:NEXT_DIST_DIR='.next-toss-audit'
npm run build
npm run start -- --hostname 127.0.0.1 --port 3227
```

Windows 공용 임시 폴더의 `WinSAT` 접근 오류를 피하기 위해 빌드 프로세스의 TEMP/TMP만 worktree 내부로 지정한다. 시스템 설정은 변경하지 않는다. 이 브랜치에는 `scripts/test-saju-grade-upsell.ts`와 해당 업셀 모듈이 없으므로 해당 테스트는 실행할 수 없다. 다른 업셀 브랜치의 기능을 이 결제 점검에 섞지 않는다.

다른 터미널에서 합성 만세력 fixture를 생성하고 계좌 미설정 차단을 확인한다.

```powershell
npx tsx scripts/fixtures/saju-grade-paywall.ts
$env:PAYWALL_QA_BASE_URL='http://127.0.0.1:3227'
$env:PAYWALL_QA_MISSING_BANK='1'
node scripts/test-saju-grade-paywall.mjs
```

전체 수동 플로우는 서버 프로세스에만 명백히 테스트로 표시한 은행·계좌·예금주 값을 넣어 3227에서 재시작한 뒤 `PAYWALL_QA_MISSING_BANK`를 제거하고 같은 스크립트를 실행한다. 테스트는 합성 주문에 CLI 확인을 실행한다. 실제 송금이나 매출이 아니다. 테스트 종료 후 검수 서버를 종료한다. `3214/3215/3216`의 다른 작업 서버는 사용하거나 재시작하지 않는다. 테스트는 서버 주소를 명시하지 않거나 예약 포트를 지정하면 주문 생성 전에 중단한다.

캡처·검증 JSON은 `downloads/saju_grade/paywall_1221/`에 저장한다. 개인정보가 포함될 수 있어 Git 추적에서 제외한다. 무료 만세력 API만 브라우저 fixture로 대체하고, 결제 안내·주문 API·로컬 기록·관리자 확인·해금은 실제 구현을 통과한다.
