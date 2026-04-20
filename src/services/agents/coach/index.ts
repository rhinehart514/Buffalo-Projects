// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COACH AGENT MODULE
// Public exports for coach agent functionality.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export {
  approveDraft,
  detectDrift,
  draftCanvasBlock,
  draftDemoScript,
  draftPitch,
  draftWeeklySummary,
  editAndApproveDraft,
  listPendingDrafts,
  rejectDraft,
  suggestTitleTags,
  type CoachDraft,
  type DraftCanvasBlockResult,
  type DraftDemoScriptResult,
  type DraftPitchResult,
  type DraftSummaryResult,
  type DriftDetectionResult,
  type TitleTagResult,
} from "./coachAgent";

export type {
  BuilderContext,
  CanvasBlockOutput,
  DemoScriptOutput,
  DraftCanvasBlockRequest,
  DraftDemoScriptRequest,
  DraftPitchRequest,
  DraftSummaryRequest,
  DraftType,
  DriftOutput,
  EvidenceBundle,
  PitchOutput,
  PodContext,
  RefineRequest,
  TitleTagOutput,
  WeeklySummaryOutput,
} from "./types";

export {
  CanvasBlockOutputSchema,
  DemoScriptOutputSchema,
  DriftOutputSchema,
  HallucinationCheckOutputSchema,
  PitchOutputSchema,
  TitleTagOutputSchema,
  WeeklySummaryOutputSchema,
} from "./types";
