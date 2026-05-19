import type { Metadata } from "next";

import { DiscoverResultsScreen } from "../DiscoverSearchScreen";

export const metadata: Metadata = {
  title: "Builder Search Results | Buffalo Projects",
  description:
    "Search Buffalo Projects builders by proof density and evidence signals.",
};

export default function DiscoverResultsPage() {
  return <DiscoverResultsScreen />;
}
