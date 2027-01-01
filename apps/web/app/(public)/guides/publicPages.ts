export const GUIDE_PATHS = {
  learnAi: "/guides/learn-ai-buffalo",
} as const;
const DISCOVERY = {
  "/guides/learn-ai-buffalo": {
    llms: {
      label: "Learn AI in Buffalo guide",
      description:
        "Where to start learning AI in Buffalo, the AI events coming up, and the region's AI programs.",
    },
    agents: {
      label: "Learn AI in Buffalo guide",
    },
  },
} as const;
import { guideModifiedAt, upcomingTechEvents } from "./_lib/guideDates";
import { AI_GUIDE_TEXT_REVIEWED_AT } from "./_lib/guideReviews";

import type { EventReadContext } from "@/events/readContext";
import type { PublicPageDescriptor } from "@/lib/publicPages";

/** Without a context the pages carry no listings date: a link list needs none. */
export function guidePublicPages(
  context?: EventReadContext,
): PublicPageDescriptor[] {
  const checkedAt = context && upcomingTechEvents(context).checkedAt;
  return Object.values(GUIDE_PATHS).map((path) => ({
    path,
    discovery: DISCOVERY[path],
    lastModified: guideModifiedAt(AI_GUIDE_TEXT_REVIEWED_AT[path], checkedAt),
    changeFrequency: "monthly",
    priority: 0.7,
  }));
}
