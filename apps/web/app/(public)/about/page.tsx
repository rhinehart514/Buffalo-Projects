import type { Metadata } from "next";

import styles from "./About.module.css";
import { AccuracySection } from "./AccuracySection";
import { ContactSection } from "./ContactSection";
import { CorrectionsSection } from "./CorrectionsSection";
import { CoverageSection } from "./CoverageSection";
import { CreditsSection } from "./CreditsSection";
import { publicPage } from "./publicPage";

import { DetailPage, DetailSection } from "@/components/patterns/Detail";
import { serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata } from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import {
  SITE_DISAMBIGUATION,
  SITE_FOUNDING_YEAR,
  SITE_SAME_AS,
  SITE_STATEMENT,
  SITE_SUMMARY,
} from "@/lib/siteIdentity";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { JOBS_ACCURACY_HISTORY } from "@/reports/accuracyHistory";
import { correctionLog } from "@/reports/corrections";

const SITE_URL = PUBLIC_SITE_URL;
const ABOUT_DESCRIPTION = SITE_SUMMARY;

export const metadata: Metadata = publicPageMetadata({
  title: {
    absolute: "About Buffalo Projects | Build It in Buffalo",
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

/** Where each part of the page is; the footer and the data pages link them. */
const PARTS = [
  { href: "#contact", label: "Write to us" },
  { href: "#how-we-check", label: "How we check" },
  { href: "#coverage", label: "Which jobs" },
  { href: "#accuracy", label: "Accuracy" },
  { href: "#corrections", label: "Corrections" },
  { href: "#credits", label: "Credits" },
] as const;

const CHECKS = [
  {
    name: "Where they come from",
    how: "Jobs come from employers’ own career pages, official public sources, programs, staffing agencies and local boards. Events come from the organizer or a public organizer listing, and need a date, a place and the organizer’s own page. Large calendars such as universities and the library also carry internal meetings and class sessions, so AI keeps only the events the public can attend, and uncertain ones wait for a person.",
  },
  {
    name: "We don’t guess",
    how: "Titles, locations, pay, hours, dates and links are shown only when the source gives them. If it doesn’t say, neither do we.",
  },
  {
    name: "When we last looked",
    how: "Every job records when it was checked and how. The day on a job page is the day we first saw it, never the employer’s post date. Employer pages show how long closed postings stayed listed once at least ten have come down. An event page shows the last time we read its source, and says so when that isn’t recorded.",
  },
  {
    name: "The source has the last word",
    how: "You apply or register at the source, and we don’t represent the employer or organizer. They can change a listing after we check it, and we don’t have every job or event.",
  },
] as const;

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
    <DetailPage
      trail={[{ label: "Buffalo Projects", href: "/" }, { label: "About" }]}
      head={{
        title: "About Buffalo Projects",
        lede: "Buffalo Projects is for building things in Buffalo. Keep your project here, private to you and checked every night, next to the jobs, events, organizations and funding open in Buffalo and WNY. Every listing links to its source. On Tuesday nights, people building things meet at 469 Franklin, which is independently operated.",
        more: (
          <nav className={styles["jump"]} aria-label="On this page">
            {PARTS.map(({ href, label }) => (
              <a key={href} href={href}>
                {label}
              </a>
            ))}
          </nav>
        ),
      }}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <article className={styles["story"]}>
        <DetailSection id="free" title="Free for the person">
          <p>
            Everything Buffalo Projects provides to an individual is free.
            Employers, organizers and programs keep control of applications,
            registration and who gets in.
          </p>
        </DetailSection>
        <DetailSection id="responsible" title="Who is responsible">
          <p>
            Buffalo Projects was founded by Jacob Rhinehart in Buffalo, New
            York. It publishes only what a source said, and links the source.
          </p>
        </DetailSection>
        <ContactSection />
        <DetailSection id="how-we-check" title="How we check jobs and events">
          <dl className="grid gap-4">
            {CHECKS.map(({ name, how }) => (
              <div key={name} className="max-w-(--page-measure)">
                <dt className="font-medium text-ink">{name}</dt>
                <dd>{how}</dd>
              </div>
            ))}
          </dl>
        </DetailSection>
        <CoverageSection />
        <AccuracySection history={JOBS_ACCURACY_HISTORY} />
        <CorrectionsSection entries={correctionLog()} />
        <CreditsSection />
      </article>
    </DetailPage>
  );
}
