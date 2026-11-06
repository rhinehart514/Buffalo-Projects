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

const TITLE = "Where beginners can learn AI with other people in Buffalo";
const DESCRIPTION =
  "A dated guide to beginner-friendly, in-person AI learning options and independently hosted AI communities in Buffalo and Western New York.";

// Upcoming events come from the live calendar.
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
    answer: `Check independently hosted event listings for beginner requirements. Buffalo Projects runs free startup and business leader cohorts at ${OPEN_COHORT_INTEREST.place}. ${OPEN_COHORT_INTEREST.planningWindow}; these are not scheduled AI classes.`,
  },
  {
    question: "Do I need coding experience to register interest?",
    answer:
      "No coding experience is required to register interest in the startup or business leader cohorts. For AI events, check the requirements published by each organizer.",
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
      eyebrow="Buffalo AI guide / Beginner learning"
      title={TITLE}
      answer={`A beginner in Buffalo can follow independently hosted AI meetups and check University at Buffalo AI events. Check the organizer’s current audience, prerequisites, and dates. Buffalo Projects also has weekly cohorts for startup people and business leaders; they are not scheduled AI classes.`}
      path={PATH}
      reviewed={formatGuideDate(reviewedAt)}
      reviewedAt={reviewedAt}
      listingsCheckedAt={upcoming.checkedAt}
      faqs={faqs}
      sources={[
        {
          label: "Buffalo Projects cohort interest",
          href: "/cohorts/interest",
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
        <h2 className="text-[26px] font-medium tracking-[-0.02em] text-foreground">
          Start with the kind of room you want
        </h2>
        <p className="mt-4">
          Buffalo Projects runs free in-person cohorts at 469 Franklin for
          startup people and business leaders to work through challenges
          together. Cohorts meet {WEEKLY_MEETING_TIME}; just come.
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
