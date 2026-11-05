import {
  ALERT_LAYERS,
  AlertsMutationSchema,
  OPTED_OUT,
  type AlertLayer,
  type AlertsView,
} from "@/alerts/contracts";
import type { AlertsStore } from "@/alerts/store";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { describeIntent } from "@/map/publicSearch";
import type { InterpretedPublicSearch } from "@/map/publicSearchJev";

const headers = { "Cache-Control": CACHE_CONTROL.privateNoStore };
const json = (data: AlertsView | { error: string }, status = 200) =>
  jsonResponse(data, { status, headers });

const sameQuery = (left: string, right: string) =>
  left.trim().replace(/\s+/gu, " ").toLowerCase() ===
  right.trim().replace(/\s+/gu, " ").toLowerCase();

interface AlertsDependencies {
  /** The signed-in Builder's uid, or null. */
  viewer: (request: Request) => Promise<string | null>;
  /** Generic write limit; a Response when the caller must wait. */
  limit: (uid: string) => Promise<Response | null>;
  store: AlertsStore;
  /** Search's own interpretation, charged to the viewer's AI budget. */
  interpret: (query: string, uid: string) => Promise<InterpretedPublicSearch>;
  now?: () => string;
}

export function createAlertsHandlers({
  viewer,
  limit,
  store,
  interpret,
  now = () => new Date().toISOString(),
}: AlertsDependencies) {
  async function view(uid: string): Promise<AlertsView> {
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

  async function GET(request: Request) {
    const uid = await viewer(request);
    if (!uid) {
      return json({ error: "Unauthorized" }, 401);
    }
    try {
      return json(await view(uid));
    } catch {
      return json({ error: "Could not load your alerts. Try again." }, 500);
    }
  }

  async function PUT(request: Request) {
    const uid = await viewer(request);
    if (!uid) {
      return json({ error: "Unauthorized" }, 401);
    }
    const limited = await limit(uid);
    if (limited) {
      return limited;
    }
    const parsed = AlertsMutationSchema.safeParse(
      await readJsonBody(request).catch(() => null),
    );
    if (!parsed.success) {
      return json({ error: "Check the fields and try again." }, 400);
    }
    const body = parsed.data;
    try {
      if (body.action === "remove-search") {
        await store.removeSearch(uid, body.id);
      } else if (body.action === "preferences") {
        await store.writePreferences(uid, {
          frequency: body.frequency,
          savedEventAlerts: body.savedEventAlerts,
        });
      } else if (
        // Saving the same words again (say, after signing in) keeps one alert.
        (await store.listSearches(uid)).some((search) =>
          sameQuery(search.query, body.query),
        )
      ) {
        return json(await view(uid));
      } else {
        const { intent, mode } = await interpret(body.query, uid);
        const requested = intent.requestedLayers.filter(
          (layer): layer is AlertLayer =>
            (ALERT_LAYERS as readonly string[]).includes(layer),
        );
        const layers = requested.length
          ? body.layers.filter((layer) => requested.includes(layer))
          : body.layers;
        const saved = await store.addSearch(uid, {
          query: body.query,
          intent,
          mode,
          layers: layers.length ? layers : body.layers,
          createdAt: now(),
        });
        if (!saved) {
          return json(
            { error: "You have 10 saved searches. Remove one to add another." },
            409,
          );
        }
        // Saving a search is the opt-in: someone with no choice on file
        // starts on the daily digest. An explicit choice is never overridden.
        if (!(await store.readPreferences(uid))) {
          await store.writePreferences(uid, {
            frequency: "daily",
            savedEventAlerts: false,
          });
        }
      }
      return json(await view(uid));
    } catch {
      return json({ error: "Could not save your alerts. Try again." }, 500);
    }
  }

  return { GET, PUT };
}
