import { cn } from "@/lib/utils";
import {
  PUBLIC_RECORD_MEASURES,
  PUBLIC_RECORDS_CSV_PATH,
  type PublicRecordCounts,
} from "@/publicRecords/counts";
import { IDA_PROJECTS, SLA_PENDING_LICENSES } from "@/publicRecords/sources";
import { formatBuffaloDate } from "@/time/buffaloDate";

function number(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

function shortDay(day: string): string {
  return formatBuffaloDate(day, { year: undefined, month: "short" });
}

const prose = "text-[15px] leading-7 text-[var(--bp-text-muted)]";
const strong = "font-medium text-[var(--bp-text)]";
const link = "underline underline-offset-4";

/**
 * Region-level counts of public records that come before job postings. Only
 * counts: no business is named, and nothing is said about anyone's hiring.
 */
export function PublicRecordsSection({
  counts,
}: {
  counts: PublicRecordCounts;
}) {
  const { liquor, ida } = counts;
  const { region, window } = liquor;
  const counties = liquor.counties.filter((county) => county.pending > 0);
  return (
    <section aria-labelledby="opening-soon">
      <h2
        id="opening-soon"
        className="scroll-mt-24 text-[20px] font-semibold tracking-[-0.02em] text-[var(--bp-text)]"
      >
        Opening soon: public records
      </h2>
      <p className="mt-1 text-[13px] leading-5 text-[var(--bp-text-muted)]">
        Filings that come before a place opens or grows, counted for the region.
        These are counts of public records, not of jobs or openings.
      </p>
      <div className={cn("mt-3 space-y-5", prose)}>
        <p>
          <span className={strong}>
            {number(region.receivedOnPremises)} new on-premises liquor license
            applications in Western New York in the last 30 days.
          </span>{" "}
          The NYS Liquor Authority received {number(region.received)} license
          applications for WNY premises from {shortDay(window.start)} to{" "}
          {shortDay(window.end)}; {number(region.receivedOnPremises)} are to
          serve alcohol on site, at a restaurant, bar, hotel, club, caterer or
          venue. {number(region.pending)} applications are pending,{" "}
          {number(region.pendingOnPremises)} of them on-premises.
        </p>
        {ida.approvalYear !== null && ida.region.projectsReported > 0 ? (
          <p>
            <span className={strong}>
              {number(ida.region.projectsApproved)} projects approved by WNY
              industrial development agencies in {ida.approvalYear}
            </span>
            , with original estimates of{" "}
            {number(ida.region.jobsToBeCreatedEstimate)} jobs to be created, as
            the IDAs reported them to the state Authorities Budget Office. The
            state does not verify those estimates, and its latest year is{" "}
            {ida.approvalYear}: this record runs one to two years behind.
          </p>
        ) : null}
      </div>
      {counties.length > 0 ? (
        <>
          <p className="mt-3 text-[12px] text-[var(--bp-text-muted)] sm:hidden">
            Scroll the table sideways for every column.
          </p>
          <div
            className="mt-2 max-w-full overflow-x-auto rounded-xl border border-[var(--bp-border)] bg-[var(--bp-surface)] sm:mt-4"
            role="region"
            aria-label="Liquor license applications table"
          >
            <table className="w-full min-w-120 border-collapse text-[13px] leading-5">
              <caption className="sr-only">
                Pending liquor license applications and applications received in
                the last 30 days, by county
              </caption>
              <thead>
                <tr className="border-b border-[var(--bp-border)] text-left font-mono text-[11px] text-[var(--bp-text-muted)]">
                  <th scope="col" className="px-3 py-2 font-normal">
                    County
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">
                    Pending
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">
                    On-premises
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">
                    Received, 30 days
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-normal">
                    On-premises, 30 days
                  </th>
                </tr>
              </thead>
              <tbody>
                {counties.map((county) => (
                  <tr
                    key={county.geography}
                    className="border-b border-[var(--bp-border-soft)] last:border-b-0"
                  >
                    <th
                      scope="row"
                      className="px-3 py-2 text-left font-normal text-[var(--bp-text)]"
                    >
                      {county.geography}
                    </th>
                    <td className="px-3 py-2 text-right tabular-nums text-[var(--bp-text)]">
                      {number(county.pending)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-[var(--bp-text-muted)]">
                      {number(county.pendingOnPremises)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-[var(--bp-text)]">
                      {number(county.received)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-[var(--bp-text-muted)]">
                      {number(county.receivedOnPremises)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
      <ul className={cn("mt-5 list-disc space-y-3 pl-5", prose)}>
        <li>
          A license application says a place applied to sell or serve alcohol,
          and nothing about jobs or staff. We publish counts only, with no
          business named.
        </li>
        <li>
          On-premises groups the license descriptions the Authority publishes
          (restaurant, bar, hotel, club, caterer, venue). The grouping is ours;
          a description we have not reviewed is never counted as on-premises.
        </li>
        <li>
          Received counts include every application seen on the pending list,
          even ones decided or withdrawn since. Our reads of the list start{" "}
          {formatBuffaloDate(liquor.ledgerSince)}; counts of applications by the
          day they first appeared start once those reads cover 30 days.
        </li>
      </ul>
      <p className="mt-4 text-[13px] leading-5 text-[var(--bp-text-muted)]">
        <a
          className={cn("font-mono text-[var(--bp-signal-ink)]", link)}
          href={PUBLIC_RECORDS_CSV_PATH}
          download
        >
          public-records.csv
        </a>{" "}
        has one row per county, measure and period, with the measures below.
        Read {formatBuffaloDate(liquor.retrievedAt)} from{" "}
        <a className={link} href={SLA_PENDING_LICENSES.url}>
          {SLA_PENDING_LICENSES.publisher}, {SLA_PENDING_LICENSES.name}
        </a>{" "}
        (updated daily) and{" "}
        <a className={link} href={IDA_PROJECTS.url}>
          {IDA_PROJECTS.publisher}, {IDA_PROJECTS.name}
        </a>{" "}
        (updated yearly), on data.ny.gov.
      </p>
      <table className="mt-3 w-full border-collapse text-[13px] leading-5">
        <caption className="sr-only">public-records.csv measures</caption>
        <tbody>
          {Object.entries(PUBLIC_RECORD_MEASURES).map(([measure, meaning]) => (
            <tr
              key={measure}
              className="border-b border-[var(--bp-border-soft)] align-top"
            >
              <th
                scope="row"
                className="w-[40%] break-all py-1.5 pr-4 text-left font-mono text-[12.5px] font-normal text-[var(--bp-text)] sm:w-[34%]"
              >
                {measure}
              </th>
              <td className="py-1.5 text-[var(--bp-text-muted)]">{meaning}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
