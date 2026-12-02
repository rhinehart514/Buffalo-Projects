import type { Metadata } from "next";

import { ProfileRoute } from "../../../ProfileRoute";

import { publicProfilesOpen } from "@/domain/publicProfiles";

export const metadata: Metadata = {
  title: "Your project",
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
}: {
  params: Promise<{ owner: string; name: string }>;
}) {
  const { owner, name } = await params;
  return (
    <ProfileRoute
      screen="project"
      projectId={`${decodeURIComponent(owner)}/${decodeURIComponent(name)}`}
      publicOpen={publicProfilesOpen()}
    />
  );
}
