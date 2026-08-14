import type { Metadata } from "next";

import { GuidePage } from "../_components/GuidePage";

import { EMPLOYER_COLLECTIONS, PUBLIC_JOBS } from "@/jobs/publicIndex";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

const TITLE = "How to find current jobs across Buffalo and Western New York";
const DESCRIPTION =
  "Search source-checked Buffalo and Western New York openings by employer, location, and sector, then apply at the credited source.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: {
    canonical: "https://buffaloprojects.com/guides/buffalo-jobs",
  },
};

export default function BuffaloJobsGuide() {
  const checked = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt));
  return (
    <GuidePage
      eyebrow="Buffalo jobs guide / Current openings"
      title={TITLE}
      answer={`Buffalo Projects currently indexes ${PUBLIC_JOBS.length.toLocaleString("en-US")} active openings from ${EMPLOYER_COLLECTIONS.length.toLocaleString("en-US")} employers and credited public sources. Search the free ledger, inspect known facts, and apply at the official source.`}
      reviewed={checked}
      faqs={[
        {
          question: "Does Buffalo Projects accept job applications?",
          answer:
            "No. Buffalo Projects is a free index. Each opening links to the credited employer, public agency, program, staffing agency, or local source that owns the application path.",
        },
        {
          question: "Are salary and closing dates complete?",
          answer:
            "No. Pay, deadline, work mode, and location remain unknown when the published source did not provide them. Buffalo Projects does not estimate missing facts.",
        },
        {
          question: "Are listings ranked or promoted?",
          answer:
            "No. The public jobs index is free to use and does not sell promoted ranking.",
        },
      ]}
      sources={[
        {
          label: "Buffalo and WNY jobs index",
          href: "/jobs",
          note: "current ledger with source and freshness information",
        },
        ...EMPLOYER_COLLECTIONS.slice(0, 5).map((employer) => ({
          label: `Jobs at ${employer.label}`,
          href: `/jobs/employer/${employer.slug}`,
          note: `${employer.jobs.length} current source-attributed opening${employer.jobs.length === 1 ? "" : "s"}`,
        })),
      ]}
    >
      <section>
        <h2 className="text-[26px] font-medium tracking-[-0.02em] text-foreground">
          Search broadly, verify narrowly
        </h2>
        <p className="mt-4">
          Start in the regional ledger or an employer, location, or sector page.
          Open the source-checked detail page to compare the facts Buffalo
          Projects observed. Before applying, confirm the role on the credited
          source because employers can change or close openings independently.
        </p>
      </section>
    </GuidePage>
  );
}
