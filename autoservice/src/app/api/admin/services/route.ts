import { createService, listServices } from "@/lib/db/repo";
import { handle, json, parseBody } from "@/lib/http";
import { ServiceBody } from "./schema";

export const dynamic = "force-dynamic";
export const GET = handle(async () => json({ items: await listServices() }));
export const POST = handle(async (req: Request) =>
  json({ item: await createService(await parseBody(req, ServiceBody)) }, 201),
);
