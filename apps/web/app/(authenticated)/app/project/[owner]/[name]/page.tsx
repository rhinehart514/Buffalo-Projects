import type { Metadata } from "next";

import { HomeRoute } from "../../../HomeRoute";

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
    <HomeRoute
      screen="project"
      projectId={`${decodeURIComponent(owner)}/${decodeURIComponent(name)}`}
    />
  );
}
