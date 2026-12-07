import { JobsEditionArchive } from "../_components/JobsEditionArchive";
import {
  JobsEditionReport,
  jobsEditionMetadata,
} from "../_components/JobsEditionReport";

import { ReadPage } from "@/components/patterns/ReadPage";
import {
  incomparablePreviousEdition,
  JOBS_EDITIONS,
  LATEST_JOBS_EDITION,
} from "@/reports/editions";

// The address that always shows the newest monthly edition, so links and
// search rank collect here; each month also keeps its own page.
export const metadata = jobsEditionMetadata(LATEST_JOBS_EDITION, {
  latest: true,
});

export default function BuffaloJobsReport() {
  return (
    <ReadPage>
      <JobsEditionReport
        edition={LATEST_JOBS_EDITION}
        notComparableWith={incomparablePreviousEdition(LATEST_JOBS_EDITION)}
        latest
        after={
          <JobsEditionArchive
            editions={JOBS_EDITIONS}
            current={LATEST_JOBS_EDITION.edition}
          />
        }
      />
    </ReadPage>
  );
}
