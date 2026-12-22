// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { savedLookupResultSchema } from "@/next-steps/contracts";
import * as saved from "@/next-steps/savedNow";

/**
 * POST /api/saved through its real handler. It is open to anyone, so what
 * matters is what it refuses and that only a listing's public facts leave.
 */

const read = vi.spyOn(saved, "savedSources").mockResolvedValue(
  new Map([
    [
      "funding:buffalo-angels",
      {
        now: {
          id: "funding:buffalo-angels",
          kind: "funding",
          title: "Buffalo Angels",
          organization: "Western New York Venture Association",
          path: "/funding/buffalo-angels",
          date: null,
          detail: null,
          facts: [],
        },
        location: "a location the page doesn't ask for",
        summary: "",
        watched: null,
      },
    ],
  ]),
);
const asking = (...ids: string[]) => JSON.stringify({ ids });
const { POST } = await import("./route");

const post = (body: string) =>
  POST(
    new Request("https://buffaloprojects.com/api/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    }),
  );

beforeEach(() => vi.clearAllMocks());
afterAll(() => vi.restoreAllMocks());

describe("POST /api/saved", () => {
  it("answers with each listing as its source has it now, and nothing else", async () => {
    const response = await post(asking("funding:buffalo-angels"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    const body: unknown = await response.json();
    expect(savedLookupResultSchema.parse(body).items[0]?.title).toBe(
      "Buffalo Angels",
    );
    expect(JSON.stringify(body)).not.toContain("a location");
    expect(read).toHaveBeenCalledWith(
      ["funding:buffalo-angels"],
      expect.any(Date),
    );
  });

  it.each([
    [
      "more than 100 ids",
      asking(...Array<string>(101).fill("funding:buffalo-angels")),
    ],
    ["no ids", "{}"],
    ["a body that isn't JSON", "not json"],
    ["a body over the size limit", asking("a".repeat(41_000))],
  ])("refuses %s before reading anything", async (_case, body) => {
    expect((await post(body)).status).toBe(400);
    expect(read).not.toHaveBeenCalled();
  });

  it("keeps the reason to itself when the record can't be read", async () => {
    read.mockRejectedValueOnce(new Error("bucket name and key"));
    const response = await post(asking("funding:buffalo-angels"));
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("bucket");
  });
});
