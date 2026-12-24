import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";
import { recoverResults } from "@/lib/recover-results";
import { retryResultMails } from "@/lib/result-mail";

// 결과 미생성 복구 크론(하루 한 번 — vercel.json). 찾고 다시 만드는 일은 lib/recover-results.ts, 낮 동안은 /api/track 이 같은 일을 한다.
// 인증: CRON_SECRET. Vercel Cron 이 Authorization: Bearer <CRON_SECRET> 를 붙여 부른다.
export const dynamic = "force-dynamic";
// 12/23: 60초였다 — 등급 풀이는 만드는 데 90초쯤 걸려 복구가 돌아도 중간에 끊겼다. 결제 승인과 같은 300초로.
export const maxDuration = 300;

async function run(request: NextRequest) {
  const secret = serverEnv().CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "cron disabled (CRON_SECRET 미설정)" }, { status: 401 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  // 못 보낸 결과 메일부터(몇 초) — 풀이 다시 만들기는 몇 분 걸려 중간에 끊길 수 있다
  const mails = await retryResultMails(createServiceClient(), { limit: 10 }).catch((e) => { console.error("[result-mail] cron", e instanceof Error ? e.message : "error"); return null; });
  try {
    const r = await recoverResults(createServiceClient(), { limit: 2, from: "cron" });
    return NextResponse.json({ left: r.left, attempted: r.outcomes.length, recovered: r.outcomes.filter((o) => o.ok).length, outcomes: r.outcomes, mails });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "recover failed" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return run(request);
}
export async function POST(request: NextRequest) {
  return run(request);
}
