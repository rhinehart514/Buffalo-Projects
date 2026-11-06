import { currentEventRecords } from "./liveRecords";
import { eventPageDescriptors } from "./pageDescriptors";
import { readEventContext, type EventReadContext } from "./readContext";

import type { PublicPageDescriptor } from "@/lib/publicPages";

export function eventIndexPage(
  context?: EventReadContext,
): PublicPageDescriptor {
  return {
    path: "/events",
    lastModified:
      context?.snapshot.generatedAt ?? currentEventRecords().generatedAt,
    changeFrequency: "daily",
    priority: 0.8,
    discovery: {
      llms: {
        label: "Buffalo and Western New York events",
        description:
          "Independently organized events; organizers remain the authority.",
      },
      agents: { label: "Buffalo and Western New York events" },
    },
  };
}

export async function eventPublicPages(
  context?: EventReadContext,
): Promise<PublicPageDescriptor[]> {
  return eventPageDescriptors(context ?? (await readEventContext()));
}
