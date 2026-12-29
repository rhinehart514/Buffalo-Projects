import { hostSlugLookup } from "../../_components/topicData";

import { buildHolidayThemePage } from "@/events/holidayPages";
import { findHolidayTheme, HOLIDAY_THEME_SLUGS } from "@/events/holidays";
import { readEventContext } from "@/events/readContext";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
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
      cacheSeconds: revalidate,
    });
  }
  const [jobs, context] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  const page = buildHolidayThemePage(
    theme,
    context.events,
    context.today,
    context.snapshot.generatedAt,
    hostSlugLookup(jobs, context),
  );
  // The same show listed by two sources ("Band" and "Band – NYE Run" on
  // one date) names one line: a later name that extends an earlier one on
  // the same date is the same event.
  const kept: { date: string; name: string }[] = [];
  const first = page.rows
    .filter((row) => {
      const name = row.name.toLowerCase();
      const repeat = kept.some(
        (earlier) =>
          earlier.date === row.date &&
          (name.startsWith(earlier.name) || earlier.name.startsWith(name)),
      );
      if (!repeat) {
        kept.push({ date: row.date, name });
      }
      return !repeat;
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
    cacheSeconds: revalidate,
  });
}
