import { AlertsMutationSchema, type AlertsView } from "@/alerts/contracts";
import { readAlerts, mutateAlerts } from "@/alerts/ownerWorkflow";
import type { AlertsStore } from "@/alerts/store";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import type { InterpretedPublicSearch } from "@/search/publicSearchJev";
import { logger } from "@/utils/logger";

const headers = { "Cache-Control": CACHE_CONTROL.privateNoStore };
const json = (data: AlertsView | { error: string }, status = 200) =>
  jsonResponse(data, { status, headers });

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
  async function GET(request: Request) {
    const uid = await viewer(request);
    if (!uid) {
      return json({ error: "Unauthorized" }, 401);
    }
    try {
      return json(await readAlerts(store, uid));
    } catch (error) {
      logger.error("Alert read failed", error);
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
      const result = await mutateAlerts({ store, interpret, now }, uid, body);
      return result.kind === "full"
        ? json({ error: result.message }, 409)
        : json(result.view);
    } catch (error) {
      logger.error("Alert write failed", error);
      return json({ error: "Could not save your alerts. Try again." }, 500);
    }
  }

  return { GET, PUT };
}
