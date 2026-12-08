// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";

import { GET } from "./route";

import { adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

afterEach(() => {
  Reflect.deleteProperty(adminDb, "collection");
});

describe("GET /api/health", () => {
  it("answers without touching Firestore by default", async () => {
    const response = await GET(new Request("https://example.test/api/health"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({ status: "ok", sha: null });
  });

  it("reports a deep check without exposing configuration", async () => {
    const fixture = createFirestoreFixture();
    Object.assign(adminDb, { collection: fixture.db.collection });

    const response = await GET(
      new Request("https://example.test/api/health?deep=1"),
    );
    const body: object = await response.json();

    expect(Object.keys(body).sort()).toEqual(["firestore", "status"]);
    expect([200, 503]).toContain(response.status);
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=15");
  });
});
