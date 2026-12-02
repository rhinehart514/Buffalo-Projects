import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { JoinTokenInvite } from "./JoinTokenInvite";

export const metadata: Metadata = {
  title: "Join",
  description: "Set a password for the account you were invited to.",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

/**
 * Only a collaboration invite (?token=) is answered here. Everything else
 * that used to start on /join starts on /beta; the proxy sends it there
 * before this page renders, and this is the fallback.
 */
export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = params["token"];
  const token = Array.isArray(raw) ? raw[0] : raw;
  if (!token) {
    redirect("/beta");
  }
  return <JoinTokenInvite token={token} />;
}
