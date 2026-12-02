import { ProfileRoute } from "./ProfileRoute";

import { publicProfilesOpen } from "@/domain/publicProfiles";

export default function AppHomePage() {
  return <ProfileRoute publicOpen={publicProfilesOpen()} />;
}
