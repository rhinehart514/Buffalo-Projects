// @vitest-environment node
import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { getOpportunity } from "./catalog";
import { createStarterArtifact } from "./artifacts";
import type { OpportunityVerification } from "./contracts";
import type { AcquisitionResult } from "../regionalDiscovery/acquire";
const verify = async (): Promise<OpportunityVerification> => ({
  status: "verified",
  checkedAt: "2026-11-04T18:00:00Z",
  reasons: [],
  sources: [],
});
const acquire = async (): Promise<AcquisitionResult> => ({
  url: "https://data.buffalony.gov/",
  status: "ok",
  body: JSON.stringify([
    { description: "GENERAL CONTRACTOR", status: "ACTIVE", licenses: "109" },
    {
      description: "HANDYMAN CONTRACTOR",
      status: "ACTIVE",
      licenses: "57",
      applicant: "Must not be included",
    },
  ]),
  contentType: "application/json",
  observedAt: "2026-11-04T18:00:00Z",
  bytes: 200,
  durationMs: 1,
  requests: 1,
});
describe("real usable starter artifacts", () => {
  it("creates an offline explorer with working filtering, bounded aggregates and no personal fields", async () => {
    const artifact = await createStarterArtifact(
      getOpportunity("buffalo-trades-validation")!,
      {},
      { verify, acquire },
    );
    expect(artifact.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(Buffer.byteLength(artifact.content)).toBeLessThan(280000);
    expect(artifact.content).not.toContain("Must not be included");
    const dom = new JSDOM(artifact.content, { runScripts: "dangerously" });
    const document = dom.window.document;
    expect(document.querySelectorAll("#datasets tbody tr")).toHaveLength(2);
    const filter = document.querySelector<HTMLInputElement>("#filter-0")!;
    filter.value = "handyman";
    filter.dispatchEvent(new dom.window.Event("input"));
    expect(document.querySelectorAll("#datasets tbody tr")).toHaveLength(1);
    expect(document.querySelector("#datasets tbody")?.textContent).toContain(
      "57",
    );
    dom.window.close();
  });
  it("creates an application workbook that calculates a real draft budget", async () => {
    const artifact = await createStarterArtifact(
      getOpportunity("wilson-design-access-2027")!,
      { projectTitle: "My actual project" },
      { verify },
    );
    const dom = new JSDOM(artifact.content, { runScripts: "dangerously" });
    const document = dom.window.document;
    expect(
      document.querySelector<HTMLInputElement>("#project-title")!.value,
    ).toBe("My actual project");
    const fields = document.querySelectorAll<HTMLInputElement>("#budget input");
    fields[1]!.value = "3";
    fields[2]!.value = "25";
    fields[2]!.dispatchEvent(new dom.window.Event("input"));
    expect(document.querySelector("#budget-total")?.textContent).toContain(
      "$75.00",
    );
    expect(document.querySelectorAll("[data-question]").length).toBeGreaterThan(
      10,
    );
    expect(
      [...document.querySelectorAll<HTMLTextAreaElement>("textarea")].some(
        (input) => input.maxLength === 100,
      ),
    ).toBe(true);
    dom.window.close();
  });
  it("contains untrusted project content as text, never executable markup", async () => {
    const payload =
      '</script><script>window.injected=true</script><img src=x onerror="window.injected=true">';
    const artifact = await createStarterArtifact(
      getOpportunity("wilson-design-access-2027")!,
      { projectTitle: payload, projectDescription: payload },
      { verify },
    );
    const dom = new JSDOM(artifact.content, { runScripts: "dangerously" });
    expect(dom.window.eval("window.injected")).toBeUndefined();
    expect(
      dom.window.document.querySelector<HTMLInputElement>("#project-title")!
        .value,
    ).toBe(payload);
    dom.window.close();
  });
  it("neutralizes spreadsheet formulas after leading whitespace or controls in the generated CSV exporter", async () => {
    const artifact = await createStarterArtifact(
      getOpportunity("buffalo-trades-validation")!,
      {},
      { verify, acquire },
    );
    const dom = new JSDOM(artifact.content, { runScripts: "dangerously" });
    const cases: Array<[string | number, string]> = [
      ["=1+1", "'=1+1"],
      ["\t=1+1", "'\t=1+1"],
      ["\r=1+1", "'\r=1+1"],
      ["  =1+1", "'  =1+1"],
      [" \u0000+1+1", "' \u0000+1+1"],
      ["\u0001@SUM(A1)", "'\u0001@SUM(A1)"],
      ["\u007f-1+1", "'\u007f-1+1"],
      ["\tordinary text", "'\tordinary text"],
      ["\rordinary text", "'\rordinary text"],
      ["\nordinary text", "'\nordinary text"],
      ["ordinary text", "ordinary text"],
      ["  ordinary text", "  ordinary text"],
      ['quoted, "text"', 'quoted, ""text""'],
      [109, "109"],
      [25.5, "25.5"],
      [-25, "'-25"],
    ];
    for (const [input, expected] of cases) {
      expect(dom.window.eval(`csvValue(${JSON.stringify(input)})`)).toBe(
        `"${expected}"`,
      );
    }
    expect(
      dom.window.eval(
        `csv([["description","count"],[${JSON.stringify("  =1+1")},109]])`,
      ),
    ).toBe('"description","count"\r\n"\'  =1+1","109"');
    dom.window.close();
  });
  it("refuses expired evidence, missing data and arbitrary cross-publisher dataset requests", async () => {
    const opportunity = getOpportunity("buffalo-trades-validation")!;
    await expect(
      createStarterArtifact(
        opportunity,
        {},
        { verify: async () => ({ ...(await verify()), status: "expired" }) },
      ),
    ).rejects.toThrow("verified");
    await expect(
      createStarterArtifact(
        opportunity,
        {},
        { verify, acquire: async () => ({ ...(await acquire()), body: "[]" }) },
      ),
    ).rejects.toThrow("between 1 and 300");
    opportunity.starter.datasets[0]!.url = "https://unrelated.example/data";
    await expect(
      createStarterArtifact(opportunity, {}, { verify, acquire }),
    ).rejects.toThrow("verified publisher");
  });
});
