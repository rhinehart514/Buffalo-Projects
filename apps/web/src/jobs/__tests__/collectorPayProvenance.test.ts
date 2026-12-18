import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { COLLECTOR_PAY_PROVENANCE, JOB_COLLECTORS } from "../collectorAdapters";
import { normalizeCompensation, normalizeJobPosting } from "../normalize";
import definitions from "../sourceDefinitions.json";

const declared = new Set<string>(Object.keys(COLLECTOR_PAY_PROVENANCE));
const fix = (adapter: string) =>
  `collector "${adapter}" declares no pay provenance: add it to COLLECTOR_PAY_PROVENANCE in jobs/collectorAdapters.ts ("disclosed" only if pay comes from the employer's own hiring system or site)`;

describe("collector pay provenance", () => {
  it("is declared for every adapter the refresh can run", () => {
    const adapters = new Set([
      ...Object.keys(JOB_COLLECTORS),
      ...definitions.flatMap(({ collector }) =>
        collector?.adapter ? [collector.adapter] : [],
      ),
    ]);
    const missing = [...adapters].filter((adapter) => !declared.has(adapter));
    expect(missing.map(fix)).toEqual([]);
  });

  it("is declared for every collector module that collects jobs", () => {
    const folder = join(__dirname, "..", "collectors");
    const registry = readFileSync(
      join(__dirname, "..", "collectorAdapters.ts"),
      "utf8",
    );
    const unregistered = readdirSync(folder)
      .filter((file) => file.endsWith(".ts"))
      .flatMap((file) => {
        const text = readFileSync(join(folder, file), "utf8");
        return [
          ...text.matchAll(/export async function (collect\w+JobsResult)\b/gu),
        ].map((match) => match[1] ?? "");
      })
      // 43North's board runs on its own runner, declared as `consider`.
      .filter((name) => name !== "collectConsiderJobsResult")
      .filter((name) => !registry.includes(name));
    expect(
      unregistered.map(
        (name) =>
          `${name} is not in JOB_COLLECTORS, so its pay provenance is undeclared: register it in jobs/collectorAdapters.ts and declare it in COLLECTOR_PAY_PROVENANCE`,
      ),
    ).toEqual([]);
  });

  it("never shows undeclared pay as the employer's", () => {
    const pay = normalizeCompensation("$20.00 - $25.00 per hour");
    expect(pay).toMatchObject({
      provenance: "unknown",
      min: null,
      max: null,
      original: "$20.00 - $25.00 per hour",
    });
    expect(
      normalizeJobPosting({
        sourceId: "board",
        title: "Clerk",
        employer: "Somewhere",
        pay: { original: "$20/hr", min: 20, max: 20, period: "hour" },
      }).compensation,
    ).toMatchObject({ provenance: "unknown", min: null, max: null });
  });

  it("takes the collector's declaration when the record states none", () => {
    expect(
      normalizeCompensation("$20.00 - $25.00 per hour", "disclosed"),
    ).toMatchObject({ provenance: "disclosed", min: 20, max: 25 });
    expect(
      normalizeCompensation("Estimated $20.00 - $25.00 per hour", "disclosed")
        ?.provenance,
    ).toBe("estimated");
    expect(
      normalizeCompensation("$20.00 - $25.00 per hour", "estimated")
        ?.provenance,
    ).toBe("estimated");
    // A record's own provenance outranks the declaration.
    expect(
      normalizeCompensation(
        { original: "$20/hr", min: 20, max: 20, provenance: "disclosed" },
        "unknown",
      )?.provenance,
    ).toBe("disclosed");
  });
});
