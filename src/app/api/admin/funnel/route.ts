import { NextResponse, type NextRequest } from "next/server";
import { isAdminRequestAuthorized } from "@/lib/admin-auth";
import { loadFunnelReport, parseFunnelQuery } from "@/lib/funnel-report";

// W53 B — /admin/funnel 과 같은 집계를 JSON 으로(?p=guisin&d=7d&ad=G3&who=all).
// 확인: 관리자 쿠키 또는 `Authorization: Bearer <관리자 비밀번호>`. /admin/funnel?format=json 이 여기로 넘겨준다.
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!(await isAdminRequestAuthorized(request.headers.get("authorization")))) {
    return NextResponse.json({ error: "관리자 확인이 필요합니다." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  const q = parseFunnelQuery(Object.fromEntries(request.nextUrl.searchParams.entries()));
  try {
    const report = await loadFunnelReport(q);
    return NextResponse.json(report, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "집계 실패" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
