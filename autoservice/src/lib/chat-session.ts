import "server-only";
import { cookies } from "next/headers";
import { createSession, getSession } from "@/lib/db/repo";

export const CHAT_COOKIE = "usta_chat";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Current visitor's chat session id from the httpOnly cookie, or null */
export async function currentSessionId(): Promise<string | null> {
  const value = (await cookies()).get(CHAT_COOKIE)?.value;
  if (!value || !UUID_RE.test(value)) return null;
  const session = await getSession(value);
  return session ? session.id : null;
}

export async function ensureSession(channel: "web" | "telegram"): Promise<string> {
  const existing = await currentSessionId();
  if (existing) return existing;
  const session = await createSession(channel);
  (await cookies()).set(CHAT_COOKIE, session.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 180,
  });
  return session.id;
}
