import { z } from "zod";

import { WNY_COUNTIES } from "./sources";

/**
 * The public-records snapshot (`src/data/public-records.json`): Western New
 * York records that show a place getting ready to open or grow before any job
 * is posted, each kept exactly as its source states it, with where and when
 * it was read, and a first-seen ledger so new filings by day form a series.
 *
 * Nothing here is a job, a hiring plan or an estimate. A record says what the
 * public record says; the counts built on it say how many records, never how
 * many jobs.
 */

const day = z.iso.date();
const instant = z.iso.datetime();
const county = z.enum(WNY_COUNTIES);

/** Where one record came from, enough for anyone to read it again. */
export const ProvenanceSchema = z.strictObject({
  datasetId: z.string().min(1),
  /** The source's own key for the record. */
  recordId: z.string().min(1),
  /** When this run read it. */
  retrievedAt: instant,
  /** An API address that returns this record from the source. */
  sourceUrl: z.url(),
});
export type Provenance = z.infer<typeof ProvenanceSchema>;

/**
 * When Buffalo Projects first and last saw a record in the source, and when
 * it stopped appearing there. Leaving a pending list means the source no
 * longer lists it as pending (decided, withdrawn or corrected); the source
 * does not say which, so neither does this.
 */
export const LedgerFieldsSchema = z.strictObject({
  firstSeenAt: instant,
  lastSeenAt: instant,
  leftListAt: instant.nullable(),
});
export type LedgerFields = z.infer<typeof LedgerFieldsSchema>;

/**
 * How the SLA's own license description groups. The grouping is ours, made
 * only from the description the SLA publishes (see `premisesKind`).
 */
export const PremisesKindSchema = z.enum([
  "on-premises",
  "off-premises",
  "maker-or-wholesale",
  "other",
]);
export type PremisesKind = z.infer<typeof PremisesKindSchema>;

export const LiquorLicenseApplicationSchema = z.strictObject({
  /** `nys-sla:<application id>` */
  id: z.string().min(1),
  applicationId: z.string().min(1),
  county,
  licenseType: z.string(),
  licenseClass: z.string(),
  /** The SLA's description of the license, e.g. "Restaurant". */
  description: z.string().min(1),
  premises: PremisesKindSchema,
  legalName: z.string(),
  dba: z.string().nullable(),
  address: z.string(),
  city: z.string(),
  zip: z.string().nullable(),
  /** The day the SLA received the application. */
  receivedDate: day,
  /** The SLA's status, e.g. "Under Review". */
  status: z.string(),
  provenance: ProvenanceSchema,
  ledger: LedgerFieldsSchema,
});
export type LiquorLicenseApplication = z.infer<
  typeof LiquorLicenseApplicationSchema
>;

/** IDAs report full-time equivalents, so a figure can be fractional. */
const reported = z.number().nonnegative();

export const IdaProjectReportSchema = z.strictObject({
  /** `nys-abo-ida:<authority>:<project code>` */
  id: z.string().min(1),
  authority: z.string().min(1),
  county,
  /** The fiscal year this report covers, as its end date. */
  fiscalYearEnd: day,
  projectCode: z.string().min(1),
  projectName: z.string(),
  projectType: z.string().nullable(),
  projectPurpose: z.string().nullable(),
  applicantName: z.string().nullable(),
  projectCity: z.string().nullable(),
  approvedDate: day.nullable(),
  /** As reported by the IDA. Null where the report leaves it blank. */
  ftesBefore: reported.nullable(),
  jobsToBeCreatedEstimate: reported.nullable(),
  jobsToBeRetainedEstimate: reported.nullable(),
  currentFtes: reported.nullable(),
  provenance: ProvenanceSchema,
  ledger: LedgerFieldsSchema,
});
export type IdaProjectReport = z.infer<typeof IdaProjectReportSchema>;

export const DatasetReadSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  publisher: z.string().min(1),
  url: z.url(),
  cadence: z.string().min(1),
  /** When the publisher last changed the rows, from the dataset's metadata. */
  rowsUpdatedAt: instant.nullable(),
  /** The last successful read. */
  retrievedAt: instant,
  /** The first read folded into this ledger; first-seen dates start here. */
  ledgerSince: instant,
});
export type DatasetRead = z.infer<typeof DatasetReadSchema>;

export const PublicRecordsSnapshotSchema = z.strictObject({
  schemaVersion: z.literal(1),
  generatedAt: instant,
  liquorLicenses: z.strictObject({
    dataset: DatasetReadSchema,
    records: z.array(LiquorLicenseApplicationSchema),
  }),
  idaProjects: z.strictObject({
    dataset: DatasetReadSchema,
    records: z.array(IdaProjectReportSchema),
  }),
});
export type PublicRecordsSnapshot = z.infer<typeof PublicRecordsSnapshotSchema>;
