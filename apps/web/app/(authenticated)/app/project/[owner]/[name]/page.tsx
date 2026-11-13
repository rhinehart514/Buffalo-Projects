import type { Metadata } from "next";

import { ProfileRoute } from "../../../ProfileRoute";

export const metadata: Metadata = {
  title: "Your project | Buffalo Projects",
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
    />
  );
}
