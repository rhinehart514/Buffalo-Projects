import type { Metadata } from "next";

import { CohortManagementList } from "./screen";

export const metadata: Metadata = {
  title: "Cohorts — Buffalo Projects",
  description: "Manage the Cohorts you have been invited to continue with.",
};

export default function ManageCohortsPage() {
  return <CohortManagementList />;
}
