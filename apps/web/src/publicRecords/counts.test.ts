import { describe, expect, it } from "vitest";

import {
  publicRecordCounts,
  publicRecordsCsv,
  PUBLIC_RECORDS_CSV_HEADINGS,
} from "./counts";
import type {
  IdaProjectReport,
  LiquorLicenseApplication,
  PublicRecordsSnapshot,
} from "./schema";
import { PublicRecordsSnapshotSchema } from "./schema";
import { IDA_PROJECTS, SLA_PENDING_LICENSES } from "./sources";

import committed from "@/data/public-records.json";

const READ = "2026-11-17T17:00:00.000Z"; // noon in Buffalo, November 17

function liquor(
  id: string,
  overrides: Partial<LiquorLicenseApplication> & {
    leftListAt?: string | null;
    firstSeenAt?: string;
  } = {},
): LiquorLicenseApplication {
  const { leftListAt = null, firstSeenAt = READ, ...fields } = overrides;
  return {
    id: `nys-sla:${id}`,
    applicationId: id,
    county: "Erie",
    licenseType: "1",
    licenseClass: "340",
    description: "Restaurant",
    premises: "on-premises",
    legalName: `Business ${id} LLC`,
    dba: null,
    address: "1 Main St",
    city: "Buffalo",
    zip: "14202",
    receivedDate: "2026-11-10",
    status: "Under Review",
    provenance: {
      datasetId: SLA_PENDING_LICENSES.id,
      recordId: id,
      retrievedAt: READ,
      sourceUrl: `https://data.ny.gov/resource/f8i8-k2gm.json?application_id=${id}`,
    },
    ledger: { firstSeenAt, lastSeenAt: READ, leftListAt },
    ...fields,
  };
}

function ida(
  code: string,
  overrides: Partial<IdaProjectReport> = {},
): IdaProjectReport {
  return {
    id: `nys-abo-ida:Erie County Industrial Development Agency:${code}`,
    authority: "Erie County Industrial Development Agency",
    county: "Erie",
    fiscalYearEnd: "2024-12-31",
    projectCode: code,
    projectName: `Project ${code}`,
    projectType: null,
    projectPurpose: null,
    applicantName: `Applicant ${code}`,
    projectCity: "Buffalo",
    approvedDate: "2024-05-01",
    ftesBefore: 0,
    jobsToBeCreatedEstimate: 10,
    jobsToBeRetainedEstimate: 0,
    currentFtes: 0,
    provenance: {
      datasetId: IDA_PROJECTS.id,
      recordId: code,
      retrievedAt: READ,
      sourceUrl: `https://data.ny.gov/resource/9rtk-3fkw.json?project_code=${code}`,
    },
    ledger: { firstSeenAt: READ, lastSeenAt: READ, leftListAt: null },
    ...overrides,
  };
}

function snapshot(
  liquorRecords: LiquorLicenseApplication[],
  idaRecords: IdaProjectReport[],
  ledgerSince = READ,
): PublicRecordsSnapshot {
  const dataset = (
    source: typeof SLA_PENDING_LICENSES | typeof IDA_PROJECTS,
  ) => ({
    ...source,
    rowsUpdatedAt: READ,
    retrievedAt: READ,
    ledgerSince,
  });
  return PublicRecordsSnapshotSchema.parse({
    schemaVersion: 1,
    generatedAt: READ,
    liquorLicenses: {
      dataset: dataset(SLA_PENDING_LICENSES),
      records: liquorRecords,
    },
    idaProjects: { dataset: dataset(IDA_PROJECTS), records: idaRecords },
  });
}

describe("public-record counts", () => {
  const records = [
    liquor("A", { receivedDate: "2026-11-17" }),
    liquor("B", { receivedDate: "2026-10-19" }), // the window's first day
    liquor("C", { receivedDate: "2026-10-18" }), // a day before it
    liquor("D", { description: "Grocery Store", premises: "off-premises" }),
    liquor("E", { county: "Niagara" }),
    // Received in the window, then left the pending list.
    liquor("F", { leftListAt: READ }),
  ];

  it("counts pending and received applications by county and for the region", () => {
    const counts = publicRecordCounts(snapshot(records, []));
    expect(counts.asOf).toBe("2026-11-17");
    expect(counts.liquor.window).toEqual({
      start: "2026-10-19",
      end: "2026-11-17",
    });
    expect(counts.liquor.region).toEqual({
      geography: "Western New York",
      pending: 5,
      pendingOnPremises: 4,
      received: 5,
      receivedOnPremises: 4,
      firstSeenOnPremises: null,
    });
    const erie = counts.liquor.counties.find(
      (entry) => entry.geography === "Erie",
    )!;
    expect(erie).toMatchObject({
      pending: 4,
      received: 4,
      receivedOnPremises: 3,
    });
    const niagara = counts.liquor.counties.find(
      (entry) => entry.geography === "Niagara",
    )!;
    expect(niagara).toMatchObject({ pending: 1, pendingOnPremises: 1 });
    expect(counts.liquor.counties).toHaveLength(8);
  });

  it("publishes first-seen counts only once the ledger covers the window", () => {
    const early = publicRecordCounts(
      snapshot(records, [], "2026-11-01T12:00:00.000Z"),
    );
    expect(early.liquor.region.firstSeenOnPremises).toBeNull();
    const covered = publicRecordCounts(
      snapshot(
        [
          liquor("OLD", { firstSeenAt: "2026-09-01T12:00:00.000Z" }),
          liquor("NEW", { firstSeenAt: "2026-11-10T12:00:00.000Z" }),
        ],
        [],
        "2026-09-01T12:00:00.000Z",
      ),
    );
    expect(covered.liquor.region.firstSeenOnPremises).toBe(1);
  });

  it("keeps a daily series by the day the SLA received each application", () => {
    const counts = publicRecordCounts(snapshot(records, []));
    expect(counts.liquor.receivedByDay).toHaveLength(90);
    expect(counts.liquor.receivedByDay.at(-1)).toEqual({
      day: "2026-11-17",
      all: 1,
      onPremises: 1,
    });
    const tenth = counts.liquor.receivedByDay.find(
      (entry) => entry.day === "2026-11-10",
    )!;
    // D (grocery), E (Niagara) and F (since left the list).
    expect(tenth).toEqual({ day: "2026-11-10", all: 3, onPremises: 2 });
  });

  it("sums the IDAs' own estimates for the latest approval year only", () => {
    const counts = publicRecordCounts(
      snapshot(
        [],
        [
          ida("1", { jobsToBeCreatedEstimate: 12.5 }),
          ida("2", { jobsToBeCreatedEstimate: null }),
          ida("3", {
            approvedDate: "2019-03-01",
            jobsToBeCreatedEstimate: 400,
          }),
          ida("4", {
            county: "Niagara",
            authority: "Niagara County Industrial Development Agency",
          }),
          ida("5", {
            ledger: { firstSeenAt: READ, lastSeenAt: READ, leftListAt: READ },
          }),
        ],
      ),
    );
    expect(counts.ida.approvalYear).toBe(2024);
    expect(counts.ida.region).toMatchObject({
      projectsReported: 4,
      projectsApproved: 3,
      jobsToBeCreatedEstimate: 22.5,
    });
    expect(
      counts.ida.counties.find((entry) => entry.geography === "Erie"),
    ).toMatchObject({
      authorities: ["Erie County Industrial Development Agency"],
      projectsReported: 3,
      projectsApproved: 2,
    });
  });
});

describe("the public-records CSV", () => {
  const counts = publicRecordCounts(
    snapshot([liquor("A"), liquor("B", { county: "Niagara" })], [ida("1")]),
  );
  const csv = publicRecordsCsv(counts);
  const lines = csv.trim().split("\n");

  it("has the stated columns and one row per geography, measure and period", () => {
    expect(lines[0]).toBe(
      PUBLIC_RECORDS_CSV_HEADINGS.map((h) => `"${h}"`).join(","),
    );
    expect(csv).toContain(
      '"2026-11-17","Western New York","sla_pending_on_premises_applications","2","2026-11-17","2026-11-17","f8i8-k2gm","https://data.ny.gov/d/f8i8-k2gm"',
    );
    expect(csv).toContain(
      '"2026-11-17","Erie","ida_jobs_to_be_created_original_estimate","10","2024-01-01","2024-12-31","9rtk-3fkw","https://data.ny.gov/d/9rtk-3fkw"',
    );
    // 9 geographies x 4 SLA measures, 90 daily rows, IDA rows for WNY and Erie.
    expect(lines).toHaveLength(1 + 9 * 4 + 90 + 2 * 3);
  });

  it("never carries a per-business line", () => {
    expect(csv).not.toMatch(/Business A|Applicant 1|1 Main St|Project 1/u);
  });

  it("never names a count as jobs except the IDAs' own estimate", () => {
    const measures = new Set(lines.slice(1).map((line) => line.split(",")[2]));
    expect(
      [...measures].filter((measure) => measure?.includes("jobs")),
    ).toEqual(['"ida_jobs_to_be_created_original_estimate"']);
  });
});

describe("the committed snapshot", () => {
  it("parses, holds only WNY records, and every record has provenance", () => {
    const parsed = PublicRecordsSnapshotSchema.parse(committed);
    expect(parsed.liquorLicenses.records.length).toBeGreaterThan(0);
    for (const record of parsed.liquorLicenses.records) {
      expect(record.provenance.datasetId).toBe("f8i8-k2gm");
      expect(record.provenance.sourceUrl).toContain(record.applicationId);
    }
    for (const record of parsed.idaProjects.records) {
      expect(record.provenance.datasetId).toBe("9rtk-3fkw");
    }
  });
});
