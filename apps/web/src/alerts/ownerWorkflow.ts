import {
  MAX_SAVED_SEARCHES,
  OPTED_OUT,
  type AlertsMutation,
  type AlertsView,
} from "./contracts";
import { narrowAlertLayers, sameAlertQuery } from "./searchIdentity";
import type { AlertsStore } from "./store";

import { describeIntent } from "@/search/publicSearch";
import type { InterpretedPublicSearch } from "@/search/publicSearchJev";

export async function readAlerts(
  store: AlertsStore,
  uid: string,
): Promise<AlertsView> {
  const [searches, preferences] = await Promise.all([
    store.listSearches(uid),
    store.readPreferences(uid),
  ]);
  const { frequency, savedEventAlerts } = preferences ?? OPTED_OUT;
  return {
    searches: searches.map((search) => ({
      id: search.id,
      query: search.query,
      layers: search.layers,
      createdAt: search.createdAt,
      interpretation: describeIntent(search.intent),
    })),
    preferences: { frequency, savedEventAlerts },
  };
}

export async function mutateAlerts(
  dependencies: {
    store: AlertsStore;
    interpret: (query: string, uid: string) => Promise<InterpretedPublicSearch>;
    now: () => string;
  },
  uid: string,
  mutation: AlertsMutation,
): Promise<
  { kind: "saved"; view: AlertsView } | { kind: "full"; message: string }
> {
  const { store, interpret, now } = dependencies;
  if (mutation.action === "remove-search") {
    await store.removeSearch(uid, mutation.id);
  } else if (mutation.action === "preferences") {
    await store.writePreferences(uid, {
      frequency: mutation.frequency,
      savedEventAlerts: mutation.savedEventAlerts,
    });
  } else if (
    !(await store.listSearches(uid)).some((search) =>
      sameAlertQuery(search.query, mutation.query),
    )
  ) {
    const { intent, mode } = await interpret(mutation.query, uid);
    const saved = await store.addSearch(uid, {
      query: mutation.query,
      intent,
      mode,
      layers: narrowAlertLayers(mutation.layers, intent.requestedLayers),
      createdAt: now(),
    });
    if (!saved) {
      return {
        kind: "full",
        message: `You have ${MAX_SAVED_SEARCHES} saved searches. Remove one to add another.`,
      };
    }
    if (!(await store.readPreferences(uid))) {
      await store.writePreferences(uid, {
        frequency: "daily",
        savedEventAlerts: false,
      });
    }
  }
  return { kind: "saved", view: await readAlerts(store, uid) };
}
