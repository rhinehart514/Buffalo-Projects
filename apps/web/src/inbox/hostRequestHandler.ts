import {
  hostedEventId,
  hostRequestMessage,
  hostRequestSchema,
} from "./hostRequests";
import {
  createHostRequestStore,
  type HostRequestStore,
} from "./hostRequestStore";

import { verifyNetworkSubject } from "@/lib/http/networkAuth";
import { enforce } from "@/lib/http/rateLimit";

export interface HostRequestDeps {
  readonly authenticate: (request: Request) => Promise<string | null>;
  /** One budget per account, so nobody floods the review queue. */
  readonly limit: (uid: string) => Promise<Response | null>;
  readonly store: HostRequestStore;
  readonly now: () => Date;
  /** Whether this person may host a night for this Project of theirs. */
  readonly onProject: (uid: string, projectId: string) => Promise<boolean>;
}

/** Signed-in people through their Firebase token, five requests a day each. */
export function productionHostRequestDeps(
  onProject: HostRequestDeps["onProject"],
): HostRequestDeps {
  return {
    onProject,
    authenticate: async (request) =>
      (await verifyNetworkSubject(request))?.uid ?? null,
    limit: (uid) => enforce("api.event-host-request", `uid:${uid}`),
    store: createHostRequestStore(),
    now: () => new Date(),
  };
}

function reply(
  body:
    | { readonly error: string }
    | { readonly eventId: string; readonly status: "waiting" }
    | { readonly requests: Awaited<ReturnType<HostRequestStore["mine"]>> },
  status: number,
): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

/** The request read against the schema; too long or not JSON reads as null. */
async function readHostRequest(request: Request) {
  const raw = await request.text();
  try {
    return hostRequestSchema.safeParse(
      raw.length > 8000 ? null : JSON.parse(raw),
    );
  } catch {
    return hostRequestSchema.safeParse(null);
  }
}

/**
 * /api/events/host: a signed-in person asks to host an event, and reads back
 * where their requests stand. Their event waits for review (ADR 0008).
 */
export function createHostRequestHandler(deps: HostRequestDeps) {
  async function signedIn(request: Request) {
    return deps.authenticate(request);
  }

  return {
    async GET(request: Request): Promise<Response> {
      const uid = await signedIn(request);
      if (!uid) {
        return reply({ error: "Sign in to see your events." }, 401);
      }
      try {
        return reply({ requests: await deps.store.mine(uid) }, 200);
      } catch {
        return reply({ error: "Your events didn't load. Try again." }, 503);
      }
    },

    async POST(request: Request): Promise<Response> {
      const uid = await signedIn(request);
      if (!uid) {
        return reply({ error: "Sign in to host an event." }, 401);
      }
      const limited = await deps.limit(uid);
      if (limited) {
        return limited;
      }
      const parsed = await readHostRequest(request);
      if (!parsed.success) {
        return reply(
          {
            error:
              parsed.error.issues[0]?.message ??
              "Some of that didn't read right.",
          },
          400,
        );
      }
      const { projectId } = parsed.data;
      if (projectId && !(await deps.onProject(uid, projectId))) {
        return reply(
          { error: "Only people on that project can host for it." },
          403,
        );
      }
      const eventId = hostedEventId();
      try {
        const created = await deps.store.submit(
          hostRequestMessage(parsed.data, { uid, eventId }, deps.now()),
        );
        return created
          ? reply({ eventId, status: "waiting" }, 201)
          : reply({ error: "That request is already in. Try again." }, 409);
      } catch {
        return reply({ error: "That didn't go through. Try again." }, 503);
      }
    },
  };
}
