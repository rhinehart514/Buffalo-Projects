import type { Metadata } from "next";

import { DashboardScreen } from "./DashboardScreen";

export const metadata: Metadata = {
  title: "Dashboard — Buffalo",
};

export default function DashboardPage() {
  return <DashboardScreen />;
}
