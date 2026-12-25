import { describe, expect, it } from "vitest";

import idaRows from "./__fixtures__/ida-project-rows.json";
import slaRows from "./__fixtures__/sla-pending-rows.json";
import { filingsSchema, searchFilings, type FilingsQuery } from "./filings";
import { normalizeIdaRow } from "./idaProjects";
import { normalizeLiquorRow } from "./liquorLicenses";
import type { IdaProjectReport, LiquorLicenseApplication } from "./schema";
import { IDA_PROJECTS, SLA_PENDING_LICENSES } from "./sources";

const READ = "2026-11-17T17:00:00.000Z";
const NOW = new Date("2026-12-25T17:00:00.000Z");
const seen = { firstSeenAt: READ, lastSeenAt: READ, leftListAt: null };

const liquor: LiquorLicenseApplication[] = slaRows.flatMap((row) => {
  const outcome = normalizeLiquorRow(row, READ);
  return outcome.kind === "record" ? [{ ...outcome.record, ledger: seen }] : [];
});
const agency: IdaProjectReport[] = idaRows.flatMap((row) => {
  const outcome = normalizeIdaRow(row, READ);
  return outcome.kind === "record" ? [{ ...outcome.record, ledger: seen }] : [];
});
const [oneLiquor] = liquor;
if (!oneLiquor) {
  throw new Error("the liquor fixture has no WNY record");
}

const dataset = (
  source: typeof SLA_PENDING_LICENSES | typeof IDA_PROJECTS,
) => ({
  ...source,
  rowsUpdatedAt: READ,
  retrievedAt: READ,
  ledgerSince: READ,
});

function find(
  query: Partial<FilingsQuery> = {},
  {
    records = liquor,
    optedOut = () => false,
  }: {
    records?: LiquorLicenseApplication[];
    optedOut?: (name: string) => boolean;
  } = {},
) {
  return filingsSchema.parse(
    searchFilings(
      {
        schemaVersion: 1,
        generatedAt: READ,
        liquorLicenses: { dataset: dataset(SLA_PENDING_LICENSES), records },
        idaProjects: { dataset: dataset(IDA_PROJECTS), records: agency },
      },
      { limit: 50, ...query },
      optedOut,
      NOW,
    ),
  );
}

/** One application held as `legalName`, trading as `dba`. */
const held = (legalName: string, dba: string | null = null) => [
  {
    ...oneLiquor,
    legalName,
    dba,
    city: "Lockport",
    county: "Niagara" as const,
  },
];

describe("applications and agency projects by name", () => {
  it("says what the record says, never that a place is opening", () => {
    const { filings, coverage } = find();
    expect(filings.length).toBeGreaterThan(5);
    for (const filing of filings) {
      expect(filing.record).toMatch(
        /^(?:Applied for a liquor license$|Project (?:approved|reported) by )/u,
      );
      expect(filing.record).not.toMatch(/opening/iu);
    }
    expect(coverage.note).toContain("is not an opening");
    const dates = filings.map(({ date }) => date ?? "");
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("gives an old copy its date and says what it is missing", () => {
    const [licenses, projects] = find().coverage.sources;
    expect(licenses?.readAt).toBe(READ);
    expect(licenses?.note).toMatch(/2026.*38 days ago: newer applications/u);
    expect(projects?.note).toContain("Agencies report once a year");
  });

  it("finds a town, a county and a misspelled town", () => {
    const records = held("Elm Tavern LLC");
    const near = (place: string) =>
      find({ kind: "liquor_license", near: place }, { records });
    expect(near("Lockport").total).toBe(1);
    expect(near("lockport, ny").total).toBe(1);
    expect(near("Niagara County").total).toBe(1);
    expect(near("Lockprot")).toMatchObject({ total: 1 });
    expect(near("Lockprot").message).toContain("Read as Lockport");
    expect(near("Olean").total).toBe(0);
  });

  it("withholds a person's name, and searching for it finds nothing", () => {
    const records = held("Jane Doe");
    const query = { kind: "liquor_license" as const };
    expect(find(query, { records })).toMatchObject({
      total: 0,
      namesWithheld: 1,
    });
    expect(find({ ...query, query: "Doe" }, { records })).toMatchObject({
      total: 0,
      namesWithheld: 0,
    });
  });

  it("drops the person beside a trade name, from the link too", () => {
    const found = find(
      { kind: "liquor_license" },
      { records: held("Jane Doe", "Elm Tavern") },
    );
    expect(found.filings[0]).toMatchObject({
      name: "Elm Tavern",
      otherNames: [],
    });
    expect(JSON.stringify(found)).not.toMatch(/doe|legalname/iu);
  });

  it("leaves out a business that asked to be, under either name", () => {
    const records = held("Elm Holdings LLC", "Elm Tavern");
    for (const name of ["Elm Holdings LLC", "Elm Tavern"]) {
      expect(
        find(
          { kind: "liquor_license" },
          { records, optedOut: (candidate) => candidate === name },
        ),
      ).toMatchObject({ total: 0, namesWithheld: 0 });
    }
  });

  it("leaves out an application the state no longer lists as pending", () => {
    const records = held("Elm Tavern LLC").map((record) => ({
      ...record,
      ledger: { ...seen, leftListAt: READ },
    }));
    expect(find({ kind: "liquor_license" }, { records }).total).toBe(0);
  });
});
