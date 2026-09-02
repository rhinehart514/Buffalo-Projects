import type { Metadata } from "next";
import Link from "next/link";

import { serializeJsonLd } from "@/lib/jsonLd";

const SITE_URL = "https://buffaloprojects.com";
const ABOUT_DESCRIPTION =
  "Buffalo Projects helps people build more in Buffalo and Western New York through free source-backed Jobs and Events, technology, and planned physical Spaces.";

export const metadata: Metadata = {
  title: { absolute: "About Buffalo Projects" },
  description: ABOUT_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/about` },
};

export default function AboutPage() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "Buffalo Projects",
    url: SITE_URL,
    founder: { "@type": "Person", name: "Jacob Rhinehart" },
    areaServed: ["Buffalo, New York", "Western New York"],
    description:
      "Buffalo Projects exists to increase what people can make happen in Buffalo and Western New York. Its public Map provides free source-backed Jobs and Events, and its planned Spaces will make Buffalo Projects technology available in person. People stay in charge.",
  };

  return (
    <article className="bp-system mx-auto w-full max-w-[1180px] bg-[var(--bp-field)] px-5 pb-20 pt-10 text-[var(--bp-text)] [box-shadow:0_0_0_100vmax_var(--bp-field)] [clip-path:inset(0_-100vmax)] sm:px-8 sm:pb-28 sm:pt-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <header className="grid gap-8 border-t-4 border-[var(--bp-signal-active)] pt-8 lg:grid-cols-[minmax(0,1fr)_13rem] lg:gap-20">
        <div>
          <p className="eyebrow">About / Buffalo and Western New York</p>
          <h1 className="mt-5 max-w-[900px] text-[44px] font-semibold leading-[0.96] tracking-[-0.05em] text-[var(--bp-text)] sm:text-[68px]">
            People should be able to build more in Buffalo.
          </h1>
          <p className="mt-7 max-w-[68ch] border-l-2 border-[var(--bp-signal-active)] pl-5 text-[18px] leading-8 text-[var(--bp-text)] sm:text-[20px]">
            Buffalo Projects exists to increase what people can make happen in
            Buffalo and Western New York. Today, the free Map brings together
            source-backed Jobs and Events. You stay in charge.
          </p>
        </div>
        <aside className="border-t border-[var(--bp-border-strong)] pt-4 lg:border-t-0 lg:pt-0">
          <p className="eyebrow">Direction</p>
          <p className="mt-3 text-[13px] leading-6 text-[var(--bp-text-muted)]">
            Buffalo Projects keeps releasing useful technology for Buffalo and
            Western New York. The Map, Jobs, and Events are the current public
            releases. Spaces is the planned physical layer for making Buffalo
            Projects technology available in person.
          </p>
        </aside>
      </header>

      <div className="mt-16 max-w-[68ch] space-y-12 text-[16px] leading-8 text-[var(--bp-text-muted)]">
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            Start with what is already here
          </h2>
          <p className="mt-4">
            Jobs and events are spread across Buffalo and Western New York. The
            Map brings together source-backed Jobs and Events so you can see
            what is available and follow the source that owns each one.
          </p>
          <div className="mt-5 flex flex-wrap gap-5 text-[13px]">
            <Link className="underline underline-offset-4" href="/">
              Explore the map
            </Link>
            <Link className="underline underline-offset-4" href="/open-cohort">
              See the planned working room
            </Link>
            <Link className="underline underline-offset-4" href="/spaces">
              Explore Spaces
            </Link>
          </div>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            Technology that works in a real place
          </h2>
          <p className="mt-4">
            Spaces are independently operated places where Buffalo Projects has
            an explicit role in providing technology, working formats,
            facilitation, and follow-through. Events remain open discovery:
            Space status does not buy inclusion or turn an organizer&apos;s
            Event into Buffalo Projects programming.
          </p>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            What exists today
          </h2>
          <p className="mt-4">
            You can search the free Map, browse source-backed Jobs and Events,
            use local guides, and register interest in a planned free working
            room at 469 Franklin Makerspace. Employers and event hosts speak for
            what they provide; Buffalo Projects links you to them.
          </p>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            The working room is still a plan
          </h2>
          <p className="mt-4">
            We are planning a free, in-person working room at 469 Franklin
            Makerspace, a separate initiative. The date, evening, capacity, and
            operating details are not confirmed, and no room is active. It is
            intended for people learning and building with AI. Registering
            interest is not an application, selection decision, membership, or
            confirmed seat.
          </p>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            What we are building toward
          </h2>
          <p className="mt-4">
            The Map, Jobs, and Events are the current public releases, not a
            permanent product map. We are exploring what more useful help could
            look like for people building something real. That work is still
            ahead: the current site does not accept arbitrary project work,
            prepare it, remember a person&apos;s history, or provide ongoing
            project support.
          </p>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            Free for the person
          </h2>
          <p className="mt-4">
            Everything Buffalo Projects provides to an individual is free.
            People stay in charge of their work and choices. Other organizations
            may charge for what they provide, and Buffalo Projects will say who
            owns each next step.
          </p>
        </section>
        <section>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            Who is responsible
          </h2>
          <p className="mt-4">
            Buffalo Projects was founded by Jacob Rhinehart in Buffalo, New
            York. The project publishes what it can support with evidence and
            labels plans as plans.
          </p>
        </section>
        <nav className="flex flex-wrap gap-5 border-t border-[var(--bp-border)] pt-8 text-[13px] text-[var(--bp-text)]">
          <Link
            className="focus-blue underline underline-offset-4"
            href="/methodology/jobs-and-events"
          >
            Read the publishing methodology
          </Link>
          <Link
            className="focus-blue underline underline-offset-4"
            href="/reports/buffalo-jobs-august-2026"
          >
            Read the August jobs report
          </Link>
        </nav>
      </div>
    </article>
  );
}
