import type { Metadata } from "next";

import { SourcesScreen } from "./SourcesScreen";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { ProfileShell } from "@/profile/ProfileShell";

export const metadata: Metadata = {
  title: "Sources",
  robots: { index: false, follow: false },
};

export default function SourcesPage() {
  return (
    <ProfileShell publicOpen={publicProfilesOpen()}>
      <SourcesScreen />
    </ProfileShell>
  );
}
