import type { Metadata } from "next";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Suspense } from "react";

import { FederalFunding, FederalFundingLoading } from "./FederalFunding";
import styles from "./Funding.module.css";
import {
  FundingIndex,
  type FundingIndexItem,
  type Group,
} from "./FundingIndex";
import { peekFunding } from "./peekFunding";

import { Link } from "@/components/common/Link";
import { MotionProvider } from "@/components/motion/MotionProvider";
import {
  fundingCheckedAt,
  fundingProgramPath,
  FUNDING_PATH,
  listOpenFunding,
  takesNoEquity,
} from "@/funding/catalog";
import {
  FUNDING_KIND_LABELS,
  type FundingKind,
  type FundingProgram,
} from "@/funding/contracts";
import { fundingAward, fundingDueSoon, fundingWhen } from "@/funding/display";
import {
  BUFFALO_PROJECTS_ORGANIZATION,
  breadcrumbList,
  serializeJsonLd,
} from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

const TITLE = "Money and programs for Buffalo founders";
const DESCRIPTION =
  "Every grant, loan, investment fund, pitch competition, accelerator and incubator open to people starting companies in Buffalo and Western New York. Quoted from each organizer's own page, free.";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: `${TITLE} | Buffalo Projects` },
  description: DESCRIPTION,
  path: FUNDING_PATH,
});

/** Deadlines pass by the day, so the list is rebuilt each hour. */
export const revalidate = 3600;

const GROUPS: Record<FundingKind, Group> = {
  grant: "money",
  loan: "money",
  investment: "money",
  competition: "competitions",
  accelerator: "programs",
  incubator: "programs",
  program: "programs",
};

function indexItem(program: FundingProgram, today: string): FundingIndexItem {
  return {
    id: program.id,
    href: fundingProgramPath(program.id),
    name: program.name,
    organizer: program.organizer.name,
    kind: FUNDING_KIND_LABELS[program.kind],
    group: GROUPS[program.kind],
    award: fundingAward(program),
    when: fundingWhen(program),
    whenSort:
      program.status === "deadline"
        ? `0 ${program.deadline}`
        : program.status === "rolling"
          ? "1"
          : `2 ${program.opensAt ?? ""}`,
    dueSoon: fundingDueSoon(program, today),
    noEquity: takesNoEquity(program),
    rules: program.rules,
    searchText: [
      program.name,
      program.organizer.name,
      program.kind,
      program.summary,
      ...program.facts.map((fact) => fact.text),
    ]
      .join(" ")
      .toLocaleLowerCase(),
  };
}

export default function FundingPage() {
  const today = todayIso();
  const programs = listOpenFunding(today);
  const checkedAt = fundingCheckedAt(programs);
  const pageUrl = publicPageUrl(FUNDING_PATH);
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#page`,
        url: pageUrl,
        name: TITLE,
        description: DESCRIPTION,
        publisher: BUFFALO_PROJECTS_ORGANIZATION,
        dateModified: checkedAt ?? undefined,
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: programs.length,
          itemListElement: programs.map((program, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: publicPageUrl(fundingProgramPath(program.id)),
            name: program.name,
          })),
        },
      },
      breadcrumbList([
        { name: "Buffalo Projects", url: "https://buffaloprojects.com/" },
        { name: TITLE, url: pageUrl },
      ]),
    ],
  };

  return (
    <article className={cn(styles["page"], "bp-system")}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <section
        className={cn(styles["frame"], styles["directory"])}
        aria-labelledby="funding-title"
      >
        <header className={styles["head"]}>
          <h1 id="funding-title" className={styles["title"]}>
            {TITLE}
          </h1>
          <p className={styles["lede"]}>
            Grants, loans, investment, pitch competitions, accelerators and
            incubators you can apply to from Western New York, soonest deadline
            first. Every line is quoted from the organizer&rsquo;s own page
            {checkedAt ? `, checked ${formatBuffaloDate(checkedAt)}` : ""}.
          </p>
        </header>
        <NuqsAdapter>
          <MotionProvider>
            <FundingIndex
              items={programs.map((program) => indexItem(program, today))}
              peek={peekFunding}
            />
          </MotionProvider>
        </NuqsAdapter>
      </section>
      <Suspense fallback={<FederalFundingLoading />}>
        <FederalFunding pageUrl={pageUrl} />
      </Suspense>
      <section
        className={cn(styles["frame"], styles["how"])}
        aria-labelledby="funding-how"
      >
        <h2 id="funding-how">How this list works</h2>
        <p>
          We read each program&rsquo;s own page and keep only what it says: the
          amount, the deadline, who can apply and whether it takes equity. A
          program leaves the list the day its deadline passes. The organizer
          decides who gets in; we apply for no one and take no stake.
        </p>
        <p>
          Your AI assistant can search this list and the federal calls too,
          through the{" "}
          <Link href="/developers">Buffalo Projects MCP server</Link>. Run a
          program that belongs here, or see a line that&rsquo;s wrong? Tell us
          at a <Link href="/open-cohort">Tuesday night</Link> or on the
          organizer&rsquo;s page for it.
        </p>
      </section>
    </article>
  );
}
