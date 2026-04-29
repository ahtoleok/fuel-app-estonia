import { cookies } from "next/headers";

const COOKIE = "fp_cid";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function getOrSetClientId(): Promise<string> {
  const jar = await cookies();
  const existing = jar.get(COOKIE)?.value;
  if (existing) return existing;

  const cid = crypto.randomUUID();
  jar.set(COOKIE, cid, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: ONE_YEAR_SECONDS,
    path: "/",
  });
  return cid;
}
