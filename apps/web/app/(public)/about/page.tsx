import type { Metadata } from "next";
import Link from "next/link";

import styles from "./About.module.css";

import { serializeJsonLd } from "@/lib/jsonLd";
import {
  SITE_DISAMBIGUATION,
  SITE_SAME_AS,
  SITE_SUMMARY,
} from "@/lib/siteIdentity";

const SITE_URL = "https://buffaloprojects.com";
const ABOUT_DESCRIPTION = SITE_SUMMARY;

export const metadata: Metadata = {
  title: {
    absolute: "About Buffalo Projects | Free Buffalo Jobs & Events Map",
  },
  description: ABOUT_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/about` },
  openGraph: {
    title: "About Buffalo Projects",
    description: ABOUT_DESCRIPTION,
    url: `${SITE_URL}/about`,
    siteName: "Buffalo Projects",
    type: "website",
  },
};

export default function AboutPage() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "Buffalo Projects",
    url: SITE_URL,
    logo: `${SITE_URL}/brand/buffalo-projects-rocket.svg`,
    founder: { "@type": "Person", name: "Jacob Rhinehart" },
    sameAs: SITE_SAME_AS,
    disambiguatingDescription: SITE_DISAMBIGUATION,
    areaServed: ["Buffalo, New York", "Western New York"],
    description: `${SITE_SUMMARY} It also hosts free weekly startup cohorts and publishes open jobs data, a free jobs API and a monthly Buffalo jobs report.`,
  };

  return (
    <article className={`bp-system ${styles["page"]}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <header className={styles["header"]}>
        <div>
          <p className="eyebrow">Buffalo Projects</p>
          <h1 className={styles["title"]}>
            People should be able to build more in Buffalo.
          </h1>
          <p className={styles["introduction"]}>
            Buffalo Projects is a free public map of jobs, events and
            organizations in Buffalo and Western New York, updated daily from
            the original sources. It exists to increase what people can make
            happen here. We want to build technology that helps people, small
            teams, and organizations take on work they couldn’t reasonably
            attempt before.
          </p>
        </div>
        <div className={styles["principles"]}>
          <p className="eyebrow">Built here. For people here.</p>
          <p className="mt-3 text-[13px] leading-6 text-[var(--bp-text-muted)]">
            Everything Buffalo Projects provides to an individual is free. Your
            work stays yours. Organizations and Space operators keep control of
            what they offer.
          </p>
        </div>
      </header>

      <div className={styles["story"]}>
        <section id="new-chapter" className={styles["chapter"]}>
          <p className="eyebrow">The next Buffalo Projects</p>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            A new chapter for Buffalo Projects.
          </h2>
          <p className="mt-4">
            Buffalo Projects started with students who wanted a place to develop
            their ideas and show their work. Since then, we’ve built project
            tools, launched Jobs and Events, and kept pushing on what this could
            become.
          </p>
          <p className="mt-4">
            Now we’re bringing much more of that work into Buffalo Projects:
            Spaces, tools for Organizations, personal profiles, and better ways
            to develop and share your projects. Organizations can maintain their
            own information and use supported embeds on their own websites.
          </p>
          <p className="mt-4">
            Our ambition is to increase what people can make happen in Buffalo.
            This release puts more of that ambition into your hands.
          </p>
        </section>
        <nav className={styles["releaseNav"]} aria-label="In this release">
          <a href="#spaces">
            <span>01</span>Spaces<span aria-hidden="true">↘</span>
          </a>
          <a href="#organizations">
            <span>02</span>Organizations<span aria-hidden="true">↘</span>
          </a>
          <a href="#your-work">
            <span>03</span>Your work<span aria-hidden="true">↘</span>
          </a>
          <a href="#discovery">
            <span>04</span>Jobs + Events<span aria-hidden="true">↘</span>
          </a>
        </nav>
        <section id="spaces">
          <p className="eyebrow">01 / Spaces</p>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            469 Franklin, our initial flagship Space
          </h2>
          <p className="mt-4">
            469 Franklin Makerspace is independently owned and operated. It is
            the initial flagship for Buffalo Projects Spaces. Its operator
            decides what happens there, who can participate, and what to publish
            about equipment, access, and availability.
          </p>
          <p className="mt-4">
            Startup and business leader cohorts meet there every Tuesday, 6–9
            pm. They’re free; just come.
          </p>
          <p className="mt-5">
            <Link
              className="underline underline-offset-4"
              href="/spaces/469-franklin"
            >
              Meet 469 Franklin
            </Link>
          </p>
        </section>
        <section id="organizations">
          <p className="eyebrow">02 / Organizations</p>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            More control over what you offer
          </h2>
          <p className="mt-4">
            Organization pages bring source-backed public information together.
            Authorized stewards can edit their own information, preview it,
            publish it, and choose where an embed can appear. An organization
            keeps its identity and decisions. Requesting stewardship starts a
            review; it does not grant editing access.
          </p>
          <p className="mt-5">
            <Link
              className="underline underline-offset-4"
              href="/organizations"
            >
              Explore Organizations
            </Link>
          </p>
        </section>
        <section id="your-work">
          <p className="eyebrow">03 / Your work</p>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            Room for your own work
          </h2>
          <p className="mt-4">
            Start a private project, return to your work, and choose what to
            share. Your profile is another way to show what you do. Creating an
            account or a project does not publish it, and you do not need either
            to explore Jobs and Events.
          </p>
          <div className="mt-5 flex flex-wrap gap-5">
            <Link className="underline underline-offset-4" href="/app">
              Your work
            </Link>
            <Link className="underline underline-offset-4" href="/app/profile">
              Your profile
            </Link>
          </div>
        </section>
        <section id="discovery">
          <p className="eyebrow">04 / Jobs + Events</p>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            Keep finding what’s happening here
          </h2>
          <p className="mt-4">
            Jobs and Events remain free to explore without an account. Search,
            save in your browser, and continue with the employer or organizer
            responsible for the opportunity. Those sources keep control of
            applications, registration, and participation.
          </p>
          <div className="mt-5 flex flex-wrap gap-5">
            <Link className="underline underline-offset-4" href="/jobs">
              Find Jobs
            </Link>
            <Link className="underline underline-offset-4" href="/events">
              Explore Events
            </Link>
          </div>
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
            href="/reports/buffalo-jobs"
          >
            Read the latest jobs report
          </Link>
        </nav>
      </div>
    </article>
  );
}
