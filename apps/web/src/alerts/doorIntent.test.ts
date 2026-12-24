import { describe, expect, it } from "vitest";

import {
  MAX_SAVED_SEARCHES,
  type AlertPreferences,
  type SavedSearch,
} from "./contracts";
import { alertDoorPayloadSchema } from "./alertDoorPayload";
import { finishAlertDoor } from "./doorIntent";
import type { AlertsStore } from "./store";

const context = { uid: "ana", email: "ana@example.com" };
const now = () => "2026-11-15T12:00:00.000Z";

function memoryStore(startingSearches = 0) {
  const searches: SavedSearch[] = Array.from(
    { length: startingSearches },
    (_, index) =>
      ({
        id: `s${index}`,
        query: `existing ${index}`,
        intent: {} as SavedSearch["intent"],
        mode: "local",
        layers: ["job"],
        createdAt: now(),
      }) satisfies SavedSearch,
  );
  let preferences: AlertPreferences | null = null;
  const store = {
    listSearches: async () => [...searches],
    addSearch: async (_uid, search) => {
      if (searches.length >= MAX_SAVED_SEARCHES) {
        return null;
      }
      const saved = { ...search, id: `s${searches.length}` };
      searches.push(saved);
      return saved;
    },
    readPreferences: async () => preferences,
    writePreferences: async (_uid, choice) => {
      preferences = { ...choice, checkedThrough: null, updatedAt: now() };
    },
  } as AlertsStore;
  return { store, searches, preferences: () => preferences };
}

describe("alert door intent", () => {
  it("saves the search to the account and sets the chosen cadence", async () => {
    const { store, searches, preferences } = memoryStore();
    const result = await finishAlertDoor(
      alertDoorPayloadSchema.parse({
        query: "barista jobs",
        layers: ["job"],
        frequency: "weekly",
      }),
      context,
      store,
      now,
    );
    expect(searches).toHaveLength(1);
    expect(searches[0]).toMatchObject({
      query: "barista jobs",
      mode: "local",
      layers: ["job"],
    });
    expect(preferences()?.frequency).toBe("weekly");
    expect(result.said).toMatch(/weekly/u);
  });

  it("is idempotent: the same words are not saved twice", async () => {
    const { store, searches } = memoryStore();
    const input = {
      query: "Barista Jobs",
      layers: ["job", "event"],
      frequency: "daily",
    };
    await finishAlertDoor(
      alertDoorPayloadSchema.parse(input),
      context,
      store,
      now,
    );
    const again = await finishAlertDoor(
      alertDoorPayloadSchema.parse({ ...input, query: " barista   jobs " }),
      context,
      store,
      now,
    );
    expect(searches).toHaveLength(1);
    expect(again.said).toMatch(/Already/u);
  });

  it("keeps cadence chosen earlier", async () => {
    const { store, preferences } = memoryStore();
    await store.writePreferences("ana", {
      frequency: "daily",
      savedEventAlerts: true,
    });
    await finishAlertDoor(
      alertDoorPayloadSchema.parse({
        query: "welding",
        layers: ["job"],
        frequency: "weekly",
      }),
      context,
      store,
      now,
    );
    expect(preferences()).toMatchObject({
      frequency: "daily",
      savedEventAlerts: true,
    });
  });

  it("says plainly when the account is full", async () => {
    const { store, searches } = memoryStore(MAX_SAVED_SEARCHES);
    const result = await finishAlertDoor(
      alertDoorPayloadSchema.parse({
        query: "welding",
        layers: ["job"],
        frequency: "daily",
      }),
      context,
      store,
      now,
    );
    expect(searches).toHaveLength(MAX_SAVED_SEARCHES);
    expect(result.said).toMatch(/saved searches/u);
  });

  it("refuses words that carry links, because they are quoted in email", () => {
    expect(
      alertDoorPayloadSchema.safeParse({
        query: "free money http://x.example",
        layers: ["job"],
        frequency: "daily",
      }).success,
    ).toBe(false);
  });
});
