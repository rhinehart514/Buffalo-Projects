import { ASKS_PATH } from "@/components/public/asksIndex";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export function asksIndexPage(): PublicPageDescriptor {
  return {
    path: ASKS_PATH,
    lastModified: "2026-11-29",
    changeFrequency: "daily",
    priority: 0.5,
  };
}
