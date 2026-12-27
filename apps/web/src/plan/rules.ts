import { STEP_RULES } from "@/openings/steps/catalog";
import type { StepRule } from "@/openings/steps/contracts";

/**
 * The quoted rules every plan is worked out from. The one place that names
 * where they are kept, so a test can hand a plan its own.
 */
export const planRules = (): readonly StepRule[] => STEP_RULES;
