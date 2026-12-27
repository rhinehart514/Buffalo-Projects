import { z } from "zod";

import catalogJson from "./catalog.json";
import { pageSourceSchema, type StepRule, stepRulesSchema } from "./contracts";
import orderJson from "./order.json";

/** Parsed once; a rule that breaks its contract fails the build and tests. */
export const STEP_RULES: readonly StepRule[] =
  stepRulesSchema.parse(catalogJson);

/** Whose words put one step after another, for every `after` in the list. */
export const STEP_ORDER = z
  .array(
    z
      .object({ step: z.string(), after: z.string(), source: pageSourceSchema })
      .strict(),
  )
  .parse(orderJson);
