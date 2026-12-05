import { cookies } from "next/headers";
import { z } from "zod";
import { ADMIN_COOKIE, checkPassword, createAdminToken } from "@/lib/auth";
import { clientIp, fail, handle, json, parseBody, rateLimit } from "@/lib/http";

const Body = z.object({ password: z.string().min(1, "Введите пароль").max(200) });

export const POST = handle(async (req: Request) => {
  if (!rateLimit(`login:${clientIp(req)}`, 10, 10 * 60_000)) {
    return fail("Слишком много попыток. Подождите 10 минут", 429);
  }
  const { password } = await parseBody(req, Body);
  if (!checkPassword(password)) return fail("Неверный пароль", 401);
  const { token, maxAge } = await createAdminToken();
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
  return json({ ok: true });
});
