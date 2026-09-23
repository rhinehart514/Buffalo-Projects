import type { Metadata } from "next";

import { GuidePage } from "../_components/GuidePage";

import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import { WEEKLY_MEETING_TIME } from "@/incubator/weeklyNight";

const TITLE = "Western New York AI learning and community resources";
const DESCRIPTION =
  "A source-linked starting point for Buffalo and Western New York AI learning, events, communities, jobs, and beginner participation.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: {
    canonical: "https://buffaloprojects.com/guides/wny-ai-resources",
  },
};

export default function WnyAiResourcesGuide() {
  return (
    <GuidePage
      eyebrow="Buffalo AI guide / Regional resources"
      title={TITLE}
      answer="Western New York residents can combine university AI programming, independently hosted meetups, regional technology organizations, current events, and the planned Buffalo Projects cohorts. Check each source for its current audience, dates, and requirements."
      path="/guides/wny-ai-resources"
      reviewed="August 24, 2026"
      reviewedAt="2026-08-24"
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
            "No. Buffalo Projects helps people make things happen in Buffalo and is gathering interest for a planned startup and business leader cohorts. Universities, community organizations, and event hosts speak only for what they provide.",
        },
        {
          question: "Are Buffalo Projects cohort meeting dates available?",
          answer: `${OPEN_COHORT_INTEREST.planningWindow} for the startup and business leader cohorts at ${OPEN_COHORT_INTEREST.place}, meeting ${WEEKLY_MEETING_TIME}. Participation will be confirmed separately.`,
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
