import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EventWeek } from "../../_components/EventWeek";
import { hostSlugLookup } from "../../_components/topicData";

import { laterWeek } from "@/events/eventsAddress";
import { readEventContext } from "@/events/readContext";
import { buildEventWeek } from "@/events/week";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { publicPageMetadata } from "@/lib/publicPages";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { formatBuffaloDate } from "@/time/buffaloDate";

// /events?week=2027-01-04 lands here through the proxy
// (events/eventsAddress.ts), under the week's Monday: one view of /events,
// never a page of its own in search results.
export const revalidate = 3600;

interface Props {
  params: Promise<{ start: string }>;
}

/** Each week is built the first time someone opens it. */
export function generateStaticParams(): { start: string }[] {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { start } = await params;
  return publicPageMetadata({
    title: `Events the week of ${formatBuffaloDate(start, { year: undefined })}`,
    description: "Events in Buffalo and WNY that week, day by day.",
    alternates: { canonical: `${PUBLIC_SITE_URL}/events` },
    robots: { index: false, follow: true },
  });
}

export default async function LaterWeekPage({ params }: Props) {
  const { start } = await params;
  const [jobs, context] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  if (laterWeek(start, context.today) !== start) {
    notFound();
  }
  return (
    <EventWeek
      later
      week={buildEventWeek(
        context.events,
        start,
        hostSlugLookup(jobs, context),
      )}
      calendarPath="/events/calendar.ics"
      mapPath="/map?layers=event"
      stamp={{
        from: "organizers’ own pages",
        checkedAt: context.snapshot.generatedAt,
      }}
    />
  );
}
