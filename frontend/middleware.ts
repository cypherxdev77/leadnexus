import { NextRequest, NextResponse } from "next/server";
import { SESSION_PRESENCE_COOKIE } from "@/lib/session-presence";

const PUBLIC = ["/login"];
const INTERNAL_PREFIXES = ["/_next", "/favicon.ico", "/api"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (INTERNAL_PREFIXES.some((p) => pathname.startsWith(p))) return NextResponse.next();
  const isPublic = PUBLIC.some((p) => pathname === p);
  const hasSession = req.cookies.has(SESSION_PRESENCE_COOKIE);
  if (!isPublic && !hasSession) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  if (isPublic && hasSession) {
    const url = req.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
