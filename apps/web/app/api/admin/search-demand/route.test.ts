import { afterEach, describe, expect, it, vi } from "vitest";
import type { z } from "zod";

import { GET } from "./route";

import { DEMAND_REPORT_PATH } from "@/demand/aggregate";
import type { DemandReportSchema } from "@/demand/contracts";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";

const url = "https://buffaloprojects.com/api/admin/search-demand";
const request = (authenticated = false) =>
  new Request(url, {
    headers: authenticated ? { Authorization: "Bearer admin-token" } : {},
  });

const report: z.input<typeof DemandReportSchema> = {
  generatedAt: "2026-09-25T12:00:00.000Z",
  since: "2026-09-24",
  until: "2026-09-25",
  searches: 0,
  shapes: 0,
  classifier: "none",
  intents: [],
  gaps: [],
};

function admin() {
  Object.defineProperty(adminAuth, "verifyIdToken", {
    configurable: true,
    value: vi.fn().mockResolvedValue({ uid: "admin-1", admin: true }),
  });
}

function reportSnapshot(data: () => z.input<typeof DemandReportSchema> | null) {
  const doc = vi.fn(() => ({ get: async () => ({ data }) }));
  Object.defineProperty(adminDb, "doc", { configurable: true, value: doc });
  return doc;
}

afterEach(() => {
  Reflect.deleteProperty(adminAuth, "verifyIdToken");
  Reflect.deleteProperty(adminDb, "doc");
});

describe("GET /api/admin/search-demand", () => {
  it("requires admin authentication and keeps the report private", async () => {
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("returns the typed report for an admin", async () => {
    admin();
    const doc = reportSnapshot(() => report);
    const response = await GET(request(true));
    expect(response.status).toBe(200);
    expect(doc).toHaveBeenCalledWith(DEMAND_REPORT_PATH);
    // A report written before zero-result text existed still reads, with none.
    await expect(response.json()).resolves.toEqual({
      ok: true,
      data: { ...report, zeroResultQueries: [], lookedFor: [] },
    });
  });

  it("treats an invalid report as unavailable data", async () => {
    admin();
    reportSnapshot(() => null);
    const response = await GET(request(true));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true, data: null });
  });

  it("returns a private service error when storage fails", async () => {
    admin();
    Object.defineProperty(adminDb, "doc", {
      configurable: true,
      value: () => ({
        get: async () => {
          throw new Error("unavailable");
        },
      }),
    });
    const response = await GET(request(true));
    expect(response.status).toBe(500);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "Could not read the demand report",
    });
  });
});
