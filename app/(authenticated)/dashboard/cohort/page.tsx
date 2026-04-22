import type { Metadata } from "next";

import { CohortHubScreen } from "./CohortHubScreen";

export const metadata: Metadata = {
  title: "Cohort Hub — Buffalo",
};

export default function CohortPage() {
  return <CohortHubScreen />;
}
