import { createHash } from "node:crypto";
import { themeScript } from "@/lib/theme-script";
import { NextRequest, NextResponse } from "next/server";

import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/auth-cookies";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/assinar" || pathname === "/assinar/teste") {
    const nonce = btoa(crypto.randomUUID());
    const themeHash = createHash("sha256").update(themeScript).digest("base64");
    const csp = [
      "default-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
      "connect-src 'self'", "img-src 'self' data:", "font-src 'self'", "style-src 'self' 'unsafe-inline'",
      `script-src 'nonce-${nonce}' 'sha256-${themeHash}' 'strict-dynamic'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
    ].join("; ");
    const headers = new Headers(request.headers);
    headers.set("Content-Security-Policy", csp);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("Content-Security-Policy", csp);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }
  const hasAccessToken = request.cookies.has(ACCESS_COOKIE);
  const hasRefreshToken = request.cookies.has(REFRESH_COOKIE);

  if (pathname.startsWith("/dashboard") && !hasAccessToken) {
    const nextPath = `${pathname}${search}`;
    if (hasRefreshToken) {
      return NextResponse.redirect(
        new URL(`/api/auth/refresh?next=${encodeURIComponent(nextPath)}`, request.url),
      );
    }

    return NextResponse.redirect(
      new URL(`/login?next=${encodeURIComponent(nextPath)}`, request.url),
    );
  }

  if (pathname === "/login" && hasAccessToken) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/login",
    "/assinar",
    "/assinar/teste",
    "/api/clients/:id/fiscal-certificates",
  ],
};
