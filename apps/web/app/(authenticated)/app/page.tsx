import type { Metadata } from "next";

import { ProfileRoute } from "./ProfileRoute";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { projectRecordOpenToAnyone } from "@/projectRecord/core";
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
  // While the record is open to nobody, nobody waits on asking whether it's open to them.
  return display || asked || !projectRecordOpenToAnyone() ? (
    screen
  ) : (
    <RecordHome>{screen}</RecordHome>
  );
}
