import type { Metadata } from "next";

import { EmployerSearchScreen } from "./screen";

export const metadata: Metadata = {
  title: "Candidates — Buffalo Projects",
  description: "Search standout students with real proof of work.",
};

export default function EmployerPage() {
  return <EmployerSearchScreen />;
}
