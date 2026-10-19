import type { z } from "zod";

import {
  feedbackSubmissionSchema,
  normalizeLink,
  shipSubmissionSchema,
  type Feedback,
  type FeedbackSubmission,
  type Ship,
  type ShipSubmission,
} from "@/shipped/shipLog";

/** Who is asking to put a ship on a profile, as the server verified it. */
export type ShipIdentity =
  | { readonly status: "signed-out" }
  | { readonly status: "not-public" }
  | {
      readonly status: "builder";
      readonly owner: {
        readonly uid: string;
        readonly handle: string;
        readonly name: string;
      };
    };

type Body =
  | { readonly ships: readonly Ship[] }
  | { readonly ship: Ship | null }
  | { readonly feedback: Feedback | null }
  | { readonly error: string };

export interface ShippedDependencies {
  /** Origins allowed to post: the site, plus the request's own outside production. */
  readonly allowedOrigins: ReadonlySet<string>;
  readonly enforceRateLimit: (request: Request) => Promise<Response | null>;
  /** The site-wide weekly ceiling, spent only by posts that will be stored. */
  readonly enforceWeeklyCap: (
    kind: "ship" | "feedback",
  ) => Promise<Response | null>;
  readonly listShips: () => Promise<readonly Ship[]>;
  /** Resolves the Bearer token; called only for a profile ship. */
  readonly identify: (request: Request) => Promise<ShipIdentity>;
  readonly addShip: (
    submission: ShipSubmission,
    owner: Extract<ShipIdentity, { status: "builder" }>["owner"] | null,
  ) => Promise<Ship>;
  /** Null when the ship is missing or hidden. */
  readonly addFeedback: (
    submission: FeedbackSubmission,
  ) => Promise<Feedback | null>;
  readonly reportError: (message: string, cause: Error | string) => void;
}

function json(body: Body, status = 200, cache = "no-store") {
  return Response.json(body, { status, headers: { "Cache-Control": cache } });
}

/**
 * The public ship log. Cached at the edge for a few seconds so a room full of
 * open pages, each refreshing, reads Firestore once rather than per phone.
 */
export async function handleShippedGet(deps: ShippedDependencies) {
  try {
    return json(
      { ships: await deps.listShips() },
      200,
      "public, s-maxage=5, stale-while-revalidate=25",
    );
  } catch (cause) {
    deps.reportError(
      "Failed to read the ship log",
      cause instanceof Error ? cause : String(cause),
    );
    return json({ error: "The ship log is unavailable." }, 503);
  }
}

/** Same-origin, size-capped JSON, or the response that refuses it. */
async function readJson(
  request: Request,
  deps: ShippedDependencies,
): Promise<{ readonly raw: string } | { readonly refused: Response }> {
  const origin = request.headers.get("origin");
  if (!origin || !deps.allowedOrigins.has(origin)) {
    return { refused: json({ error: "Forbidden" }, 403) };
  }
  const raw = await request.text();
  if (raw.length > 4000) {
    return { refused: json({ error: "That's too long." }, 413) };
  }
  return { raw };
}

/** The schema's verdict on a JSON body; malformed JSON fails like bad fields. */
function parseBody<Schema extends z.ZodType>(schema: Schema, raw: string) {
  try {
    return schema.safeParse(JSON.parse(raw));
  } catch {
    return schema.safeParse(null);
  }
}

export async function handleShippedPost(
  request: Request,
  deps: ShippedDependencies,
) {
  const read = await readJson(request, deps);
  if ("refused" in read) {
    return read.refused;
  }
  const parsed = parseBody(shipSubmissionSchema, read.raw);
  if (!parsed.success) {
    return json({ error: "Say what you shipped, in a line." }, 400);
  }
  if (parsed.data.link && !normalizeLink(parsed.data.link)) {
    return json({ error: "That link doesn't look like a web address." }, 400);
  }

  const limited = await deps.enforceRateLimit(request);
  if (limited) {
    return limited;
  }
  // Bots get the same answer as people, and nothing is stored.
  if (parsed.data.website) {
    return json({ ship: null }, 201);
  }
  const capped = await deps.enforceWeeklyCap("ship");
  if (capped) {
    return capped;
  }

  let owner = null;
  if (parsed.data.onProfile) {
    const identity = await deps.identify(request);
    if (identity.status === "signed-out") {
      return json({ error: "Sign in to put this on your profile." }, 401);
    }
    if (identity.status === "not-public") {
      return json(
        { error: "Make your profile public to show ships on it." },
        409,
      );
    }
    owner = identity.owner;
  }

  try {
    return json({ ship: await deps.addShip(parsed.data, owner) }, 201);
  } catch (cause) {
    deps.reportError(
      "Failed to save a ship",
      cause instanceof Error ? cause : String(cause),
    );
    return json({ error: "That didn't save. Try again." }, 503);
  }
}

export async function handleFeedbackPost(
  request: Request,
  deps: ShippedDependencies,
) {
  const read = await readJson(request, deps);
  if ("refused" in read) {
    return read.refused;
  }
  const parsed = parseBody(feedbackSubmissionSchema, read.raw);
  if (!parsed.success) {
    return json({ error: "Say something, in a line or two." }, 400);
  }

  const limited = await deps.enforceRateLimit(request);
  if (limited) {
    return limited;
  }
  if (parsed.data.website) {
    return json({ feedback: null }, 201);
  }
  const capped = await deps.enforceWeeklyCap("feedback");
  if (capped) {
    return capped;
  }

  try {
    const feedback = await deps.addFeedback(parsed.data);
    if (!feedback) {
      return json({ error: "That ship isn't on the board anymore." }, 404);
    }
    return json({ feedback }, 201);
  } catch (cause) {
    deps.reportError(
      "Failed to save feedback",
      cause instanceof Error ? cause : String(cause),
    );
    return json({ error: "That didn't save. Try again." }, 503);
  }
}
