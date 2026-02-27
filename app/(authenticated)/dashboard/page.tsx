import type { Metadata } from "next";

import { DashboardScreen } from "./DashboardScreen";

export const metadata: Metadata = {
  title: "Dashboard — Buffalo Projects",
};

export default function DashboardPage() {
  return <DashboardScreen />;
}
