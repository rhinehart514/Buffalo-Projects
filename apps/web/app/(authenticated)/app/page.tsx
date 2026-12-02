import type { Metadata } from "next";

import { ProfileRoute } from "./ProfileRoute";

import { publicProfilesOpen } from "@/domain/publicProfiles";

export const metadata: Metadata = {
  title: "Projects",
};

export default function AppHomePage() {
  return <ProfileRoute publicOpen={publicProfilesOpen()} />;
}
