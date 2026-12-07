import { z } from "zod";

/** Firestore collection. Server-owned: only the Admin SDK reads or writes it. */
export const JOB_REPORTS_COLLECTION = "jobReports";

export const JOB_REPORT_NOTE_MAX = 500;

export const JobReportReasonSchema = z.enum([
  "closed",
  "wrong-pay",
  "wrong-location",
  "wrong-date",
  "not-real",
  "other",
]);
export type JobReportReason = z.infer<typeof JobReportReasonSchema>;

/** Viewer-facing labels, in the order the form lists them. */
export const JOB_REPORT_REASON_LABELS: Record<JobReportReason, string> = {
  closed: "Closed or link doesn't work",
  "wrong-pay": "Wrong pay",
  "wrong-location": "Wrong location",
  "wrong-date": "Wrong date",
  "not-real": "Not a real job",
  other: "Other",
};

export const JOB_REPORT_REASONS = JobReportReasonSchema.options;

/**
 * Where a report came from: the job page's form, a script calling the JSON
 * endpoint, or an agent using the Jobs MCP `report_job_issue` tool.
 */
export const JobReportChannelSchema = z.enum(["web", "api", "mcp"]);
export type JobReportChannel = z.infer<typeof JobReportChannelSchema>;

/**
 * What a browser may send. Employer and source are never accepted from the
 * client; the server resolves them from the published snapshot.
 * `website` is a honeypot: people never see it, so any value marks a bot.
 */
export const JobReportInputSchema = z
  .object({
    jobId: z.string().trim().min(1).max(300),
    reason: JobReportReasonSchema,
    note: z
      .string()
      .max(JOB_REPORT_NOTE_MAX)
      .optional()
      .transform((note) => {
        const trimmed = note?.trim();
        return trimmed ? trimmed : null;
      }),
    website: z.string().max(500).optional().default(""),
  })
  .strict();
export type JobReportInput = z.output<typeof JobReportInputSchema>;

/** One stored report. `ipHash` is a keyed hash for abuse control, never the address. */
export const JobReportRecordSchema = z.object({
  jobId: z.string().min(1),
  jobRecordId: z.string().nullable(),
  employer: z.string().min(1),
  sourceId: z.string().min(1),
  sourceOrganization: z.string().nullable(),
  reason: JobReportReasonSchema,
  note: z.string().max(JOB_REPORT_NOTE_MAX).nullable(),
  createdAt: z.string().min(1),
  ipHash: z.string().min(1),
  /** Absent on reports stored before 2026-10-26, which all came from the web form. */
  channel: JobReportChannelSchema.optional(),
});
export type JobReportRecord = z.infer<typeof JobReportRecordSchema>;

/** A report as the admin list shows it: no abuse-control hash. */
export const JobReportListItemSchema = JobReportRecordSchema.omit({
  ipHash: true,
}).extend({ id: z.string().min(1) });

const reasonCounts = z.object(
  Object.fromEntries(
    JOB_REPORT_REASONS.map((reason) => [reason, z.number().int().min(0)]),
  ) as Record<JobReportReason, z.ZodNumber>,
);

export const JobReportGroupSchema = z.object({
  employer: z.string(),
  sourceId: z.string(),
  sourceOrganization: z.string().nullable(),
  total: z.number().int().min(0),
  listings: z.number().int().min(0),
  reporters: z.number().int().min(0),
  reasons: reasonCounts,
  latestAt: z.string(),
});
export type JobReportGroup = z.infer<typeof JobReportGroupSchema>;

export const JobReportSummarySchema = z.object({
  since: z.string(),
  days: z.number().int().min(1),
  total: z.number().int().min(0),
  truncated: z.boolean(),
  reasons: reasonCounts,
  groups: z.array(JobReportGroupSchema),
  recent: z.array(JobReportListItemSchema),
  /** Reports per Buffalo calendar day across the window, oldest first. */
  byDay: z
    .array(z.object({ date: z.string(), total: z.number().int().min(0) }))
    .optional(),
});
export type JobReportSummary = z.infer<typeof JobReportSummarySchema>;
