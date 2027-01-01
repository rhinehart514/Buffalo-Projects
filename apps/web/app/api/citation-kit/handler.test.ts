import { describe, expect, it, vi } from "vitest";

import { createCitationKitHandlers } from "./handler";

import { MAX_SAVED_OCCUPATIONS } from "@/citations/contracts";
import type { CitationKit } from "@/citations/kit";
import type { CitationKitStore } from "@/citations/store";

const URL = "https://buffaloprojects.com/api/citation-kit";

function kit(socCode: string): CitationKit | null {
  return socCode === "29-1141"
    ? {
        socCode,
        title: "Registered Nurses",
        path: `/data/jobs/cite?occupation=${socCode}`,
        asOf: "2026-11-09T11:00:00.000Z",
        openings: 4,
        postingsWithPay: 2,
        paragraph: "Registered nurses today.",
        figures: [],
        sources: [],
      }
    : null;
}

function memoryStore(initial: string[] = []): CitationKitStore {
  let saved = initial;
  return {
    async read() {
      return saved;
    },
    async update(_uid, change) {
      saved = change(saved);
      return saved;
    },
  };
}

function handlers(
  overrides: { limit?: Response | null; store?: CitationKitStore } = {},
) {
  return createCitationKitHandlers({
    viewer: async () => "uid-1",
    limit: async () => overrides.limit ?? null,
    store: overrides.store ?? memoryStore(),
    kits: async () => kit,
    now: () => "2026-11-09T12:00:00.000Z",
  });
}

const put = (body: { action: string; socCode: string }) =>
  new Request(URL, { method: "PUT", body: JSON.stringify(body) });

describe("citation kit handlers", () => {
  it("returns a signed-in person's saved occupations with today's paragraph", async () => {
    const response = await handlers({
      store: memoryStore(["29-1141"]),
    }).GET(new Request(URL));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await response.json();
    expect(body.occupations).toHaveLength(1);
    expect(body.occupations[0]).toMatchObject({
      socCode: "29-1141",
      paragraph: "Registered nurses today.",
    });
  });

  it("saves and removes an occupation", async () => {
    const { PUT } = handlers();
    const saved = await PUT(put({ action: "save", socCode: "29-1141" }));
    expect(saved.status).toBe(200);
    expect((await saved.json()).occupations).toHaveLength(1);
    const removed = await PUT(put({ action: "remove", socCode: "29-1141" }));
    expect((await removed.json()).occupations).toEqual([]);
  });

  it("answers 404 for a code with no figures, and 400 for a malformed body", async () => {
    const { PUT } = handlers();
    const unknown = await PUT(put({ action: "save", socCode: "99-9999" }));
    expect(unknown.status).toBe(404);
    const malformed = await PUT(new Request(URL, { method: "PUT" }));
    expect(malformed.status).toBe(400);
  });

  it("answers 409 when the limit of saved occupations is reached", async () => {
    const full = Array.from(
      { length: MAX_SAVED_OCCUPATIONS },
      (_, index) => `11-10${String(index).padStart(2, "0")}`,
    );
    const response = await handlers({ store: memoryStore(full) }).PUT(
      put({ action: "save", socCode: "29-1141" }),
    );
    expect(response.status).toBe(409);
  });

  it("returns the limiter's response before writing", async () => {
    const store = memoryStore();
    const update = vi.spyOn(store, "update");
    const response = await handlers({
      store,
      limit: new Response(null, { status: 429 }),
    }).PUT(put({ action: "save", socCode: "29-1141" }));
    expect(response.status).toBe(429);
    expect(update).not.toHaveBeenCalled();
  });

  it("answers 500 without leaking the cause when the store fails", async () => {
    const failing: CitationKitStore = {
      async read() {
        throw new Error("firestore down");
      },
      async update() {
        throw new Error("firestore down");
      },
    };
    const { GET, PUT } = handlers({ store: failing });
    const read = await GET(new Request(URL));
    const write = await PUT(put({ action: "save", socCode: "29-1141" }));
    expect([read.status, write.status]).toEqual([500, 500]);
    expect(JSON.stringify(await write.json())).not.toContain("firestore");
  });
});
