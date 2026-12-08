import { listFeedback } from "@/lib/db/repo";
import { handle, json } from "@/lib/http";

export const dynamic = "force-dynamic";
export const GET = handle(async () => json({ items: await listFeedback() }));
