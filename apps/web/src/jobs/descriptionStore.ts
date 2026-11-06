import "server-only";

import { JobDescriptionsSchema } from "./descriptionsSchema";

import descriptionsJson from "@/data/job-descriptions.json";

export const PUBLISHED_JOB_DESCRIPTIONS: ReadonlyMap<string, string> = new Map(
  JobDescriptionsSchema.parse(descriptionsJson).descriptions.map(
    ({ id, text }) => [id, text],
  ),
);
