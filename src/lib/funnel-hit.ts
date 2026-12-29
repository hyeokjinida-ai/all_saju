// W61 B1 — 「광고를 눌렀지만 화면이 다 뜨기 전에 나간 사람」을 셀 수 있는 가장 이른 신호.
// 랜딩 HTML 맨 앞에 인라인 한 줄로 실려, 화면 코드(React)가 내려받아지기 전에 /api/track 으로 funnel_hit 한 건을 보낸다.
// 방문자·세션 번호는 analytics.ts 와 같은 저장 열쇠(mr_vid · mr_sid)를 같은 방식으로 만든다 — 그래야 뒤의 funnel_land 와 한 세션으로 묶인다.
// 저장소가 막힌 브라우저는 세션을 이을 수 없어 보내지 않는다(「안 떴다」로 잘못 세지 않게). 로컬·/dev·?demo 는 보내지 않는다.
// 싣는 값: slug · fb(주소에 fbclid 가 있으면 1, 값은 안 남김) · utm(광고 꼬리표, 60자). 메타 픽셀·Clarity 와 상관없다.
export function funnelHitScript(slug: "saju-grade" | "guisin-saju", way?: "two"): string {
  return `(function(){try{var L=location,h=L.hostname;if(h==="localhost"||h==="127.0.0.1"||L.pathname.indexOf("/dev/")===0)return;var q=new URLSearchParams(L.search);if(q.has("demo"))return;` +
    `function id(){try{return crypto.randomUUID()}catch(e){return Date.now().toString(16)+"-"+Math.random().toString(16).slice(2)}}` +
    `var v,s;try{v=localStorage.getItem("mr_vid");if(!v){v=id();localStorage.setItem("mr_vid",v)}s=sessionStorage.getItem("mr_sid");if(!s){s=id();sessionStorage.setItem("mr_sid",s)}}catch(e){return}` +
    // 광고 꼬리표 — analytics.ts 와 같은 차례: 주소의 utm_content → 이 방문에 새겨 둔 것(mr_campaign → mr_utm)
    `var u=(q.get("utm_content")||"").slice(0,60);if(!u){try{var c=JSON.parse(sessionStorage.getItem("mr_campaign")||"{}");if(c&&typeof c.utm_content==="string")u=c.utm_content.slice(0,60)}catch(e){}}` +
    `if(!u){try{u=(sessionStorage.getItem("mr_utm")||"").slice(0,60)}catch(e){}}` +
    `var r="";try{if(document.referrer){var x=new URL(document.referrer).hostname;if(x!==h)r=x}}catch(e){}` +
    `var p={slug:${JSON.stringify(slug)},fb:q.has("fbclid")?1:0${way ? `,way:${JSON.stringify(way)}` : ""}};if(u)p.utm=u;` +
    `var b=JSON.stringify({event:"funnel_hit",path:L.pathname,referrer:r,props:p,visitorId:v,sessionId:s});` +
    `if(!(navigator.sendBeacon&&navigator.sendBeacon("/api/track",new Blob([b],{type:"application/json"}))))fetch("/api/track",{method:"POST",headers:{"Content-Type":"application/json"},body:b,keepalive:true})}catch(e){}})();`;
}
