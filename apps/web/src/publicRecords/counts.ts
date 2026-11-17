import type { PublicRecordsSnapshot } from "./schema";
import {
  IDA_PROJECTS,
  SLA_PENDING_LICENSES,
  WNY_COUNTIES,
  type WnyCounty,
} from "./sources";

import { csvCell } from "@/lib/csvCell";
import { addDays, todayIso } from "@/time/buffaloDate";

/**
 * Region-level counts of public records, the only thing this module
 * publishes. Each one counts records, never jobs, and says how: see
 * `PUBLIC_RECORD_MEASURES`. No per-business line leaves this module.
 */

export const PUBLIC_RECORDS_CSV_PATH = "/data/jobs/public-records.csv";
export const WINDOW_DAYS = 30;
export const SERIES_DAYS = 90;

export type Geography = WnyCounty | "Western New York";

export interface LiquorCounts {
  geography: Geography;
  /** Applications the SLA lists as pending on the latest read. */
  pending: number;
  pendingOnPremises: number;
  /** Applications the SLA received in the window. */
  received: number;
  receivedOnPremises: number;
  /** On-premises applications that first appeared on the list in the window; null until the ledger covers it. */
  firstSeenOnPremises: number | null;
}

export interface IdaCounts {
  geography: Geography;
  authorities: string[];
  /** Projects in each authority's latest annual report. */
  projectsReported: number;
  /** Of those, projects the IDA approved in `approvalYear`. */
  projectsApproved: number;
  /** The applicants' original estimates of jobs to be created, summed over those approvals, as the IDAs reported them. */
  jobsToBeCreatedEstimate: number;
}

export interface DayCount {
  day: string;
  all: number;
  onPremises: number;
}

export interface PublicRecordCounts {
  asOf: string;
  liquor: {
    retrievedAt: string;
    rowsUpdatedAt: string | null;
    ledgerSince: string;
    window: { start: string; end: string };
    region: LiquorCounts;
    counties: LiquorCounts[];
    /** Applications by the day the SLA received them, oldest first. */
    receivedByDay: DayCount[];
  };
  ida: {
    retrievedAt: string;
    rowsUpdatedAt: string | null;
    /** The fiscal years the latest reports cover, by end date. */
    fiscalYearEnds: string[];
    approvalYear: number | null;
    region: IdaCounts;
    counties: IdaCounts[];
  };
}

function inWindow(day: string, start: string, end: string): boolean {
  return day >= start && day <= end;
}

export function publicRecordCounts(
  snapshot: PublicRecordsSnapshot,
): PublicRecordCounts {
  const { liquorLicenses, idaProjects } = snapshot;
  const asOf = todayIso(new Date(liquorLicenses.dataset.retrievedAt));
  const start = addDays(asOf, -(WINDOW_DAYS - 1));
  const ledgerDay = todayIso(new Date(liquorLicenses.dataset.ledgerSince));
  // First-seen counts mean something only once the ledger was running
  // before the window opened; before that, every pending record is "new".
  const ledgerCoversWindow = ledgerDay < start;

  const liquorFor = (geography: Geography): LiquorCounts => {
    const records = liquorLicenses.records.filter(
      (record) =>
        geography === "Western New York" || record.county === geography,
    );
    const pending = records.filter(
      (record) => record.ledger.leftListAt === null,
    );
    const received = records.filter((record) =>
      inWindow(record.receivedDate, start, asOf),
    );
    const onPremises = (list: typeof records) =>
      list.filter((record) => record.premises === "on-premises").length;
    return {
      geography,
      pending: pending.length,
      pendingOnPremises: onPremises(pending),
      received: received.length,
      receivedOnPremises: onPremises(received),
      firstSeenOnPremises: ledgerCoversWindow
        ? onPremises(
            records.filter((record) =>
              inWindow(
                todayIso(new Date(record.ledger.firstSeenAt)),
                start,
                asOf,
              ),
            ),
          )
        : null,
    };
  };

  const seriesStart = addDays(asOf, -(SERIES_DAYS - 1));
  const byDay = new Map<string, DayCount>();
  for (let day = seriesStart; day <= asOf; day = addDays(day, 1)) {
    byDay.set(day, { day, all: 0, onPremises: 0 });
  }
  for (const record of liquorLicenses.records) {
    const entry = byDay.get(record.receivedDate);
    if (entry) {
      entry.all += 1;
      entry.onPremises += record.premises === "on-premises" ? 1 : 0;
    }
  }

  const listedIda = idaProjects.records.filter(
    (record) => record.ledger.leftListAt === null,
  );
  const fiscalYearEnds = [
    ...new Set(listedIda.map((record) => record.fiscalYearEnd)),
  ].sort();
  const latest = fiscalYearEnds.at(-1);
  const approvalYear = latest ? Number(latest.slice(0, 4)) : null;
  const idaFor = (geography: Geography): IdaCounts => {
    const records = listedIda.filter(
      (record) =>
        geography === "Western New York" || record.county === geography,
    );
    const approved = records.filter(
      (record) =>
        approvalYear !== null &&
        record.approvedDate?.startsWith(`${approvalYear}-`),
    );
    return {
      geography,
      authorities: [
        ...new Set(records.map((record) => record.authority)),
      ].sort(),
      projectsReported: records.length,
      projectsApproved: approved.length,
      jobsToBeCreatedEstimate: approved.reduce(
        (sum, record) => sum + (record.jobsToBeCreatedEstimate ?? 0),
        0,
      ),
    };
  };

  return {
    asOf,
    liquor: {
      retrievedAt: liquorLicenses.dataset.retrievedAt,
      rowsUpdatedAt: liquorLicenses.dataset.rowsUpdatedAt,
      ledgerSince: liquorLicenses.dataset.ledgerSince,
      window: { start, end: asOf },
      region: liquorFor("Western New York"),
      counties: WNY_COUNTIES.map(liquorFor),
      receivedByDay: [...byDay.values()],
    },
    ida: {
      retrievedAt: idaProjects.dataset.retrievedAt,
      rowsUpdatedAt: idaProjects.dataset.rowsUpdatedAt,
      fiscalYearEnds,
      approvalYear,
      region: idaFor("Western New York"),
      counties: WNY_COUNTIES.map(idaFor),
    },
  };
}

/** What each measure in the file counts, and how. Shown on /data/jobs. */
export const PUBLIC_RECORD_MEASURES = {
  sla_pending_applications:
    "License applications the NYS Liquor Authority lists as pending for premises in the county on the read date.",
  sla_pending_on_premises_applications:
    "Of those, applications for a license to serve alcohol at the place (restaurants, bars, hotels, clubs, caterers, venues), grouped by the SLA's license description.",
  sla_applications_received:
    "Applications the SLA received in the period, counted from every application seen on its pending list, including ones since decided or withdrawn.",
  sla_on_premises_applications_received:
    "Of those, on-premises applications. The daily rows give the same count for one day.",
  sla_on_premises_applications_first_seen:
    "On-premises applications that first appeared on the pending list in the period, from Buffalo Projects' daily reads. Published once the reads cover the whole period.",
  ida_projects_reported:
    "Projects in each IDA's latest annual report to the NYS Authorities Budget Office. The reports' fiscal years end between period_start and period_end.",
  ida_projects_approved:
    "Of those, projects the IDA approved during the period.",
  ida_jobs_to_be_created_original_estimate:
    "The applicants' original estimates of jobs to be created, summed over the projects approved in the period, as the IDAs reported them. Not verified, and not openings.",
} as const;

export type PublicRecordMeasure = keyof typeof PUBLIC_RECORD_MEASURES;

export const PUBLIC_RECORDS_CSV_HEADINGS = [
  "as_of",
  "geography",
  "measure",
  "value",
  "period_start",
  "period_end",
  "source_dataset",
  "source_url",
] as const;

/**
 * The counts as one long CSV: a row per geography, measure and period. The
 * file has no per-business rows.
 */
export function publicRecordsCsv(counts: PublicRecordCounts): string {
  const rows: Array<Array<string | number>> = [];
  const sla = (
    geography: Geography,
    measure: PublicRecordMeasure,
    value: number,
    periodStart: string,
    periodEnd: string,
  ) =>
    rows.push([
      counts.asOf,
      geography,
      measure,
      value,
      periodStart,
      periodEnd,
      SLA_PENDING_LICENSES.id,
      SLA_PENDING_LICENSES.url,
    ]);
  const { window } = counts.liquor;
  for (const entry of [counts.liquor.region, ...counts.liquor.counties]) {
    sla(
      entry.geography,
      "sla_pending_applications",
      entry.pending,
      counts.asOf,
      counts.asOf,
    );
    sla(
      entry.geography,
      "sla_pending_on_premises_applications",
      entry.pendingOnPremises,
      counts.asOf,
      counts.asOf,
    );
    sla(
      entry.geography,
      "sla_applications_received",
      entry.received,
      window.start,
      window.end,
    );
    sla(
      entry.geography,
      "sla_on_premises_applications_received",
      entry.receivedOnPremises,
      window.start,
      window.end,
    );
    if (entry.firstSeenOnPremises !== null) {
      sla(
        entry.geography,
        "sla_on_premises_applications_first_seen",
        entry.firstSeenOnPremises,
        window.start,
        window.end,
      );
    }
  }
  for (const day of counts.liquor.receivedByDay) {
    sla(
      "Western New York",
      "sla_on_premises_applications_received",
      day.onPremises,
      day.day,
      day.day,
    );
  }
  const { approvalYear, fiscalYearEnds } = counts.ida;
  const fiscalYearEnd = fiscalYearEnds.at(-1);
  if (approvalYear !== null && fiscalYearEnd) {
    for (const entry of [counts.ida.region, ...counts.ida.counties]) {
      if (entry.projectsReported === 0) {
        continue;
      }
      const ida = (
        measure: PublicRecordMeasure,
        value: number,
        periodStart: string,
        periodEnd: string,
      ) =>
        rows.push([
          counts.asOf,
          entry.geography,
          measure,
          value,
          periodStart,
          periodEnd,
          IDA_PROJECTS.id,
          IDA_PROJECTS.url,
        ]);
      ida(
        "ida_projects_reported",
        entry.projectsReported,
        fiscalYearEnds[0]!,
        fiscalYearEnd,
      );
      ida(
        "ida_projects_approved",
        entry.projectsApproved,
        `${approvalYear}-01-01`,
        `${approvalYear}-12-31`,
      );
      ida(
        "ida_jobs_to_be_created_original_estimate",
        entry.jobsToBeCreatedEstimate,
        `${approvalYear}-01-01`,
        `${approvalYear}-12-31`,
      );
    }
  }
  const lines = [PUBLIC_RECORDS_CSV_HEADINGS, ...rows].map((row) =>
    row.map(csvCell).join(","),
  );
  return `${lines.join("\n")}\n`;
}
