import type { Metadata } from "next";

import { OpportunitiesFeed } from "./OpportunitiesFeed";

export const metadata: Metadata = {
  title: "Opportunities — Buffalo Projects",
};

export default function OpportunitiesPage() {
  return <OpportunitiesFeed />;
}
