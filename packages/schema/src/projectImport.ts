import { z } from "zod";

/** The founder pack an owner's own agent runs, one column each on the grid. */
export const ANALYSES = [
  { key: "rivals", label: "Rivals" },
  { key: "buyers", label: "Buyers" },
  { key: "pricing", label: "Pricing" },
  { key: "economics", label: "Economics" },
  { key: "board", label: "Board" },
  { key: "smoke", label: "Smoke" },
] as const;

export type AnalysisKey = (typeof ANALYSES)[number]["key"];
export const analysisKeys = ANALYSES.map((analysis) => analysis.key) as [
  AnalysisKey,
  ...AnalysisKey[],
];

export const projectCheckSchema = z.object({
  /** owner/repo, as GitHub names it. */
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  analysis: z.enum(analysisKeys),
  /** The cell: a few words, e.g. "50% buy" or "Fund if". */
  verdict: z.string().trim().min(1).max(24),
  tone: z.enum(["yes", "if", "no"]),
  /** 0..1 when the verdict is a measure; omitted when it is a word. */
  value: z.number().min(0).max(1).optional(),
  /** What the inspector shows: the finding in a sentence or three. */
  detail: z.string().trim().max(1200).default(""),
  /** Where it came from, shown as the footnote. */
  source: z.string().trim().max(200).default(""),
  /** True when buyers or numbers were simulated, so the page says so. */
  simulated: z.boolean().default(false),
  nextStep: z.string().trim().max(200).optional(),
  runAt: z.string().datetime(),
  runBy: z.string().trim().max(60).default("your agent"),
});

export type ProjectCheck = z.infer<typeof projectCheckSchema>;

export const handoffKindSchema = z.enum(["fix", "check"]);
export type HandoffKind = z.infer<typeof handoffKindSchema>;

export const handoffStatusSchema = z.enum([
  "queued",
  "claimed",
  "done",
  "failed",
  "cancelled",
]);
export type HandoffStatus = z.infer<typeof handoffStatusSchema>;

export interface Handoff {
  id: string;
  repo: string;
  kind: HandoffKind;
  analysis?: AnalysisKey;
  title: string;
  /** Markdown an agent can follow without any other context. */
  brief: string;
  status: HandoffStatus;
  createdAt: string;
  /** Who picked it up: "cli:<host>" or a connected agent's name. */
  claimedBy?: string;
  claimedAt?: string;
  result?: { summary: string; url?: string; finishedAt: string };
}

export const createHandoffSchema = z.object({
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  kind: handoffKindSchema,
  analysis: z.enum(analysisKeys).optional(),
  /** The problem as the grid saw it, e.g. a needs-you line. */
  problem: z.string().trim().max(400).optional(),
});

export type CreateHandoffRequest = z.infer<typeof createHandoffSchema>;

export const claimSchema = z.object({
  agent: z.string().trim().min(1).max(60),
});

export const resultSchema = z.object({
  status: z.enum(["done", "failed"]),
  summary: z.string().trim().min(1).max(4000),
  url: z.string().url().max(500).optional(),
  /** A check run can report its cell in the same call. */
  checks: z.array(projectCheckSchema).max(6).optional(),
});

export type HandoffReport = z.input<typeof resultSchema>;
export const handoffSummarySchema = z.looseObject({
  id: z.string(),
  repo: z.string(),
  kind: handoffKindSchema,
  title: z.string(),
  brief: z.string(),
  status: z.string(),
});
export const handoffsResponseSchema = z.looseObject({
  handoffs: z.array(handoffSummarySchema),
  error: z.string().optional(),
});
export const handoffErrorSchema = z.looseObject({
  error: z.string().optional(),
});
