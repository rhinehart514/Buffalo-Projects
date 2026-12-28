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
    'The numbers in a report, as its page shows them, with its period, sources, page URL and CSV link. report "buffalo-jobs" (default) is the monthly WNY jobs report: openings, employers, sectors, posted pay, listing age, like-for-like change, and coverage against federal estimates. report "tech-hiring" is the monthly WNY tech hiring edition: all and tech postings by employer, occupation, seniority and work mode, opened and closed totals and advertised pay. report "coverage" is how much of WNY hiring we read today, by county and industry.',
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
    "Jobs, establishments and average weekly pay by NAICS industry in the eight WNY counties, from the Bureau of Labor Statistics each quarter, with the change in jobs from a year earlier. Nothing is estimated: a figure the bureau withholds is null and its county named, and a sum that leaves one out is a floor. Jobs held, not openings.",
  by: "Buffalo Projects",
  effect: "reads",
  path: "/data/jobs",
  input: getIndustryEmploymentInputSchema,
  output: getIndustryEmploymentOutputSchema,
  run: (input) => readIndustryEmployment(input),
});
