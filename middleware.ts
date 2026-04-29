import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/admin/session";

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;

  // Login route is public.
  if (path === "/admin/login") return NextResponse.next();

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return redirectToLogin(req, path);

  const session = await verifySession(token);
  if (!session) return redirectToLogin(req, path);

  return NextResponse.next();
}

function redirectToLogin(req: NextRequest, from: string) {
  // For API routes, return 401 instead of redirecting.
  if (from.startsWith("/api/")) {
    return NextResponse.json(
      { error: "Pole sisse logitud" },
      { status: 401 },
    );
  }
  const url = req.nextUrl.clone();
  url.pathname = "/admin/login";
  if (from && from !== "/admin") url.searchParams.set("from", from);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/admin/:path*",
    // Guard admin API routes except login/logout.
    "/api/admin/((?!login$|logout$).+)",
  ],
};
