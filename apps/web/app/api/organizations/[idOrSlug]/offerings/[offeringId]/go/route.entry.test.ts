// @vitest-environment node
import { afterEach, vi, expect, it } from "vitest";

import { GET } from "./route";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

afterEach(() => restoreAdminNetworkFixture());
afterEach(() => vi.unstubAllEnvs());

it("does not redirect or count clicks for unavailable organizations", async () => {
  const fixture = installAdminNetworkFixture(
    "offering-fixture",
    "fixture@example.org",
  );
  const response = await GET(new Request("https://example.org/go"), {
    params: Promise.resolve({
      idOrSlug: "missing",
      offeringId: "office-hours",
    }),
  });
  expect(response.status).toBe(404);
  expect(response.headers.has("location")).toBe(false);
  expect(fixture.updated).toEqual([]);
});
