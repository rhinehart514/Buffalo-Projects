import { existsSync, readFileSync } from "node:fs";

import type { PublishedJob } from "../src/jobs/schema";
import {
  buildJobOrganizationCatalog,
  JobOrganizationCatalogSchema,
} from "../src/organizations/jobOrganizations";

import { atomicJsonWrite } from "./atomic-write";

export function writeJobOrganizationCatalog(
  path: string,
  jobs: readonly PublishedJob[],
  generatedAt: string,
): ReturnType<typeof buildJobOrganizationCatalog> {
  const previous = existsSync(path)
    ? JobOrganizationCatalogSchema.parse(JSON.parse(readFileSync(path, "utf8")))
    : null;
  const catalog = JobOrganizationCatalogSchema.parse(
    buildJobOrganizationCatalog(previous, jobs, generatedAt),
  );
  atomicJsonWrite(path, catalog);
  return catalog;
}
