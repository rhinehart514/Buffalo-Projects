import { z } from "zod";

import { businessName } from "./businessName";
import { editDistance, titled } from "./city/address";
import type {
  IdaProjectReport,
  LiquorLicenseApplication,
  PublicRecordsSnapshot,
} from "./schema";
import {
  IDA_PROJECTS,
  SLA_PENDING_LICENSES,
  socrataRecordUrl,
  WNY_COUNTIES,
} from "./sources";

import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { matchesWords } from "@/lib/wordMatch";
import { dayNumber, formatBuffaloDate, todayIso } from "@/time/buffaloDate";

/**
 * The same records `counts.ts` counts, one line each and by name: who applied
 * for a liquor license, and which projects a development agency approved.
 */

/** The gate. Nothing sets it but Jacob. Off, only the counts publish. */
export function namedPublicRecordsOpen(): boolean {
  return process.env["PUBLIC_RECORDS_NAMED_OPEN"] === "1";
}

export const FILINGS_PATH = "/data/filings";
export const FILINGS_TOOL = "search_business_filings";

export const FILING_KINDS = ["liquor_license", "agency_project"] as const;
export type FilingKind = (typeof FILING_KINDS)[number];

/** A pending list read longer ago than this has probably moved on. */
const STALE_DAYS = 7;

export const filingSchema = z.object({
  kind: z.enum(FILING_KINDS),
  record: z
    .string()
    .describe(
      "What the record says happened. Applying for a license or being approved for a tax break is not opening",
    ),
  name: z.string(),
  otherNames: z.array(z.string()),
  about: z
    .string()
    .nullable()
    .describe("The license or project type, as the source writes it"),
  address: z.string().nullable(),
  town: z.string().nullable(),
  zip: z.string().nullable(),
  county: z.enum(WNY_COUNTIES),
  date: z.iso
    .date()
    .nullable()
    .describe(
      "The day the Liquor Authority received the application, or the agency approved the project",
    ),
  status: z
    .string()
    .nullable()
    .describe("The Liquor Authority's status on the day it was read"),
  recordUrl: z.url().describe("This record at the source"),
});
export type Filing = z.infer<typeof filingSchema>;

const filingSourceSchema = z.object({
  kind: z.enum(FILING_KINDS),
  name: z.string(),
  publisher: z.string(),
  url: z.url(),
  readAt: z.iso.datetime().describe("When this copy was read"),
  updatedAt: z.iso
    .datetime()
    .nullable()
    .describe("When the publisher had last changed it"),
  note: z.string(),
});

export const filingsSchema = z.object({
  coverage: z.object({
    area: z.literal("Western New York"),
    sources: z.array(filingSourceSchema),
    page: z.url(),
    license: z.string(),
    note: z.string(),
  }),
  message: z.string(),
  total: z.number().int(),
  namesWithheld: z
    .number()
    .int()
    .describe(
      "Records that matched, left out because the name on them may be a person's",
    ),
  filings: z.array(filingSchema).describe("Newest first"),
});
export type Filings = z.infer<typeof filingsSchema>;

export interface FilingsQuery {
  near?: string | undefined;
  query?: string | undefined;
  kind?: FilingKind | undefined;
  since?: string | undefined;
  limit: number;
}

type Draft = Omit<Filing, "name"> & { name: string | null };

/** "IntakeComplete" as "Intake complete". */
function spaced(status: string): string | null {
  const words = status.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2").trim();
  return words
    ? `${words.charAt(0)}${words.slice(1).toLocaleLowerCase("en-US")}`
    : null;
}

/** The business names among `written`, once each, first one first. */
function shownNames(written: readonly (string | null)[]): string[] {
  const names = written.flatMap((name) => businessName(name) ?? []);
  return names.filter(
    (name, index) =>
      names.findIndex((other) => other.toLowerCase() === name.toLowerCase()) ===
      index,
  );
}

/** Columns safe to link: a name column holding anything withheld stays out. */
function linkColumns(
  columns: readonly string[],
  names: Readonly<Record<string, string | null>>,
): string {
  return [
    ...columns,
    ...Object.entries(names).flatMap(([column, written]) =>
      written && businessName(written) === written ? [column] : [],
    ),
  ].join(",");
}

function liquorFiling(record: LiquorLicenseApplication): Draft {
  const [name = null, ...otherNames] = shownNames([
    record.dba,
    record.legalName,
  ]);
  return {
    kind: "liquor_license",
    record: "Applied for a liquor license",
    name,
    otherNames,
    about: record.description,
    address: record.address || null,
    town: record.city || null,
    zip: record.zip,
    county: record.county,
    date: record.receivedDate,
    status: spaced(record.status),
    recordUrl: socrataRecordUrl(SLA_PENDING_LICENSES.id, {
      application_id: record.applicationId,
      $select: linkColumns(
        [
          "application_id",
          "premises_county",
          "description",
          "actual_address_of_premises",
          "city",
          "zip_code",
          "received_date",
          "status",
        ],
        { legalname: record.legalName, dba: record.dba },
      ),
    }),
  };
}

function agencyFiling(record: IdaProjectReport): Draft {
  const [name = null, ...otherNames] = shownNames([
    record.projectName,
    record.applicantName,
  ]);
  return {
    kind: "agency_project",
    record: record.approvedDate
      ? `Project approved by ${record.authority}`
      : `Project reported by ${record.authority}`,
    name,
    otherNames,
    about:
      [record.projectPurpose, record.projectType].filter(Boolean).join(", ") ||
      null,
    address: null,
    town: record.projectCity && titled(record.projectCity),
    zip: null,
    county: record.county,
    date: record.approvedDate,
    status: null,
    recordUrl: socrataRecordUrl(IDA_PROJECTS.id, {
      authority_name: record.authority,
      project_code: record.projectCode,
      fiscal_year_end_date: `${record.fiscalYearEnd}T00:00:00.000`,
      $select: linkColumns(
        [
          "authority_name",
          "project_code",
          "fiscal_year_end_date",
          "project_type",
          "project_purpose",
          "project_city",
          "date_project_approved",
        ],
        {
          project_name: record.projectName,
          applicant_name: record.applicantName,
        },
      ),
    }),
  };
}

function readNote(kind: FilingKind, readAt: string, today: string): string {
  const read = `Read ${formatBuffaloDate(readAt)}.`;
  if (kind === "agency_project") {
    return `${read} Agencies report once a year, so the newest projects here are one to two years old.`;
  }
  const days = dayNumber(today) - dayNumber(todayIso(new Date(readAt)));
  return days > STALE_DAYS
    ? `${read} That is ${days} days ago: newer applications are missing, and some of these may have been decided since.`
    : `${read} An application leaves this list once the state decides it.`;
}

const STATE = "NY New York WNY Western";

function inTown(filing: Draft, near: string): boolean {
  return matchesWords(
    [filing.town, filing.zip, `${filing.county} County`, STATE],
    near,
  );
}

/**
 * The records near a place: its town, ZIP code or county, else a street, else
 * the town a misspelling is closest to. "Buffalo" is the city, not Buffalo St.
 */
function nearPlace(
  drafts: readonly Draft[],
  near: string,
): { found: readonly Draft[]; readAs: string | null } {
  const towns = drafts.filter((filing) => inTown(filing, near));
  if (towns.length) {
    return { found: towns, readAs: null };
  }
  const streets = drafts.filter((filing) =>
    matchesWords([filing.address, filing.town, filing.zip, STATE], near),
  );
  if (streets.length) {
    return { found: streets, readAs: null };
  }
  const typed = near
    .toLowerCase()
    .replace(/[,\s]+(?:ny|new york)\s*$/u, "")
    .trim();
  const [closest] = [
    ...new Set([...drafts.flatMap(({ town }) => town ?? []), ...WNY_COUNTIES]),
  ]
    .map((place) => ({
      place,
      away: editDistance(typed, place.toLowerCase()),
    }))
    .filter(({ away }) => typed.length > 4 && away <= 2)
    .sort((a, b) => a.away - b.away);
  return closest
    ? {
        found: drafts.filter((filing) => inTown(filing, closest.place)),
        readAs: closest.place,
      }
    : { found: [], readAs: null };
}

/** Filters over what is shown, so a withheld name can't be found by searching for it. */
export function searchFilings(
  snapshot: PublicRecordsSnapshot,
  { near, query, kind, since, limit }: FilingsQuery,
  optedOut: (name: string) => boolean,
  now: Date = new Date(),
): Filings {
  const { liquorLicenses, idaProjects } = snapshot;
  const out = (names: readonly (string | null)[]) =>
    names.some((name) => name !== null && optedOut(name));
  const all = [
    ...(kind === "agency_project" ? [] : liquorLicenses.records)
      .filter(
        ({ ledger, legalName, dba }) =>
          ledger.leftListAt === null && !out([legalName, dba]),
      )
      .map(liquorFiling),
    ...(kind === "liquor_license" ? [] : idaProjects.records)
      .filter(
        ({ ledger, projectName, applicantName }) =>
          ledger.leftListAt === null && !out([projectName, applicantName]),
      )
      .map(agencyFiling),
  ].filter(
    (filing) =>
      !out([filing.name, ...filing.otherNames]) &&
      (!since || (filing.date ?? "") >= since) &&
      (!query ||
        matchesWords([filing.name, ...filing.otherNames, filing.about], query)),
  );
  const { found: drafts, readAs } = near
    ? nearPlace(all, near)
    : { found: all, readAs: null };
  const named = drafts
    .flatMap(({ name, ...filing }) => (name ? [{ ...filing, name }] : []))
    .sort(
      (a, b) =>
        (b.date ?? "").localeCompare(a.date ?? "") ||
        a.name.localeCompare(b.name),
    );
  const today = todayIso(now);
  const sources = [
    { kind: "liquor_license" as const, dataset: liquorLicenses.dataset },
    { kind: "agency_project" as const, dataset: idaProjects.dataset },
  ].filter((source) => !kind || source.kind === kind);
  return {
    coverage: {
      area: "Western New York",
      sources: sources.map((source) => ({
        kind: source.kind,
        name: source.dataset.name,
        publisher: source.dataset.publisher,
        url: source.dataset.url,
        readAt: source.dataset.retrievedAt,
        updatedAt: source.dataset.rowsUpdatedAt,
        note: readNote(source.kind, source.dataset.retrievedAt, today),
      })),
      page: `${PUBLIC_SITE_URL}${FILINGS_PATH}`,
      license:
        "New York State open data terms: https://data.ny.gov/download/77gx-ii52/application/pdf",
      note: "An application or an approval is not an opening: some are refused, dropped or never built. People's names are left out.",
    },
    message: named.length
      ? `${readAs ? `Read as ${readAs}. ` : ""}Newest first, each as its record states it.`
      : "No record matched. Try a town, ZIP code or county in Western New York, or fewer words.",
    total: named.length,
    namesWithheld: drafts.length - named.length,
    filings: named.slice(0, limit),
  };
}
