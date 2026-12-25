import type { PublicPageDescriptor } from "@/lib/publicPages";
import {
  RELEASE_RUN,
  RELEASE_RUN_WORDS,
  RELEASES_PATH,
} from "@/releases/releases";
import { formatBuffaloDate } from "@/time/buffaloDate";

export const publicPage: PublicPageDescriptor = {
  discovery: {
    llms: {
      label: "Releases",
      description: `A release every weekday from ${RELEASE_RUN_WORDS} making Buffalo a better place to build with your agents: what each one gives a person and what an agent can now do, listed once it is live. RSS at /releases/feed.xml; MCP resource buffalo://releases.`,
    },
    agents: {
      label: `Releases, one each weekday to ${formatBuffaloDate(RELEASE_RUN.to, { month: "short", year: undefined })}`,
    },
  },
  path: RELEASES_PATH,
  lastModified: "2026-12-18",
  changeFrequency: "daily",
  priority: 0.6,
};
