import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { GET } from "./route";

import {
  JobReportSummarySchema,
  type JobReportRecord,
} from "@/jobs/reports/schema";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";

const summaryOf = async (response: Response) =>
  z.object({ data: JobReportSummarySchema }).parse(await response.json()).data;

const url = "https://buffaloprojects.com/api/admin/job-reports";
const request = (authenticated = false, query = "") =>
  new Request(`${url}${query}`, {
    headers: authenticated ? { Authorization: "Bearer admin-token" } : {},
  });

const report: JobReportRecord = {
  jobId: "acv-auctions-support-abc",
  jobRecordId: "source-1:42",
  employer: "ACV Auctions",
  sourceId: "source-1",
  sourceOrganization: "43North",
  reason: "closed",
  note: "Link 404s",
  createdAt: new Date().toISOString(),
  ipHash: "secret-hash",
};

function admin() {
  Object.defineProperty(adminAuth, "verifyIdToken", {
    configurable: true,
    value: vi.fn().mockResolvedValue({ uid: "admin-1", admin: true }),
  });
}

function reportsCollection(docs: Array<{ id: string; data: unknown }>) {
  const where = vi.fn();
  const query = {
    where,
    orderBy: () => query,
    limit: () => query,
    get: async () => ({
      docs: docs.map((doc) => ({ id: doc.id, data: () => doc.data })),
    }),
  };
  where.mockReturnValue(query);
  const collection = vi.fn(() => query);
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: collection,
  });
  return { collection, where };
}

afterEach(() => {
  Reflect.deleteProperty(adminAuth, "verifyIdToken");
  Reflect.deleteProperty(adminDb, "collection");
});

describe("GET /api/admin/job-reports", () => {
  it("requires an admin and stays private", async () => {
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("returns grouped reports without reporter hashes", async () => {
    admin();
    const { collection, where } = reportsCollection([
      { id: "r1", data: report },
    ]);
    const response = await GET(request(true, "?days=30"));
    expect(response.status).toBe(200);
    expect(collection).toHaveBeenCalledWith("jobReports");
    expect(where).toHaveBeenCalledWith("createdAt", ">=", expect.any(String));
    const raw = await response.clone().text();
    const summary = await summaryOf(response);
    expect(summary.days).toBe(30);
    expect(summary.total).toBe(1);
    expect(summary.groups).toHaveLength(1);
    expect(raw).not.toContain("secret-hash");
  });

  it("defaults to seven days and caps the window", async () => {
    admin();
    reportsCollection([]);
    const fallback = await summaryOf(await GET(request(true, "?days=nope")));
    expect(fallback.days).toBe(7);
    const capped = await summaryOf(await GET(request(true, "?days=999")));
    expect(capped.days).toBe(90);
  });

  it("returns a private error when storage fails", async () => {
    admin();
    Object.defineProperty(adminDb, "collection", {
      configurable: true,
      value: () => {
        throw new Error("unavailable");
      },
    });
    const response = await GET(request(true));
    expect(response.status).toBe(500);
  });
});
