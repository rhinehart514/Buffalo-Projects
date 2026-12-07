import type { Metadata } from "next";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { ProfileShell } from "@/profile/ProfileShell";
import { PortfolioScreen } from "@/projectRecord/ui/PortfolioScreen";

export const metadata: Metadata = { title: "Portfolio" };

/** /app/portfolio: every project at once, sorted by what needs someone. */
export default function PortfolioPage() {
  return (
    <ProfileShell publicOpen={publicProfilesOpen()}>
      <PortfolioScreen />
    </ProfileShell>
  );
}
