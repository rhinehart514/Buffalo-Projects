import { notFound } from "next/navigation";

import { JobsEditionArchive } from "../../_components/JobsEditionArchive";
import {
  JobsEditionReport,
  jobsEditionMetadata,
} from "../../_components/JobsEditionReport";

import { ReadPage } from "@/components/patterns/ReadPage";
import {
  findJobsEdition,
  incomparablePreviousEdition,
  JOBS_EDITIONS,
} from "@/reports/editions";

// Editions are frozen files in the deployment, so every month is prebuilt and
// an unknown month answers a real 404.
export const dynamicParams = false;

interface Props {
  params: Promise<{ month: string }>;
}

export function generateStaticParams() {
  return JOBS_EDITIONS.map(({ edition }) => ({ month: edition }));
}

export async function generateMetadata({ params }: Props) {
  const edition = findJobsEdition((await params).month);
  return edition ? jobsEditionMetadata(edition) : {};
}

export default async function BuffaloJobsEdition({ params }: Props) {
  const edition = findJobsEdition((await params).month);
  if (!edition) {
    notFound();
  }
  return (
    <ReadPage>
      <JobsEditionReport
        edition={edition}
        notComparableWith={incomparablePreviousEdition(edition)}
        after={
          <JobsEditionArchive
            editions={JOBS_EDITIONS}
            current={edition.edition}
          />
        }
      />
    </ReadPage>
  );
}
