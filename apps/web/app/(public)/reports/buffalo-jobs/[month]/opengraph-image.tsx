import {
  JOBS_EDITION_IMAGE_SIZE,
  jobsEditionImage,
} from "../../_components/jobsEditionImage";

import { findJobsEdition, LATEST_JOBS_EDITION } from "@/reports/editions";

export const alt = "Buffalo and WNY jobs snapshot";
export const size = JOBS_EDITION_IMAGE_SIZE;
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ month: string }>;
}) {
  const edition = findJobsEdition((await params).month) ?? LATEST_JOBS_EDITION;
  return jobsEditionImage(edition);
}
