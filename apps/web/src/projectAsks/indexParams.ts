import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { ASKS_PARAMS } from "@/components/public/asksIndex";

type AsksParamName = (typeof ASKS_PARAMS)[keyof typeof ASKS_PARAMS];

export type AsksSearchParams = Partial<
  Record<AsksParamName, string | string[]>
>;

// A malformed cursor starts the list from the top instead of failing the
// page; repeated or overlong values fall back the same way.
const cursorSchema = recordIdSchema.nullable().catch(null);
const querySchema = z
  .string()
  .catch("")
  .transform((query) => query.trim().slice(0, 120));

/** The index's search and page cursor, already validated. */
export function readAsksParams(params: AsksSearchParams) {
  return {
    query: querySchema.parse(params[ASKS_PARAMS.query] ?? ""),
    cursor: cursorSchema.parse(params[ASKS_PARAMS.cursor] ?? null),
  };
}
