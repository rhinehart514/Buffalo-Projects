import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { CohortInterestForm } from "../_components/CohortInterestForm";

import { OPEN_COHORT_INTEREST } from "@/incubator/openCohort";
import { serializeJsonLd } from "@/lib/jsonLd";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "A free working room in Buffalo | Buffalo Projects";
const DESCRIPTION =
  "Register interest in a planned free, in-person working room in Buffalo. Bring real work, work beside others, and make progress. The evening, operating details, and participation are not confirmed.";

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
    answer: `Not yet. ${OPEN_COHORT_INTEREST.planningWindow} with ${OPEN_COHORT_INTEREST.place}, the independently operated planned first and flagship Space. The exact evening and operating details are not confirmed.`,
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
      dateModified: "2026-08-24",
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
  const fromMap = params.from === "map";
  const initialExploration = fromMap ? (params.q ?? "").slice(0, 240) : "";

  return (
    <article data-material="cohort" className="bp-system text-[var(--bp-text)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <header className="mx-auto w-full max-w-[1180px] px-5 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-20">
        <div data-bp-enter className="max-w-[900px]">
          <h1 className="max-w-[860px] text-[52px] font-semibold leading-[0.94] tracking-[-0.04em] sm:text-[72px] lg:text-[88px]">
            A free working room in Buffalo.
          </h1>
          <p className="mt-7 max-w-[650px] text-[18px] leading-8 text-[var(--bp-text-muted)] sm:text-[20px]">
            We are planning a free evening for people who want to bring
            something real, work beside others, and make progress.{" "}
            {OPEN_COHORT_INTEREST.planningWindow} with{" "}
            {OPEN_COHORT_INTEREST.place}, the independently operated planned
            first and flagship Space. The exact evening and operating details
            are not confirmed.
          </p>
          <a
            href="#interest"
            className="bp-hover-control mt-8 inline-flex min-h-11 items-center rounded-button bg-[var(--bp-signal-active)] px-6 text-sm font-semibold text-[var(--bp-on-signal)] shadow-[var(--bp-shadow-signal)] hover:bg-[var(--bp-signal-selected)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--bp-focus)]"
          >
            Register interest
          </a>
        </div>

        <figure
          data-bp-enter
          className="mt-12 [--bp-enter-delay:80ms] sm:mt-16"
        >
          <div className="relative aspect-[16/7] min-h-[260px] overflow-hidden border-b-[6px] border-[var(--bp-signal-active)] bg-background sm:min-h-0">
            <Image
              src="/places/469-franklin/building.webp"
              alt="Line drawing of 469 Franklin Makerspace in Buffalo"
              fill
              priority
              sizes="(min-width: 1180px) 1180px, 100vw"
              className="object-cover object-center"
            />
          </div>
          <figcaption className="flex items-center justify-between gap-5 py-5">
            <div>
              <p className="text-[16px] font-semibold">
                <Link
                  href={OPEN_COHORT_INTEREST.spacePath}
                  className="underline decoration-[var(--bp-border-strong)] underline-offset-4 hover:decoration-current"
                >
                  {OPEN_COHORT_INTEREST.place}
                </Link>
              </p>
              <p className="mt-1 text-[13px] text-[var(--bp-text-muted)]">
                {OPEN_COHORT_INTEREST.spaceStatus}. Independently operated; not
                Buffalo Projects headquarters or an owned venue.
              </p>
            </div>
            <Image
              src="/places/469-franklin/mark.png"
              alt="469 Franklin"
              width={56}
              height={56}
              className="size-14 shrink-0 rounded-control"
            />
          </figcaption>
        </figure>

        <dl
          data-bp-enter
          className="grid border-t border-[var(--bp-border)] [--bp-enter-delay:140ms] sm:grid-cols-2 lg:grid-cols-4"
        >
          {[
            ["When", OPEN_COHORT_INTEREST.planningWindow],
            ["Time", OPEN_COHORT_INTEREST.time],
            ["Where", `${OPEN_COHORT_INTEREST.place}, independently operated`],
            ["Cost", `${OPEN_COHORT_INTEREST.cost} for people`],
          ].map(([term, detail]) => (
            <div key={term} className="py-4 sm:pr-8">
              <dt className="text-[11px] font-medium text-[var(--bp-text-faint)]">
                {term}
              </dt>
              <dd className="mt-1 text-[14px]">{detail}</dd>
            </div>
          ))}
        </dl>
      </header>

      <section className="border-t border-[var(--bp-border)]">
        <div className="scroll-reveal mx-auto w-full max-w-[1180px] px-5 py-16 sm:px-8 sm:py-24">
          <h2 className="max-w-[820px] text-[40px] font-semibold leading-[1] tracking-[-0.045em] sm:text-[58px]">
            Bring real work. Work beside others. Make progress.
          </h2>
          <p className="mt-6 max-w-[650px] text-[17px] leading-8 text-[var(--bp-text-muted)]">
            Bring a question, an idea, a Project already in motion, or something
            you are trying to finish. Beginners are welcome. This is a planned
            working room, not a presentation, class, membership community, or
            promise of an outcome.
          </p>
          <div className="mt-12 grid border-t border-[var(--bp-border)] sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Bring", "Bring a question, idea, or unfinished piece of work."],
              [
                "Work",
                "Work beside other people building something of their own.",
              ],
              ["Share", "Share context or ask for help only when you choose."],
              ["Keep", "Take your work and whatever comes next with you."],
            ].map(([title, detail]) => (
              <div
                key={title}
                className="border-b border-[var(--bp-border)] py-6 sm:px-5 sm:first:pl-0 lg:border-b-0 lg:border-r lg:last:border-r-0"
              >
                <h3 className="text-[18px] font-semibold">{title}</h3>
                <p className="mt-2 text-[14px] leading-6 text-[var(--bp-text-muted)]">
                  {detail}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-10 border-t border-[var(--bp-border)] pt-5 text-[15px] leading-7 text-[var(--bp-text-muted)]">
            No pitch night. No application. No membership. No paid funnel. Your
            work stays yours, and sharing it with the room is optional. This
            interest form does not confirm that a room will run or that you can
            participate.
          </p>
        </div>
      </section>

      <section
        id="interest"
        className="scroll-mt-24 border-t border-[var(--bp-border)]"
      >
        <div className="mx-auto grid w-full max-w-[1180px] gap-12 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[minmax(280px,.72fr)_minmax(0,1fr)] lg:gap-24">
          <div className="scroll-reveal">
            <h2 className="max-w-[480px] text-[40px] font-semibold leading-[1] tracking-[-0.04em] sm:text-[54px]">
              Tell us which evening might work.
            </h2>
            <p className="mt-6 max-w-[44ch] text-[15px] leading-7 text-[var(--bp-text-muted)]">
              Share a weekday evening that could work. We are using this to
              decide whether and when to schedule the room. The date, operating
              details, and participation are not confirmed.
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
            <CohortInterestForm
              source={fromMap ? "map" : "landing"}
              initialExploration={initialExploration}
            />
          </div>
        </div>
      </section>

      <section className="border-t border-[var(--bp-border)]">
        <div className="mx-auto w-full max-w-[900px] px-5 py-16 sm:px-8 sm:py-20">
          <h2 className="text-[32px] font-semibold tracking-[-0.035em] sm:text-[40px]">
            Questions before you register.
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
