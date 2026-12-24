import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  ACCOUNT_DOCUMENTS,
  ACCOUNT_LINKS,
  EMAIL_KEYED_COLLECTIONS,
} from "../deletion";

import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";

/** Top-level collections account deletion doesn't go by a list for, and why. */
const HANDLED_ELSEWHERE: ReadonlyMap<string, string> = new Map([
  ["builders", "deleted with everything under it"],
  ["handleIndex", "deleteAccountData finds it by three older field names"],
  ["jobAsks", "shared with other askers: leavePools takes the person out"],
  ["accountDeletionOperations", "the retry marker, removed last"],
  ["networkAccountDeletionOperations", "the retry marker, removed last"],
  ["organizationsV2", "networkIdentityDeletion.ts leaves each one"],
  // Counts, public facts and settings that name no account.
  ["censusDays", "counts only"],
  ["censusWeeks", "counts only"],
  ["employerEmails", "when an Organization was last emailed"],
  ["eventRecords", "public events"],
  ["eventSources", "public events"],
  ["inboxOptOuts", "stored under a hash of the route"],
  ["jobReports", "holds no account"],
  ["identityResolutionsV1", "Organization names"],
  ["organizationSlugClaims", "Organization addresses"],
  ["organizationTeams", "which team speaks for an Organization"],
  ["outboundClicks", "counts only"],
  ["refreshRuns", "refresh runs"],
  ["recordReadCursors", "where the nightly reader stopped"],
  ["requestLimits", "stored under a keyed hash"],
  ["health", "the uptime probe"],
  ["systemLogs", "admin log lines"],
  ["searchDemand", "counts only"],
  ["teams", "departTeams deletes one nobody else is on"],
  // Names a person and stays today. Deleting these is an open decision.
  ["employerReads", "keeps the address an employer's link was sent to"],
  ["inboxMessages", "keeps the account that asked to host an event"],
  ["buildSeasonInterest", "the closed list, removed by its emailed link"],
]);

function sources(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "__tests__" || path === "src/test"
        ? []
        : sources(path);
    }
    return /\.tsx?$/u.test(entry.name) && !entry.name.includes(".test.")
      ? [readFileSync(path, "utf8")]
      : [];
  });
}

/** Every collection the server opens at the top level, by its stored name. */
function openedCollections(): string[] {
  const code = [...sources("src"), ...sources("app")];
  const constants = new Map(
    code.flatMap((source) =>
      [...source.matchAll(/const ([A-Z][A-Z\d_]+) =\s*"([^"]+)"/gu)].map(
        (match) => [match[1] ?? "", match[2] ?? ""] as const,
      ),
    ),
  );
  const opened = code.flatMap((source) =>
    [
      ...source.matchAll(
        /\b(?:db|adminDb|database)\s*\.collection\(\s*(?:"([^"]+)"|([A-Z][A-Z\d_]+))\s*,?\s*\)/gu,
      ),
    ].flatMap(
      ([, literal, constant]) =>
        literal ??
        constants.get(constant ?? "") ??
        `${constant}, whose name this test can't read`,
    ),
  );
  return [...new Set(opened)].sort();
}

describe("what is kept about a person", () => {
  const deleted = new Set([
    ...ACCOUNT_DOCUMENTS,
    ...ACCOUNT_LINKS.map((link) => link.collection),
    ...EMAIL_KEYED_COLLECTIONS,
  ]);

  // RECORD_HOLDINGS answers for each of these; recordPersonalData.test.ts checks it.
  const recordCollections = new Set<string>(Object.values(RECORD_COLLECTIONS));

  it("has an answer for every collection the server opens", () => {
    const forgotten = openedCollections().filter(
      (name) =>
        !deleted.has(name) &&
        !HANDLED_ELSEWHERE.has(name) &&
        !recordCollections.has(name),
    );
    expect(
      forgotten,
      "A collection account deletion doesn't know. If it holds an account id or an address, declare it in its folder's personalData.ts; if not, say so in HANDLED_ELSEWHERE here.",
    ).toEqual([]);
  });
});
