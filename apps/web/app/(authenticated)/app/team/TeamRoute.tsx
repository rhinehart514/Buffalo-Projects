"use client";

import { ProfileShell } from "@/profile/ProfileShell";
import { TeamScreen } from "@/profile/TeamScreen";

/** /app/team: the second and last signed-in place, beside Projects. */
export function TeamRoute({
  publicOpen,
  team,
}: {
  publicOpen: boolean;
  /** The team to open on, from `?team=`; the first team when absent. */
  team: string | null;
}) {
  return (
    <ProfileShell publicOpen={publicOpen}>
      <TeamScreen team={team} />
    </ProfileShell>
  );
}
