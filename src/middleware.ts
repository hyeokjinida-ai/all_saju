import { NextResponse, type NextRequest } from "next/server";
import { GRADE_TWO_PATH, pickGradeWay, WAY_COOKIE, WAY_MAX_AGE } from "@/lib/saju-grade/way";

// 사주 등급 두 길 시험만 맡는다. 다른 주소에서는 돌지 않는다(matcher).
// 주의: src 폴더가 있으면 Next 는 이 파일만 읽는다 — 루트 middleware.ts(로그인 갱신)는 예전부터 돌지 않았고, 여기서 되살리지 않는다.
export function middleware(request: NextRequest) {
  if (request.method !== "GET") return NextResponse.next();
  const { way, fresh } = pickGradeWay({
    params: request.nextUrl.searchParams, cookie: request.cookies.get(WAY_COOKIE)?.value, ua: request.headers.get("user-agent") ?? "",
  });
  if (!way) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = GRADE_TWO_PATH;
  const response = way === "two" ? NextResponse.rewrite(url) : NextResponse.next();
  if (fresh) response.cookies.set(WAY_COOKIE, way, { path: "/", maxAge: WAY_MAX_AGE, sameSite: "lax", secure: request.nextUrl.protocol === "https:" });
  return response;
}

export const config = { matcher: ["/products/saju-grade"] };
