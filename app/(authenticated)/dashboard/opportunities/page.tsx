import type { Metadata } from "next";

import { OpportunitiesScreen } from "./OpportunitiesScreen";

export const metadata: Metadata = {
  title: "Opportunities — Buffalo Projects",
};

export default function OpportunitiesPage() {
  return <OpportunitiesScreen />;
}
