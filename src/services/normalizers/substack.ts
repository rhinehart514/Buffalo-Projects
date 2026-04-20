// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SUBSTACK / RSS NORMALIZER
// Called directly by the daily poll cron.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { RSSItem } from "@/lib/rssParse";
import { createWorkEntryIdempotent } from "@/services/workEntryService";

export async function normalizeSubstackItem(
  builderId: string,
  item: RSSItem,
): Promise<{ workEntryId: string | null }> {
  const occurredAt = item.pubDate ?? new Date();
  const result = await createWorkEntryIdempotent(
    builderId,
    `substack:${item.guid}`,
    {
      source: "substack_post",
      title: item.title.slice(0, 120),
      visibility: "public",
      occurredAt,
      ...(item.link ? { annotation: item.link } : {}),
    },
  );
  return { workEntryId: result.created ? result.id : null };
}
