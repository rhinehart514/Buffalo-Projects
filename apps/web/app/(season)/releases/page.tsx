import type { Metadata } from "next";

import { publicPage } from "../../(public)/releases/publicPage";

import { SeasonPage } from "./SeasonPage";

import { BUFFALO_PROJECTS_ORGANIZATION, serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import {
  RELEASE_RUN,
  RELEASES_FEED_PATH,
  doorItemAnchor,
  releaseDay,
} from "@/releases/releases";
import { doorReleases } from "@/releases/season/handoff";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

const RELEASES_TITLE = "Season's Launchings · Releases | Buffalo Projects";
const RELEASES_DESCRIPTION = `Something new for Buffalo builders and their agents every weekday from ${formatBuffaloDate(RELEASE_RUN.from, { year: undefined })} to ${formatBuffaloDate(RELEASE_RUN.to, { year: undefined })}, listed once it is live.`;

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: RELEASES_TITLE },
  description: RELEASES_DESCRIPTION,
  path: publicPage.path,
  // Without its own preview a shared door shows the home page's title and URL.
  share: {
    title: RELEASES_TITLE,
    description: RELEASES_DESCRIPTION,
    image: SITE_SHARE_IMAGE,
    locale: "en_US",
  },
  alternates: {
    types: {
      "application/rss+xml": `${RELEASES_FEED_PATH}.xml`,
      "application/feed+json": `${RELEASES_FEED_PATH}.json`,
    },
  },
});

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ReleasesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  // Development only: ?today=2027-01-05 previews a later day of the run.
  const preview = first(params["today"]);
  const today =
    process.env.NODE_ENV === "development" &&
    preview &&
    /^\d{4}-\d{2}-\d{2}$/u.test(preview)
      ? preview
      : todayIso();
  const door = Number(first(params["door"]));
  const url = publicPageUrl(publicPage.path);
  const items = doorReleases(today).flatMap((release) => {
    const day = releaseDay(release.date);
    return day === null ? [] : release.items.map((item) => ({ day, item }));
  });
  const schema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#webpage`,
    url,
    name: "Season's Launchings",
    description: RELEASES_DESCRIPTION,
    inLanguage: "en-US",
    publisher: BUFFALO_PROJECTS_ORGANIZATION,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map(({ day, item }, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: `Day ${day}: ${item.title}`,
        url: `${url}#${doorItemAnchor(day, item)}`,
      })),
    },
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <SeasonPage
        today={today}
        initialView={
          first(params["view"]) === "calendar" || door ? "spread" : "front"
        }
        initialDoor={Number.isInteger(door) && door > 0 ? door : null}
      />
    </>
  );
}
