import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { z } from "zod";

const collectionsSchema = z.array(
  z.object({
    slug: z.string().min(1),
    label: z.string().min(1),
    jobCount: z.number().int().positive(),
    indexable: z.boolean(),
  }),
);

type PublishedJobCollection = z.infer<typeof collectionsSchema>[number];

const webRoot = fileURLToPath(new URL("../..", import.meta.url));

/**
 * Job collections computed from the same published snapshot and projection
 * the production server renders. The daily jobs refresh adds and drops
 * employers, so E2E picks its subjects here instead of hardcoding names.
 */
export function publishedJobCollections(
  kind: "employer" | "location" | "sector",
): readonly PublishedJobCollection[] {
  const output = execFileSync(
    "node_modules/.bin/tsx",
    ["tests/support/printJobCollections.ts", kind],
    { cwd: webRoot, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
  );
  return collectionsSchema.parse(JSON.parse(output));
}
