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

const TITLE = "Learn AI in Buffalo: events, groups and programs";
const DESCRIPTION =
  "Where to learn AI in person in Buffalo and Western New York: upcoming AI and tech events, independently hosted groups, and university and regional programs.";

export const revalidate = 3600;

const PATH = GUIDE_PATHS.learnAi;

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  path: PATH,
});

const faqs = [
  {
    question: "Where can I find upcoming AI events in Buffalo?",
    answer:
      "The Buffalo Projects events calendar collects future and recurring Western New York events and links every listing to its organizer. You can subscribe to it, or to one topic, as a calendar feed.",
  },
  {
    question: "Where should a complete AI beginner start?",
    answer:
      "Start with an event its organizer describes as suitable for beginners. Do not assume a technical meetup, university event, or professional program is one unless its organizer says so.",
  },
  {
    question: "Is there a free in-person AI group for beginners in Buffalo?",
    answer: `Check independently hosted event listings for beginner requirements. Buffalo Projects runs free Tuesday nights for startup people and business leaders at ${OPEN_COHORT_INTEREST.place}. ${OPEN_COHORT_INTEREST.planningWindow}; these are not scheduled AI classes.`,
  },
  {
    question: "Do I need coding experience to register interest?",
    answer:
      "No coding experience is required to come on Tuesday nights or register interest. For AI events, check the requirements published by each organizer.",
  },
  {
    question: "Are other Buffalo AI groups operated by Buffalo Projects?",
    answer:
      "No. AI Office Hours, university programs, and other listed events are independently operated. Their organizers are the final source for schedules and requirements.",
  },
] as const;

/** The one AI guide: the events and regional resources guides folded in 12/21. */
export default async function LearnAiBuffaloGuide() {
  const context = await readEventContext();
  const upcoming = upcomingTechEvents(undefined, context.today, context.events);
  const reviewedAt = AI_GUIDE_TEXT_REVIEWED_AT[PATH];
  return (
    <GuidePage
      eyebrow="Buffalo AI guide"
      title={TITLE}
      answer={`A beginner in Buffalo can follow independently hosted AI meetups and check University at Buffalo AI events. Check the organizer’s current audience, prerequisites, and dates. Buffalo Projects also has free Tuesday nights for startup people and business leaders; they are not scheduled AI classes.`}
      path={PATH}
      reviewed={formatGuideDate(reviewedAt)}
      reviewedAt={reviewedAt}
      publishedAt="2026-08-14"
      listingsCheckedAt={upcoming.checkedAt}
      faqs={faqs}
      sources={[
        {
          label: "Buffalo Projects Tuesday nights",
          href: "/tuesdays",
          note: "startup and business leader groups meeting every Tuesday",
        },
        {
          label: "Buffalo and WNY events calendar",
          href: "/events",
          note: "independently hosted events with organizer attribution",
        },
        {
          label:
            "University at Buffalo Institute for AI and Data Science events",
          href: "https://www.buffalo.edu/ai-data-science/news-events/events.html",
          note: "official university event source",
        },
        {
          label: "University at Buffalo Institute for AI and Data Science",
          href: "https://www.buffalo.edu/ai-data-science.html",
          note: "official university institute",
        },
        {
          label: "TechBuffalo",
          href: "https://www.techbuffalo.org/",
          note: "regional technology programs and community information",
        },
        {
          label: "AI Office Hours on Meetup",
          href: "https://www.meetup.com/machine-learning-workshop/",
          note: "independently hosted local group",
        },
      ]}
    >
      <UpcomingTechEvents
        upcoming={upcoming}
        heading="Upcoming tech and AI events"
      />
      <section>
        <h2 className="font-display text-title leading-snug tracking-display text-ink">
          Start with the kind of room you want
        </h2>
        <p className="mt-4">
          Buffalo Projects runs free Tuesday nights at 469 Franklin for startup
          people and business leaders to work through challenges together. We
          meet {WEEKLY_MEETING_TIME}; just come.
        </p>
        <p className="mt-4">
          Independently hosted meetups and university events may offer talks,
          workshops, office hours, or professional discussion. Check the host’s
          page because audience, cost, format, and dates can change.
        </p>
      </section>
      <section>
        <h2 className="font-display text-title leading-snug tracking-display text-ink">
          Browse upcoming events by topic
        </h2>
        <p className="mt-4">
          Each topic page lists upcoming Buffalo events by week, with the time,
          venue, and host, and a calendar feed you can subscribe to.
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
    </GuidePage>
  );
}
