import type { z } from "zod";

import {
  IdaProjectRowSchema,
  latestReportPerAuthority,
  normalizeIdaRow,
  type IdaProjectRow,
  type NormalizedIdaProject,
} from "./idaProjects";
import {
  advanceRecordLedger,
  implausibleRead,
  type LedgerRecord,
} from "./ledger";
import {
  normalizeLiquorRow,
  SlaPendingRowSchema,
  type NormalizedLiquorLicense,
  type SlaPendingRow,
} from "./liquorLicenses";
import {
  PublicRecordsSnapshotSchema,
  type DatasetRead,
  type PublicRecordsSnapshot,
} from "./schema";
import type { SocrataClient } from "./socrata";
import {
  IDA_PROJECTS,
  idaWnyWhere,
  SLA_PENDING_LICENSES,
  slaWnyWhere,
  type PublicDataset,
} from "./sources";

export interface SourceReport {
  dataset: string;
  status: "read" | "held" | "failed";
  rows: number;
  records: number;
  newRecords: number;
  leftList: number;
  /** Rows dropped as unreadable, with why. */
  unreadable: string[];
  error?: string;
}

export interface PublicRecordsRefresh {
  snapshot: PublicRecordsSnapshot;
  reports: SourceReport[];
}

/** IDA reports kept: fiscal years ending from this many years before now. */
const IDA_LOOKBACK_YEARS = 3;

interface Section<Normalized> {
  dataset: DatasetRead;
  records: Array<Normalized & LedgerRecord>;
}

async function readSection<
  Row extends z.ZodType,
  Normalized extends { id: string },
>(options: {
  source: PublicDataset;
  client: SocrataClient;
  previous: Section<Normalized> | null;
  retrievedAt: string;
  where: string;
  order: string;
  row: Row;
  normalize: (rows: Array<z.output<Row>>) => {
    records: Normalized[];
    unreadable: string[];
  };
}): Promise<{ section: Section<Normalized>; report: SourceReport }> {
  const { source, client, previous, retrievedAt } = options;
  const base: SourceReport = {
    dataset: source.id,
    status: "read",
    rows: 0,
    records: 0,
    newRecords: 0,
    leftList: 0,
    unreadable: [],
  };
  const keep = (status: "held" | "failed", error: string) => {
    if (!previous) {
      throw new Error(
        `${source.id}: ${error}, and there is no earlier read to keep`,
      );
    }
    return { section: previous, report: { ...base, status, error } };
  };
  let rows: Array<z.output<Row>>;
  let rowsUpdatedAt: string | null;
  try {
    [rows, rowsUpdatedAt] = await Promise.all([
      client.rows(
        source.id,
        { where: options.where, order: options.order },
        options.row,
      ),
      client.rowsUpdatedAt(source.id),
    ]);
  } catch (error) {
    return keep(
      "failed",
      error instanceof Error ? error.message : String(error),
    );
  }
  const { records, unreadable } = options.normalize(rows);
  const listedBefore =
    previous?.records.filter((record) => record.ledger.leftListAt === null)
      .length ?? 0;
  const hold = implausibleRead(listedBefore, records.length);
  if (hold) {
    return keep("held", hold);
  }
  const knownIds = new Set(previous?.records.map((record) => record.id));
  const advanced = advanceRecordLedger(
    previous?.records ?? [],
    records,
    retrievedAt,
  );
  return {
    section: {
      dataset: {
        ...source,
        rowsUpdatedAt,
        retrievedAt,
        ledgerSince: previous?.dataset.ledgerSince ?? retrievedAt,
      },
      records: advanced,
    },
    report: {
      ...base,
      rows: rows.length,
      records: records.length,
      newRecords: records.filter((record) => !knownIds.has(record.id)).length,
      leftList: advanced.filter(
        (record) => record.ledger.leftListAt === retrievedAt,
      ).length,
      unreadable,
    },
  };
}

function normalizeLiquor(retrievedAt: string) {
  return (rows: SlaPendingRow[]) => {
    const records: NormalizedLiquorLicense[] = [];
    const unreadable: string[] = [];
    for (const row of rows) {
      const outcome = normalizeLiquorRow(row, retrievedAt);
      if (outcome.kind === "record") {
        records.push(outcome.record);
      } else if (outcome.kind === "unreadable") {
        unreadable.push(outcome.reason);
      }
    }
    return { records, unreadable };
  };
}

function normalizeIda(retrievedAt: string) {
  return (rows: IdaProjectRow[]) => {
    const all: NormalizedIdaProject[] = [];
    const unreadable: string[] = [];
    for (const row of rows) {
      const outcome = normalizeIdaRow(row, retrievedAt);
      if (outcome.kind === "record") {
        all.push(outcome.record);
      } else if (outcome.kind === "unreadable") {
        unreadable.push(outcome.reason);
      }
    }
    // The ledger follows a project, not a year (ids carry no fiscal year),
    // so each project carries its latest report.
    return { records: latestReportPerAuthority(all), unreadable };
  };
}

/**
 * One read of both sources, folded into the previous snapshot. A source that
 * fails or answers implausibly keeps its previous section untouched and is
 * reported; it never marks records as having left.
 */
export async function refreshPublicRecords(options: {
  previous: PublicRecordsSnapshot | null;
  client: SocrataClient;
  now: Date;
}): Promise<PublicRecordsRefresh> {
  const retrievedAt = options.now.toISOString();
  const idaSince = `${options.now.getUTCFullYear() - IDA_LOOKBACK_YEARS}-01-01`;
  const [liquor, ida] = await Promise.all([
    readSection({
      source: SLA_PENDING_LICENSES,
      client: options.client,
      previous: options.previous?.liquorLicenses ?? null,
      retrievedAt,
      where: slaWnyWhere(),
      order: "application_id",
      row: SlaPendingRowSchema,
      normalize: normalizeLiquor(retrievedAt),
    }),
    readSection({
      source: IDA_PROJECTS,
      client: options.client,
      previous: options.previous?.idaProjects ?? null,
      retrievedAt,
      where: idaWnyWhere(idaSince),
      order: "authority_name,project_code,fiscal_year_end_date",
      row: IdaProjectRowSchema,
      normalize: normalizeIda(retrievedAt),
    }),
  ]);
  const snapshot = PublicRecordsSnapshotSchema.parse({
    schemaVersion: 1,
    generatedAt: retrievedAt,
    liquorLicenses: liquor.section,
    idaProjects: ida.section,
  });
  return { snapshot, reports: [liquor.report, ida.report] };
}
