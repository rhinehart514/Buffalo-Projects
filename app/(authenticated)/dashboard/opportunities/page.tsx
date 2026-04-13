import type { Metadata } from "next";

import { OpportunitiesScreen } from "./OpportunitiesScreen";

export const metadata: Metadata = {
  title: "Opportunities — Buffalo",
};

export default function OpportunitiesPage() {
  return <OpportunitiesScreen />;
}
