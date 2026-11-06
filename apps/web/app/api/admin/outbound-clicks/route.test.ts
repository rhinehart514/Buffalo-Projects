import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

import { OUTBOUND_CLICK_WINDOW_DAYS } from "@/lib/outboundClickReport";
import { OUTBOUND_CLICKS_COLLECTION } from "@/adapters/outboundClicks";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { todayIso } from "@/time/buffaloDate";

const url = "https://buffaloprojects.com/api/admin/outbound-clicks";
const request = (authenticated = false) =>
  new Request(url, {
    headers: authenticated ? { Authorization: "Bearer admin-token" } : {},
  });

function admin() {
  Object.defineProperty(adminAuth, "verifyIdToken", {
    configurable: true,
    value: vi.fn().mockResolvedValue({ uid: "admin-1", admin: true }),
  });
}

function clickDocs(docs: object[] | Error) {
  const where = vi.fn((_field: string, _op: string, _value: string) => ({
    get: async () => {
      if (docs instanceof Error) {
        throw docs;
      }
      return { docs: docs.map((doc) => ({ data: () => doc })) };
    },
  }));
  const collection = vi.fn(() => ({ where }));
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

describe("GET /api/admin/outbound-clicks", () => {
  it("requires admin authentication and never touches the counters", async () => {
    const { collection } = clickDocs([]);
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(collection).not.toHaveBeenCalled();
  });

  it("summarizes the last 30 Buffalo days of counters for an admin", async () => {
    admin();
    const until = todayIso();
    const { collection, where } = clickDocs([
      {
        kind: "job",
        listingId: "job-1",
        organization: "Moog",
        date: until,
        count: 3,
        targets: { apply: 2, source: 1 },
      },
      // A malformed counter is skipped, not fatal.
      { kind: "job", date: "not a date" },
    ]);
    const response = await GET(request(true));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(collection).toHaveBeenCalledWith(OUTBOUND_CLICKS_COLLECTION);
    const [field, op, since = ""] = where.mock.calls[0] ?? [];
    expect([field, op]).toEqual(["date", ">="]);
    const days =
      (Date.parse(`${until}T00:00:00Z`) - Date.parse(`${since}T00:00:00Z`)) /
        86_400_000 +
      1;
    expect(days).toBe(OUTBOUND_CLICK_WINDOW_DAYS);

    const text = await response.text();
    expect(text).toMatch(/^\{"ok":true,"data":/u);
    expect(text).toContain("job-1");
  });

  it("returns a private service error when storage fails", async () => {
    admin();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    clickDocs(new Error("unavailable"));
    const response = await GET(request(true));
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      ok: false,
      error: "Could not read outbound clicks",
    });
    error.mockRestore();
  });
});
