import type { Metadata } from "next";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { ProfileShell } from "@/profile/ProfileShell";
import { BoardScreen } from "@/projectRecord/ui/BoardScreen";

export const metadata: Metadata = { title: "Projects" };

/** /app/portfolio: every project at once, the calls only a person can make first. */
export default function ProjectsBoardPage() {
  return (
    <ProfileShell publicOpen={publicProfilesOpen()}>
      <BoardScreen />
    </ProfileShell>
  );
}
