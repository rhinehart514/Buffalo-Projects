import type { Metadata } from "next";

import { publicPageMetadata } from "@/lib/publicPages";
import { todayIso } from "@/time/buffaloDate";
import { Changelog } from "@/whatsNew/Changelog";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: "Changelog | Buffalo Projects" },
  description:
    "Every change that went live on Buffalo Projects, newest first, with the run of days shipped in a row.",
  path: "/changelog",
});

/** A day's ships appear at Buffalo midnight, so the page is rebuilt hourly. */
export const revalidate = 3600;

export default function ChangelogPage() {
  return <Changelog today={todayIso()} />;
}
