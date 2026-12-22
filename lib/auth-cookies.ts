import type { NextResponse } from "next/server";

const secure = process.env.NODE_ENV === "production";
const prefix = secure ? "__Host-" : "";
const cookieOptions = {
  httpOnly: true,
  secure,
  sameSite: "lax" as const,
  path: "/",
};

export const ACCESS_COOKIE = `${prefix}click_nfe_access`;
export const REFRESH_COOKIE = `${prefix}click_nfe_refresh`;

type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};

export function setAuthCookies(response: NextResponse, tokens: AuthTokens) {
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, {
    ...cookieOptions,
    maxAge: tokens.expiresIn,
  });
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, {
    ...cookieOptions,
    maxAge: Number(process.env.REFRESH_TOKEN_MAX_AGE_SECONDS ?? 604800),
  });
}

export function clearAuthCookies(response: NextResponse) {
  // O navegador exige Secure também ao expirar cookies com o prefixo __Host-.
  response.cookies.set(ACCESS_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}
