import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { CohortInterestForm } from "../_components/CohortInterestForm";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Open Cohort in Buffalo | Buffalo Projects";
const DESCRIPTION =
  "Register interest in a planned free, in-person Open Cohort working room in late September at 469 Franklin Makerspace in Buffalo. Beginners are welcome; the exact evening will follow participant availability.";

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
        alt: "Buffalo Projects Open Cohort",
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

const cohortQuestions = [
  {
    question: "What is the Buffalo Projects Open Cohort?",
    answer:
      "Open Cohort is a planned free, in-person room in Buffalo where people can learn and build with AI alongside one another. It is not a course, accelerator, application process, or paid funnel.",
  },
  {
    question: "Is the Open Cohort active now?",
    answer:
      "Not yet. The first working room is planned for late September at 469 Franklin Makerspace. Buffalo Projects is gathering weekday availability before confirming the exact evening.",
  },
  {
    question: "Can complete beginners participate?",
    answer:
      "Yes. Beginners belong. No coding experience, startup, finished project, GitHub account, or professional title is required.",
  },
  {
    question: "Does registering interest confirm a seat?",
    answer:
      "No. Interest registration is not an application, membership, invitation, selection decision, or confirmed seat. It lets Buffalo Projects share the schedule when the room is ready.",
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
      dateModified: "2026-08-19",
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/open-cohort#faq`,
      url: `${SITE_URL}/open-cohort`,
      mainEntity: cohortQuestions.map(({ question, answer }) => ({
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="mx-auto w-full max-w-[1180px] px-5 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-20">
        <div data-bp-enter className="max-w-[900px]">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--bp-signal-ink)]">
            Buffalo Projects Open Cohort
          </p>
          <h1 className="mt-5 text-[58px] font-semibold leading-[0.9] tracking-[-0.055em] sm:text-[82px] lg:text-[104px]">
            Move it forward.
          </h1>
          <p className="mt-6 max-w-[570px] text-[18px] leading-8 text-[var(--bp-text-muted)] sm:text-[20px]">
            A free working room in Buffalo for learning and building with AI,
            planned for late September. Beginners belong.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-5">
            <a
              href="#interest"
              className="inline-flex min-h-11 items-center rounded-full bg-[var(--bp-blue)] px-6 text-sm font-semibold text-[var(--bp-on-signal)] shadow-[var(--bp-shadow-signal)] transition-[background-color,box-shadow,transform] duration-[var(--bp-motion-micro)] ease-[var(--bp-ease-enter)] hover:-translate-y-px hover:bg-[var(--bp-signal-selected)] active:translate-y-0 motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--bp-focus)]"
            >
              Register interest
            </a>
            <Link
              href="/?q=469%20Franklin%20Makerspace&item=venue%3A469-franklin"
              className="text-[13px] font-medium text-[var(--bp-signal-ink)] underline decoration-[var(--bp-border-signal)] underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--bp-focus)]"
            >
              See 469 Franklin on the map
            </Link>
          </div>
        </div>

        <figure
          data-bp-enter
          className="mt-12 [--bp-enter-delay:80ms] sm:mt-16"
        >
          <div className="relative aspect-[16/7] min-h-[260px] overflow-hidden border-b-[6px] border-[var(--bp-blue)] bg-white sm:min-h-0">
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
                469 Franklin Makerspace
              </p>
              <p className="mt-1 text-[13px] text-[var(--bp-text-muted)]">
                Late September plan. Exact evening after we hear what works.
              </p>
            </div>
            <Image
              src="/places/469-franklin/mark.png"
              alt="469 Franklin"
              width={56}
              height={56}
              className="size-14 shrink-0 rounded-[14px]"
            />
          </figcaption>
        </figure>

        <dl
          data-bp-enter
          className="grid border-t border-[var(--bp-border)] [--bp-enter-delay:140ms] sm:grid-cols-3"
        >
          {[
            ["When", "Late September, 5-8 PM"],
            ["Where", "469 Franklin, in person"],
            ["Cost", "Free"],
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
            Come with something unfinished. Leave with it moved.
          </h2>
          <p className="mt-6 max-w-[650px] text-[17px] leading-8 text-[var(--bp-text-muted)]">
            Bring a question, an idea, or a Project already in motion. If you do
            not have one yet, we will help you start. This is a working session,
            not an evening of presentations.
          </p>
          <div className="mt-12 grid border-t border-[var(--bp-border)] sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["01", "Arrive", "Meet the room and name what you want to move."],
              [
                "02",
                "Choose",
                "Use your own work or start with a beginner-safe prompt.",
              ],
              [
                "03",
                "Make",
                "Spend most of the evening working, with help when useful.",
              ],
              [
                "04",
                "Continue",
                "Leave with a concrete next step and any promised follow-through.",
              ],
            ].map(([number, title, detail]) => (
              <div
                key={number}
                className="border-b border-[var(--bp-border)] py-6 sm:px-5 sm:first:pl-0 lg:border-b-0 lg:border-r lg:last:border-r-0"
              >
                <p className="font-mono text-[10px] text-[var(--bp-signal-ink)]">
                  {number}
                </p>
                <h3 className="mt-3 text-[18px] font-semibold">{title}</h3>
                <p className="mt-2 text-[14px] leading-6 text-[var(--bp-text-muted)]">
                  {detail}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-10 border-l-2 border-[var(--bp-blue)] pl-5 text-[15px] leading-7 text-[var(--bp-text-muted)]">
            No pitch night. No application. No paid funnel. Your work stays
            yours, and sharing it with the room is optional.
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
              Hear when the room is ready.
            </h2>
            <p className="mt-6 max-w-[44ch] text-[15px] leading-7 text-[var(--bp-text-muted)]">
              Tell us which weekday evenings usually work. We will use that to
              choose the late-September evening, then contact everyone who
              registered. Interest is not a confirmed seat.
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
          <div className="scroll-reveal border-t-4 border-[var(--bp-blue)] pt-8 lg:border-l-4 lg:border-t-0 lg:pl-10 lg:pt-0 [&_button[type=submit]]:bg-[var(--bp-blue)] [&_button[type=submit]]:text-[var(--bp-on-signal)] [&_button[type=submit]]:shadow-[var(--bp-shadow-signal)] [&_button[type=submit]]:hover:bg-[var(--bp-signal-selected)]">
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
            {cohortQuestions.map(({ question, answer }) => (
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
