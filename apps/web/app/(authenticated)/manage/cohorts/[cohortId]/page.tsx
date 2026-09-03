import type { Metadata } from "next";

import { CohortManagementDetail } from "./screen";

export const metadata: Metadata = {
  title: "Cohort — Buffalo Projects",
};

export default async function ManageCohortPage({
  params,
}: {
  params: Promise<{ cohortId: string }>;
}) {
  const { cohortId } = await params;
  return <CohortManagementDetail cohortId={cohortId} />;
}
