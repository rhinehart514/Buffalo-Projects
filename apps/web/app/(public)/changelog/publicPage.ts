import type { PublicPageDescriptor } from "@/lib/publicPages";
import { CHANGELOG_PATH } from "@/releases/releases";

export const publicPage: PublicPageDescriptor = {
  discovery: {
    llms: {
      label: "What's new",
      description:
        "What changed on Buffalo Projects, newest first: what each change gives a person and what an agent can now do, listed once it is live. RSS at /releases/feed.xml; MCP resource buffalo://releases.",
    },
    agents: { label: "What's new on Buffalo Projects" },
  },
  path: CHANGELOG_PATH,
  lastModified: "2026-12-21",
  changeFrequency: "weekly",
  priority: 0.4,
};
