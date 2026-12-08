import type { Metadata } from "next";

import { GuidePage } from "../_components/GuidePage";
import { UpcomingTechEvents } from "../_components/UpcomingTechEvents";
import { GUIDE_PATHS } from "../publicPages";

import { Link } from "@/components/common/Link";
import {
  formatGuideDate,
  upcomingTechEvents,
} from "@/components/public/guides/guideDates";
import { AI_GUIDE_TEXT_REVIEWED_AT } from "@/components/public/guides/guideReviews";
import { readEventContext } from "@/events/readContext";
import { EVENT_TOPICS, eventTopicPath } from "@/events/topics";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import { WEEKLY_MEETING_TIME } from "@/incubator/weeklyNight";
import { publicPageMetadata } from "@/lib/publicPages";

const TITLE = "AI and technology events in Buffalo and Western New York";
const DESCRIPTION =
  "Find dated and recurring Buffalo-area AI, technology, startup, workshop, and project events with links to the actual organizers.";

// Upcoming events come from the live calendar.
export const revalidate = 3600;

const PATH = GUIDE_PATHS.aiEvents;

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  path: PATH,
});

export default async function AiEventsBuffaloGuide() {
  const context = await readEventContext();
  const upcoming = upcomingTechEvents(undefined, context.today, context.events);
  const reviewedAt = AI_GUIDE_TEXT_REVIEWED_AT[PATH];
  return (
    <GuidePage
      eyebrow="Buffalo AI guide / Events"
      title={TITLE}
      answer="Use the Buffalo Projects events calendar to find dated and recurring AI, technical, startup, and project-building events, then confirm attendance details with the named organizer. Buffalo Projects does not operate external listings."
      path={PATH}
      reviewed={formatGuideDate(reviewedAt)}
      reviewedAt={reviewedAt}
      publishedAt="2026-08-14"
      listingsCheckedAt={upcoming.checkedAt}
      faqs={[
        {
          question: "Where can I find upcoming AI events in Buffalo?",
          answer:
            "The Buffalo Projects events calendar collects future and recurring Western New York events and links every listing to its organizer source.",
        },
        {
          question: "Can I subscribe instead of checking the page?",
          answer:
            "Yes. The calendar offers a live webcal subscription and a downloadable ICS snapshot generated only from verified dated events.",
        },
        {
          question: "Does Buffalo Projects run every listed event?",
          answer: `No. External events remain independently hosted and are labeled with their actual organizer. Our Tuesday nights for startup people and business leaders run ${WEEKLY_MEETING_TIME} at ${OPEN_COHORT_INTEREST.place}.`,
        },
      ]}
      sources={[
        {
          label: "Buffalo and WNY events calendar",
          href: "/events",
          note: "search, filters, organizer credit, and calendar subscription",
        },
        {
          label: "University at Buffalo AI events",
          href: "https://www.buffalo.edu/ai-data-science/news-events/events.html",
          note: "official university source",
        },
        {
          label: "TechBuffalo",
          href: "https://www.techbuffalo.org/",
          note: "regional technology community and program source",
        },
      ]}
    >
      <UpcomingTechEvents upcoming={upcoming} heading="Coming up in Buffalo" />
      <section>
        <h2 className="font-display text-title leading-snug tracking-display text-ink">
          Browse upcoming events by topic
        </h2>
        <p className="mt-4">
          Each topic page lists upcoming Buffalo events grouped by week, with
          the time, venue, and host, and a calendar feed you can subscribe to.
          Start with{" "}
          <Link className="underline" href="/events/topic/tech">
            tech and AI events
          </Link>{" "}
          or see{" "}
          <Link className="underline" href="/events/this-week">
            everything on this week
          </Link>
          .
        </p>
        <ul className="mt-4 list-disc pl-6">
          {EVENT_TOPICS.map((topic) => (
            <li key={topic.slug}>
              <Link className="underline" href={eventTopicPath(topic.slug)}>
                {topic.heading}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="font-display text-title leading-snug tracking-display text-ink">
          A calendar is a map, not an ownership claim
        </h2>
        <p className="mt-4">
          Each event page states the host, venue, audience, published cadence or
          date, and source. The host remains final authority if a date, venue,
          capacity, price, or registration requirement changes.
        </p>
      </section>
    </GuidePage>
  );
}
