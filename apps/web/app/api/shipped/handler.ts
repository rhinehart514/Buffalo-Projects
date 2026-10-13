import {
  normalizeLink,
  shipSubmissionSchema,
  type Ship,
  type ShipSubmission,
} from "@/shipped/shipLog";

type Body =
  | { readonly ships: readonly Ship[] }
  | { readonly ship: Ship | null }
  | { readonly error: string };

export interface ShippedDependencies {
  /** Origins allowed to post: the site, plus the request's own outside production. */
  readonly allowedOrigins: ReadonlySet<string>;
  readonly enforceRateLimit: (request: Request) => Promise<Response | null>;
  readonly listShips: () => Promise<readonly Ship[]>;
  readonly addShip: (submission: ShipSubmission) => Promise<Ship>;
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

export async function handleShippedPost(
  request: Request,
  deps: ShippedDependencies,
) {
  const origin = request.headers.get("origin");
  if (!origin || !deps.allowedOrigins.has(origin)) {
    return json({ error: "Forbidden" }, 403);
  }

  const raw = await request.text();
  if (raw.length > 4000) {
    return json({ error: "That's too long." }, 413);
  }
  let parsed;
  try {
    parsed = shipSubmissionSchema.safeParse(JSON.parse(raw));
  } catch {
    return json({ error: "Say what you shipped." }, 400);
  }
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

  try {
    return json({ ship: await deps.addShip(parsed.data) }, 201);
  } catch (cause) {
    deps.reportError(
      "Failed to save a ship",
      cause instanceof Error ? cause : String(cause),
    );
    return json({ error: "That didn't save. Try again." }, 503);
  }
}
