import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { BUILD_AREA_PARAMS } from "@/components/public/buildArea";

type BuildAreaParamName =
  (typeof BUILD_AREA_PARAMS)[keyof typeof BUILD_AREA_PARAMS];

export type BuildAreaSearchParams = Partial<
  Record<BuildAreaParamName, string | string[]>
>;

// A malformed cursor starts its section from the top instead of failing the
// whole page; repeated or overlong values fall back the same way.
const cursorSchema = recordIdSchema.nullable().catch(null);
const querySchema = z
  .string()
  .catch("")
  .transform((query) => query.trim().slice(0, 120));

/** The hub's search and per-section page cursors, already validated. */
export function readBuildAreaParams(params: BuildAreaSearchParams) {
  return {
    askQuery: querySchema.parse(params[BUILD_AREA_PARAMS.askQuery] ?? ""),
    askCursor: cursorSchema.parse(params[BUILD_AREA_PARAMS.askCursor] ?? null),
    exhibitCursor: cursorSchema.parse(
      params[BUILD_AREA_PARAMS.exhibitCursor] ?? null,
    ),
    outputCursor: cursorSchema.parse(
      params[BUILD_AREA_PARAMS.outputCursor] ?? null,
    ),
  };
}
