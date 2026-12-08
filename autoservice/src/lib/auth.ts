/** Admin session token: "<expires>.<hmac>" signed with ADMIN_SECRET. Works in Edge and Node. */

export const ADMIN_COOKIE = "usta_admin";
const TTL_SECONDS = 60 * 60 * 24 * 7;

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function secret(): string {
  const s = process.env.ADMIN_SECRET;
  if (!s || s.length < 16) throw new Error("ADMIN_SECRET не задан или короче 16 символов");
  return s;
}

export async function createAdminToken(
  now = Date.now(),
): Promise<{ token: string; maxAge: number }> {
  const exp = Math.floor(now / 1000) + TTL_SECONDS;
  return { token: `${exp}.${await hmac(secret(), `admin:${exp}`)}`, maxAge: TTL_SECONDS };
}

export async function verifyAdminToken(
  token: string | undefined,
  now = Date.now(),
): Promise<boolean> {
  if (!token) return false;
  const [expStr, sig] = token.split(".");
  const exp = Number(expStr);
  if (!exp || !sig || exp * 1000 < now) return false;
  try {
    return safeEqual(sig, await hmac(secret(), `admin:${exp}`));
  } catch {
    return false;
  }
}

export function checkPassword(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  return safeEqual(input, expected);
}
