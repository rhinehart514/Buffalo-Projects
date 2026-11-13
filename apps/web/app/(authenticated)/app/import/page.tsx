import { ImportScreen } from "./ImportScreen";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { ProfileShell } from "@/profile/ProfileShell";

export const metadata = { title: "Your projects, imported" };

export default function ImportPage() {
  return (
    <ProfileShell publicOpen={publicProfilesOpen()}>
      <ImportScreen />
    </ProfileShell>
  );
}
