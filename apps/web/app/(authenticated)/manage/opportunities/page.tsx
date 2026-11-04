import type { Metadata } from "next";

import { OpportunityScoreboard } from "@/opportunityActions/ui/OpportunityScoreboard";

export const metadata: Metadata = {
  title: "Opportunity outcomes | Buffalo Projects",
  robots: { index: false, follow: false },
};
export default function OpportunityScoreboardPage() {
  return <OpportunityScoreboard />;
}
