import { NuqsAdapter } from "nuqs/adapters/next/app";
import type { ReactNode } from "react";

import { FederalCalls } from "./FederalCalls";
import styles from "./Funding.module.css";

import { OutboundLink } from "@/components/common/OutboundLink";
import {
  DetailRow,
  DetailRows,
  DetailSection,
} from "@/components/patterns/Detail";
import { SectionHead } from "@/components/patterns/PageHead";
import { formatDollars } from "@/funding/display";
import { readFundingSnapshot } from "@/funding/federal/cachedRead";
import {
  FUNDING_SOURCES,
  type Buyer,
  type OpenCall,
} from "@/funding/federal/contracts";
import {
  callsForBuilders,
  callTier,
  filterCalls,
  summarize,
} from "@/funding/federal/model";
import { serializeJsonLd } from "@/lib/jsonLd";

const TITLE = "Federal grants and contracts in Western New York";

const day = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function dateLabel(iso: string): string {
  return day.format(new Date(`${iso}T00:00:00Z`));
}

function trackRecord(call: OpenCall): string {
  const program = call.wny.programs[0];
  const through = program
    ? ` through programs including ${program.name} (${program.code})`
    : "";
  if (callTier(call) === "small-business-wins") {
    return `Its programs paid WNY recipients ${formatDollars(call.wny.anyRecipientUsd)}, ${formatDollars(call.wny.smallBusinessUsd)} of it to small businesses${through}.`;
  }
  return `Its programs paid WNY recipients ${formatDollars(call.wny.anyRecipientUsd)}${through}.`;
}

function BuyerRow({ buyer }: { buyer: Buyer }) {
  return (
    <DetailRow
      title={
        <OutboundLink
          url={buyer.openSolicitationsUrl ?? buyer.sourceUrl}
          goPath={null}
        >
          {buyer.name}
        </OutboundLink>
      }
      meta={formatDollars(buyer.amountUsd)}
    >
      {buyer.openSolicitationsUrl ? (
        <p className="text-meta text-ink-2">
          NAICS {buyer.code}. The link opens SAM.gov&rsquo;s active
          solicitations for this industry.
        </p>
      ) : null}
    </DetailRow>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <section
      id="federal"
      className={styles["federal"]}
      aria-labelledby="federal-title"
    >
      <SectionHead id="federal-title" title={TITLE} />
      {children}
    </section>
  );
}

/** While the live read runs, the programs above are already readable. */
export function FederalFundingLoading() {
  return (
    <Frame>
      <p className={styles["lede"]}>
        Reading open calls from Grants.gov and what USAspending shows they paid
        Western New York&hellip;
      </p>
    </Frame>
  );
}

/**
 * Federal calls for builders whose programs already paid WNY, and the industries that buy from WNY small businesses.
 * Read live from Grants.gov and USAspending, cached twice a day.
 */
export async function FederalFunding({ pageUrl }: { pageUrl: string }) {
  const snapshot = await readFundingSnapshot();
  if (!snapshot) {
    return (
      <Frame>
        <p className={styles["lede"]}>
          Grants.gov and USAspending didn&rsquo;t answer on this read. Empty
          here doesn&rsquo;t mean none: try again in a few minutes, or open{" "}
          <OutboundLink url={FUNDING_SOURCES.grantsGov.url} goPath={null}>
            Grants.gov
          </OutboundLink>{" "}
          directly.
        </p>
      </Frame>
    );
  }

  const today = snapshot.checkedAt.slice(0, 10);
  const counts = summarize(snapshot, today);
  // Open calls only: a forecast isn't open yet.
  const calls = callsForBuilders(
    filterCalls(snapshot.calls, { tier: "wny-wins", status: "posted" }, today),
  ).map((call) => ({
    id: call.id,
    title: call.title,
    url: call.url,
    closes: call.closeDate ? `Closes ${dateLabel(call.closeDate)}` : null,
    detail: `${call.agency} · ${call.number}. ${trackRecord(call)}`,
  }));
  const industries = [...snapshot.industries]
    .sort((a, b) => b.amountUsd - a.amountUsd)
    .slice(0, 10);
  const failed = snapshot.sources.filter((source) => !source.ok);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": `${pageUrl}#federal`,
    name: TITLE,
    description:
      "Federal calls open to small businesses, joined to what the same programs paid Western New York, and the industries that buy from WNY small businesses.",
    url: `${pageUrl}#federal`,
    license: "https://www.usa.gov/government-works",
    isAccessibleForFree: true,
    dateModified: snapshot.checkedAt,
    spatialCoverage:
      "Western New York (Erie, Niagara, Chautauqua, Cattaraugus, Allegany, Wyoming, Genesee and Orleans counties)",
    temporalCoverage: `${snapshot.window.from}/${snapshot.window.to}`,
    isBasedOn: [FUNDING_SOURCES.grantsGov.url, FUNDING_SOURCES.usaspending.url],
    creator: { "@type": "Organization", name: "Buffalo Projects" },
  };

  return (
    <Frame>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      {/* The sentence carries the three figures; a row of them above it said
          each number twice. */}
      <p className={styles["lede"]}>
        {counts.openCalls} federal calls are open or forecast to small
        businesses. {counts.wnyWinCalls} are in programs that already paid
        Western New York, {counts.smallBusinessWinCalls} of them to WNY small
        businesses. Federal agencies paid WNY small businesses{" "}
        {formatDollars(counts.contractsToWnySmallBusinessUsd)} in contracts
        since {dateLabel(snapshot.window.from)}. Read from Grants.gov and
        USAspending {day.format(new Date(snapshot.checkedAt))}.
      </p>
      {failed.length > 0 ? (
        <p className="text-meta text-ink-2">
          {failed.map((source) => source.name).join(" and ")} didn&rsquo;t
          answer on this read, so{" "}
          {failed.length === 1 ? "its part is" : "their parts are"} empty below.
          Empty here doesn&rsquo;t mean none.
        </p>
      ) : null}
      <NuqsAdapter>
        <FederalCalls calls={calls} />
      </NuqsAdapter>
      {industries.length > 0 ? (
        <DetailSection
          id="federal-buyers"
          title="What the federal government buys from WNY small businesses"
          count={snapshot.industries.length}
        >
          <DetailRows>
            {industries.map((buyer) => (
              <BuyerRow key={buyer.code} buyer={buyer} />
            ))}
          </DetailRows>
        </DetailSection>
      ) : null}
      <p className="text-meta text-ink-2">
        A track record says the money reaches here. It says nothing about any
        one applicant&rsquo;s chances; only the call decides who can apply.
        Agents get all of it, with the largest awards, through
        find_funding_calls on our MCP server.
      </p>
    </Frame>
  );
}
