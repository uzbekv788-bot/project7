import { createReview, listReviews } from "@/lib/db/repo";
import { handle, json, parseBody } from "@/lib/http";
import { ReviewBody } from "./schema";

export const dynamic = "force-dynamic";
export const GET = handle(async () => json({ items: await listReviews() }));
export const POST = handle(async (req: Request) =>
  json({ item: await createReview(await parseBody(req, ReviewBody)) }, 201),
);
