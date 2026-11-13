import type { Metadata } from "next";

import { TeamRoute } from "./TeamRoute";

import { publicProfilesOpen } from "@/domain/publicProfiles";

export const metadata: Metadata = {
  title: "Team | Buffalo Projects",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <TeamRoute publicOpen={publicProfilesOpen()} />;
}
