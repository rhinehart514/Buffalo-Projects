#!/usr/bin/env tsx

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { bundledSnapshotFile } from "../src/data/bundledSnapshots";
import { PublishedJobsSnapshotSchema } from "../src/jobs/schema";

import { writeJobOrganizationCatalog } from "./job-organization-catalog";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const jobsPath = join(appRoot, bundledSnapshotFile("jobs"));
const organizationsPath = join(
  appRoot,
  "src",
  "data",
  "job-organizations-snapshot.json",
);

const jobs = PublishedJobsSnapshotSchema.parse(
  JSON.parse(readFileSync(jobsPath, "utf8")),
);
const catalog = writeJobOrganizationCatalog(
  organizationsPath,
  jobs.jobs,
  jobs.generatedAt,
);
console.log(
  JSON.stringify({
    generatedAt: catalog.generatedAt,
    organizations: catalog.organizations.length,
    activeOrganizations: catalog.organizations.filter(
      (organization) => organization.activeOpeningCount > 0,
    ).length,
  }),
);
