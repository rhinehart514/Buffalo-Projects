import type { Metadata } from "next";
import type { ReactNode } from "react";

import { publicPage } from "./publicPage";

import { Link } from "@/components/common/Link";
import { OutboundLink } from "@/components/common/OutboundLink";
import { DetailRows, DetailSection } from "@/components/patterns/Detail";
import { IndexPage } from "@/components/patterns/IndexPage";
import { formatDollars } from "@/funding/display";
import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { breadcrumbList } from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { lookUpCityRecords } from "@/publicRecords/cachedRead";
import type {
  AddressRecords,
  LicenseRecord,
  TradeRecords,
  ZoningRecord,
} from "@/publicRecords/city/contracts";
import { CITY_OFFICE_URL } from "@/publicRecords/city/read";
import {
  asked,
  type PageSearchParams,
  recordDay,
  RecordNotes,
  RecordRow,
  RecordSources,
  sourceAge,
} from "@/publicRecords/RecordRows";
import { RecordSearch } from "@/publicRecords/RecordSearch";

const TITLE = "Look up a Buffalo address";
const DESCRIPTION =
  "Type a City of Buffalo address or a kind of business. See what the city's own records say: zoning, permits, business licenses, and planning and zoning approvals, each with its date and source.";
const ROWS = 25;

interface PageProps {
  searchParams: Promise<PageSearchParams>;
}

function questionOf(params: PageSearchParams) {
  return {
    address: asked(params, "address", 200),
    trade: asked(params, "trade", 80),
  };
}

export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const { address, trade } = questionOf(await searchParams);
  const metadata = publicPageMetadata({
    title: TITLE,
    description: DESCRIPTION,
    path: publicPage.path,
  });
  // Only the blank page is one to find in a search engine.
  return address || trade
    ? { ...metadata, robots: { index: false, follow: true } }
    : metadata;
}

function addressHref(address: string): string {
  return `${publicPage.path}?${new URLSearchParams({ address }).toString()}`;
}

function Missing({ what }: { what: string }) {
  return (
    <RecordNotes>
      <p>
        The city&rsquo;s {what} did not answer just now. Empty here
        doesn&rsquo;t mean none: try again in a few minutes.
      </p>
    </RecordNotes>
  );
}

/** Rows newest first, or the plain fact that the city lists none here. */
function Records<Row extends { id: string }>({
  id,
  title,
  what,
  none,
  page,
  children,
}: {
  id: string;
  title: string;
  what: string;
  none: string;
  page: { total: number; more: boolean; rows: Row[] } | null;
  children: (row: Row) => ReactNode;
}) {
  return (
    <DetailSection
      id={id}
      title={title}
      {...(page && !page.more ? { count: page.total } : {})}
      aside={
        page && (page.more || page.total > page.rows.length)
          ? `Newest ${page.rows.length} of ${page.more ? "more than " : ""}${page.total.toLocaleString("en-US")}`
          : null
      }
    >
      {!page ? (
        <Missing what={what} />
      ) : page.rows.length ? (
        <DetailRows>{page.rows.map(children)}</DetailRows>
      ) : (
        <RecordNotes>
          <p>{none}</p>
        </RecordNotes>
      )}
    </DetailSection>
  );
}

const ZONE_BASIS: Record<ZoningRecord["basis"], (address: string) => string> = {
  address: () => "Listed at this address.",
  parcel: (address) =>
    `Listed as ${address}, on the same parcel as this address's other records.`,
  nearby: (address) =>
    `This is ${address}, nearby. The city lists no zone at the number you typed.`,
};

function LicenseRow({
  license,
  place = false,
}: {
  license: LicenseRecord;
  place?: boolean;
}) {
  const said = [
    license.names.length ? license.type : null,
    place ? license.address : null,
    license.names.length
      ? null
      : "The name on it may be a person's, so it isn't shown",
  ].filter(Boolean);
  return (
    <RecordRow
      url={license.recordUrl}
      title={license.names.join(" · ") || license.type}
      meta={
        <>
          {license.issued ? (
            <span>Issued {recordDay(license.issued)}</span>
          ) : null}
          <span>
            {license.expires
              ? `Expiry date ${recordDay(license.expires)}`
              : "No expiry date"}
          </span>
        </>
      }
    >
      {said.join(" · ")}
    </RecordRow>
  );
}

function AddressAnswer({ records }: { records: AddressRecords }) {
  const { address, candidates, zoning } = records;
  return (
    <>
      <RecordNotes id="address-title" title={address ?? records.asked}>
        <p>{records.message}</p>
        {candidates.length ? (
          <ul>
            {candidates.map((candidate) => (
              <li key={candidate}>
                <Link href={addressHref(candidate)} rel="nofollow">
                  {candidate}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </RecordNotes>
      {address ? (
        <>
          <DetailSection id="zoning-title" title="Zoning">
            {!zoning ? (
              <Missing what="zoning list" />
            ) : zoning.length ? (
              <DetailRows>
                {zoning.map((zone) => (
                  <RecordRow
                    key={zone.recordUrl}
                    url={zone.recordUrl}
                    title={[zone.zone, zone.zoneName]
                      .filter(Boolean)
                      .join(", ")}
                  >
                    {ZONE_BASIS[zone.basis](zone.address)}
                  </RecordRow>
                ))}
              </DetailRows>
            ) : (
              <RecordNotes>
                <p>The city lists no zone for this address.</p>
              </RecordNotes>
            )}
          </DetailSection>
          <Records
            id="licenses-title"
            title="Business licenses"
            what="license list"
            none="The city lists no business license here."
            page={records.licenses}
          >
            {(license) => <LicenseRow key={license.id} license={license} />}
          </Records>
          <Records
            id="permits-title"
            title="Permits issued"
            what="permit list"
            none="The city lists no permit here since 2000."
            page={records.permits}
          >
            {(permit) => (
              <RecordRow
                key={permit.id}
                url={permit.recordUrl}
                title={permit.type}
                meta={
                  <>
                    {permit.declaredValue ? (
                      <span>
                        {formatDollars(permit.declaredValue)} declared
                      </span>
                    ) : null}
                    {permit.issued ? (
                      <span>Issued {recordDay(permit.issued)}</span>
                    ) : null}
                  </>
                }
              />
            )}
          </Records>
          <Records
            id="approvals-title"
            title="Planning, zoning and preservation approvals"
            what="list of approvals"
            none="The city lists no approval here since 2014. Denied applications are not in its list."
            page={records.approvals}
          >
            {(approval) => (
              <RecordRow
                key={approval.id}
                url={approval.recordUrl}
                title={approval.review}
                meta={
                  <>
                    <span>{approval.result}</span>
                    {approval.decided ? (
                      <span>{recordDay(approval.decided)}</span>
                    ) : null}
                  </>
                }
              />
            )}
          </Records>
        </>
      ) : null}
    </>
  );
}

function TradeAnswer({ records }: { records: TradeRecords }) {
  const { types, allTypes, rows, total, namesWithheld } = records;
  return (
    <DetailSection
      id="trade-title"
      title={types.length ? types.join(", ") : records.asked}
      {...(types.length ? { count: total } : {})}
      aside={
        rows.length && total > rows.length
          ? `Newest ${rows.length} shown`
          : null
      }
    >
      <RecordNotes>
        <p>{records.message}</p>
        {namesWithheld ? (
          <p>
            {namesWithheld.toLocaleString("en-US")} of the newest are left out
            because the name on them may be a person&rsquo;s.
          </p>
        ) : null}
        {allTypes.length ? (
          <p>The city&rsquo;s license types: {allTypes.join(", ")}.</p>
        ) : null}
      </RecordNotes>
      {rows.length ? (
        <DetailRows>
          {rows.map((license) => (
            <LicenseRow key={license.id} license={license} place />
          ))}
        </DetailRows>
      ) : null}
    </DetailSection>
  );
}

export default async function AddressPage({ searchParams }: PageProps) {
  const { address, trade } = questionOf(await searchParams);
  const records =
    address || trade
      ? await lookUpCityRecords(
          { address, trade, limit: ROWS },
          isEmployerNameOptedOut,
        )
      : null;
  const sources = records?.coverage.sources ?? [];
  const [checkedAt = null] = sources
    .flatMap((source) => source.checkedAt ?? [])
    .sort();
  return (
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title={TITLE}
      summary="What the city's own records say about an address or a kind of business. City of Buffalo only."
      stamp={
        checkedAt
          ? { from: "the City of Buffalo’s open data", checkedAt, ask: true }
          : null
      }
      structuredData={{
        "@context": "https://schema.org",
        ...breadcrumbList([
          { name: "Buffalo Projects", url: publicPageUrl("/") },
          { name: TITLE, url: publicPageUrl(publicPage.path) },
        ]),
      }}
      more={
        <RecordNotes id="about-title" title="What these records are">
          <p>
            These are the city&rsquo;s records, not a decision or advice. The
            city says this data is not its official record. For what is allowed
            or needed today, ask the{" "}
            <OutboundLink url={CITY_OFFICE_URL} goPath={null}>
              city&rsquo;s permit office
            </OutboundLink>
            .
          </p>
          <p>
            We leave out people&rsquo;s names, and we don&rsquo;t look up
            owners, complaints or code violations. Every other town, village and
            city in Western New York (WNY) keeps its own records.
          </p>
          {sources.length ? (
            <RecordSources
              sources={sources.map((source) => ({
                ...source,
                said: sourceAge(source),
              }))}
            />
          ) : null}
        </RecordNotes>
      }
    >
      <RecordSearch
        action={publicPage.path}
        label="Look up an address or a kind of business"
        submit="Look up"
        fields={[
          {
            name: "address",
            label: "Address",
            placeholder: "341 Delaware Ave",
            maxLength: 200,
            value: address,
          },
          {
            name: "trade",
            label: "Or a kind of business",
            placeholder: "Restaurant",
            maxLength: 80,
            value: trade,
          },
        ]}
      />
      {records?.address ? <AddressAnswer records={records.address} /> : null}
      {records?.trade ? <TradeAnswer records={records.trade} /> : null}
    </IndexPage>
  );
}
