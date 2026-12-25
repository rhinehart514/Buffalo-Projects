import { describe, expect, it } from "vitest";

import {
  registerSources,
  sourceFingerprint,
  type RegistryFiles,
} from "./register";

const existing = {
  source: { sourceId: "a", organization: "A", sourceUrl: "https://a.example" },
  collector: { adapter: "paylocity-board" },
  policy: { automatic: true },
};

const files: RegistryFiles = {
  definitions: `[\n${JSON.stringify(existing)}\n]\n`,
  log: 'export const COVERAGE_LOG: readonly CoverageChange[] = [\n  {\n    date: "2026-11-17",\n    change: "Old.",\n  },\n];\n',
  logTest:
    'const LOGGED = { sources: 1, fingerprint: "x", entries: 1 };\n// rest\n',
};

const added = {
  source: {
    sourceId: "b",
    organization: "B Co",
    sourceUrl: "https://b.example",
  },
  collector: { adapter: "paylocity-board" },
  policy: { automatic: true },
};

describe("registering gated sources", () => {
  it("appends the source, logs it and moves the fingerprint, once", () => {
    const first = registerSources(files, [added, existing], "2026-12-25");
    expect(first.added).toHaveLength(1);
    const definitions: unknown = JSON.parse(first.files.definitions);
    expect(definitions).toEqual([
      existing,
      {
        ...added,
        source: { ...added.source, verifiedAt: "2026-12-25" },
      },
    ]);
    expect(first.files.log.indexOf("2026-12-25")).toBeLessThan(
      first.files.log.indexOf("2026-11-17"),
    );
    expect(first.files.log).toContain("Added 1 employer");
    expect(first.files.logTest).toContain("sources: 2");
    expect(first.files.logTest).toContain("entries: 2");
    expect(first.files.logTest).toContain(sourceFingerprint(["a", "b"]));

    const second = registerSources(first.files, [added], "2026-12-26");
    expect(second.added).toEqual([]);
    expect(second.files).toBe(first.files);
  });
});
