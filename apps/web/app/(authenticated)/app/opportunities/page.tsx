import type { Metadata } from "next";

import { OpportunitiesScreen } from "./OpportunitiesScreen";

export const metadata: Metadata = {
  title: "Opportunities — Buffalo Projects",
  robots: { index: false, follow: false },
};

export default function OpportunitiesPage() {
  return <OpportunitiesScreen />;
}
