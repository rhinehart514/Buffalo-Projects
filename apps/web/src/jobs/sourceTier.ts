import type { SourceTier } from "./schema";

/**
 * Whether a source tier is the employer speaking for itself. A job an
 * Organization's own team posted on Buffalo Projects (`organization-posted`)
 * is trusted at the same level as the employer's own careers system
 * (`canonical-employer`): both are the employer's record of its own opening.
 */
export function isEmployerOwnTier(tier: SourceTier): boolean {
  return tier === "canonical-employer" || tier === "organization-posted";
}
