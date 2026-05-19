import type { Metadata } from "next";

import { DiscoverDashboardScreen } from "./DashboardScreen";

export const metadata: Metadata = {
  title: "Discovery Dashboard | Buffalo Projects",
  description:
    "Manage Buffalo Projects discovery saved searches, saved builders, contact requests, and API access.",
};

export default function DiscoverDashboardPage() {
  return <DiscoverDashboardScreen />;
}
