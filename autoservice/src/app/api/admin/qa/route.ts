import { z } from "zod";
import { createQa, listQa } from "@/lib/db/repo";
import { handle, json, parseBody } from "@/lib/http";

export const dynamic = "force-dynamic";

const Body = z.object({
  question: z.string().trim().min(3, "Вопрос слишком короткий").max(300),
  answer: z.string().trim().min(2, "Ответ слишком короткий").max(2000),
  isPublished: z.boolean().default(true),
});

export const GET = handle(async () => json({ items: await listQa() }));
export const POST = handle(async (req: Request) =>
  json({ item: await createQa({ ...(await parseBody(req, Body)), source: "admin" }) }, 201),
);
