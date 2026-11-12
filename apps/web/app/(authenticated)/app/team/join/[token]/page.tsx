import type { Metadata } from "next";

import { JoinTeam } from "./JoinTeam";

export const metadata: Metadata = {
  title: "Join a team | Buffalo Projects",
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <JoinTeam token={token} />;
}
