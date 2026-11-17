import { listedForProfilesBeta } from "@/domain/profilesBeta";
import { verifyAdmin } from "@/lib/http/adminAuth";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { enforce } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";
import { logger } from "@/utils/logger";
import {
  priorSeedInputSchema,
  type PriorSeedPreview,
  type PriorSeedResult,
} from "@/waitlist/contracts";
import {
  planPriorEntries,
  type PriorAccount,
  type PriorRequest,
} from "@/waitlist/rules";
import {
  listWaitlist,
  readPriorSources,
  seedPriorEntries,
  waitlistEntryId,
  waitlistOpenedAt,
  type WaitlistStoreOptions,
} from "@/waitlist/store";

interface AdminIdentity {
  readonly uid: string;
}

interface PriorSources {
  readonly accounts: PriorAccount[];
  readonly requests: PriorRequest[];
}

export interface AdminPriorDependencies {
  readonly authenticate: (request: Request) => Promise<AdminIdentity | null>;
  readonly limit: (uid: string) => Promise<Response | null>;
  readonly listed: (email: string) => boolean;
  /** Every account and early-access request (readPriorSources). */
  readonly sources: () => Promise<PriorSources>;
  readonly store: WaitlistStoreOptions;
}

const PRIVATE = { "Cache-Control": CACHE_CONTROL.privateNoStore };

function json<T>(body: T, status = 200) {
  return jsonResponse(body, { status, headers: PRIVATE });
}

function dependencies(
  overrides: Partial<AdminPriorDependencies>,
): AdminPriorDependencies {
  const store = overrides.store ?? {};
  return {
    authenticate: async (request) => {
      const admin = await verifyAdmin(request);
      return admin ? { uid: admin.uid } : null;
    },
    limit: (uid) => enforce("api.admin", uid),
    listed: listedForProfilesBeta,
    sources: () => readPriorSources(store),
    store,
    ...overrides,
  };
}

/**
 * Bringing the people who were here before the waitlist opened onto the line,
 * at the front. Admin only. The first call counts and writes nothing; only a
 * second call with `confirm: true` writes. Nobody is emailed either way.
 */
export function createAdminPriorHandlers(
  overrides: Partial<AdminPriorDependencies> = {},
) {
  const deps = dependencies(overrides);

  async function plan() {
    const { accounts, requests } = await deps.sources();
    const openedAt = deps.store.openedAt ?? waitlistOpenedAt();
    const everyone = planPriorEntries(accounts, requests, openedAt);
    const plans = planPriorEntries(accounts, requests, openedAt, deps.listed);
    return { plans, listed: everyone.length - plans.length };
  }

  /** POST /api/admin/waitlist/prior: `{ confirm?: boolean }`. */
  async function seed(request: Request): Promise<Response> {
    const admin = await deps.authenticate(request);
    if (!admin) {
      return jsonResponse(
        { error: "Unauthorized" },
        {
          status: adminRejectionStatus(request, "unauthorized"),
          headers: PRIVATE,
        },
      );
    }
    const limited = await deps.limit(admin.uid);
    if (limited) {
      return limited;
    }
    const parsed = priorSeedInputSchema.safeParse(
      await readJsonBody(request, { maxBytes: 1024 }).catch(() => null),
    );
    if (!parsed.success) {
      return json({ error: "Send { confirm: true } to add them." }, 400);
    }
    try {
      const { plans, listed } = await plan();
      if (parsed.data.confirm) {
        const { written, kept } = await seedPriorEntries(plans, deps.store);
        const body: PriorSeedResult = { mode: "written", written, kept };
        return json(body);
      }
      const present = new Set(
        (await listWaitlist(deps.store)).map((entry) => entry.id),
      );
      const adding = plans.filter(
        (entry) => !present.has(waitlistEntryId(entry.email)),
      );
      const body: PriorSeedPreview = {
        mode: "preview",
        // An address with an account counts as an account even when its
        // early-access request came first.
        accounts: adding.filter((entry) => entry.uid !== null).length,
        earlyAccess: adding.filter((entry) => entry.uid === null).length,
        alreadyInLine: plans.length - adding.length,
        listed,
      };
      return json(body);
    } catch (error) {
      logger.error("[admin/waitlist/prior] request failed", error);
      return json(
        { error: "The people who were here before could not be read." },
        503,
      );
    }
  }

  return { seed };
}
