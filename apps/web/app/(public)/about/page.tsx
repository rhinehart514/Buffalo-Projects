import type { Metadata } from "next";
import Link from "next/link";

import styles from "./About.module.css";
import { publicPage } from "./publicPage";
import { UpdatesSignup } from "./UpdatesSignup";

import { PIECE_SUMMARIES, STAGE_MEANING } from "@/buildSeason/mcp";
import {
  BUILD_SEASON_PIECE_IDS,
  BUILD_SEASON_PIECE_STAGES,
  BUILD_SEASON_PIECE_TITLES,
  type BuildSeasonStage,
} from "@/buildSeason/pieces";
import { StatusWord, type TelemetryTone } from "@/components/ui/StatusWord";
import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";
import { serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import {
  SITE_DISAMBIGUATION,
  SITE_FOUNDING_YEAR,
  SITE_SAME_AS,
  SITE_STATEMENT,
  SITE_SUMMARY,
} from "@/lib/siteIdentity";
import { cn } from "@/lib/utils";

const SITE_URL = PUBLIC_SITE_URL;
const ABOUT_DESCRIPTION = SITE_SUMMARY;

const PIECE_STATUS: Record<BuildSeasonStage, TelemetryTone> = {
  live: "live",
  testing: "building",
  later: "queued",
};

export const metadata: Metadata = publicPageMetadata({
  title: {
    absolute: "About Buffalo Projects | Free Buffalo Jobs & Events Map",
  },
  description: ABOUT_DESCRIPTION,
  path: publicPage.path,
  openGraph: {
    images: [SITE_SHARE_IMAGE],
    title: "About Buffalo Projects",
    description: ABOUT_DESCRIPTION,
    url: `${SITE_URL}/about`,
    siteName: "Buffalo Projects",
    type: "website",
  },
});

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
    description: SITE_STATEMENT,
    foundingDate: SITE_FOUNDING_YEAR,
    foundingLocation: { "@type": "City", name: "Buffalo, New York" },
  };

  return (
    <article className={cn("bp-system", styles["page"])}>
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
            {SITE_STATEMENT} We want to build technology that helps people,
            small teams, and organizations take on work they couldn’t reasonably
            attempt before.
          </p>
        </div>
        <div className={styles["principles"]}>
          <p className="eyebrow">Built here. For people here.</p>
          <p className="mt-3 text-[13px] leading-6 text-[var(--bp-text-muted)]">
            Everything Buffalo Projects provides to an individual is free. Your
            work stays yours. Organizations keep control of what they offer.
          </p>
        </div>
      </header>

      <div className={styles["story"]}>
        <section id="building" className={styles["chapter"]}>
          <p className="eyebrow">What we&rsquo;re building</p>
          <h2 className="text-3xl font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            The record of who is building in Buffalo.
          </h2>
          <p className="mt-4">
            Some of it is live today. The rest is labeled as a plan until it
            ships.
          </p>
          <ol className="mt-6 grid gap-5">
            {BUILD_SEASON_PIECE_IDS.map((id) => (
              <li key={id} id={id} className="scroll-mt-24">
                <p className="text-base font-semibold text-[var(--bp-text)]">
                  {BUILD_SEASON_PIECE_TITLES[id]}{" "}
                  <StatusWord
                    status={PIECE_STATUS[BUILD_SEASON_PIECE_STAGES[id]]}
                    className="ml-2"
                  >
                    {STAGE_MEANING[BUILD_SEASON_PIECE_STAGES[id]]}
                  </StatusWord>
                </p>
                <p className="mt-1">{PIECE_SUMMARIES[id]}</p>
              </li>
            ))}
          </ol>
          <div id="list" className="mt-8 scroll-mt-24">
            <h3 className="text-lg font-semibold text-[var(--bp-text)]">
              Hear when the next piece ships
            </h3>
            <UpdatesSignup />
          </div>
        </section>
        <section id="tuesdays">
          <p className="eyebrow">Tuesday nights</p>
          <h2 className="text-3xl font-semibold tracking-[-0.03em] text-[var(--bp-text)]">
            A weekly check-in at 469 Franklin
          </h2>
          <p className="mt-4">
            Every Tuesday, 6–9 pm, founders, builders and business leaders share
            what got done and what&rsquo;s next, then there&rsquo;s open time
            for feedback. It&rsquo;s free; just come. 469 Franklin is
            independently operated; its operator decides what happens in the
            building.
          </p>
          <p className="mt-5">
            <Link
              className="underline underline-offset-4"
              href={WEEKLY_COHORT_NIGHT.path}
            >
              See every Tuesday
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
            share. Creating an account or a project does not publish it, and you
            do not need either to explore Jobs and Events.
          </p>
          <div className="mt-5 flex flex-wrap gap-5">
            <Link className="underline underline-offset-4" href="/app">
              Your work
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
            href="/data/jobs#method"
          >
            How we publish jobs and events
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
