import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export function newThisWeekPage(): PublicPageDescriptor {
  return {
    path: "/new-this-week",
    lastModified: FIRST_SEEN_LEDGER.updatedAt,
    changeFrequency: "daily",
    priority: 0.5,
  };
}
