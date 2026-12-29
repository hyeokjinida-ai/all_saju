"use client";

// 풀스크린 퍼널/랜딩 라우트에선 사이트 헤더·푸터를 숨긴다(자체 앱바·배경 사용).
// 나머지 페이지(상품·결과·법적고지 등)는 그대로 헤더·푸터를 렌더.
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const isBare = (p: string) =>
  p === "/" ||
  // 전체 풀이 목록 — 홈과 같은 검정 앱셸(HomeShell)을 자체적으로 쓴다.
  // ⚠ `/products/<slug>` 상세는 여기 해당 없음(아래 개별 규칙 유지).
  p === "/products" ||
  p.startsWith("/funnel") ||
  p.startsWith("/start") ||
  p.startsWith("/results") ||
  // 귀신사주 결과 미리보기 — 실제 결과(/results)와 같은 맨 화면으로 본다(수정 3 캡처).
  p.startsWith("/dev/guisin-result") ||
  p.startsWith("/checkout") ||
  // 몰입형 웹툰 랜딩 — 자체 배경·자체 푸터를 가지므로 사이트 크롬 제거
  // 직녀 리타겟 랜딩 — 광고 트래픽에 사이트 헤더(상품·로그인)가 새면 몰입이 깨진다(8/24)
  p === "/jiknyeo" ||
  p === "/products/wealth-saju" ||
  p === "/products/inyeon-saju" ||
  // 견우 재회 랜딩 — 인연·산군과 같은 광고 착지다. 크롬을 떼는 대신
  // 법정 표기는 랜딩 자체가 StoryFooter 로 세운다(GyeonuLanding 하단).
  p === "/products/reunion-saju" ||
  p === "/products/sangun-sinjeom";

// 사주 등급 — 천기문처럼 랜딩·결과 모두 머리줄(명운록·상품·로그인) 없이(2026-12-22 형님).
// 푸터는 그대로 둔다: 랜딩은 자체 하단(사업자 정보)을 쓰고 사이트 푸터를 CSS로 숨기며, 결과 화면엔 사이트 푸터가 남는다.
// /pay 도 같다 — 천기문 v9 결제 단계엔 사이트 머리줄이 없다(W23 실측). 푸터(사업자 정보)는 결제 화면이라 그대로 둔다.
const isHeaderless = (p: string) => p === "/products/saju-grade" || p === "/products/saju-grade/pay" || p === "/products/saju-grade/two";

export function ChromeGate({
  header,
  footer,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const bare = isBare(pathname);
  const body = (
    <>
      {!bare && !isHeaderless(pathname) && header}
      {children}
      {!bare && footer}
    </>
  );
  // 관리 화면은 표가 넓어야 한다 — 기둥 없이 전폭.
  if (pathname.startsWith("/dev/gate-ab")) return children;
  if (pathname.startsWith("/admin")) return body;
  // 폰 기둥 — 전 라우트를 448(max-w-md, 홈·체크아웃과 같은 폭) 가운데로.
  // PC 에서 랜딩 그림판(w-full × object-cover)이 모니터 폭으로 부풀어 그림 한 조각만
  // 보이던 것을 여기 한 곳에서 막는다(랜딩마다 심으면 다음 랜딩에서 또 깨진다).
  // 바깥은 body 의 #18191A 가 이미 칠한다(globals.css "본문 기둥" 주석 참조).
  // ⚠ 순수 폭 클램프만 둘 것 —
  //   transform/filter 금지: 안쪽 position:fixed 기준이 뷰포트→이 박스로 바뀐다(SajuWizard 실측).
  //   overflow 금지: sticky 헤더가 죽는다.
  //   배경·테두리 금지: 폰(≤448px)에서 픽셀이 변하면 안 된다.
  return <div className="mx-auto w-full max-w-md">{body}</div>;
}
