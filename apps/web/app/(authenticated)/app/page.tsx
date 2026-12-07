import type { Metadata } from "next";

import { ProfileRoute } from "./ProfileRoute";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { RecordHome } from "@/projectRecord/ui/RecordHome";

export const metadata: Metadata = {
  title: "Projects",
};

export default async function AppHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { display, new: asked } = await searchParams;
  const screen = (
    <ProfileRoute
      display={display === "results" ? "results" : undefined}
      startNew={asked === "1"}
      publicOpen={publicProfilesOpen()}
    />
  );
  return display || asked ? screen : <RecordHome>{screen}</RecordHome>;
}
