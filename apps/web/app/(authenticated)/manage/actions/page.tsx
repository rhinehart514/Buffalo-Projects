import type { Metadata } from "next";

import { ActionScoreboard } from "@/opportunityActions/ui/ActionScoreboard";

export const metadata: Metadata = {
  title: "Opportunity outcomes | Buffalo Projects",
  robots: { index: false, follow: false },
};
export default function ActionScoreboardPage() {
  return <ActionScoreboard />;
}
