import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Quick redirect based on whether a session cookie exists.
// Pages still check the real session; this just avoids a flash of the wrong page.
export function proxy(request: NextRequest) {
  const hasSession = Boolean(getSessionCookie(request));
  const { pathname } = request.nextUrl;

  const appPage = ["/dashboard", "/check", "/resumes", "/settings"].some((p) => pathname.startsWith(p));
  if (!hasSession && appPage) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  if (hasSession && (pathname === "/sign-in" || pathname === "/sign-up")) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/check/:path*", "/resumes/:path*", "/settings/:path*", "/sign-in", "/sign-up"],
};
