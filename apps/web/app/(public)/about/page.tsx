import type { Metadata } from "next";

import styles from "./About.module.css";
import { publicPage } from "./publicPage";

import { Link } from "@/components/common/Link";
import { DetailHead, DetailPage } from "@/components/patterns/Detail";
import { serializeJsonLd } from "@/lib/jsonLd";
import { PROJECTS_PATH } from "@/lib/pagePaths";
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
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
      />
      <article>
        <DetailHead
          title="About Buffalo Projects"
          lede="Buffalo Projects is for building things in Buffalo. Keep your project here, private to you and checked every night, next to the jobs, events, organizations and funding open in Buffalo and WNY. Every listing links to its source. On Tuesday nights, people building things meet at 469 Franklin, which is independently operated."
        />

        <div className={styles["story"]}>
          <section id="free">
            <h2>Free for the person</h2>
            <p className="mt-4">
              Everything Buffalo Projects provides to an individual is free.
              Employers, organizers and programs keep control of applications,
              registration and who gets in.
            </p>
          </section>
          <section id="responsible">
            <h2>Who is responsible</h2>
            <p className="mt-4">
              Buffalo Projects was founded by Jacob Rhinehart in Buffalo, New
              York. It publishes only what a source said, and links the source.
            </p>
          </section>
          <nav className="flex flex-wrap gap-5 border-t border-line pt-8 text-control text-ink">
            <Link
              className="focus-blue underline underline-offset-4"
              href={PROJECTS_PATH}
            >
              Start a project
            </Link>
            <Link
              className="focus-blue underline underline-offset-4"
              href="/tuesdays"
            >
              Tuesday nights
            </Link>
            <Link
              className="focus-blue underline underline-offset-4"
              href="/methodology/jobs-and-events"
            >
              How we check jobs and events
            </Link>
            <Link
              className="focus-blue underline underline-offset-4"
              href="/reports/buffalo-jobs"
            >
              The latest jobs report
            </Link>
          </nav>
        </div>
      </article>
    </DetailPage>
  );
}
