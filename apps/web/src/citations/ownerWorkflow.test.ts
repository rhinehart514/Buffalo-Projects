import { describe, expect, it } from "vitest";

import { MAX_SAVED_OCCUPATIONS } from "./contracts";
import type { CitationKit } from "./kit";
import { mutateCitationKit, readCitationKit } from "./ownerWorkflow";
import type { CitationKitStore } from "./store";

function memoryStore(initial: string[] = []): CitationKitStore & {
  saved: string[];
} {
  const store = {
    saved: initial,
    async read() {
      return store.saved;
    },
    async update(
      _uid: string,
      change: (occupations: readonly string[]) => string[],
    ) {
      store.saved = change(store.saved);
      return store.saved;
    },
  };
  return store;
}

const known = new Map([
  ["29-1141", "Registered Nurses"],
  ["15-1252", "Software Developers"],
]);

function kit(socCode: string): CitationKit | null {
  const title = known.get(socCode);
  return title
    ? {
        socCode,
        title,
        path: `/data/jobs/cite?occupation=${socCode}`,
        asOf: "2026-11-09T11:00:00.000Z",
        openings: 4,
        paragraph: `${title} today.`,
        figures: [],
        sources: [
          {
            id: "buffalo-projects",
            name: "Buffalo Projects, job postings",
            citation: `Buffalo Projects, ${title}.`,
            url: "https://buffaloprojects.com",
          },
        ],
      }
    : null;
}

const now = () => "2026-11-09T12:00:00.000Z";

describe("citation kit owner workflow", () => {
  it("keeps only codes and returns today's paragraph for each, newest first", async () => {
    const store = memoryStore(["15-1252"]);
    const result = await mutateCitationKit({ store, kit, now }, "builder-1", {
      action: "save",
      socCode: "29-1141",
    });
    expect(store.saved).toEqual(["29-1141", "15-1252"]);
    expect(result).toEqual({
      kind: "saved",
      view: {
        occupations: [
          {
            socCode: "29-1141",
            title: "Registered Nurses",
            path: "/data/jobs/cite?occupation=29-1141",
            asOf: "2026-11-09T11:00:00.000Z",
            paragraph: "Registered Nurses today.",
            text: "Registered Nurses today.\n\nSources:\nBuffalo Projects, Registered Nurses.",
          },
          expect.objectContaining({ socCode: "15-1252" }),
        ],
      },
    });
  });

  it("does not duplicate an occupation saved twice, and removes one", async () => {
    const store = memoryStore(["29-1141", "15-1252"]);
    await mutateCitationKit({ store, kit, now }, "builder-1", {
      action: "save",
      socCode: "15-1252",
    });
    expect(store.saved).toEqual(["15-1252", "29-1141"]);
    await mutateCitationKit({ store, kit, now }, "builder-1", {
      action: "remove",
      socCode: "15-1252",
    });
    expect(store.saved).toEqual(["29-1141"]);
  });

  it("refuses an occupation no kit exists for, without writing", async () => {
    const store = memoryStore();
    await expect(
      mutateCitationKit({ store, kit, now }, "builder-1", {
        action: "save",
        socCode: "99-9999",
      }),
    ).resolves.toEqual({ kind: "unknown" });
    expect(store.saved).toEqual([]);
  });

  it("refuses one more than the limit and leaves the list alone", async () => {
    const full = Array.from(
      { length: MAX_SAVED_OCCUPATIONS },
      (_, index) => `11-${String(1000 + index)}`,
    );
    const store = memoryStore(full);
    const result = await mutateCitationKit({ store, kit, now }, "builder-1", {
      action: "save",
      socCode: "29-1141",
    });
    expect(result).toEqual({
      kind: "full",
      message: "You have 12 saved occupations. Remove one to add another.",
    });
    expect(store.saved).toEqual(full);
  });

  it("drops a saved code the state no longer reports from the view", async () => {
    const view = await readCitationKit(
      { store: memoryStore(["99-9999", "29-1141"]), kit },
      "builder-1",
    );
    expect(view.occupations.map((entry) => entry.socCode)).toEqual(["29-1141"]);
  });
});
