import { eventKindSchema } from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { readPeople } from "@/projectRecord/people";
import { readFeed } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const feedSchema = z.object({
  kinds: z
    .string()
    .max(200)
    .optional()
    .transform((value) =>
      value ? z.array(eventKindSchema).parse(value.split(",")) : undefined,
    ),
  q: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(60),
});

/** GET /api/projects/feed?kinds=decision,note&q=: what happened across every project. */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    const url = new URL(request.url);
    const input = feedSchema.parse({
      kinds: url.searchParams.get("kinds") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });
    const items = await readFeed(adminDb, grant, {
      kinds: input.kinds,
      query: input.q,
      limit: input.limit,
    });
    const people = await readPeople(
      items.flatMap((item) =>
        item.event.holderId ? [item.event.holderId] : [],
      ),
    );
    return buildJson({ items, people });
  });
}
