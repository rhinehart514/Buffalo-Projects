import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { writeJobOrganizationCatalog } from "../../scripts/job-organization-catalog";

describe("organization catalog snapshot writer", () => {
  it("rejects an invalid prior catalog without replacing it", () => {
    const directory = mkdtempSync(join(tmpdir(), "job-organizations-"));
    try {
      const path = join(directory, "catalog.json");
      const invalid = '{"schemaVersion":2,"organizations":[]}';
      writeFileSync(path, invalid);

      expect(() =>
        writeJobOrganizationCatalog(path, [], "2026-09-25T12:00:00.000Z"),
      ).toThrow();
      expect(readFileSync(path, "utf8")).toBe(invalid);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
