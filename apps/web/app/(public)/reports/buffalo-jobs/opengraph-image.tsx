import {
  JOBS_EDITION_IMAGE_SIZE,
  jobsEditionImage,
} from "../_components/jobsEditionImage";

import { LATEST_JOBS_EDITION } from "@/reports/editions";

export const alt = `Buffalo jobs report, ${LATEST_JOBS_EDITION.monthLabel}`;
export const size = JOBS_EDITION_IMAGE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return jobsEditionImage(LATEST_JOBS_EDITION);
}
