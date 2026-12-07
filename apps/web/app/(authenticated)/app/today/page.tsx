import type { Metadata } from "next";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { ProfileShell } from "@/profile/ProfileShell";
import { TodayScreen } from "@/projectRecord/ui/TodayScreen";

export const metadata: Metadata = { title: "Today" };

/** /app/today: what needs a person across every project, what others did, what was decided. */
export default function TodayPage() {
  return (
    <ProfileShell publicOpen={publicProfilesOpen()}>
      <TodayScreen />
    </ProfileShell>
  );
}
