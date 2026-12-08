import { hostSlugLookup } from "../../_components/topicData";

import { buildHolidayThemePage } from "@/events/holidayPages";
import { findHolidayTheme, HOLIDAY_THEME_SLUGS } from "@/events/holidays";
import { readEventContext } from "@/events/readContext";
import {
  SHARE_CARD_SIZE,
  SHARE_CARD_TYPE,
  shareCardImage,
  shortCardDate,
} from "@/lib/shareCard";

export const runtime = "nodejs";
export const revalidate = 3600;
export const alt = "Holiday events in Buffalo on Buffalo Projects";
export const size = SHARE_CARD_SIZE;
export const contentType = SHARE_CARD_TYPE;

export function generateStaticParams() {
  return HOLIDAY_THEME_SLUGS.map((theme) => ({ theme }));
}

/** A holiday roundup as its link preview: how many, and the first few names. */
export default async function HolidayCard({
  params,
}: {
  params: Promise<{ theme: string }>;
}) {
  const theme = findHolidayTheme((await params).theme);
  if (!theme) {
    return shareCardImage({
      kind: "Events",
      title: "Holiday events in Buffalo",
    });
  }
  const context = await readEventContext();
  const page = buildHolidayThemePage(
    theme,
    context.events,
    context.today,
    context.snapshot.generatedAt,
    hostSlugLookup(),
  );
  // The same event listed twice (two hosts, two dates) names one line.
  const seen = new Set<string>();
  const first = page.rows
    .filter((row) => {
      const key = row.name.toLowerCase();
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })
    .slice(0, 2)
    .map((row) => `${row.dateLabel}: ${row.name}`);
  return shareCardImage({
    kind: "Holiday events",
    title: page.heading,
    subtitle: page.count
      ? `${page.count} upcoming, each from its organizer`
      : "Listed as organizers publish them",
    facts: first,
    footer: `Updated ${shortCardDate(page.updatedAt)}`,
  });
}
