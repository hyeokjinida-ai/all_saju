import { after, NextResponse, type NextRequest } from "next/server";
import { CTA_COOKIE, ctaProps, readCtaAssignment, ctaExperimentEnabled } from "@/lib/cta-experiment";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { GATE_COOKIE, gateProps, readGateAssignment } from "@/lib/gate-experiment";
import { DETAIL_COOKIE, detailProps, readDetailAssignment, detailExperimentEnabled } from "@/lib/detail-experiment";
import { FUNNEL_QA_COOKIE } from "@/lib/funnel-points";

// 기록 자체는 금방 끝난다. 300초는 응답을 보낸 뒤 도는 풀이 복구(recoverResults) 몫이다.
export const maxDuration = 300;

// 방문에 얹은 복구 — 서버 한 대당 3분에 한 번만 DB 를 본다. 풀이 생성 코드는 무거워서 그때만 불러온다.
const RECOVER_EVERY_MS = 3 * 60_000;
let lastRecoverCheck = 0;
function recoverDue(now = Date.now()): boolean {
  if (now - lastRecoverCheck < RECOVER_EVERY_MS) return false;
  lastRecoverCheck = now;
  return true;
}

// 퍼스트파티 분석 수집 — 클라이언트가 보낸 비식별 이벤트를 analytics_events 에 적재.
// 항상 204(빈 응답)로 빠르게 끝낸다(분석이 사용자 경험을 막지 않도록).
//
// 익명 방문자도 호출해야 하므로 무인증 공개 엔드포인트다. 대신 남용(스팸 적재)을
// 막기 위해 (1) 동일 출처(Origin) 검증 (2) IP당 인메모리 레이트리밋 (3) 봇 UA 필터
// (4) 필드 길이·개수 제한을 둔다.
const schema = z.object({
  event: z.string().min(1).max(60),
  path: z.string().max(300).optional(),
  referrer: z.string().max(200).optional(),
  props: z
    .record(z.union([z.string().max(120), z.number(), z.boolean()]))
    .refine((o) => Object.keys(o).length <= 12, "too many props")
    .optional(),
  visitorId: z.string().max(64).optional(),
  sessionId: z.string().max(64).optional(),
});

const BOT = /bot|crawl|spider|slurp|bingpreview|headless|lighthouse|chrome-lighthouse|monitor|curl|wget|python-requests|axios|node-fetch|facebookexternalhit|preview/i;

function safeHost(u: string | null | undefined): string {
  if (!u) return "";
  // host/x-forwarded-host 는 스킴 없는 맨호스트라 new URL() 이 예외 → 스킴을 보정해서 비교.
  try {
    return new URL(u.includes("://") ? u : `https://${u}`).host.toLowerCase();
  } catch {
    return "";
  }
}

// 슬라이딩 윈도우(인메모리·인스턴스 로컬). 서버리스 다중 인스턴스에선 완벽하진
// 않지만, 대량 적재를 막는 1차 속도 방지턱으로 충분하다.
// W61 C1 — 예전엔 IP당 80건/분 하나였다. 휴대폰 통신사는 여러 손님이 IP 하나를 나눠 쓰는 일이 흔해
// (공유 IP) 진짜 손님 기록이 말없이 버려질 수 있었다. 이제 IP 는 넉넉히(600), 손님(세션)당 60건/분으로 막는다.
const WINDOW_MS = 60_000;
const MAX_PER_IP = 600;
const MAX_PER_SESSION = 60;
const hits = new Map<string, number[]>();

function rateLimited(key: string, max: number): boolean {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  }
  return arr.length > max;
}

// W61 C1 — 버린 건수를 센다(ip = IP 한도, sess = 손님 한도, bad = 모양이 틀려 못 받음). 서버 한 대가 1분에 한 번까지
// track_dropped 한 줄로 남긴다 — /admin/funnel 이 합쳐 「기록이 버려진 건수」로 보인다. 손님 값은 안 싣는다.
type DropReason = "ip" | "sess" | "bad";
const drops: Record<DropReason, number> = { ip: 0, sess: 0, bad: 0 };
let dropsSince = Date.now();
const DROP_FLUSH_MS = 60_000;
function noteDrop(reason: DropReason): NextResponse {
  drops[reason] += 1;
  flushDrops();
  return new NextResponse(null, { status: 204 });
}
function flushDrops(now = Date.now()): void {
  if (now - dropsSince < DROP_FLUSH_MS || drops.ip + drops.sess + drops.bad === 0) return;
  const row = { ...drops, win: Math.round((now - dropsSince) / 1000) };
  drops.ip = 0; drops.sess = 0; drops.bad = 0; dropsSince = now;
  after(async () => {
    try {
      await createServiceClient().from("analytics_events").insert({
        event: "track_dropped", path: null, referrer: null, props: { ...row, qa: false } as never,
        visitor_id: null, session_id: null, ua: "server",
      });
    } catch { /* 못 남기면 다음 분에 다시 세지 않는다 — 조용히 */ }
  });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) return new NextResponse(null, { status: 204 });

  // 동일 출처만 허용(브라우저가 보내는 Origin 기준). 다른 출처의 스팸은 조용히 무시.
  const origin = request.headers.get("origin");
  if (origin) {
    const reqHost = safeHost(request.headers.get("x-forwarded-host")) || safeHost(request.headers.get("host"));
    const allowed = new Set([reqHost, safeHost(publicEnv.NEXT_PUBLIC_SITE_URL)].filter(Boolean));
    if (!allowed.has(safeHost(origin))) return new NextResponse(null, { status: 204 });
  }

  const ua = request.headers.get("user-agent") ?? "";
  if (BOT.test(ua)) return new NextResponse(null, { status: 204 });

  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (rateLimited(`ip:${ip}`, MAX_PER_IP)) return noteDrop("ip");

  let body: z.infer<typeof schema>;
  try {
    body = schema.parse(await request.json());
  } catch {
    return noteDrop("bad");
  }
  if (rateLimited(`s:${body.sessionId || `${ip}|${ua.slice(0, 120)}`}`, MAX_PER_SESSION)) return noteDrop("sess");
  flushDrops();

  // 결제했는데 풀이를 못 받은 주문이 있으면 응답을 보낸 뒤 한 건 다시 만든다 — 이 손님 화면은 기다리지 않는다.
  if (process.env.VERCEL_ENV === "production" && recoverDue()) {
    after(async () => {
      try {
        const { recoverResults } = await import("@/lib/recover-results");
        await recoverResults(createServiceClient(), { limit: 1, from: "visit" });
      }
      catch (e) { console.error("[recover] visit", e instanceof Error ? e.message : "error"); }
      try {
        const { retryResultMails } = await import("@/lib/result-mail");
        await retryResultMails(createServiceClient(), { limit: 1 });
      }
      catch (e) { console.error("[result-mail] visit", e instanceof Error ? e.message : "error"); }
    });
  }

  try {
    // Client-supplied order links/experiment labels cannot establish attribution.
    if (["gate_order_link", "detail_order_link", "cta_order_link", "result_recover", "result_mail"].includes(body.event)) return new NextResponse(null, { status: 204 });
    // Also reject late beacons from tabs running the pre-closure client bundle.
    if (!detailExperimentEnabled() && ["detail_entry", "detail_exposure", "detail_assignment_unavailable"].includes(body.event)) return new NextResponse(null, { status: 204 });
    const props = { ...(body.props ?? {}) };
    for (const key of ["experiment", "variant", "subject", "qa", "detail_experiment", "detail_variant", "detail_subject", "cta_experiment", "cta_variant", "cta_subject"]) delete props[key];
    const assignment = readGateAssignment(request.cookies.get(GATE_COOKIE)?.value);
    const detail = readDetailAssignment(request.cookies.get(DETAIL_COOKIE)?.value);
    const cta = readCtaAssignment(request.cookies.get(CTA_COOKIE)?.value);
    if (body.event.startsWith("cta_") && (!ctaExperimentEnabled() || !cta)) return new NextResponse(null, { status: 204 });
    if (body.event === "detail_entry" && !detail) return new NextResponse(null, { status: 204 });
    if (body.event.startsWith("gate_") && !["gate_view", "gate_assignment_failed"].includes(body.event) && !assignment) {
      return new NextResponse(null, { status: 204 });
    }
    const service = createServiceClient();
    const { error } = await service.from("analytics_events").insert({
      event: body.event,
      path: body.path ?? null,
      referrer: body.referrer || null,
      props: { ...props, ...(assignment ? gateProps(assignment) : {}), ...(detail ? detailProps(detail) : {}), ...(cta ? ctaProps(cta) : {}),
        qa: assignment?.qa === true || detail?.qa === true || cta?.qa === true || process.env.VERCEL_ENV === "preview"
          || request.cookies.get(FUNNEL_QA_COOKIE)?.value === "1" } as never, // W53 — /admin/funnel 을 연 브라우저
      visitor_id: body.visitorId ?? null,
      session_id: body.sessionId ?? null,
      ua: ua.slice(0, 300),
    });
    if (error && assignment) console.error("Gate event persistence failed", { code: error.code });
  } catch {
    /* 적재 실패는 조용히 무시 */
  }

  return new NextResponse(null, { status: 204 });
}
