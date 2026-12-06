import { randomBytes } from "node:crypto";
import { z } from "zod";
import { createPromo } from "@/lib/db/repo";
import { judgeRun, makePromoCode } from "@/lib/game/promo";
import { clientIp, fail, handle, json, parseBody, rateLimit } from "@/lib/http";

export const dynamic = "force-dynamic";

const Body = z.object({
  score: z.number().int().min(0).max(1_000_000),
  seconds: z.number().positive().max(3600),
});

/** Issues a discount code for a finished gift-game run */
export const POST = handle(async (req: Request) => {
  if (!rateLimit(`promo:${clientIp(req)}`, 6, 60 * 60_000)) {
    return fail("Слишком много попыток. Попробуйте через час", 429);
  }
  const body = await parseBody(req, Body);
  const verdict = judgeRun(body);
  if ("error" in verdict) return fail(verdict.error, 422);

  const promo = await createPromo({
    code: makePromoCode(verdict.discount, (n) => randomBytes(n)),
    discount: verdict.discount,
    score: body.score,
  });
  return json(promo, 201);
});
