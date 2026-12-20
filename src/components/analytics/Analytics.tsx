"use client";

// 퍼스트파티 페이지뷰 추적(라우트 변경 시 /api/track) + Microsoft Clarity(세션 녹화)
// + 메타 픽셀(광고 최적화) 주입.
// 페이지뷰/이벤트는 항상 자체 DB로 수집된다. Clarity·픽셀은 각 ID 가 있을 때만 로드.
//
// 픽셀이 왜 필요한가: 유입이 100% 메타인데 픽셀이 없으면 메타가 "누가 샀는지"를 못 배운다.
// 그러면 광고 최적화가 안 걸려 소재 판단(ROAS·소재당 전환)이 통계로 불가능해진다 —
// 상품 문제와 무관하게 광고비가 새는 자리다.

import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { captureCampaign } from "@/lib/campaign-attribution";
import { metaPixelEnabled } from "@/lib/meta-pixel";
import { flushMetaEvents, pageview } from "@/lib/analytics";

// Clarity 프로젝트 ID 는 **비밀이 아니다** — 이 스크립트 태그로 사이트 HTML 에 그대로 실려 나간다.
// 그래서 Vercel 환경변수(형님 로그인 필요)를 기다리지 않고 기본값을 코드에 둔다.
// 환경변수가 있으면 그쪽이 이긴다(프로젝트를 새로 파도 코드를 안 고치게).
// 프로젝트 「명운록」 = ylcdd16sjl (2026-09-21 형님이 생성, 데이터는 최대 2시간 뒤부터 쌓인다).
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID ?? "ylcdd16sjl";
const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

function RouteChangeTracker() {
  const pathname = usePathname();
  const search = useSearchParams();
  useEffect(() => {
    captureCampaign();
    const qs = search?.toString();
    pageview(pathname + (qs ? `?${qs}` : ""));
  }, [pathname, search]);
  return null;
}

export function Analytics() {
  const pathname = usePathname();
  const [metaAllowed, setMetaAllowed] = useState(false);
  useEffect(() => { setMetaAllowed(metaPixelEnabled()); }, [pathname]);
  if (pathname.startsWith("/dev/") || process.env.NODE_ENV !== "production") return null;
  const thirdParty = process.env.NEXT_PUBLIC_VERCEL_ENV !== "preview";
  return (
    <>
      {thirdParty && CLARITY_ID && (
        <Script id="clarity-init" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${CLARITY_ID}");`}
        </Script>
      )}
      {metaAllowed && META_PIXEL_ID && (
        <Script id="meta-pixel-init" strategy="lazyOnload" onReady={() => {
          // Next invokes onReady before appending inline script children.
          // Wait until the bootstrap has installed fbq before draining the queue.
          queueMicrotask(flushMetaEvents);
        }}>
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('set','autoConfig',false,'${META_PIXEL_ID}');fbq('init','${META_PIXEL_ID}');`}
        </Script>
      )}
      <Suspense fallback={null}>
        <RouteChangeTracker />
      </Suspense>
    </>
  );
}
