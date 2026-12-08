import type { ReactNode } from "react";

import styles from "./Funding.module.css";

import { OutboundLink } from "@/components/common/OutboundLink";
import {
  DetailRow,
  DetailRows,
  DetailSection,
  DetailWord,
} from "@/components/patterns/Detail";
import { readFundingSnapshot } from "@/funding/federal/cachedRead";
import {
  FUNDING_SOURCES,
  type Buyer,
  type OpenCall,
} from "@/funding/federal/contracts";
import { callTier, filterCalls, summarize } from "@/funding/federal/model";
import { serializeJsonLd } from "@/lib/jsonLd";
import { cn } from "@/lib/utils";

const TITLE = "Federal grants and contracts in Western New York";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

const day = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function dateLabel(iso: string): string {
  return day.format(new Date(`${iso}T00:00:00Z`));
}

function deadline(call: OpenCall) {
  if (call.status === "forecasted") {
    return <DetailWord tone="quiet">Forecast</DetailWord>;
  }
  return call.closeDate ? (
    <span>Closes {dateLabel(call.closeDate)}</span>
  ) : (
    <DetailWord tone="quiet">No deadline given</DetailWord>
  );
}

function trackRecord(call: OpenCall): string {
  const program = call.wny.programs[0];
  const through = program
    ? ` through programs including ${program.name} (${program.code})`
    : "";
  if (callTier(call) === "small-business-wins") {
    return `Its programs paid WNY recipients ${usd.format(call.wny.anyRecipientUsd)}, ${usd.format(call.wny.smallBusinessUsd)} of it to small businesses${through}.`;
  }
  return `Its programs paid WNY recipients ${usd.format(call.wny.anyRecipientUsd)}${through}.`;
}

function CallRow({ call }: { call: OpenCall }) {
  return (
    <DetailRow
      state={callTier(call) === "small-business-wins" ? "open" : "plain"}
      title={
        <OutboundLink url={call.url} goPath={null}>
          {call.title}
        </OutboundLink>
      }
      meta={deadline(call)}
    >
      <p className="text-meta text-ink-2">
        {call.agency} · {call.number}. {trackRecord(call)}
      </p>
    </DetailRow>
  );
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
      meta={usd.format(buyer.amountUsd)}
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
      className={cn(styles["frame"], styles["federal"])}
      aria-labelledby="federal-title"
    >
      <h2 id="federal-title" className={styles["federalTitle"]}>
        {TITLE}
      </h2>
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
 * Federal calls open to small businesses, ranked by whether their programs
 * already paid WNY, and the industries that buy from WNY small businesses.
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
  const wnyCalls = filterCalls(snapshot.calls, { tier: "wny-wins" }, today);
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
      <dl className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3">
        {[
          [
            "Open or forecast to small businesses",
            counts.openCalls.toLocaleString("en-US"),
          ],
          [
            "In programs that already paid WNY",
            counts.wnyWinCalls.toLocaleString("en-US"),
          ],
          [
            `Contracts to WNY small businesses since ${dateLabel(snapshot.window.from)}`,
            usd.format(counts.contractsToWnySmallBusinessUsd),
          ],
        ].map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-1">
            <dt className="text-control text-ink-2">{label}</dt>
            <dd className="order-first font-display text-number leading-tight text-ink">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <p className={styles["lede"]}>
        {counts.openCalls} federal calls are open or forecast to small
        businesses. {counts.wnyWinCalls} are in programs that already paid
        Western New York, {counts.smallBusinessWinCalls} of them to WNY small
        businesses. Federal agencies paid WNY small businesses{" "}
        {usd.format(counts.contractsToWnySmallBusinessUsd)} in contracts since{" "}
        {dateLabel(snapshot.window.from)}. Read from Grants.gov and USAspending{" "}
        {day.format(new Date(snapshot.checkedAt))}.
      </p>
      {failed.length > 0 ? (
        <p className="text-meta text-ink-2">
          {failed.map((source) => source.name).join(" and ")} didn&rsquo;t
          answer on this read, so{" "}
          {failed.length === 1 ? "its part is" : "their parts are"} empty below.
          Empty here doesn&rsquo;t mean none.
        </p>
      ) : null}
      <DetailSection
        id="federal-calls"
        title="Open calls in programs WNY already wins"
        count={wnyCalls.length}
      >
        {wnyCalls.length > 0 ? (
          <DetailRows>
            {wnyCalls.slice(0, 20).map((call) => (
              <CallRow key={call.id} call={call} />
            ))}
          </DetailRows>
        ) : (
          <p className="text-meta text-ink-2">
            No open call names a program that paid WNY in this window.
          </p>
        )}
      </DetailSection>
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
        one applicant&rsquo;s chances; only the call decides who is eligible.
        Agents get all of it, with the largest awards, through
        find_funding_calls and list_federal_buyers on our MCP server.
      </p>
    </Frame>
  );
}
