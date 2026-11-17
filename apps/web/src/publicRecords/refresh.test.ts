import { describe, expect, it } from "vitest";
import { z } from "zod";

import idaRows from "./__fixtures__/ida-project-rows.json";
import slaRows from "./__fixtures__/sla-pending-rows.json";
import { refreshPublicRecords } from "./refresh";
import type { SocrataClient } from "./socrata";
import { IDA_PROJECTS } from "./sources";

type Answer = readonly object[] | Error;

/** A Socrata stand-in that parses fixture rows with the reader's own schema. */
function client(answers: {
  sla: Answer;
  ida: Answer;
}): SocrataClient & { queries: string[] } {
  const queries: string[] = [];
  return {
    queries,
    rows(datasetId, { where }, row) {
      queries.push(`${datasetId} ${where}`);
      const answer = datasetId === IDA_PROJECTS.id ? answers.ida : answers.sla;
      return answer instanceof Error
        ? Promise.reject(answer)
        : Promise.resolve(z.array(row).parse(answer));
    },
    rowsUpdatedAt: () => Promise.resolve("2026-11-17T01:33:12.000Z"),
  };
}

const DAY1 = new Date("2026-11-17T12:00:00.000Z");
const DAY2 = new Date("2026-11-18T12:00:00.000Z");

describe("refreshing public records", () => {
  it("reads both sources, keeps WNY records and starts the ledger", async () => {
    const source = client({ sla: slaRows, ida: idaRows });
    const { snapshot, reports } = await refreshPublicRecords({
      previous: null,
      client: source,
      now: DAY1,
    });
    expect(reports.map((report) => report.status)).toEqual(["read", "read"]);
    expect(snapshot.liquorLicenses.records).toHaveLength(slaRows.length - 1);
    expect(snapshot.liquorLicenses.dataset).toMatchObject({
      id: "f8i8-k2gm",
      ledgerSince: DAY1.toISOString(),
      rowsUpdatedAt: "2026-11-17T01:33:12.000Z",
    });
    // Monroe is dropped; Niagara's project keeps its latest year.
    expect(
      snapshot.idaProjects.records.map((record) => record.fiscalYearEnd),
    ).toEqual(["2024-12-31", "2024-12-31", "2024-12-31"]);
    expect(
      source.queries.find((query) => query.startsWith("9rtk-3fkw")),
    ).toContain("fiscal_year_end_date >= '2023-01-01T00:00:00.000'");
  });

  it("dates new filings by the read that first saw them", async () => {
    const erie = slaRows.find((row) => row.premises_county === "Erie")!;
    const day1 = await refreshPublicRecords({
      previous: null,
      client: client({
        sla: slaRows.filter((row) => row !== erie),
        ida: idaRows,
      }),
      now: DAY1,
    });
    const day2 = await refreshPublicRecords({
      previous: day1.snapshot,
      client: client({ sla: slaRows, ida: idaRows }),
      now: DAY2,
    });
    expect(day2.reports[0]).toMatchObject({ newRecords: 1, leftList: 0 });
    const record = day2.snapshot.liquorLicenses.records.find(
      (entry) => entry.applicationId === erie.application_id,
    )!;
    expect(record.ledger.firstSeenAt).toBe(DAY2.toISOString());
    const known = day2.snapshot.liquorLicenses.records.find(
      (entry) => entry.applicationId !== erie.application_id,
    )!;
    expect(known.ledger).toMatchObject({
      firstSeenAt: DAY1.toISOString(),
      lastSeenAt: DAY2.toISOString(),
    });
    expect(day2.snapshot.liquorLicenses.dataset.ledgerSince).toBe(
      DAY1.toISOString(),
    );
  });

  it("keeps the previous section when a source fails, and never marks records as left", async () => {
    const day1 = await refreshPublicRecords({
      previous: null,
      client: client({ sla: slaRows, ida: idaRows }),
      now: DAY1,
    });
    const day2 = await refreshPublicRecords({
      previous: day1.snapshot,
      client: client({ sla: new Error("503"), ida: idaRows }),
      now: DAY2,
    });
    expect(day2.reports[0]).toMatchObject({ status: "failed", error: "503" });
    expect(day2.snapshot.liquorLicenses).toEqual(day1.snapshot.liquorLicenses);
    expect(day2.reports[1]!.status).toBe("read");
  });

  it("holds an empty read instead of emptying the ledger", async () => {
    const day1 = await refreshPublicRecords({
      previous: null,
      client: client({ sla: slaRows, ida: idaRows }),
      now: DAY1,
    });
    const day2 = await refreshPublicRecords({
      previous: day1.snapshot,
      client: client({ sla: [], ida: idaRows }),
      now: DAY2,
    });
    expect(day2.reports[0]!.status).toBe("held");
    expect(
      day2.snapshot.liquorLicenses.records.every(
        (record) => record.ledger.leftListAt === null,
      ),
    ).toBe(true);
  });

  it("fails without an earlier read to fall back on", async () => {
    await expect(
      refreshPublicRecords({
        previous: null,
        client: client({
          sla: new Error("timeout"),
          ida: idaRows,
        }),
        now: DAY1,
      }),
    ).rejects.toThrow(/no earlier read/u);
  });
});
