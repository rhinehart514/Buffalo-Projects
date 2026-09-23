import type { Metadata } from "next";

import { GuidePage } from "../_components/GuidePage";

import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import { WEEKLY_MEETING_TIME } from "@/incubator/weeklyNight";

const TITLE = "AI and technology events in Buffalo and Western New York";
const DESCRIPTION =
  "Find dated and recurring Buffalo-area AI, technology, startup, workshop, and project events with links to the actual organizers.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: {
    canonical: "https://buffaloprojects.com/guides/ai-events-buffalo",
  },
};

export default function AiEventsBuffaloGuide() {
  return (
    <GuidePage
      eyebrow="Buffalo AI guide / Events"
      title={TITLE}
      answer="Use the Buffalo Projects events calendar to find dated and recurring AI, technical, startup, and project-building events, then confirm attendance details with the named organizer. Buffalo Projects does not operate external listings."
      path="/guides/ai-events-buffalo"
      reviewed="August 24, 2026"
      reviewedAt="2026-08-24"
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
          answer: `No. External events remain independently hosted and are labeled with their actual organizer. ${OPEN_COHORT_INTEREST.planningWindow} for our startup and business leader cohorts, meeting ${WEEKLY_MEETING_TIME}.`,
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
      <section>
        <h2 className="text-[26px] font-medium tracking-[-0.02em] text-foreground">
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
