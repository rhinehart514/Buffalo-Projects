type ProjectFieldBudgetClass =
  | "api.map-search-public"
  | "api.map-search-ai-day";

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
    return daily ? { allowed: false, response: daily } : generic;
  };
}
