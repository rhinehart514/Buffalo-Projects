import type { Metadata } from "next";

import { publicPage } from "./publicPage";
import { RELEASES_DESCRIPTION, ReleasesView } from "./ReleasesView";

import { publicPageMetadata } from "@/lib/publicPages";
import { RELEASES_FEED_PATH } from "@/releases/releases";
import { todayIso } from "@/time/buffaloDate";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: "Releases | Buffalo Projects" },
  description: RELEASES_DESCRIPTION,
  path: publicPage.path,
  alternates: {
    types: {
      "application/rss+xml": `${RELEASES_FEED_PATH}.xml`,
      "application/feed+json": `${RELEASES_FEED_PATH}.json`,
    },
  },
});

/** A day's release appears at Buffalo midnight, so the page is rebuilt hourly. */
export const revalidate = 3600;

export default function ReleasesPage() {
  return <ReleasesView today={todayIso()} />;
}
