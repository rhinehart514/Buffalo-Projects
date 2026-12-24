import type { Metadata } from "next";

import { publicPageMetadata } from "@/lib/publicPages";
import { Changelog } from "@/releases/whatsNew/Changelog";
import { todayIso } from "@/time/buffaloDate";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: "What’s new | Buffalo Projects" },
  description:
    "Every change that went live on Buffalo Projects, newest first, with the run of weekdays shipped in a row.",
  path: "/changelog",
});

/** A day's ships appear at Buffalo midnight, so the page is rebuilt hourly. */
export const revalidate = 3600;

export default function ChangelogPage() {
  return <Changelog today={todayIso()} />;
}
