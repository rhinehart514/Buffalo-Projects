import type { ImageProvenance, ImageReviewState } from "./schema";

export function normalizeImageProvenance(value: unknown): ImageProvenance {
  switch (value) {
    case "employer":
    case "official_careers_page":
    case "official_ats":
    case "source_page":
    case "third_party":
      return value;
    default:
      return "unknown";
  }
}

export function normalizeImageReviewState(value: unknown): ImageReviewState {
  switch (value) {
    case "unreviewed":
    case "reviewed":
    case "rejected":
      return value;
    default:
      return "unknown";
  }
}
