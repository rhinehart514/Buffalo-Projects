import {
  JobsEditionReport,
  jobsEditionMetadata,
} from "../_components/JobsEditionReport";

import { AUGUST_2026_JOBS_EDITION } from "@/reports/editions";

export const metadata = jobsEditionMetadata(AUGUST_2026_JOBS_EDITION);

export default function BuffaloJobsAugust2026() {
  return <JobsEditionReport edition={AUGUST_2026_JOBS_EDITION} />;
}
