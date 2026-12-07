import type { Metadata } from "next";

import { ProfileRoute } from "./ProfileRoute";

import { publicProfilesOpen } from "@/domain/publicProfiles";

export const metadata: Metadata = {
  title: "Projects",
};

export default async function AppHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { display, new: asked } = await searchParams;
  return (
    <ProfileRoute
      display={display === "results" ? "results" : undefined}
      startNew={asked === "1"}
      publicOpen={publicProfilesOpen()}
    />
  );
}
