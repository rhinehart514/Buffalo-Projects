import { z } from "zod";

import {
  BUILD_SEASON_NOTIFY_WHEN,
  BUILD_SEASON_PIECE_IDS,
  type BuildSeasonNotifyWhen,
  type BuildSeasonPieceId,
} from "./pieces";

/** One stored sign-up, as `/api/build-season` writes it. */
export const BuildSeasonRecordSchema = z.object({
  email: z.string(),
  role: z.enum(["builder", "organization"]),
  piece: z.enum(BUILD_SEASON_PIECE_IDS).nullable().optional(),
  notifyWhen: z.enum(BUILD_SEASON_NOTIFY_WHEN).nullable().optional(),
  createdAt: z.string(),
});
export type BuildSeasonRecord = z.infer<typeof BuildSeasonRecordSchema>;

export interface LedgerRow {
  piece: BuildSeasonPieceId | "list";
  testing: number;
  live: number;
  organizations: number;
  /** Sign-ups in the seven days before `now`. */
  lastWeek: number;
}

const WEEK_MS = 7 * 86_400_000;

/**
 * The demand ledger: how many asked to hear about each piece, and when.
 * Pieces sort by total asks, so the top row is the next thing to build.
 */
export function demandLedger(
  records: readonly BuildSeasonRecord[],
  now: Date,
): LedgerRow[] {
  const rows = new Map<LedgerRow["piece"], LedgerRow>(
    [...BUILD_SEASON_PIECE_IDS, "list" as const].map((piece) => [
      piece,
      { piece, testing: 0, live: 0, organizations: 0, lastWeek: 0 },
    ]),
  );
  for (const record of records) {
    const row = rows.get(record.piece ?? "list");
    if (!row) {
      continue;
    }
    if (record.notifyWhen === "testing") {
      row.testing += 1;
    } else {
      row.live += 1;
    }
    if (record.role === "organization") {
      row.organizations += 1;
    }
    if (now.getTime() - new Date(record.createdAt).getTime() <= WEEK_MS) {
      row.lastWeek += 1;
    }
  }
  return [...rows.values()].sort(
    (left, right) => right.testing + right.live - (left.testing + left.live),
  );
}

/** Who to email when a piece reaches a stage: "live" also tells the testers. */
export function recipients(
  records: readonly BuildSeasonRecord[],
  piece: BuildSeasonPieceId,
  stage: BuildSeasonNotifyWhen,
): string[] {
  const emails = records
    .filter(
      (record) =>
        record.piece === piece &&
        (stage === "live" || record.notifyWhen === "testing"),
    )
    .map((record) => record.email);
  return [...new Set(emails)].sort();
}
