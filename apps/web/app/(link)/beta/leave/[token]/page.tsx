import type { Metadata } from "next";

import { LeaveScreen } from "./LeaveScreen";

import { openWaitlistLeave } from "@/waitlist/emailsLeave";
import { readWaitlistEntryById } from "@/waitlist/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "Leave the Buffalo Projects list",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * /beta/leave/:token: opened from the confirmation email, no sign-in. Opening
 * it changes nothing (email scanners open links); the one press posts to
 * /api/waitlist/leave/:token, which sends the person back here.
 */
export default async function WaitlistLeavePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ failed?: string | string[] }>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const view = await openWaitlistLeave(token, {
    read: (entryId) => readWaitlistEntryById(entryId),
  });
  return (
    <LeaveScreen token={token} view={view} failed={query.failed === "1"} />
  );
}
