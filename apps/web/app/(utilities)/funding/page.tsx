import type { Metadata } from "next";

import { OutboundLink } from "@/components/common/OutboundLink";
import {
  DetailHead,
  DetailPage,
  DetailProperties,
  DetailProperty,
  DetailRow,
  DetailRows,
  DetailSection,
  DetailWord,
} from "@/components/patterns/Detail";
import { Empty } from "@/components/patterns/Empty";
import { readFundingSnapshot } from "@/funding/cachedRead";
import {
  FUNDING_SOURCES,
  WNY_COUNTIES,
  type Award,
  type Buyer,
  type OpenCall,
} from "@/funding/contracts";
import { callTier, filterCalls, summarize } from "@/funding/model";
import { FUNDING_PATH } from "@/funding/paths";
import { serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";

const TITLE = "Federal grants and contracts in Western New York";
const DESCRIPTION =
  "Federal calls open to small businesses now, ranked by whether the same programs already paid Western New York, and the agencies and industries that buy from WNY small businesses. From Grants.gov and USAspending, checked twice a day.";

export const revalidate = 43200;

export const metadata: Metadata = publicPageMetadata({
  title: { absolute: TITLE },
  description: DESCRIPTION,
  path: FUNDING_PATH,
});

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
        buyer.openSolicitationsUrl ? (
          <OutboundLink url={buyer.openSolicitationsUrl} goPath={null}>
            {buyer.name}
          </OutboundLink>
        ) : (
          <OutboundLink url={buyer.sourceUrl} goPath={null}>
            {buyer.name}
          </OutboundLink>
        )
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

function AwardRow({ award }: { award: Award }) {
  const where = [award.city, award.county ? `${award.county} County` : null]
    .filter(Boolean)
    .join(", ");
  return (
    <DetailRow
      title={
        <OutboundLink url={award.url} goPath={null}>
          {award.recipient}
        </OutboundLink>
      }
      meta={usd.format(award.amountUsd)}
    >
      <p className="text-meta text-ink-2">
        {award.kind === "grant" ? "Grant" : "Contract"} from {award.agency}
        {where ? ` · ${where}` : ""}
        {award.startDate ? ` · began ${dateLabel(award.startDate)}` : ""}
        {award.description ? `. ${award.description}` : ""}
      </p>
    </DetailRow>
  );
}

export default async function FundingPage() {
  const snapshot = await readFundingSnapshot();
  const trail = [{ label: "Home", href: "/" }, { label: "Federal money" }];

  if (!snapshot) {
    return (
      <DetailPage trail={trail} side={null}>
        <DetailHead title={TITLE} lede={DESCRIPTION} />
        <Empty
          title="The federal sources did not answer"
          description="Grants.gov and USAspending are read live. Try again in a few minutes, or open them directly."
        />
      </DetailPage>
    );
  }

  const today = snapshot.checkedAt.slice(0, 10);
  const counts = summarize(snapshot, today);
  const wnyCalls = filterCalls(snapshot.calls, { tier: "wny-wins" }, today);
  const otherCalls = filterCalls(snapshot.calls, { tier: "all" }, today)
    .filter((call) => callTier(call) === "no-wny-record")
    .filter((call) => call.status === "posted" && call.closeDate !== null)
    .slice(0, 12);
  const industries = [...snapshot.industries]
    .sort((a, b) => b.amountUsd - a.amountUsd)
    .slice(0, 15);
  const agencies = [...snapshot.buyers]
    .sort((a, b) => b.amountUsd - a.amountUsd)
    .slice(0, 10);
  const awards = [...snapshot.awards]
    .sort((a, b) => b.amountUsd - a.amountUsd)
    .slice(0, 15);
  const failed = snapshot.sources.filter((source) => !source.ok);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: TITLE,
    description: DESCRIPTION,
    url: publicPageUrl(FUNDING_PATH),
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
    <DetailPage
      trail={trail}
      side={
        <>
          <DetailProperties title="This read">
            <DetailProperty label="Checked">
              {day.format(new Date(snapshot.checkedAt))}
            </DetailProperty>
            <DetailProperty label="Awards from">
              {dateLabel(snapshot.window.from)}
            </DetailProperty>
            <DetailProperty label="Counties">
              {WNY_COUNTIES.map((county) => county.name).join(", ")}
            </DetailProperty>
            {snapshot.sources.map((source) => (
              <DetailProperty
                key={source.id}
                label={
                  source.id === "usaspending" ? "USAspending" : "Grants.gov"
                }
              >
                {source.ok ? (
                  <DetailWord tone="live">Read</DetailWord>
                ) : (
                  <DetailWord tone="quiet">Did not answer</DetailWord>
                )}
              </DetailProperty>
            ))}
          </DetailProperties>
          <DetailProperties title="For agents">
            <DetailProperty label="MCP">
              find_funding_calls, list_federal_buyers at /mcp
            </DetailProperty>
            <DetailProperty label="License">Public domain</DetailProperty>
          </DetailProperties>
        </>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <DetailHead
        title={TITLE}
        lede={`${counts.openCalls} federal calls are open or forecast to small businesses. ${counts.wnyWinCalls} are in programs that already paid Western New York, ${counts.smallBusinessWinCalls} of them to WNY small businesses. Federal agencies paid WNY small businesses ${usd.format(counts.contractsToWnySmallBusinessUsd)} in contracts since ${dateLabel(snapshot.window.from)}.`}
      />
      {failed.length > 0 ? (
        <p className="text-meta text-ink-2">
          {failed.map((source) => source.name).join(" and ")} did not answer on
          this read, so{" "}
          {failed.length === 1 ? "its part is" : "their parts are"} empty below.
          Empty here does not mean none.
        </p>
      ) : null}

      <DetailSection
        id="calls-wny"
        title="Open calls in programs WNY already wins"
        count={wnyCalls.length}
      >
        {wnyCalls.length > 0 ? (
          <DetailRows>
            {wnyCalls.slice(0, 40).map((call) => (
              <CallRow key={call.id} call={call} />
            ))}
          </DetailRows>
        ) : (
          <Empty
            title="No open call names a program that paid WNY in this window"
            description="The other open calls are below."
          />
        )}
      </DetailSection>

      <DetailSection
        id="buyers-industry"
        title="What the federal government buys from WNY small businesses"
        count={snapshot.industries.length}
      >
        <DetailRows>
          {industries.map((buyer) => (
            <BuyerRow key={buyer.code} buyer={buyer} />
          ))}
        </DetailRows>
      </DetailSection>

      <DetailSection
        id="buyers-agency"
        title="Agencies that pay WNY small businesses"
        count={snapshot.buyers.length}
      >
        <DetailRows>
          {agencies.map((buyer) => (
            <BuyerRow key={buyer.code} buyer={buyer} />
          ))}
        </DetailRows>
      </DetailSection>

      <DetailSection
        id="awards"
        title="Largest awards to WNY small businesses"
        count={snapshot.awards.length}
      >
        <DetailRows>
          {awards.map((award) => (
            <AwardRow key={`${award.kind}-${award.id}`} award={award} />
          ))}
        </DetailRows>
      </DetailSection>

      {otherCalls.length > 0 ? (
        <DetailSection
          id="calls-other"
          title="Other open calls, closing soonest"
          count={counts.openCalls - counts.wnyWinCalls}
        >
          <DetailRows>
            {otherCalls.map((call) => (
              <DetailRow
                key={call.id}
                title={
                  <OutboundLink url={call.url} goPath={null}>
                    {call.title}
                  </OutboundLink>
                }
                meta={deadline(call)}
              >
                <p className="text-meta text-ink-2">
                  {call.agency} · {call.number}
                </p>
              </DetailRow>
            ))}
          </DetailRows>
        </DetailSection>
      ) : null}

      <DetailSection id="method" title="How this is read">
        <div className="flex flex-col gap-3 text-meta text-ink-2">
          <p>
            Open calls come from Grants.gov: every posted or forecast
            opportunity whose eligible applicants include small businesses or
            anyone. Each call names the federal Assistance Listings it pays
            from.
          </p>
          <p>
            The WNY track record comes from USAspending: what each Assistance
            Listing obligated to recipients in the eight WNY counties since{" "}
            {dateLabel(snapshot.window.from)}, and how much of that went to
            recipients USAspending classes as small businesses. A track record
            says the money reaches here. It says nothing about any one
            applicant&rsquo;s chances, and only the call decides who is
            eligible.
          </p>
          <p>
            Buyers are federal contract obligations to WNY small businesses in
            the same window, grouped by awarding agency and by NAICS industry.
            Award amounts are the whole award as USAspending states it.
            Recipient names are as the government publishes them. All of it is
            U.S. government work in the public domain; ask an agent through our
            MCP endpoint with find_funding_calls or list_federal_buyers.
          </p>
        </div>
      </DetailSection>
    </DetailPage>
  );
}
