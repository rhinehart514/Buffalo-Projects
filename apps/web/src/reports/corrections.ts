/**
 * Corrections to published report editions, shown near the top of every
 * edition published before the correction. Wording names our mistake and
 * never the employer that asked to be removed.
 */
export interface ReportCorrection {
  /** The day the corrected figures were published. */
  on: string;
  /** Editions published before this day carry the correction. */
  appliesToPublishedBefore: string;
  text: string;
}

export const REPORT_CORRECTIONS: readonly ReportCorrection[] = [
  {
    on: "2026-10-14",
    appliesToPublishedBefore: "2026-10-14",
    text: "An earlier version of this report counted some salary estimates as employer-posted pay, because of a bug in how we read one job source. It also included listings from an employer that asked to be removed. We removed both and recalculated every figure.",
  },
];

export function correctionsFor(publishedOn: string): ReportCorrection[] {
  return REPORT_CORRECTIONS.filter(
    (correction) => publishedOn < correction.appliesToPublishedBefore,
  );
}
