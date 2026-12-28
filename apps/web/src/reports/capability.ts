import {
  getIndustryEmploymentInputSchema,
  getIndustryEmploymentOutputSchema,
  readIndustryEmployment,
} from "./industryAnswer";
import {
  getJobsReportInputSchema,
  getJobsReportOutputSchema,
  readJobsReport,
} from "./jobsReport";

import { defineCapability } from "@/kernel/contract";

export const getJobsReport = defineCapability({
  name: "get_jobs_report",
  title: "Get a Buffalo jobs report edition",
  about:
    "One month's report with its sources, page and CSV. buffalo-jobs: openings, employers, sectors, posted pay, listing age, change, against federal estimates. tech-hiring: tech postings by employer, occupation, seniority and work mode, opened and closed. coverage: how much of WNY hiring we read today, by county and industry.",
  by: "Buffalo Projects",
  effect: "reads",
  path: "/reports",
  input: getJobsReportInputSchema,
  output: getJobsReportOutputSchema,
  run: (input, { now }) => readJobsReport(input, now),
});

export const getIndustryEmployment = defineCapability({
  name: "get_industry_employment",
  title: "Get jobs by industry in Western New York",
  about:
    "Jobs held, establishments and average weekly pay by industry in the eight WNY counties, from the Bureau of Labor Statistics, with the change from a year earlier. A figure it withholds is null, and a sum without one is a floor. Not openings.",
  by: "Buffalo Projects",
  effect: "reads",
  path: "/data/jobs",
  input: getIndustryEmploymentInputSchema,
  output: getIndustryEmploymentOutputSchema,
  run: (input) => readIndustryEmployment(input),
});
