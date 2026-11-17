import { listedForProfilesBeta } from "@/domain/profilesBeta";
import { verifyAdmin } from "@/lib/http/adminAuth";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { enforce } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";
import { logger } from "@/utils/logger";
import {
  adminActionInputSchema,
  type AdminWaitlistResponse,
} from "@/waitlist/contracts";
import {
  adminRow,
  compareEntries,
  placesById,
  statusOf,
} from "@/waitlist/rules";
import {
  admitEntries,
  listWaitlist,
  undoAdmissions,
  type WaitlistStoreOptions,
} from "@/waitlist/store";

interface AdminIdentity {
  readonly uid: string;
  readonly email: string | null;
}

export interface AdminWaitlistDependencies {
  readonly authenticate: (request: Request) => Promise<AdminIdentity | null>;
  readonly limit: (uid: string) => Promise<Response | null>;
  readonly listed: (email: string) => boolean;
  readonly store: WaitlistStoreOptions;
}

const PRIVATE = { "Cache-Control": CACHE_CONTROL.privateNoStore };

function json<T>(body: T, status = 200) {
  return jsonResponse(body, { status, headers: PRIVATE });
}

function dependencies(
  overrides: Partial<AdminWaitlistDependencies>,
): AdminWaitlistDependencies {
  return {
    authenticate: async (request) => {
      const admin = await verifyAdmin(request);
      return admin ? { uid: admin.uid, email: admin.email } : null;
    },
    limit: (uid) => enforce("api.admin", uid),
    listed: listedForProfilesBeta,
    store: {},
    ...overrides,
  };
}

/**
 * The owner's view of the line. Admin only (custom claim or ADMIN_EMAILS,
 * through verifyAdmin). Nobody is let in automatically: every admission is
 * one of these requests.
 */
export function createAdminWaitlistHandlers(
  overrides: Partial<AdminWaitlistDependencies> = {},
) {
  const deps = dependencies(overrides);

  async function asAdmin(
    request: Request,
    operation: (admin: AdminIdentity) => Promise<Response>,
  ): Promise<Response> {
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
    try {
      return await operation(admin);
    } catch (error) {
      logger.error("[admin/waitlist] request failed", error);
      return json({ error: "The waitlist could not be read or changed." }, 503);
    }
  }

  /** GET /api/admin/waitlist: the line in order, then everyone let in from it. */
  function list(request: Request) {
    return asAdmin(request, async () => {
      const all = await listWaitlist(deps.store);
      const places = placesById(all);
      const row = (entry: (typeof all)[number]) =>
        adminRow(entry, places.get(entry.id) ?? null, deps.listed(entry.email));
      const waiting = all
        .filter((entry) => statusOf(entry) === "waiting")
        .sort(compareEntries);
      const admitted = all
        .filter((entry) => statusOf(entry) === "admitted")
        .sort((left, right) =>
          (left.admittedAt ?? "") < (right.admittedAt ?? "") ? 1 : -1,
        );
      const body: AdminWaitlistResponse = {
        line: waiting.map(row),
        admitted: admitted.map(row),
        counts: {
          waiting: waiting.length,
          admitted: admitted.length,
          removed: all.filter((entry) => statusOf(entry) === "removed").length,
        },
      };
      return json(body);
    });
  }

  /** POST /api/admin/waitlist: `{ action: "admit" | "undo", ids }`. */
  function act(request: Request) {
    return asAdmin(request, async (admin) => {
      const parsed = adminActionInputSchema.safeParse(
        await readJsonBody(request, { maxBytes: 16_384 }).catch(() => null),
      );
      if (!parsed.success) {
        return json({ error: "Choose between 1 and 100 people." }, 400);
      }
      const { action, ids } = parsed.data;
      const result =
        action === "admit"
          ? await admitEntries(ids, admin.email ?? admin.uid, deps.store)
          : await undoAdmissions(ids, deps.store);
      return json(result);
    });
  }

  return { list, act };
}
