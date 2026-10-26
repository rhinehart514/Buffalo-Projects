import {
  JOBS_EDITION_IMAGE_SIZE,
  jobsEditionImage,
} from "../_components/jobsEditionImage";

import { SEPTEMBER_2026_JOBS_EDITION } from "@/reports/editions";

export const alt = "Buffalo and WNY jobs snapshot, September 2026";
export const size = JOBS_EDITION_IMAGE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return jobsEditionImage(SEPTEMBER_2026_JOBS_EDITION);
}
