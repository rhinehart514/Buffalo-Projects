import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { PublicRecordsSnapshotSchema } from "./schema";

// One of the few tests that reads the published file itself rather than the
// fixture (scripts/check-live-data-tests.mjs allows it): it checks every
// record's provenance, which must hold whatever the day's data, and never
// counts them.
const committed: unknown = JSON.parse(
  readFileSync(join(process.cwd(), "src/data/public-records.json"), "utf8"),
);

describe("the committed snapshot", () => {
  it("parses, holds only WNY records, and every record has provenance", () => {
    const parsed = PublicRecordsSnapshotSchema.parse(committed);
    for (const record of parsed.liquorLicenses.records) {
      expect(record.provenance.datasetId).toBe("f8i8-k2gm");
      expect(record.provenance.sourceUrl).toContain(record.applicationId);
    }
    for (const record of parsed.idaProjects.records) {
      expect(record.provenance.datasetId).toBe("9rtk-3fkw");
    }
  });
});
