import { createHmac, randomBytes } from "node:crypto";

import {
  JOB_REPORTS_COLLECTION,
  JobReportRecordSchema,
  type JobReportRecord,
} from "./schema";

/** The Firestore surface the store needs; injected so tests never touch a database. */
export interface JobReportDatabase {
  add: (record: JobReportRecord) => Promise<void>;
  listSince: (
    since: string,
    limit: number,
  ) => Promise<Array<{ id: string; data: unknown }>>;
}

export const JOB_REPORT_READ_LIMIT = 1_000;

let processSalt: string | null = null;

/**
 * The key for reporter hashes. `JOB_REPORT_IP_SALT` keeps hashes comparable
 * across instances and deploys. Without it each server process uses its own
 * random key, so hashes still never reveal an address but only group repeat
 * reports within one process.
 */
export function jobReportSalt(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const configured = env["JOB_REPORT_IP_SALT"]?.trim();
  if (configured) {
    return configured;
  }
  processSalt ??= randomBytes(32).toString("base64url");
  return processSalt;
}

/** A keyed SHA-256 of the client's rate-limit bucket. The raw address is never stored. */
export function hashReporter(identifier: string, salt: string): string {
  return createHmac("sha256", salt)
    .update(`job-report:${identifier}`)
    .digest("hex");
}

export function createJobReportStore(database: JobReportDatabase) {
  return {
    async save(record: JobReportRecord): Promise<void> {
      await database.add(JobReportRecordSchema.parse(record));
    },
    /** Reports created at or after `since`, newest first, skipping malformed documents. */
    async listSince(
      since: string,
      limit = JOB_REPORT_READ_LIMIT,
    ): Promise<{
      reports: Array<JobReportRecord & { id: string }>;
      truncated: boolean;
    }> {
      const rows = await database.listSince(since, limit);
      const reports = rows.flatMap(({ id, data }) => {
        const parsed = JobReportRecordSchema.safeParse(data);
        return parsed.success ? [{ ...parsed.data, id }] : [];
      });
      return { reports, truncated: rows.length >= limit };
    },
  };
}

export type JobReportStore = ReturnType<typeof createJobReportStore>;

export { JOB_REPORTS_COLLECTION };
