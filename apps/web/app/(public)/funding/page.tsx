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
import { WatchWithAI } from "@/components/common/WatchWithAI";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { IndexPage } from "@/components/patterns/IndexPage";
import { SectionHead } from "@/components/patterns/PageHead";
import { FUNDING_WATCH, agentWatchHosts } from "@/composition/agentWatch";
import { awardCatch, awardRange } from "@/funding/amount";
import { searchFundingByNeed } from "@/funding/capability";
import {
  countFunding,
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
import {
  fundingAmount,
  fundingAward,
  fundingCountFigures,
  fundingDueSoon,
  fundingTown,
  organizerShortName,
  fundingWhenCounted,
} from "@/funding/display";
import { capabilityOpen } from "@/kernel/gate";
import { BUFFALO_PROJECTS_ORGANIZATION, breadcrumbList } from "@/lib/jsonLd";
import { FUNDING_CALENDAR_PATH, FUNDING_FEED_PATH } from "@/lib/pagePaths";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { ARTS_AWARDS_PATH } from "@/publicRecords/arts";
import { todayIso } from "@/time/buffaloDate";

const TITLE = "Funding for builders in Buffalo and WNY";
/** The search title says it the way founders ask: funding, accelerators, investors. */
const SEARCH_TITLE = "Buffalo Startup Funding, Accelerators & Investors";
const DESCRIPTION =
  "Every grant, loan, investor, pitch competition, accelerator and incubator open to startups in Buffalo and Western New York right now, soonest deadline first. Quoted from each organizer's own page, free.";

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: `${SEARCH_TITLE} | Buffalo Projects` },
  description: DESCRIPTION,
  path: FUNDING_PATH,
  // Feed readers, Slack and Discord feed apps and agents find the feeds here.
  alternates: {
    types: {
      "application/feed+json": `${FUNDING_FEED_PATH}.json`,
      "application/rss+xml": `${FUNDING_FEED_PATH}.xml`,
      "text/calendar": FUNDING_CALENDAR_PATH,
    },
  },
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

function indexItem(
  program: FundingProgram,
  today: string,
  byNeed: boolean,
): FundingIndexItem {
  return {
    id: program.id,
    href: fundingProgramPath(program.id),
    name: program.name,
    organizer: organizerShortName(program.organizer.name),
    place: fundingTown(program)?.name ?? null,
    kind: FUNDING_KIND_LABELS[program.kind],
    group: GROUPS[program.kind],
    // The stated amount when its page gives one ("Up to $5,000"), so the
    // column reads at a glance; the whole sentence is in the peek.
    award: fundingAmount(program) ?? fundingAward(program),
    when: fundingWhenCounted(program, today),
    whenSort:
      program.status === "deadline"
        ? `0 ${program.deadline}`
        : program.status === "rolling"
          ? "1"
          : `2 ${program.opensAt ?? ""}`,
    dueSoon: fundingDueSoon(program, today),
    noEquity: takesNoEquity(program),
    rules: program.rules,
    ...(byNeed
      ? { gives: awardRange(program), awardCatch: awardCatch(program) }
      : {}),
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
  const byNeed = capabilityOpen(searchFundingByNeed.name);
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
        { name: "Buffalo Projects", url: publicPageUrl("/") },
        { name: TITLE, url: pageUrl },
      ]),
    ],
  };

  return (
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title={TITLE}
      actions={
        <WatchWithAI
          hosts={agentWatchHosts(FUNDING_WATCH)}
          calendarUrl={FUNDING_WATCH.calendarUrl}
        />
      }
      figures={fundingCountFigures(countFunding(today))}
      summary="Grants, loans, investment and programs you can apply to from WNY, soonest deadline first."
      stamp={{
        from: "each organizer’s own page",
        checkedAt: checkedAt ?? null,
        ask: true,
      }}
      structuredData={structuredData}
      more={
        <div className={styles["after"]}>
          <Suspense fallback={<FederalFundingLoading />}>
            <FederalFunding pageUrl={pageUrl} />
          </Suspense>
          <section className={styles["how"]} aria-labelledby="funding-how">
            <SectionHead id="funding-how" title="How this list works" />
            <p>
              We check each program&rsquo;s own page and keep only what it says:
              the amount, the deadline, who can apply and whether it takes
              equity. A program leaves the list the day its deadline passes. The
              organizer decides who gets in; we apply for no one and take no
              stake.
            </p>
            <p>
              Making art? See{" "}
              <Link href={ARTS_AWARDS_PATH}>who has won state arts money</Link>{" "}
              in Western New York (WNY) since 2003.
            </p>
            <p>
              Your agent can search this list and the federal calls too, through
              the <Link href="/developers">Buffalo Projects MCP server</Link>.
              Run a program that belongs here, or see a line that&rsquo;s wrong?
              Tell us at a <Link href="/tuesdays">Tuesday night</Link> or on the
              organizer&rsquo;s page for it.
            </p>
          </section>
        </div>
      }
    >
      {/* Deadlines are a count of days in the list's own column, soonest
          first, so nothing is stacked above it (Jacob, 2026-12-14: no stat
          block above a list). */}
      <NuqsAdapter>
        <MotionProvider>
          <FundingIndex
            items={programs.map((program) => indexItem(program, today, byNeed))}
            byNeed={byNeed}
            peek={peekFunding}
          />
        </MotionProvider>
      </NuqsAdapter>
    </IndexPage>
  );
}
