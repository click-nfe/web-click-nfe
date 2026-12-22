import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUser, refreshSession } from "@/lib/api/auth";
import { hasApiStatus } from "@/lib/api/errors";
import { ACCESS_COOKIE, REFRESH_COOKIE, setAuthCookies } from "@/lib/auth-cookies";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const store = await cookies();
  const token = store.get(ACCESS_COOKIE)?.value;
  const refresh = store.get(REFRESH_COOKIE)?.value;
  const guest = () => NextResponse.json({ user: null }, { headers });
  if (token) {
    try {
      return NextResponse.json({ user: await getCurrentUser(token) }, { headers });
    } catch (error) {
      if (!hasApiStatus(error, 401)) return guest();
    }
  }
  if (!refresh) return guest();
  try {
    const { tokens } = await refreshSession(refresh);
    const response = NextResponse.json({ user: await getCurrentUser(tokens.accessToken) }, { headers });
    setAuthCookies(response, tokens);
    return response;
  } catch {
    return guest();
  }
}
