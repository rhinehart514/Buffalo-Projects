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
import { IndexPage } from "@/components/patterns/IndexPage";
import { DeadlineTile } from "@/components/ui/DeadlineTile";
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
import {
  fundingAward,
  fundingClosingWithin,
  fundingDaysLeft,
  fundingDeadlineDetail,
  fundingDueSoon,
  fundingWhen,
} from "@/funding/display";
import { BUFFALO_PROJECTS_ORGANIZATION, breadcrumbList } from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { landmarkPhoto } from "@/places/photos";
import { PlaceBand } from "@/places/PlaceBand";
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

/** A deadline inside this many days gets a tile above the list. */
const CLOSING_DAYS = 40;
const MAX_TILES = 3;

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

  const closing = fundingClosingWithin(programs, today, CLOSING_DAYS);
  const rolling = programs.filter((program) => program.status === "rolling");

  return (
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title={TITLE}
      band={<PlaceBand photo={landmarkPhoto("grain-elevators")} />}
      figures={[
        { value: programs.length.toLocaleString("en-US"), label: "open" },
        {
          value: closing.length.toLocaleString("en-US"),
          label: `closing in ${CLOSING_DAYS} days`,
        },
        { value: rolling.length.toLocaleString("en-US"), label: "rolling" },
      ]}
      summary={
        <>
          Grants, loans, investment, pitch competitions, accelerators and
          incubators you can apply to from Western New York, soonest deadline
          first. Every line is quoted from the organizer&rsquo;s own page
          {checkedAt ? `, checked ${formatBuffaloDate(checkedAt)}` : ""}.
        </>
      }
      structuredData={structuredData}
      more={
        <div className={styles["after"]}>
          <Suspense fallback={<FederalFundingLoading />}>
            <FederalFunding pageUrl={pageUrl} />
          </Suspense>
          <section className={styles["how"]} aria-labelledby="funding-how">
            <h2 id="funding-how">How this list works</h2>
            <p>
              We read each program&rsquo;s own page and keep only what it says:
              the amount, the deadline, who can apply and whether it takes
              equity. A program leaves the list the day its deadline passes. The
              organizer decides who gets in; we apply for no one and take no
              stake.
            </p>
            <p>
              Your AI assistant can search this list and the federal calls too,
              through the{" "}
              <Link href="/developers">Buffalo Projects MCP server</Link>. Run a
              program that belongs here, or see a line that&rsquo;s wrong? Tell
              us at a <Link href="/tuesdays">Tuesday night</Link> or on the
              organizer&rsquo;s page for it.
            </p>
          </section>
        </div>
      }
    >
      {closing.length ? (
        <ul className={styles["deadlines"]} aria-label="Closing soon">
          {closing.slice(0, MAX_TILES).map((program) => (
            <li key={program.id}>
              <Link
                href={fundingProgramPath(program.id)}
                className={styles["deadline"]}
              >
                <DeadlineTile
                  days={fundingDaysLeft(program, today) ?? 0}
                  title={program.name}
                  detail={fundingDeadlineDetail(program)}
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <NuqsAdapter>
        <MotionProvider>
          <FundingIndex
            items={programs.map((program) => indexItem(program, today))}
            peek={peekFunding}
          />
        </MotionProvider>
      </NuqsAdapter>
    </IndexPage>
  );
}
