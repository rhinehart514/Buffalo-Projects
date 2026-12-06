import { FUNDING_PATH } from "@/funding/paths";
import type { PublicPageDescriptor } from "@/lib/publicPages";

export const fundingPublicPage: PublicPageDescriptor = {
  path: FUNDING_PATH,
  changeFrequency: "daily",
  priority: 0.7,
  discovery: {
    llms: {
      label: "Federal grants and contracts in Western New York",
      description:
        "Open federal calls for small businesses, ranked by whether the same programs already paid WNY, and who buys from WNY small businesses.",
    },
    agents: { label: "Federal grants and contracts in Western New York" },
  },
};
