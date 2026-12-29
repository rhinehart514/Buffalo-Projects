import type { PublicPageDescriptor } from "@/lib/publicPages";
import { firstSaleOpen } from "@/plan/gate";

const LABEL = "What comes before a first sale in Buffalo, with dates";

/** Nothing while the gate is off, so no list of pages mentions it. */
export function sellPublicPages(): PublicPageDescriptor[] {
  return firstSaleOpen()
    ? [
        {
          path: "/sell",
          discovery: {
            llms: {
              label: LABEL,
              description:
                "Say what you make: what New York and the counties ask for first, how long each office says to allow, and which markets take sellers. It never says someone meets a rule.",
            },
            agents: { label: LABEL },
          },
          changeFrequency: "daily",
          priority: 0.6,
        },
      ]
    : [];
}
