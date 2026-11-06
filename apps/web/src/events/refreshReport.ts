import { z } from "zod";

const EventFeedRunStatusSchema = z.enum([
  "healthy",
  "retained",
  "skipped",
  "failed",
]);
const CuratedCheckFlagKindSchema = z.enum([
  "gone",
  "cancelled",
  "unlisted",
  "date-mismatch",
  "date-not-found",
  "venue-mismatch",
  "fetch-failed",
]);
const CuratedCheckActionSchema = z.enum(["hidden", "kept"]);

const EventFeedRunReportSchema = z.object({
  feedId: z.string(),
  organization: z.string(),
  status: EventFeedRunStatusSchema,
  observed: z.number(),
  published: z.number(),
  rejected: z.array(z.string()),
  reason: z.string().nullable(),
});
const CuratedCheckFlagSchema = z.object({
  kind: CuratedCheckFlagKindSchema,
  detail: z.string(),
});
const CuratedCheckReportSchema = z.object({
  id: z.string(),
  name: z.string(),
  sourceUrl: z.string(),
  flags: z.array(CuratedCheckFlagSchema),
  action: CuratedCheckActionSchema,
  heldBack: z.string().nullable(),
  checkedAt: z.string().nullable(),
});

export type EventFeedRunReport = z.infer<typeof EventFeedRunReportSchema>;
export type CuratedCheckFlagKind = z.infer<typeof CuratedCheckFlagKindSchema>;
export type CuratedCheckFlag = z.infer<typeof CuratedCheckFlagSchema>;
export type CuratedCheckReport = z.infer<typeof CuratedCheckReportSchema>;

/** The parts of artifacts/events-refresh-report.json that triage reads. */
export const EventsRefreshReportSchema = z.object({
  generatedAt: z.string(),
  feedRuns: z.array(EventFeedRunReportSchema),
  /** The hand-curated re-check; absent in reports from before 2026-10-19. */
  curatedChecks: z
    .object({ flagged: z.array(CuratedCheckReportSchema) })
    .optional(),
});
