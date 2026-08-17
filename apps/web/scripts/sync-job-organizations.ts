#!/usr/bin/env tsx

import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { PublishedJobsSnapshot } from "../src/jobs/publishedSnapshot";
import {
  buildJobOrganizationCatalog,
  type JobOrganizationCatalog,
} from "../src/organizations/jobOrganizations";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const jobsPath = join(appRoot, "src", "data", "jobs-snapshot.json");
const organizationsPath = join(
  appRoot,
  "src",
  "data",
  "job-organizations-snapshot.json",
);

const jobs = JSON.parse(
  readFileSync(jobsPath, "utf8"),
) as PublishedJobsSnapshot;
const previous = existsSync(organizationsPath)
  ? (JSON.parse(
      readFileSync(organizationsPath, "utf8"),
    ) as JobOrganizationCatalog)
  : null;
const catalog = buildJobOrganizationCatalog(
  previous,
  jobs.jobs,
  jobs.generatedAt,
);
const temporaryPath = `${organizationsPath}.tmp`;
writeFileSync(temporaryPath, `${JSON.stringify(catalog, null, 2)}\n`, "utf8");
renameSync(temporaryPath, organizationsPath);
console.log(
  JSON.stringify({
    generatedAt: catalog.generatedAt,
    organizations: catalog.organizations.length,
    activeOrganizations: catalog.organizations.filter(
      (organization) => organization.activeOpeningCount > 0,
    ).length,
  }),
);
