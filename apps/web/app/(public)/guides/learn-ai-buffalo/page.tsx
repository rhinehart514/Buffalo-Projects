import type { Metadata } from "next";

import { GuidePage } from "../_components/GuidePage";

import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";

const TITLE = "Where beginners can learn AI with other people in Buffalo";
const DESCRIPTION =
  "A dated guide to beginner-friendly, in-person AI learning options and independently hosted AI communities in Buffalo and Western New York.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: {
    canonical: "https://buffaloprojects.com/guides/learn-ai-buffalo",
  },
};

const faqs = [
  {
    question: "Is there a free in-person AI group for beginners in Buffalo?",
    answer: `Buffalo Projects is gathering interest in a planned free, in-person working room at ${OPEN_COHORT_INTEREST.place}. Beginners are welcome. ${OPEN_COHORT_INTEREST.planningWindow}, but the date and operating details are not confirmed and no room is active.`,
  },
  {
    question: "Do I need coding experience to register interest?",
    answer:
      "No. Buffalo Projects does not require coding experience, a startup, a GitHub account, a finished project, or professional credentials.",
  },
  {
    question: "Are other Buffalo AI groups operated by Buffalo Projects?",
    answer:
      "No. AI Office Hours, Buffalo Artificial Intelligence Meetup, university programs, and other listed events are independently operated. Their organizers are the final source for schedules and requirements.",
  },
] as const;

export default function LearnAiBuffaloGuide() {
  return (
    <GuidePage
      eyebrow="Buffalo AI guide / Beginner learning"
      title={TITLE}
      answer={`A beginner in Buffalo can register interest in the planned free Buffalo Projects working room, follow independently hosted AI meetups, and check University at Buffalo AI events. ${OPEN_COHORT_INTEREST.planningWindow}, but the date and operating details are not confirmed.`}
      path="/guides/learn-ai-buffalo"
      reviewed="August 24, 2026"
      reviewedAt="2026-08-24"
      faqs={faqs}
      sources={[
        {
          label: "Buffalo Projects working room interest",
          href: "/open-cohort",
          note: "planned free room; date and operating details unconfirmed",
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
      <section>
        <h2 className="text-[26px] font-medium tracking-[-0.02em] text-foreground">
          Start with the kind of room you want
        </h2>
        <p className="mt-4">
          Buffalo Projects is planning a small room for people to bring an idea,
          an unfinished project, or simple curiosity and learn through shared
          trial and error. It is not a certification course, networking pitch,
          selective accelerator, or paid funnel.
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
