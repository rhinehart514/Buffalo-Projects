import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { z } from "zod";

const collectionsSchema = z.array(
  z.object({
    slug: z.string().min(1),
    label: z.string().min(1),
    jobCount: z.number().int().positive(),
    indexable: z.boolean(),
    /** What the page's robots tag says: indexable, or holding its index. */
    indexed: z.boolean(),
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
    // The history ledger is server-only; this condition resolves that guard
    // to the empty module the server build uses.
    ["--conditions=react-server", "tests/support/printJobCollections.ts", kind],
    { cwd: webRoot, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
  );
  return collectionsSchema.parse(JSON.parse(output));
}
