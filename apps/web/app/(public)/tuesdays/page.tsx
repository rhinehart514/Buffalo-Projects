import type { CohortGroup } from "@buffalo/schema";
import type { Metadata } from "next";

import { Link } from "@/components/common/Link";
import { NextNightDate } from "@/components/public/cohort/NextNightDate";
import { isCohortInterestEnabled } from "@/incubator/interestAvailability";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import {
  WEEKLY_COHORT_NIGHT,
  WEEKLY_MEETING_TIME,
} from "@/incubator/weeklyNight";
import { serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { CohortInterestForm } from "@/map/CohortInterestForm";

const SITE_URL = PUBLIC_SITE_URL;
const PATH = WEEKLY_COHORT_NIGHT.path;
const TITLE = "Tuesday Nights for Buffalo Builders | Buffalo Projects";
const DESCRIPTION =
  "Startup people and business leaders meet every Tuesday, 6–9 pm, at 469 Franklin in Buffalo. Free; just come.";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  path: PATH,
  share: {
    title: TITLE,
    description: DESCRIPTION,
    image: {
      url: `${SITE_URL}/og-image.png`,
      width: 1200,
      height: 630,
      alt: "Tuesday nights for Buffalo builders",
    },
    locale: "en_US",
  },
});

const questions = [
  {
    question: "What happens on Tuesday nights?",
    answer:
      "Startup people and business leaders meet in person at 469 Franklin. Bring what you’re building or a challenge to work through together. No selling.",
  },
  {
    question: "When and where?",
    answer: `${OPEN_COHORT_INTEREST.planningWindow}, at ${WEEKLY_COHORT_NIGHT.address}. Holiday weeks are skipped. Free; just come. 469 Franklin is independently operated.`,
  },
  {
    question: "Which group should I choose?",
    answer:
      "Choose startup people, business leaders, or both. It helps us organize the room and send you the right updates.",
  },
  {
    question: "Do I need to register to come?",
    answer:
      "No. Just come. Registering interest lets Buffalo Projects email you updates about Tuesday nights.",
  },
] as const;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}${PATH}#webpage`,
      url: `${SITE_URL}${PATH}`,
      name: TITLE,
      description: DESCRIPTION,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-US",
      dateModified: "2026-12-07",
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}${PATH}#faq`,
      url: `${SITE_URL}${PATH}`,
      mainEntity: questions.map(({ question, answer }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    },
  ],
};

export default async function TuesdayNightsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; q?: string; group?: string }>;
}) {
  const params = await searchParams;
  const groups: CohortGroup[] =
    params.group === "startup" || params.group === "business"
      ? [params.group]
      : [];
  const intakeEnabled = isCohortInterestEnabled();
  const fromMap = params.from === "map";
  const initialExploration = fromMap ? (params.q ?? "").slice(0, 240) : "";

  return (
    <article data-material="cohort" className="bp-system text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <header className="mx-auto w-full max-w-295 px-5 pb-12 pt-12 sm:px-8 sm:pt-20">
        <a
          href={OPEN_COHORT_INTEREST.operatorSite}
          target="_blank"
          rel="noreferrer"
          className="text-body text-ink-2 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-live"
        >
          {OPEN_COHORT_INTEREST.place}
        </a>
        <p className="mt-8 text-body text-link">
          Tuesday nights ·{" "}
          {intakeEnabled ? "Register interest" : "Signup unavailable"}
        </p>
        <h1 className="mt-4 max-w-215 text-hero font-medium leading-tight tracking-display sm:text-hero">
          Find your people.
        </h1>
        <p className="mt-6 max-w-170 text-title leading-snug text-ink-2">
          Startup people and business leaders in one room. Bring what you’re
          building or a challenge to work through together. No selling.
        </p>
        <div className="mt-8 max-w-170 border-l-2 border-action pl-5 text-body leading-body text-ink-2">
          {OPEN_COHORT_INTEREST.planningWindow}, at {OPEN_COHORT_INTEREST.place}
          . Free; just come. 469 Franklin is independently operated.
          <NextNightDate />{" "}
          <a
            className="text-link underline underline-offset-4"
            href={WEEKLY_COHORT_NIGHT.calendarPath}
          >
            Add Tuesdays to your calendar
          </a>
          .
        </div>
      </header>

      <section id="interest" className="scroll-mt-24 border-t border-line">
        <div className="mx-auto grid w-full max-w-295 gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[minmax(280px,.72fr)_minmax(0,1fr)] lg:gap-24">
          <div className="scroll-reveal">
            <h2 className="max-w-120 text-hero font-medium leading-tight tracking-display sm:text-hero">
              {intakeEnabled
                ? "Who would you like to meet?"
                : "Signup is temporarily unavailable."}
            </h2>
            <p className="mt-6 max-w-[44ch] text-body leading-body text-ink-2">
              {intakeEnabled
                ? `Choose one or both groups. We meet ${WEEKLY_MEETING_TIME}. You don’t need to register to come; this gets you updates.`
                : "We are not accepting new signups while confirmation email is unavailable. Please check back later. You can still just come."}
            </p>
            <nav className="mt-8 flex flex-col items-start gap-4 text-control text-link">
              <Link className="underline underline-offset-4" href="/">
                Explore the Buffalo map
              </Link>
              <Link className="underline underline-offset-4" href="/about">
                About Buffalo Projects
              </Link>
            </nav>
          </div>
          <div className="scroll-reveal border-t border-line pt-8 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0 [&_button[type=submit]]:bg-action [&_button[type=submit]]:text-inverse [&_button[type=submit]]:shadow-[0 0 transparent] [&_button[type=submit]]:hover:bg-live">
            {intakeEnabled ? (
              <CohortInterestForm
                key={params.group ?? "all"}
                cohortGroups={groups}
                source={fromMap ? "map" : "landing"}
                initialExploration={initialExploration}
              />
            ) : (
              <p className="text-body leading-body text-ink-2">
                You can still explore local jobs, events and organizations.
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="border-t border-line">
        <div className="mx-auto w-full max-w-225 px-5 py-16 sm:px-8 sm:py-20">
          <h2 className="text-page font-medium tracking-display sm:text-hero">
            About Tuesday nights.
          </h2>
          <div className="mt-8 border-t border-line">
            {questions.map(({ question, answer }) => (
              <details key={question} className="group border-b border-line">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-body font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-live [&::-webkit-details-marker]:hidden">
                  {question}
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-title font-normal text-link transition-transform duration-[var(--duration-snap)] ease-[var(--ease-settle)] group-open:rotate-45 motion-reduce:transition-none"
                  >
                    +
                  </span>
                </summary>
                <p
                  data-bp-disclosure-content
                  className="max-w-[68ch] pb-6 text-body leading-body text-ink-2"
                >
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </article>
  );
}
