// @vitest-environment node
import { describe, it, expect } from "vitest";
import { getOpportunity, listCatalog } from "./catalog";
import { verifyOpportunity } from "./verification";
import type { ActionOpportunity } from "./contracts";
import type { AcquisitionResult } from "../regionalDiscovery/acquire";
const now = () => Date.parse("2026-11-04T18:00:00Z");
const ok = (body: string): AcquisitionResult => ({
  url: "https://data.buffalony.gov/",
  status: "ok",
  body,
  contentType: "application/json",
  observedAt: new Date(now()).toISOString(),
  bytes: body.length,
  durationMs: 1,
  requests: 1,
  httpStatus: 200,
});
describe("current opportunity evidence", () => {
  it("has three reviewed pathways with source-defined types and separated hypotheses", () => {
    expect(listCatalog().length).toBeGreaterThanOrEqual(3);
    const grant = getOpportunity("wilson-design-access-2027")!;
    expect(grant.origin).toBe("published-offer");
    expect(grant.deadline).toBe("2026-11-30T21:00:00.000Z");
    expect(grant.eligibility.join(" ")).toContain("501(c)(3)");
  });
  it("checks exact publisher identity and public-use license", async () => {
    const opportunity = getOpportunity("buffalo-trades-validation")!;
    const result = await verifyOpportunity(opportunity, {
      now,
      acquire: async () =>
        ok(
          JSON.stringify({
            id: "xu7s-vsr5",
            name: opportunity.sources[0]!.checks[1]!.expected,
            licenseId: "USGOV_WORKS",
          }),
        ),
    });
    expect(result.status).toBe("verified");
    expect(result.sources[0]?.contentHash).toMatch(/^[a-f0-9]{64}$/);
  });
  it("fails closed for changed licensing and incomplete acquisition", async () => {
    const opportunity = getOpportunity("buffalo-trades-validation")!;
    expect(
      (
        await verifyOpportunity(opportunity, {
          now,
          acquire: async () => ok("{}"),
        })
      ).status,
    ).toBe("needs-review");
    expect(
      (
        await verifyOpportunity(opportunity, {
          now,
          acquire: async () => ({ ...ok(""), status: "failed" }),
        })
      ).status,
    ).toBe("unavailable");
  });
  it("expires before acquiring sources", async () => {
    let calls = 0;
    const opportunity = getOpportunity("wilson-design-access-2027")!;
    const result = await verifyOpportunity(opportunity, {
      now: () => Date.parse("2026-11-30T21:00:00Z"),
      acquire: async () => {
        calls++;
        return ok("");
      },
    });
    expect(result.status).toBe("expired");
    expect(calls).toBe(0);
  });
  it("normalizes visible HTML but does not accept instructions hidden inside scripts", async () => {
    const opportunity = getOpportunity("wilson-design-access-2027")!;
    expect(
      (
        await verifyOpportunity(opportunity, {
          now,
          acquire: async () =>
            ok(
              "<p>Process is <strong>open</strong></p><p>November 30, 2026, at 4 PM</p><p>501(c)(3)</p>",
            ),
        })
      ).status,
    ).toBe("verified");
    expect(
      (
        await verifyOpportunity(opportunity, {
          now,
          acquire: async () =>
            ok(
              "<script>Process is open November 30, 2026, at 4 PM 501(c)(3)</script>",
            ),
        })
      ).status,
    ).toBe("needs-review");
  });
  it("never traverses prototype fields", async () => {
    const opportunity: ActionOpportunity = {
      ...getOpportunity("buffalo-trades-validation")!,
      sources: [
        {
          id: "prototype",
          label: "test",
          url: "https://example.org",
          facts: ["Source assertion"],
          checks: [
            { kind: "json-field", path: ["constructor"], expected: "bad" },
          ],
          limitations: [],
        },
      ],
    };
    expect(
      (
        await verifyOpportunity(opportunity, {
          now,
          acquire: async () => ok('{"constructor":"bad"}'),
        })
      ).status,
    ).toBe("needs-review");
  });
});
