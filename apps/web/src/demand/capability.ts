import { z } from "zod";

import { LOOKED_FOR_KINDS } from "./lookedFor";
import {
  readSearchGaps,
  searchGapsOpen,
  SearchGapsSchema,
  type SearchGapsOptions,
} from "./publicGaps";

import { CannotCall, defineCapability } from "@/kernel/contract";

const input = z
  .object({
    kind: z
      .enum(LOOKED_FOR_KINDS)
      .optional()
      .describe("Only this kind; any is searches across kinds"),
  })
  .strict();

/** What was searched for here and not found; a test hands in its own read. */
export function searchGapsCapability({
  read = readSearchGaps,
}: Partial<SearchGapsOptions> = {}) {
  return defineCapability({
    name: "list_search_gaps",
    title: "What Buffalo searched for and couldn't find here",
    about:
      "List the topics searched for on Buffalo Projects over the last four weeks that found nothing or only one or two results: kinds of jobs and skills, event topics, funding and organization fields. Use when someone wants to know what to offer, list or start in Buffalo. It counts searches, never people, from a fixed list of topics, and leaves out anything searched on only a few days. An empty list means nothing has passed that floor yet.",
    by: "Buffalo Projects",
    effect: "reads",
    open: searchGapsOpen,
    path: "/",
    input,
    output: SearchGapsSchema,
    async run({ kind }) {
      const all = await read().catch((cause: unknown) => {
        throw new CannotCall(
          "unavailable",
          "Could not read the search gaps. Try again later.",
          { cause },
        );
      });
      return kind
        ? { ...all, gaps: all.gaps.filter((gap) => gap.kind === kind) }
        : all;
    },
  });
}

export const listSearchGaps = searchGapsCapability();
