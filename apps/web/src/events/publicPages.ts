import { currentEventRecords } from "./liveRecords";
import { eventPageDescriptors } from "./pageDescriptors";
import { readEventContext } from "./readContext";

import type { PublicPageDescriptor } from "@/lib/publicPages";

export function eventIndexPage(): PublicPageDescriptor {
  return {
    path: "/events",
    lastModified: currentEventRecords().generatedAt,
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

export async function eventPublicPages(): Promise<PublicPageDescriptor[]> {
  return eventPageDescriptors(await readEventContext());
}
