import { z } from "zod";

import { compileProjectBrief } from "@/intelligence/projectField/brief";
import {
  compileProjectFieldCandidates,
  selectProjectFieldCandidates,
  type ProjectFieldCapabilityCatalog,
} from "@/intelligence/projectField/candidates";
import {
  compileProjectField,
  MAX_PROJECT_FIELD_CANDIDATES,
  type CompiledProjectField,
} from "@/intelligence/projectField/compiler";
import { interpretAndCompileProjectField } from "@/intelligence/projectField/interpreter";
import { readTextWithinLimit } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import type { BuffaloNowProjection } from "@/queries/buffaloNow";
import type { JevRunner } from "@/services/jev";

const MAX_BODY_BYTES = 4_096;
const MAX_INTENT_LENGTH = 2_000;

const projectFieldRequestSchema = z
  .object({
    intent: z.string().trim().min(1).max(MAX_INTENT_LENGTH),
  })
  .strict();

interface ProjectFieldRateLimitResult {
  readonly allowed: boolean;
  readonly limit?: number;
  readonly remaining?: number;
  readonly reset?: number;
  readonly response?: Response;
}

interface ProjectFieldHandlerDependencies {
  readonly createContextId: () => string;
  readonly enforceRateLimit: (
    request: Request,
  ) => Promise<ProjectFieldRateLimitResult>;
  readonly getCapabilityCatalog: () => ProjectFieldCapabilityCatalog;
  readonly getBuffaloNowProjection: () => BuffaloNowProjection;
  readonly now: () => string;
  /** Jev makes every decision; null (no TYPESAFE_API_KEY) answers 503. */
  readonly jev: JevRunner | null;
  /** Total time every Jev call in one request may take; defaults to 25 s. */
  readonly deadlineMs?: number;
}

/** Inside the route's 30 s maxDuration, with room to answer. */
const DEFAULT_JEV_DEADLINE_MS = 25_000;

/**
 * Binds one abort deadline to every Jev call in a request, so slow or
 * throttled upstream answers end the request instead of the platform timeout.
 */
function withDeadline(run: JevRunner, signal: AbortSignal): JevRunner {
  return (request, options) => {
    signal.throwIfAborted();
    return run(request, { ...options, signal });
  };
}

const PRIVATE_RESPONSE_HEADERS = {
  "Cache-Control": CACHE_CONTROL.privateNoStore,
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
} as const;

function withPrivateHeaders(response: Response): Response {
  for (const [name, value] of Object.entries(PRIVATE_RESPONSE_HEADERS)) {
    response.headers.set(name, value);
  }
  return response;
}

function errorResponse(
  status: number,
  code: string,
  message: string,
): Response {
  return jsonResponse(
    { error: { code, message } },
    { status, headers: PRIVATE_RESPONSE_HEADERS },
  );
}

function emptyProjectField(
  contextId: string,
  intent: string,
  generatedAt: string,
): CompiledProjectField {
  return compileProjectField({
    scope: { kind: "working-context", contextId, retention: "ephemeral" },
    generatedAt,
    contextSummary: intent,
    candidates: [],
    changes: [],
    interpretation: { matches: [], meaningfulChanges: [], moves: [] },
  });
}

export function createProjectFieldHandler({
  createContextId,
  enforceRateLimit,
  getCapabilityCatalog,
  getBuffaloNowProjection,
  now,
  jev,
  deadlineMs = DEFAULT_JEV_DEADLINE_MS,
}: ProjectFieldHandlerDependencies) {
  return async function handleProjectField(
    request: Request,
  ): Promise<Response> {
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return errorResponse(
        413,
        "REQUEST_TOO_LARGE",
        "Project Field request is too large",
      );
    }

    const rateLimit = await enforceRateLimit(request);
    if (!rateLimit.allowed) {
      return rateLimit.response
        ? withPrivateHeaders(rateLimit.response)
        : errorResponse(429, "RATE_LIMITED", "Too many requests");
    }

    let rawBody: unknown;
    try {
      const rawText = await readTextWithinLimit(
        request,
        MAX_BODY_BYTES,
        "bytes",
      );
      if (rawText === null) {
        return errorResponse(
          413,
          "REQUEST_TOO_LARGE",
          "Project Field request is too large",
        );
      }
      rawBody = JSON.parse(rawText);
    } catch {
      return errorResponse(400, "INVALID_JSON", "Request body must be JSON");
    }

    const parsed = projectFieldRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return errorResponse(
        400,
        "INVALID_REQUEST",
        `Request must contain only an intent between 1 and ${MAX_INTENT_LENGTH} characters`,
      );
    }

    const contextId = createContextId();
    const generatedAt = now();
    const scope = {
      kind: "working-context" as const,
      contextId,
      retention: "ephemeral" as const,
    };

    try {
      const admitted = compileProjectFieldCandidates(
        getBuffaloNowProjection(),
        getCapabilityCatalog(),
      );
      const candidates = selectProjectFieldCandidates(
        admitted,
        parsed.data.intent,
        MAX_PROJECT_FIELD_CANDIDATES,
      );
      if (candidates.length > 0 && !jev) {
        throw new Error("TYPESAFE_API_KEY is not set");
      }
      const compiled =
        candidates.length === 0 || !jev
          ? emptyProjectField(contextId, parsed.data.intent, generatedAt)
          : await interpretAndCompileProjectField(
              {
                scope,
                generatedAt,
                contextSummary: parsed.data.intent,
                candidates,
                changes: [],
              },
              withDeadline(jev, AbortSignal.timeout(deadlineMs)),
            );
      const brief = compileProjectBrief({ compiled });
      const headers = new Headers(PRIVATE_RESPONSE_HEADERS);
      if (rateLimit.limit !== undefined) {
        headers.set("X-RateLimit-Limit", String(rateLimit.limit));
      }
      if (rateLimit.remaining !== undefined) {
        headers.set("X-RateLimit-Remaining", String(rateLimit.remaining));
      }
      if (rateLimit.reset !== undefined) {
        headers.set(
          "X-RateLimit-Reset",
          String(Math.ceil(rateLimit.reset / 1_000)),
        );
      }
      return jsonResponse(
        {
          contextId,
          projections: {
            projectField: compiled.projectField,
            meaningfulChanges: compiled.meaningfulChanges,
            strongestMoves: compiled.strongestMoves,
            projectBrief: brief.projectBrief,
          },
          markdown: brief.markdown,
        },
        { headers },
      );
    } catch {
      return errorResponse(
        503,
        "PROJECT_FIELD_UNAVAILABLE",
        "Project Field is temporarily unavailable",
      );
    }
  };
}
