import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  signSession,
} from "@/lib/admin/session";

const failedAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 5 * 60 * 1000;

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown";

  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (entry && entry.resetAt > now && entry.count >= MAX_ATTEMPTS) {
    return NextResponse.json(
      {
        error:
          "Liiga palju ebaõnnestunud katseid. Proovi mõne minuti pärast uuesti.",
      },
      { status: 429 },
    );
  }

  const body = (await req.json().catch(() => null)) as
    | { username?: string; password?: string }
    | null;
  if (!body) {
    return NextResponse.json({ error: "Vigane päring" }, { status: 400 });
  }

  const expectedUser = process.env.ADMIN_USERNAME ?? "";
  const expectedPass = process.env.ADMIN_PASSWORD ?? "";
  if (!expectedUser || !expectedPass) {
    return NextResponse.json(
      { error: "Admini seadistus puudub serveris" },
      { status: 500 },
    );
  }

  const userOk = constantTimeEqual(body.username ?? "", expectedUser);
  const passOk = constantTimeEqual(body.password ?? "", expectedPass);

  if (!userOk || !passOk) {
    const fresh = !entry || entry.resetAt <= now;
    const count = (fresh ? 0 : entry.count) + 1;
    failedAttempts.set(ip, { count, resetAt: now + WINDOW_MS });
    return NextResponse.json(
      { error: "Vale kasutajanimi või parool" },
      { status: 401 },
    );
  }

  failedAttempts.delete(ip);
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const token = await signSession({ username: expectedUser, exp });

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_SECONDS,
    path: "/",
  });
  return res;
}
