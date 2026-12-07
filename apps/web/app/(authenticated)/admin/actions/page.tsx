import type { Metadata } from "next";

import { AdminFrame } from "../components/AdminFrame";

import { ActionScoreboard } from "@/opportunityActions/ui/ActionScoreboard";

export const metadata: Metadata = {
  title: "Opportunity outcomes",
  robots: { index: false, follow: false },
};
export default function ActionScoreboardPage() {
  return (
    <AdminFrame current="outcomes">
      <ActionScoreboard />
    </AdminFrame>
  );
}
