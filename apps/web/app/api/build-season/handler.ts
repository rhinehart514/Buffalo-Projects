import { z } from "zod";

import {
  BUILD_SEASON_NOTIFY_WHEN,
  BUILD_SEASON_PIECE_IDS,
  type BuildSeasonNotifyWhen,
  type BuildSeasonPieceId,
} from "@/buildSeason/pieces";
import { readTextWithinLimit } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { isTrustedSiteOrigin } from "@/lib/http/origin";
import { jsonResponse } from "@/lib/http/response";

const inputSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((email) => email.toLowerCase()),
    role: z.enum(["builder", "organization"]),
    consent: z.literal(true),
    website: z.string().max(500),
    /** Set when the sign-up came from one piece's "notify me". */
    notify: z
      .object({
        piece: z.enum(BUILD_SEASON_PIECE_IDS),
        when: z.enum(BUILD_SEASON_NOTIFY_WHEN),
      })
      .strict()
      .optional(),
  })
  .strict();

export type BuildSeasonRole = z.infer<typeof inputSchema>["role"];

export interface BuildSeasonSignup {
  email: string;
  role: BuildSeasonRole;
  notify?: { piece: BuildSeasonPieceId; when: BuildSeasonNotifyWhen };
}

export interface BuildSeasonSignupDeps {
  /** The public site origin, e.g. https://buffaloprojects.com. */
  siteOrigin: string;
  /** Also accept the request's own origin (development and tests). */
  allowRequestOrigin: boolean;
  /** Returns a 429 response when the caller is over the limit. */
  limit: (request: Request) => Promise<Response | null>;
  /** Stores a sign-up once; a repeat never reveals or overwrites the first. */
  save: (signup: BuildSeasonSignup) => Promise<void>;
}

type Reply = { error: string } | { status: "received" };

function reply(body: Reply, status: number) {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.noStore },
  });
}

function parseJson(raw: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false };
  }
}

/** POST /api/build-season: one email and role for the Build Season list. */
export function createBuildSeasonSignupHandler(deps: BuildSeasonSignupDeps) {
  return async function handle(request: Request): Promise<Response> {
    try {
      if (
        !isTrustedSiteOrigin(request, deps.siteOrigin, !deps.allowRequestOrigin)
      ) {
        return reply({ error: "Forbidden" }, 403);
      }

      const limited = await deps.limit(request);
      if (limited) {
        return limited;
      }
      const raw = await readTextWithinLimit(request, 4000);
      if (raw === null) {
        return reply({ error: "Request is too long." }, 413);
      }
      const json = parseJson(raw);
      if (!json.ok) {
        return reply({ error: "Enter your email." }, 400);
      }
      const parsed = inputSchema.safeParse(json.value);
      if (!parsed.success) {
        return reply({ error: "Enter a valid email." }, 400);
      }
      // Bots fill the hidden field; they get the same answer and nothing is saved.
      if (parsed.data.website) {
        return reply({ status: "received" }, 201);
      }
      const { email, role, notify } = parsed.data;
      await deps.save(notify ? { email, role, notify } : { email, role });
      return reply({ status: "received" }, 201);
    } catch {
      return reply(
        { error: "Your sign-up could not be saved. Please try again." },
        503,
      );
    }
  };
}
