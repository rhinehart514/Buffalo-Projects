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

const TITLE = "Western New York AI learning and community resources";
const DESCRIPTION =
  "A source-linked starting point for Buffalo and Western New York AI learning, events, communities, jobs, and beginner participation.";

// Upcoming events come from the live calendar.
export const revalidate = 3600;

const PATH = GUIDE_PATHS.wnyAi;

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  path: PATH,
});

export default async function WnyAiResourcesGuide() {
  const context = await readEventContext();
  const upcoming = upcomingTechEvents(undefined, context.today, context.events);
  const reviewedAt = AI_GUIDE_TEXT_REVIEWED_AT[PATH];
  return (
    <GuidePage
      eyebrow="Buffalo AI guide / Regional resources"
      title={TITLE}
      answer="Western New York residents can combine university AI programming, independently hosted meetups, regional technology organizations, current events, and the free weekly Buffalo Projects cohorts. Check each source for its current audience, dates, and requirements."
      path={PATH}
      reviewed={formatGuideDate(reviewedAt)}
      reviewedAt={reviewedAt}
      listingsCheckedAt={upcoming.checkedAt}
      faqs={[
        {
          question:
            "Where should a complete AI beginner start in Western New York?",
          answer:
            "Start with an event explicitly described by its organizer as suitable for beginners. Do not assume a technical meetup, university event, or professional program is beginner-oriented unless its organizer says so.",
        },
        {
          question: "Is Buffalo Projects an official regional AI authority?",
          answer:
            "No. Buffalo Projects helps people make things happen in Buffalo and runs free weekly startup and business leader cohorts. Universities, community organizations, and event hosts speak only for what they provide.",
        },
        {
          question: "Are Buffalo Projects cohort meeting dates available?",
          answer: `Startup and business leader cohorts meet ${WEEKLY_MEETING_TIME} at ${OPEN_COHORT_INTEREST.place}. Free; just come.`,
        },
      ]}
      sources={[
        {
          label: "University at Buffalo Institute for AI and Data Science",
          href: "https://www.buffalo.edu/ai-data-science.html",
          note: "official university institute",
        },
        {
          label: "University at Buffalo AI events",
          href: "https://www.buffalo.edu/ai-data-science/news-events/events.html",
          note: "official event listings",
        },
        {
          label: "TechBuffalo",
          href: "https://www.techbuffalo.org/",
          note: "regional technology programs and community information",
        },
        {
          label: "Buffalo Projects beginner AI guide",
          href: "/guides/learn-ai-buffalo",
          note: "current cohort status and independently hosted options",
        },
        {
          label: "Buffalo Projects events calendar",
          href: "/events",
          note: "source-attributed regional event map",
        },
      ]}
    >
      <UpcomingTechEvents
        upcoming={upcoming}
        heading="Upcoming tech and AI events"
      />
      <section>
        <h2 className="text-[26px] font-medium tracking-[-0.02em] text-foreground">
          Choose from observed facts
        </h2>
        <p className="mt-4">
          A useful resource should make its operator, audience, cost, location,
          and current status explicit. When those facts are missing, follow the
          source rather than assuming the program is active or open to everyone.
        </p>
      </section>
    </GuidePage>
  );
}
