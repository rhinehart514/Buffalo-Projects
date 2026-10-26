import {
  JobsEditionReport,
  jobsEditionMetadata,
} from "../_components/JobsEditionReport";

import {
  AUGUST_2026_JOBS_EDITION,
  SEPTEMBER_2026_JOBS_EDITION,
} from "@/reports/editions";

export const metadata = jobsEditionMetadata(SEPTEMBER_2026_JOBS_EDITION);

export default function BuffaloJobsSeptember2026() {
  return (
    <JobsEditionReport
      edition={SEPTEMBER_2026_JOBS_EDITION}
      notComparableWith={AUGUST_2026_JOBS_EDITION}
    />
  );
}
