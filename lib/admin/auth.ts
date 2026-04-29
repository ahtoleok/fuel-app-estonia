import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  verifySession,
  type SessionPayload,
} from "./session";

export async function getAdminSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
}
