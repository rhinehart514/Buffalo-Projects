import type { z } from "zod";

import {
  applyHostCommand,
  giveBack,
  giveBackSchema,
  hashLineupToken,
  hostCommandSchema,
  type Lineup,
  type LineupEvent,
  lineupOpen,
  MAX_LINEUP_ENTRIES,
  newSpot,
  publicLineup,
  type PublicLineup,
  takeSpotSchema,
} from "./lineup";
import { lineupName } from "./nightPoster";

/** Thrown inside `update` to refuse a change and answer with it. */
export class LineupRefusal extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export interface LineupStore {
  read: (eventId: string) => Promise<Lineup>;
  /** Read, change and write in one transaction. */
  update: (
    eventId: string,
    change: (lineup: Lineup) => Lineup,
  ) => Promise<Lineup>;
}

export interface LineupDeps {
  readonly siteOrigin: string;
  readonly allowRequestOrigin: boolean;
  readonly eventFor: (eventId: string) => Promise<LineupEvent | null>;
  /** The signed-in person's uid, or null. */
  readonly authenticate: (request: Request) => Promise<string | null>;
  readonly isHost: (uid: string, event: LineupEvent) => Promise<boolean>;
  /**
   * A Project this person is on, as it takes a spot: its own name and its
   * public link. Null when they aren't on it.
   */
  readonly projectSpot: (
    uid: string,
    projectId: string,
  ) => Promise<{ readonly name: string; readonly link: string | null } | null>;
  readonly limit: (request: Request) => Promise<Response | null>;
  readonly store: LineupStore;
  readonly now: () => number;
}

type Reply =
  | PublicLineup
  | { readonly error: string }
  | { readonly status: "released" }
  | { readonly id: string; readonly token: string };

function reply(body: Reply, status: number): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function readBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<z.ZodSafeParseResult<z.output<T>>> {
  const raw = await request.text();
  try {
    return schema.safeParse(raw.length > 2000 ? null : JSON.parse(raw));
  } catch {
    return schema.safeParse(null);
  }
}

const NO_LINEUP = "This event has no lineup.";

/**
 * /api/events/<id>/lineup. Anyone reads it and takes a spot with a name;
 * the token that comes back lets the same browser give the spot back, and
 * nothing else about the person is stored. Only the event's host reorders,
 * removes and moves "now".
 */
export function createLineupHandler(deps: LineupDeps) {
  function guard(request: Request): Response | null {
    const origin = request.headers.get("origin");
    const allowed = new Set([deps.siteOrigin]);
    if (deps.allowRequestOrigin) {
      allowed.add(new URL(request.url).origin);
    }
    return origin && allowed.has(origin)
      ? null
      : reply({ error: "Forbidden" }, 403);
  }

  async function hostFor(request: Request, event: LineupEvent) {
    const uid = await deps.authenticate(request);
    return uid !== null && (await deps.isHost(uid, event));
  }

  async function view(request: Request, eventId: string, lineup?: Lineup) {
    const event = await deps.eventFor(eventId);
    if (!event) {
      return reply({ error: NO_LINEUP }, 404);
    }
    const [current, canHost] = await Promise.all([
      lineup ?? deps.store.read(eventId),
      hostFor(request, event),
    ]);
    return reply(publicLineup(current, event, deps.now(), canHost), 200);
  }

  /** The project a signed-in person on it is putting forward, or a refusal. */
  async function projectFor(request: Request, projectId: string) {
    const uid = await deps.authenticate(request);
    if (!uid) {
      return reply({ error: "Sign in to take a spot for a project." }, 401);
    }
    const project = await deps.projectSpot(uid, projectId);
    return (
      project ??
      reply({ error: "Only people on that project can take its spot." }, 403)
    );
  }

  async function take(request: Request, eventId: string) {
    const event = await deps.eventFor(eventId);
    if (!event) {
      return reply({ error: NO_LINEUP }, 404);
    }
    if (!lineupOpen(event, deps.now())) {
      return reply({ error: "This night is over." }, 409);
    }
    const parsed = await readBody(request, takeSpotSchema);
    if (!parsed.success) {
      const linkIssue = parsed.error.issues.some(
        (issue) => issue.path[0] === "link",
      );
      return reply(
        {
          error: linkIssue
            ? "That link doesn't look right. Leave it empty or paste the whole address."
            : "Use letters for your name, up to 60 characters.",
        },
        400,
      );
    }
    const spot = newSpot();
    // Bots fill the hidden field; they get the same answer and nothing is saved.
    if (parsed.data.website) {
      return reply(spot, 201);
    }
    const { projectId } = parsed.data;
    const project = projectId ? await projectFor(request, projectId) : null;
    if (project instanceof Response) {
      return project;
    }
    await deps.store.update(eventId, (lineup) => {
      if (lineup.entries.length >= MAX_LINEUP_ENTRIES) {
        throw new LineupRefusal("The lineup is full.", 409);
      }
      if (
        projectId &&
        lineup.entries.some((entry) => entry.projectId === projectId)
      ) {
        throw new LineupRefusal(
          "That project already has a spot on this night.",
          409,
        );
      }
      return {
        ...lineup,
        entries: [
          ...lineup.entries,
          {
            id: spot.id,
            name: project ? lineupName(project.name) : parsed.data.name,
            link: project ? project.link : (parsed.data.link ?? null),
            tokenHash: hashLineupToken(spot.token),
            createdAt: new Date(deps.now()).toISOString(),
            projectId: projectId ?? null,
          },
        ],
      };
    });
    return reply(spot, 201);
  }

  async function release(request: Request, eventId: string) {
    const event = await deps.eventFor(eventId);
    if (!event) {
      return reply({ error: NO_LINEUP }, 404);
    }
    const parsed = await readBody(request, giveBackSchema);
    if (!parsed.success) {
      return reply({ error: "That spot can't be given back here." }, 400);
    }
    const tokenHash = hashLineupToken(parsed.data.token);
    await deps.store.update(eventId, (lineup) => {
      const entry = lineup.entries.find(({ id }) => id === parsed.data.id);
      if (!entry || entry.tokenHash !== tokenHash) {
        throw new LineupRefusal("That spot can't be given back here.", 403);
      }
      return giveBack(lineup, entry.id);
    });
    return reply({ status: "released" }, 200);
  }

  async function host(request: Request, eventId: string) {
    const event = await deps.eventFor(eventId);
    if (!event) {
      return reply({ error: NO_LINEUP }, 404);
    }
    if (!(await hostFor(request, event))) {
      return reply(
        { error: "Only the event's host can change the lineup." },
        403,
      );
    }
    const parsed = await readBody(request, hostCommandSchema);
    if (!parsed.success) {
      return reply({ error: "That change isn't one the lineup takes." }, 400);
    }
    const next = await deps.store.update(eventId, (lineup) =>
      applyHostCommand(lineup, parsed.data),
    );
    return view(request, eventId, next);
  }

  async function run(work: () => Promise<Response>): Promise<Response> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof LineupRefusal) {
        return reply({ error: error.message }, error.status);
      }
      return reply({ error: "The lineup is unavailable. Try again." }, 503);
    }
  }

  async function guarded(
    request: Request,
    work: () => Promise<Response>,
  ): Promise<Response> {
    return run(async () => {
      const blocked = guard(request) ?? (await deps.limit(request));
      return blocked ?? work();
    });
  }

  return {
    GET: (request: Request, eventId: string) =>
      run(() => view(request, eventId)),
    POST: (request: Request, eventId: string) =>
      guarded(request, () => take(request, eventId)),
    DELETE: (request: Request, eventId: string) =>
      guarded(request, () => release(request, eventId)),
    PATCH: (request: Request, eventId: string) =>
      guarded(request, () => host(request, eventId)),
  };
}
