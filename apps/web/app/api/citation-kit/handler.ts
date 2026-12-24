import {
  CitationKitMutationSchema,
  type CitationKitView,
} from "@/citations/contracts";
import type { CitationKit } from "@/citations/kit";
import { mutateCitationKit, readCitationKit } from "@/citations/ownerWorkflow";
import type { CitationKitStore } from "@/citations/store";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { logger } from "@/utils/logger";

const headers = { "Cache-Control": CACHE_CONTROL.privateNoStore };
const json = (data: CitationKitView | { error: string }, status = 200) =>
  jsonResponse(data, { status, headers });

interface CitationKitDependencies {
  /** The signed-in Builder's uid, or null. */
  viewer: (request: Request) => Promise<string | null>;
  /** Generic write limit; a Response when the caller must wait. */
  limit: (uid: string) => Promise<Response | null>;
  store: CitationKitStore;
  /** Loads what is published now, and answers with its kits by SOC code. */
  kits: () => Promise<(socCode: string) => CitationKit | null>;
  now?: () => string;
}

export function createCitationKitHandlers({
  viewer,
  limit,
  store,
  kits,
  now = () => new Date().toISOString(),
}: CitationKitDependencies) {
  async function GET(request: Request) {
    const uid = await viewer(request);
    if (!uid) {
      return json({ error: "Unauthorized" }, 401);
    }
    try {
      return json(await readCitationKit({ store, kit: await kits() }, uid));
    } catch (error) {
      logger.error("Citation kit read failed", error);
      return json(
        { error: "Could not load your occupations. Try again." },
        500,
      );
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
    const parsed = CitationKitMutationSchema.safeParse(
      await readJsonBody(request).catch(() => null),
    );
    if (!parsed.success) {
      return json({ error: "Check the occupation and try again." }, 400);
    }
    try {
      const result = await mutateCitationKit(
        { store, kit: await kits(), now },
        uid,
        parsed.data,
      );
      if (result.kind === "unknown") {
        return json({ error: "No figures are kept for that occupation." }, 404);
      }
      return result.kind === "full"
        ? json({ error: result.message }, 409)
        : json(result.view);
    } catch (error) {
      logger.error("Citation kit write failed", error);
      return json(
        { error: "Could not save your occupations. Try again." },
        500,
      );
    }
  }

  return { GET, PUT };
}
