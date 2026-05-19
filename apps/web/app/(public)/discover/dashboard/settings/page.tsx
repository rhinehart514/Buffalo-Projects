import type { Metadata } from "next";

import { DiscoveryDashboardSettingsScreen } from "./SettingsScreen";

export const metadata: Metadata = {
  title: "Discovery Settings | Buffalo Projects",
  description: "Manage Buffalo Discovery organization access and MCP keys.",
};

export default function DiscoveryDashboardSettingsPage() {
  return <DiscoveryDashboardSettingsScreen />;
}
