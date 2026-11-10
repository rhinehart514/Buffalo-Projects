import "server-only";

import { JobDescriptionsSchema } from "./descriptionsSchema";

import { readBundledSnapshot } from "@/data/bundledSnapshots";

export const PUBLISHED_JOB_DESCRIPTIONS: ReadonlyMap<string, string> = new Map(
  readBundledSnapshot("descriptions", JobDescriptionsSchema).descriptions.map(
    ({ id, text }) => [id, text],
  ),
);
