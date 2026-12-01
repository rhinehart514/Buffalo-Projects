import type { Metadata } from "next";

import { TeamRoute } from "./TeamRoute";

import { publicProfilesOpen } from "@/domain/publicProfiles";

export const metadata: Metadata = {
  title: "Team",
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ team?: string }>;
}) {
  const { team } = await searchParams;
  return <TeamRoute publicOpen={publicProfilesOpen()} team={team ?? null} />;
}
