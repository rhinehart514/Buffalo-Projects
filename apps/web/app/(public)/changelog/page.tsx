import type { Metadata } from "next";

import { publicPage } from "./publicPage";

import { publicPageMetadata } from "@/lib/publicPages";
import { Changelog } from "@/releases/whatsNew/Changelog";
import { todayIso } from "@/time/buffaloDate";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: "What’s new | Buffalo Projects" },
  description: "Every change that went live on Buffalo Projects, newest first.",
  path: publicPage.path,
});

/** A release appears at Buffalo midnight on its date, so the page is rebuilt hourly. */
export const revalidate = 3600;

export default function ChangelogPage() {
  return <Changelog today={todayIso()} />;
}
