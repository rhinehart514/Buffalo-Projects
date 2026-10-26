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

/**
 * Corrections to the published jobs data itself (the API, MCP, CSV files,
 * and job pages) that are not tied to a report edition. Add an entry the
 * day a fix changes data that was already public.
 */
export interface DataCorrection {
  /** The day the corrected data was published. */
  on: string;
  text: string;
}

export const DATA_CORRECTIONS: readonly DataCorrection[] = [
  {
    on: "2026-10-26",
    text: 'We misread pay on a few dozen school district and Catholic Health listings: a daily rate shown as hourly, a word stored as the currency, and "$50-55,000" read as $50 to $55,000. We fixed how pay is read, and we now show pay amounts only when the posting states a period and the amount is plausible for it.',
  },
  {
    on: "2026-10-26",
    text: "West Herr listings stopped showing the base wage their postings state after a change on October 23. We restored it.",
  },
];

export interface CorrectionLogEntry {
  on: string;
  scope: "report" | "data";
  text: string;
}

/** Every correction, newest first: what /methodology/jobs-and-events#corrections lists. */
export function correctionLog(
  reports: readonly ReportCorrection[] = REPORT_CORRECTIONS,
  data: readonly DataCorrection[] = DATA_CORRECTIONS,
): CorrectionLogEntry[] {
  return [
    ...reports.map(({ on, text }) => ({ on, scope: "report" as const, text })),
    ...data.map(({ on, text }) => ({ on, scope: "data" as const, text })),
  ].sort(
    (left, right) =>
      right.on.localeCompare(left.on) || left.scope.localeCompare(right.scope),
  );
}
