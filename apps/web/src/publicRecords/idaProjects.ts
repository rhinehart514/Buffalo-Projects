import { z } from "zod";

import type { IdaProjectReport } from "./schema";
import { cleanText, socrataText, sourceDay } from "./socrataRow";
import { IDA_PROJECTS, socrataRecordUrl, WNY_IDA_AUTHORITIES } from "./sources";

/** The IDA project fields this module reads, as the API sends them. */
export const IdaProjectRowSchema = z.object({
  authority_name: socrataText,
  fiscal_year_end_date: socrataText,
  project_code: socrataText,
  project_name: socrataText,
  project_type: socrataText,
  project_purpose: socrataText,
  applicant_name: socrataText,
  project_city: socrataText,
  date_project_approved: socrataText,
  of_ftes_before_ida_status: socrataText,
  original_estimate_of_jobs_to_be_created: socrataText,
  original_estimate_of_jobs_to_be_retained: socrataText,
  current_of_ftes: socrataText,
});
export type IdaProjectRow = z.output<typeof IdaProjectRowSchema>;

/**
 * A reported figure exactly as the IDA wrote it (some report fractions of a
 * job), or null where the report leaves it blank or invalid. Never rounded.
 */
function reportedCount(field: string | undefined): number | null {
  const value = cleanText(field);
  if (value === null) {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export type NormalizedIdaProject = Omit<IdaProjectReport, "ledger">;

export type IdaRowOutcome =
  | { kind: "record"; record: NormalizedIdaProject }
  | { kind: "outside-wny"; authority: string | null }
  | { kind: "unreadable"; reason: string };

/**
 * One IDA project row, as the IDA reported it to the Authorities Budget
 * Office for one fiscal year. Job figures are the IDA's own: the applicant's
 * original estimates and the current head count it reported. They are kept
 * as stated and never adjusted.
 */
export function normalizeIdaRow(
  row: IdaProjectRow,
  retrievedAt: string,
): IdaRowOutcome {
  const authority = cleanText(row.authority_name);
  const county = authority ? WNY_IDA_AUTHORITIES.get(authority) : undefined;
  if (!authority || !county) {
    return { kind: "outside-wny", authority };
  }
  const projectCode = cleanText(row.project_code);
  if (!projectCode) {
    return {
      kind: "unreadable",
      reason: `${authority} row has no project code`,
    };
  }
  const fiscalYearEnd = sourceDay(cleanText(row.fiscal_year_end_date));
  if (!fiscalYearEnd) {
    return { kind: "unreadable", reason: `${projectCode} has no fiscal year` };
  }
  return {
    kind: "record",
    record: {
      id: `nys-abo-ida:${authority}:${projectCode}`,
      authority,
      county,
      fiscalYearEnd,
      projectCode,
      projectName: cleanText(row.project_name) ?? "",
      projectType: cleanText(row.project_type),
      projectPurpose: cleanText(row.project_purpose),
      applicantName: cleanText(row.applicant_name),
      projectCity: cleanText(row.project_city),
      approvedDate: sourceDay(cleanText(row.date_project_approved)),
      ftesBefore: reportedCount(row.of_ftes_before_ida_status),
      jobsToBeCreatedEstimate: reportedCount(
        row.original_estimate_of_jobs_to_be_created,
      ),
      jobsToBeRetainedEstimate: reportedCount(
        row.original_estimate_of_jobs_to_be_retained,
      ),
      currentFtes: reportedCount(row.current_of_ftes),
      provenance: {
        datasetId: IDA_PROJECTS.id,
        recordId: `${authority}|${projectCode}|${fiscalYearEnd}`,
        retrievedAt,
        sourceUrl: socrataRecordUrl(IDA_PROJECTS.id, {
          authority_name: authority,
          project_code: projectCode,
          fiscal_year_end_date: `${fiscalYearEnd}T00:00:00.000`,
        }),
      },
    },
  };
}

/**
 * Each authority's most recent fiscal year only. The dataset keeps eight
 * years; one project appears once a year, and only the latest report says
 * what the IDA currently reports.
 */
export function latestReportPerAuthority(
  records: readonly NormalizedIdaProject[],
): NormalizedIdaProject[] {
  const latest = new Map<string, string>();
  for (const record of records) {
    const known = latest.get(record.authority);
    if (!known || record.fiscalYearEnd > known) {
      latest.set(record.authority, record.fiscalYearEnd);
    }
  }
  return records.filter(
    (record) => latest.get(record.authority) === record.fiscalYearEnd,
  );
}
