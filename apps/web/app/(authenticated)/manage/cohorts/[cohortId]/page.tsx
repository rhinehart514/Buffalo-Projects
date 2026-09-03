import type { Metadata } from "next";
import { notFound } from "next/navigation";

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
  try {
    return <CohortManagementDetail cohortId={decodeURIComponent(cohortId)} />;
  } catch {
    notFound();
  }
}
