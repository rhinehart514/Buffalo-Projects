import { describe, expect, it } from "vitest";

import { validateBuffaloModuleManifest } from "@buffalo/module-contracts";

import { JOBS_MODULE_MANIFEST } from "./module";

describe("Jobs module adapter", () => {
  it("publishes a valid contract manifest for the current Jobs seams", () => {
    expect(validateBuffaloModuleManifest(JOBS_MODULE_MANIFEST)).toEqual([]);
    expect(JOBS_MODULE_MANIFEST.records.map((record) => record.id)).toEqual([
      "jobs.opening",
    ]);
    expect(JOBS_MODULE_MANIFEST.sources[0]?.supportsRecords).toEqual([
      "jobs.opening",
    ]);
    expect(JOBS_MODULE_MANIFEST.renderers.map(({ id }) => id)).toEqual([
      "jobs.opening-object-renderer",
    ]);
  });

  it("exposes a read capability without granting Actions or Watches", () => {
    expect("actions" in JOBS_MODULE_MANIFEST).toBe(false);
    expect("watches" in JOBS_MODULE_MANIFEST).toBe(false);
    expect(JOBS_MODULE_MANIFEST.capabilities.map(({ id }) => id)).toEqual([
      "jobs.find-opening",
    ]);
  });
});
