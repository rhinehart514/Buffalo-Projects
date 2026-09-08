import type { Metadata } from "next";
import Link from "next/link";

import { CohortInterestForm } from "../_components/CohortInterestForm";

import { isCohortInterestEnabled } from "@/incubator/interestAvailability";
import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import { serializeJsonLd } from "@/lib/jsonLd";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "A free working room in Buffalo | Buffalo Projects";
const DESCRIPTION =
  "Learn about a planned free, in-person working room in Buffalo. Bring real work, work beside others, and make progress. The evening, operating details, and participation are not confirmed.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/open-cohort` },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/open-cohort`,
    siteName: "Buffalo Projects",
    images: [
      {
        url: `${SITE_URL}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "A free working room in Buffalo from Buffalo Projects",
      },
    ],
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [`${SITE_URL}/og-image.png`],
  },
};

const workingRoomQuestions = [
  {
    question: "What is the working room?",
    answer:
      "It is a planned free, in-person room in Buffalo for people who want to bring real work, work beside others, and make progress. Beginners are welcome. It is not a course, accelerator, application process, or paid funnel.",
  },
  {
    question: "Is the room scheduled yet?",
    answer: `Not yet. ${OPEN_COHORT_INTEREST.planningWindow} with ${OPEN_COHORT_INTEREST.place}. The independently operated Space, exact evening, and operating details are not confirmed.`,
  },
  {
    question: "Can complete beginners participate?",
    answer:
      "Yes. Beginners are welcome. No coding experience, startup, finished project, GitHub account, or professional title is required.",
  },
  {
    question: "Does registering interest confirm participation?",
    answer:
      "No. Interest is not an application, membership, invitation, selection decision, or confirmed participation. It only lets Buffalo Projects contact you if a room is scheduled.",
  },
] as const;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/open-cohort#webpage`,
      url: `${SITE_URL}/open-cohort`,
      name: TITLE,
      description: DESCRIPTION,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-US",
      dateModified: "2026-09-05",
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/open-cohort#faq`,
      url: `${SITE_URL}/open-cohort`,
      mainEntity: workingRoomQuestions.map(({ question, answer }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    },
  ],
};

export default async function OpenCohortPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; q?: string }>;
}) {
  const params = await searchParams;
  const intakeEnabled = isCohortInterestEnabled();
  const fromMap = params.from === "map";
  const initialExploration = fromMap ? (params.q ?? "").slice(0, 240) : "";

  return (
    <article data-material="cohort" className="bp-system text-[var(--bp-text)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <header className="mx-auto w-full max-w-[1180px] px-5 pb-12 pt-12 sm:px-8 sm:pt-20">
        <Link
          href={OPEN_COHORT_INTEREST.spacePath}
          className="text-sm text-[var(--bp-text-muted)] underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--bp-focus)]"
        >
          {OPEN_COHORT_INTEREST.place}
        </Link>
        <p className="mt-8 text-sm text-[var(--bp-signal-ink)]">
          Working room ·{" "}
          {intakeEnabled ? "Register interest" : "Signup unavailable"}
        </p>
        <h1 className="mt-4 max-w-[860px] text-[48px] font-semibold leading-[1] tracking-[-0.04em] sm:text-[72px]">
          Bring something you want to move forward.
        </h1>
        <p className="mt-6 max-w-[680px] text-lg leading-8 text-[var(--bp-text-muted)]">
          A planned free evening to work beside others in Buffalo. Bring a
          question, an idea, or unfinished work. Beginners are welcome.
        </p>
        <div className="mt-8 max-w-[680px] border-l-2 border-[var(--bp-signal-active)] pl-5 text-sm leading-7 text-[var(--bp-text-muted)]">
          {OPEN_COHORT_INTEREST.planningWindow} with{" "}
          {OPEN_COHORT_INTEREST.place}. The evening and operating details are
          not confirmed. 469 controls its own Space.
          {intakeEnabled &&
            " This form is for updates from Buffalo Projects about the planned working room."}
        </div>
      </header>

      <section
        id="interest"
        className="scroll-mt-24 border-t border-[var(--bp-border)]"
      >
        <div className="mx-auto grid w-full max-w-[1180px] gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[minmax(280px,.72fr)_minmax(0,1fr)] lg:gap-24">
          <div className="scroll-reveal">
            <h2 className="max-w-[480px] text-[40px] font-semibold leading-[1] tracking-[-0.04em] sm:text-[54px]">
              {intakeEnabled
                ? "Which evening could work for you?"
                : "Signup is temporarily unavailable."}
            </h2>
            <p className="mt-6 max-w-[44ch] text-[15px] leading-7 text-[var(--bp-text-muted)]">
              {intakeEnabled
                ? "We will use your preference to help plan the room and contact you if it is scheduled. Registering interest does not reserve a place or create a membership. Your work stays yours."
                : "We are not accepting new signups while confirmation email is unavailable. Please check back later. The room and evening are not confirmed."}
            </p>
            <nav className="mt-8 flex flex-col items-start gap-4 text-[13px] text-[var(--bp-signal-ink)]">
              <Link className="underline underline-offset-4" href="/">
                Explore the Buffalo map
              </Link>
              <Link className="underline underline-offset-4" href="/about">
                About Buffalo Projects
              </Link>
            </nav>
          </div>
          <div className="scroll-reveal border-t border-[var(--bp-border)] pt-8 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0 [&_button[type=submit]]:bg-[var(--bp-signal-active)] [&_button[type=submit]]:text-[var(--bp-on-signal)] [&_button[type=submit]]:shadow-[var(--bp-shadow-signal)] [&_button[type=submit]]:hover:bg-[var(--bp-signal-selected)]">
            {intakeEnabled ? (
              <CohortInterestForm
                source={fromMap ? "map" : "landing"}
                initialExploration={initialExploration}
              />
            ) : (
              <p className="text-base leading-7 text-[var(--bp-text-muted)]">
                You can still explore local jobs, events, organizations, and
                spaces.
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="border-t border-[var(--bp-border)]">
        <div className="mx-auto w-full max-w-[900px] px-5 py-16 sm:px-8 sm:py-20">
          <h2 className="text-[32px] font-semibold tracking-[-0.035em] sm:text-[40px]">
            About the planned room.
          </h2>
          <div className="mt-8 border-t border-[var(--bp-border)]">
            {workingRoomQuestions.map(({ question, answer }) => (
              <details
                key={question}
                className="group border-b border-[var(--bp-border)]"
              >
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-[15px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--bp-focus)] [&::-webkit-details-marker]:hidden">
                  {question}
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-xl font-normal text-[var(--bp-signal-ink)] transition-transform duration-[var(--bp-motion-move)] ease-[var(--bp-ease-settle)] group-open:rotate-45 motion-reduce:transition-none"
                  >
                    +
                  </span>
                </summary>
                <p
                  data-bp-disclosure-content
                  className="max-w-[68ch] pb-6 text-[14px] leading-7 text-[var(--bp-text-muted)]"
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
