import { GLOBAL_RATE_LIMIT_KEY } from "@/lib/http/rateLimit";
import { jsonResponse } from "@/lib/http/response";

type ProjectFieldBudgetClass =
  | "api.map-search-public"
  | "api.map-search-ai-day"
  | "api.project-field-global-day";

interface GenericRateLimitResult {
  readonly allowed: boolean;
  readonly limit?: number;
  readonly remaining?: number;
  readonly reset?: number;
  readonly response?: Response;
}

interface ProjectFieldRateLimitDependencies {
  readonly enforceBudget: (
    budget: ProjectFieldBudgetClass,
    identifier: string,
  ) => Promise<Response | null>;
  readonly enforceGeneric: (
    request: Request,
  ) => Promise<GenericRateLimitResult>;
  readonly identify: (request: Request) => string;
}

/** Compose generic abuse protection with locally bounded paid-model budgets. */
export function createProjectFieldRateLimiter({
  enforceBudget,
  enforceGeneric,
  identify,
}: ProjectFieldRateLimitDependencies) {
  return async function enforceProjectFieldRateLimit(request: Request) {
    const generic = await enforceGeneric(request);
    if (!generic.allowed) {
      return generic;
    }

    const identifier = identify(request);
    const hourly = await enforceBudget("api.map-search-public", identifier);
    if (hourly) {
      return { allowed: false, response: hourly };
    }
    const daily = await enforceBudget("api.map-search-ai-day", identifier);
    if (daily) {
      return { allowed: false, response: daily };
    }
    // One shared ceiling on paid Jev work, whoever is asking.
    const shared = await enforceBudget(
      "api.project-field-global-day",
      GLOBAL_RATE_LIMIT_KEY,
    );
    return shared
      ? { allowed: false, response: sharedBudgetExhausted(shared) }
      : generic;
  };
}

/** Says plainly that the whole site's budget is spent, not this visitor's. */
function sharedBudgetExhausted(limited: Response): Response {
  if (limited.status !== 429) {
    return limited;
  }
  const retryAfter = limited.headers.get("Retry-After");
  return jsonResponse(
    {
      error: {
        code: "AI_DAILY_BUDGET_EXHAUSTED",
        message:
          "Project Field has used today's AI budget. Try again tomorrow.",
      },
    },
    {
      status: 429,
      headers: retryAfter ? { "Retry-After": retryAfter } : {},
    },
  );
}
