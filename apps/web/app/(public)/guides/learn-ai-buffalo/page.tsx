import type { Metadata } from "next";

import { GuidePage } from "../_components/GuidePage";
import { UpcomingTechEvents } from "../_components/UpcomingTechEvents";
import { GUIDE_PATHS } from "../publicPages";

import {
  formatGuideDate,
  upcomingTechEvents,
} from "@/components/public/guides/guideDates";
import { AI_GUIDE_TEXT_REVIEWED_AT } from "@/components/public/guides/guideReviews";
import { readEventContext } from "@/events/readContext";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import { WEEKLY_MEETING_TIME } from "@/incubator/weeklyNight";
import { publicPageMetadata } from "@/lib/publicPages";

const TITLE = "Learning AI in Buffalo and Western New York";
const DESCRIPTION =
  "A dated, source-linked guide to beginner-friendly AI learning, events, communities and regional resources in Buffalo and Western New York.";

export const revalidate = 3600;

const PATH = GUIDE_PATHS.learnAi;

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  path: PATH,
});

const faqs = [
  {
    question: "Is there a free in-person AI group for beginners in Buffalo?",
    answer: `Check independently hosted event listings for beginner requirements. Buffalo Projects holds a free Tuesday night at ${OPEN_COHORT_INTEREST.place}, ${WEEKLY_MEETING_TIME}: a check-in where people share what got done and what's next. It is not an AI class.`,
  },
  {
    question: "Where should a complete AI beginner start in Western New York?",
    answer:
      "Start with an event explicitly described by its organizer as suitable for beginners. Do not assume a technical meetup, university event, or professional program is beginner-oriented unless its organizer says so.",
  },
  {
    question: "Is Buffalo Projects an official regional AI authority?",
    answer:
      "No. Universities, community organizations, and event hosts speak only for what they provide. Buffalo Projects lists what their sources say.",
  },
  {
    question: "Are other Buffalo AI groups operated by Buffalo Projects?",
    answer:
      "No. AI Office Hours, university programs, and other listed events are independently operated. Their organizers are the final source for schedules and requirements.",
  },
] as const;

export default async function LearnAiBuffaloGuide() {
  const context = await readEventContext();
  const upcoming = upcomingTechEvents(undefined, context.today, context.events);
  const reviewedAt = AI_GUIDE_TEXT_REVIEWED_AT[PATH];
  return (
    <GuidePage
      eyebrow="Buffalo AI guide"
      title={TITLE}
      answer={`A beginner in Buffalo can follow independently hosted AI meetups, check University at Buffalo AI events, and look at regional technology organizations. Check each organizer’s current audience, prerequisites, and dates.`}
      path={PATH}
      reviewed={formatGuideDate(reviewedAt)}
      reviewedAt={reviewedAt}
      publishedAt="2026-08-14"
      listingsCheckedAt={upcoming.checkedAt}
      faqs={faqs}
      sources={[
        {
          label: "Buffalo Projects Tuesday nights",
          href: "/cohorts/october-13",
          note: "a free weekly check-in at 469 Franklin, independently operated",
        },
        {
          label: "Buffalo AI and technology events guide",
          href: "/guides/ai-events-buffalo",
          note: "recurring AI and technology events",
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
          label: "AI Office Hours on Meetup",
          href: "https://www.meetup.com/machine-learning-workshop/",
          note: "independently hosted local group",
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
      ]}
    >
      <UpcomingTechEvents
        upcoming={upcoming}
        heading="Upcoming tech and AI events"
      />
      <section>
        <h2 className="text-[26px] font-medium tracking-[-0.02em] text-foreground">
          Start with the kind of room you want
        </h2>
        <p className="mt-4">
          Buffalo Projects holds a free Tuesday night at 469 Franklin, an
          independently operated space, {WEEKLY_MEETING_TIME}. Everyone shares
          what got done and what&apos;s next, then there&apos;s open time for
          feedback; just come.
        </p>
        <p className="mt-4">
          Independently hosted meetups and university events may offer talks,
          workshops, office hours, or professional discussion. Check the host’s
          page because audience, cost, format, and dates can change.
        </p>
      </section>
    </GuidePage>
  );
}
