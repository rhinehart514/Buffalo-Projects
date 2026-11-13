import type { Metadata } from "next";

import { JoinTeam } from "./JoinTeam";

import { describeInvite } from "@/teams/view";

export const dynamic = "force-dynamic";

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
  const from = await describeInvite(token).catch(() => null);
  return <JoinTeam token={token} from={from} />;
}
