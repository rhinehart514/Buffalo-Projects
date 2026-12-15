import type { PublicPageDescriptor } from "@/lib/publicPages";
import { RELEASES_PATH } from "@/releases/releases";

export const publicPage: PublicPageDescriptor = {
  discovery: {
    llms: {
      label: "Releases",
      description:
        "A release a day from Dec 15, 2026 to Jan 1, 2027 making Buffalo a better place to build with your agents: what each one gives a person and what an agent can now do, listed once it is live. RSS at /releases/feed.xml; MCP resource buffalo://releases.",
    },
    agents: { label: "Releases, one a day to Jan 1" },
  },
  path: RELEASES_PATH,
  lastModified: "2026-12-15",
  changeFrequency: "daily",
  priority: 0.6,
};
