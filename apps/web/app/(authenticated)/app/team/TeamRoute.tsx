"use client";

import { ProfileShell } from "@/profile/ProfileShell";
import { TeamScreen } from "@/profile/TeamScreen";

/** /app/team: the second and last signed-in place, beside Projects. */
export function TeamRoute({ publicOpen }: { publicOpen: boolean }) {
  return (
    <ProfileShell publicOpen={publicOpen}>
      <TeamScreen />
    </ProfileShell>
  );
}
