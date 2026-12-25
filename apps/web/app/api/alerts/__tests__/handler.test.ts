import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAlertsHandlers } from "../handler";

import {
  AlertsViewSchema,
  MAX_SAVED_SEARCHES,
  type AlertsMutation,
  type AlertPreferences,
  type SavedSearch,
} from "@/alerts/contracts";
import type { AlertsStore } from "@/alerts/store";
import { buildLocalSearchIntent } from "@/search/publicSearch";

function memoryStore() {
  const searches = new Map<string, SavedSearch[]>();
  const preferences = new Map<string, AlertPreferences>();
  let next = 0;
  const store: AlertsStore = {
    listSearches: async (uid) => [...(searches.get(uid) ?? [])],
    addSearch: async (uid, search) => {
      const list = searches.get(uid) ?? [];
      if (list.length >= MAX_SAVED_SEARCHES) {
        return null;
      }
      next += 1;
      const saved = { ...search, id: `search${next}` };
      searches.set(uid, [saved, ...list]);
      return saved;
    },
    removeSearch: async (uid, id) => {
      searches.set(
        uid,
        (searches.get(uid) ?? []).filter((search) => search.id !== id),
      );
    },
    updateSearchIntent: async () => undefined,
    readPreferences: async (uid) => preferences.get(uid) ?? null,
    writePreferences: async (uid, choice) => {
      preferences.set(uid, {
        checkedThrough: preferences.get(uid)?.checkedThrough ?? null,
        ...choice,
        updatedAt: "2026-09-25T00:00:00.000Z",
      });
    },
    markChecked: async () => undefined,
    loadSubscribers: async () => [],
    recipients: async () => new Map(),
  };
  return { store, searches, preferences };
}

const request = (
  body?: AlertsMutation | { action: "preferences"; frequency: "hourly" },
) => {
  const init: RequestInit = { method: body === undefined ? "GET" : "PUT" };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
  }
  return new Request("http://localhost/api/alerts", init);
};

describe("/api/alerts", () => {
  let memory: ReturnType<typeof memoryStore>;
  const viewer = vi.fn(async () => "owner" as string | null);
  const limit = vi.fn(async () => null as Response | null);
  const interpret = vi.fn(async (query: string) => ({
    intent: buildLocalSearchIntent(query),
    mode: "jev" as const,
  }));
  let handlers: ReturnType<typeof createAlertsHandlers>;

  beforeEach(() => {
    vi.clearAllMocks();
    memory = memoryStore();
    handlers = createAlertsHandlers({
      viewer,
      limit,
      store: memory.store,
      interpret,
      now: () => "2026-09-25T12:00:00.000Z",
    });
  });

  it("rejects signed-out reads and writes before touching storage", async () => {
    viewer.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    expect((await handlers.GET(request())).status).toBe(401);
    expect(
      (await handlers.PUT(request({ action: "remove-search", id: "x" })))
        .status,
    ).toBe(401);
    expect(interpret).not.toHaveBeenCalled();
  });

  it("starts opted out: nothing is emailed before a choice", async () => {
    const response = await handlers.GET(request());
    await expect(response.json()).resolves.toEqual({
      searches: [],
      preferences: { frequency: "off", savedEventAlerts: false },
    });
  });

  it("saves a search with search's interpretation and opts into the daily digest", async () => {
    const response = await handlers.PUT(
      request({
        action: "save-search",
        query: "  healthcare jobs ",
        layers: ["job", "event"],
      }),
    );
    expect(response.status).toBe(200);
    expect(interpret).toHaveBeenCalledWith("healthcare jobs", "owner");
    const body = AlertsViewSchema.parse(await response.json());
    // The query names jobs, so the alert watches jobs only.
    expect(body.searches).toEqual([
      expect.objectContaining({ query: "healthcare jobs", layers: ["job"] }),
    ]);
    expect(body.preferences).toEqual({
      frequency: "daily",
      savedEventAlerts: false,
    });
    expect(memory.searches.get("owner")?.[0]).toMatchObject({
      mode: "jev",
      createdAt: "2026-09-25T12:00:00.000Z",
    });
  });

  it("never overrides an explicit choice when another search is saved", async () => {
    await handlers.PUT(
      request({
        action: "preferences",
        frequency: "weekly",
        savedEventAlerts: true,
      }),
    );
    await handlers.PUT(
      request({
        action: "save-search",
        query: "maker events",
        layers: ["event"],
      }),
    );
    expect(memory.preferences.get("owner")).toMatchObject({
      frequency: "weekly",
      savedEventAlerts: true,
    });
  });

  it("keeps one alert when the same words are saved again", async () => {
    await handlers.PUT(
      request({
        action: "save-search",
        query: "maker events",
        layers: ["event"],
      }),
    );
    const again = await handlers.PUT(
      request({
        action: "save-search",
        query: " Maker  Events",
        layers: ["event"],
      }),
    );
    expect(again.status).toBe(200);
    expect(AlertsViewSchema.parse(await again.json()).searches).toHaveLength(1);
    expect(interpret).toHaveBeenCalledTimes(1);
  });

  it("caps saved searches and removes them by id", async () => {
    for (let index = 0; index < MAX_SAVED_SEARCHES; index += 1) {
      await handlers.PUT(
        request({
          action: "save-search",
          query: `jobs ${index}`,
          layers: ["job"],
        }),
      );
    }
    const full = await handlers.PUT(
      request({ action: "save-search", query: "one more", layers: ["job"] }),
    );
    expect(full.status).toBe(409);
    await handlers.PUT(request({ action: "remove-search", id: "search1" }));
    expect(memory.searches.get("owner")).toHaveLength(MAX_SAVED_SEARCHES - 1);
  });

  it("validates mutations and honors the write limit", async () => {
    expect(
      (
        await handlers.PUT(
          request({ action: "preferences", frequency: "hourly" }),
        )
      ).status,
    ).toBe(400);
    limit.mockResolvedValueOnce(new Response(null, { status: 429 }));
    expect(
      (await handlers.PUT(request({ action: "remove-search", id: "search1" })))
        .status,
    ).toBe(429);
  });
});
